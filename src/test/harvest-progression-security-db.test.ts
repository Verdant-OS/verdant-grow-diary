/** Executes the harvest-progression migration on disposable PostgreSQL, never Cloud. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  chownSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const USER = "00000000-0000-4000-8000-000000000041";
const OTHER = "00000000-0000-4000-8000-000000000042";
const GROW_A = "00000000-0000-4000-8000-0000000000a1";
const GROW_B = "00000000-0000-4000-8000-0000000000a2";
const GROW_C = "00000000-0000-4000-8000-0000000000a3";
const GROW_OTHER = "00000000-0000-4000-8000-0000000000a9";
const MARKER = "-- Only lov_finding_921caf13e99ce6a4.";
const MIGRATIONS = "drizzle/migrations";
const PORT = "55444";
let dir = "";
let started = false;
const root = process.getuid?.() === 0;
const env = { PATH: process.env.PATH, LC_ALL: "C" };

function run(binary: string, args: string[], input?: string) {
  const executable = realpathSync(`/usr/bin/${binary}`);
  return execFileSync(
    root ? "runuser" : executable,
    root ? ["-u", "nobody", "--", executable, ...args] : args,
    { env, input, encoding: "utf8", timeout: 20000, stdio: ["pipe", "pipe", "pipe"] },
  ).trim();
}

function sql(input: string) {
  return run(
    "psql",
    [
      "-X",
      "-qAt",
      "-h",
      dir,
      "-p",
      PORT,
      "-U",
      "test_admin",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    input,
  );
}

function asUser(userId: string, statement: string) {
  return sql(`SET ROLE authenticated; SET request.jwt.claim.sub = '${userId}'; ${statement}`);
}

function failure(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    return String((error as { stderr?: string }).stderr ?? error);
  }
  return "";
}

/** A log on a grow, recorded by the database `daysAgo` days ago. */
function log(userId: string, growId: string, type: string, daysAgo: number, deleted = false) {
  sql(
    `INSERT INTO public.grow_events(user_id, grow_id, event_type, is_deleted, created_at)
     VALUES ('${userId}', '${growId}', '${type}', ${deleted}, now() - interval '${daysAgo} days');`,
  );
}

function verifiedHarvest(growId: string) {
  log(USER, growId, "watering", 40);
  log(USER, growId, "harvest", 0);
}

function selfEnteredHarvest(userId: string, growId: string) {
  asUser(
    userId,
    `INSERT INTO public.harvests(user_id, grow_id) VALUES ('${userId}', '${growId}');`,
  );
}

function levelLimit(userId = USER) {
  return sql(`SELECT public.max_level_for_user('${userId}');`);
}

function profile() {
  return sql(`SELECT level || '|' || tier FROM public.profiles WHERE user_id = '${USER}';`);
}

function between(text: string, from: string, to: string) {
  const start = text.indexOf(from);
  const end = text.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`fixture statement not found: ${from}`);
  return text.slice(start, end + to.length);
}

function selectedMigration() {
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql"))) {
    const text = readFileSync(join(MIGRATIONS, file), "utf8");
    if (text.includes(MARKER)) return text;
  }
  return ""; // Baseline execution exercises the earlier rule without failing at import.
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "harvest-progression-"));
  if (root) {
    chownSync(dir, 65534, 65534);
    chmodSync(dir, 0o700);
  }
  run("initdb", [
    "-D",
    join(dir, "data"),
    "-U",
    "test_admin",
    "--auth-local=trust",
    "--auth-host=reject",
    "--no-locale",
  ]);
  run("pg_ctl", [
    "-D",
    join(dir, "data"),
    "-l",
    join(dir, "postgres.log"),
    "-o",
    `-k ${dir} -p ${PORT} -h ''`,
    "-w",
    "start",
  ]);
  started = true;
  const computeLevel = between(
    readFileSync(
      "supabase/migrations/20260515204616_dba9604f-080f-4b98-a10f-5bd0f73dbae7.sql",
      "utf8",
    ),
    "CREATE OR REPLACE FUNCTION public.compute_level",
    "END; $$;",
  );
  sql(`
    CREATE ROLE postgres SUPERUSER;
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    SET ROLE postgres;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
    CREATE TABLE public.profiles(
      user_id uuid PRIMARY KEY, nugs_total bigint NOT NULL DEFAULT 0,
      level int NOT NULL DEFAULT 0, tier text NOT NULL DEFAULT 'seedling');
    CREATE TABLE public.unlocks(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, key text NOT NULL,
      UNIQUE (user_id, key));
    CREATE TABLE public.grows(id uuid PRIMARY KEY, user_id uuid NOT NULL);
    CREATE TABLE public.grow_events(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, grow_id uuid NOT NULL,
      event_type text NOT NULL, is_deleted boolean NOT NULL DEFAULT false, logged_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.harvests(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, grow_id uuid);
    ALTER TABLE public.grows ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.harvests ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.grows TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.harvests TO authenticated;
    CREATE POLICY "Users view own grows" ON public.grows FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users view own harvests" ON public.harvests FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users delete own harvests" ON public.harvests FOR DELETE USING (auth.uid() = user_id);
    CREATE POLICY "Users insert own harvests" ON public.harvests FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id AND EXISTS (
        SELECT 1 FROM public.grows g WHERE g.id = harvests.grow_id AND g.user_id = auth.uid()));
    ${computeLevel}
    CREATE FUNCTION public.max_level_for_user(_user_id uuid) RETURNS integer
    LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $f$
    DECLARE h int;
    BEGIN
      SELECT count(*) INTO h FROM public.harvests WHERE user_id = _user_id;
      IF h >= 3 THEN RETURN 20; ELSIF h >= 2 THEN RETURN 17; ELSIF h >= 1 THEN RETURN 14;
      ELSE RETURN 10; END IF;
    END; $f$;
    REVOKE ALL ON FUNCTION public.max_level_for_user(uuid) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.max_level_for_user(uuid) TO service_role;
    CREATE FUNCTION public.recompute_level_after_harvest() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $f$
    DECLARE
      uid uuid; total bigint; lvl_row record; cap int; final_level int; final_tier text;
      prev_level int;
    BEGIN
      uid := COALESCE(NEW.user_id, OLD.user_id);
      SELECT nugs_total, level INTO total, prev_level FROM public.profiles WHERE user_id = uid;
      IF total IS NULL THEN RETURN NEW; END IF;
      SELECT * INTO lvl_row FROM public.compute_level(total);
      cap := public.max_level_for_user(uid);
      final_level := LEAST(lvl_row.level, cap);
      IF final_level >= 11 THEN final_tier := 'vegetative'; ELSE final_tier := 'seedling'; END IF;
      UPDATE public.profiles SET level = final_level, tier = final_tier WHERE user_id = uid;
      IF final_level >= 15 AND COALESCE(prev_level, 0) < 15 THEN
        INSERT INTO public.unlocks (user_id, key) VALUES (uid, 'vpd_tracker')
          ON CONFLICT DO NOTHING;
      END IF;
      RETURN NEW;
    END; $f$;
    REVOKE ALL ON FUNCTION public.recompute_level_after_harvest() FROM PUBLIC;
    CREATE TRIGGER harvests_recompute_level AFTER INSERT OR DELETE ON public.harvests
      FOR EACH ROW EXECUTE FUNCTION public.recompute_level_after_harvest();
  `);
  const migration = selectedMigration();
  if (migration) sql(`SET ROLE postgres; ${migration}`);
}, 60000);

beforeEach(() => {
  sql(`
    TRUNCATE public.profiles, public.unlocks, public.grows, public.grow_events, public.harvests;
    INSERT INTO public.profiles(user_id, nugs_total, level) VALUES ('${USER}', 30000, 10);
    INSERT INTO public.grows VALUES
      ('${GROW_A}', '${USER}'), ('${GROW_B}', '${USER}'), ('${GROW_C}', '${USER}'),
      ('${GROW_OTHER}', '${OTHER}');
  `);
});

afterAll(() => {
  if (started) run("pg_ctl", ["-D", join(dir, "data"), "-m", "immediate", "-w", "stop"]);
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("harvest progression", () => {
  it("starts at the base level limit with no harvest", () => {
    expect(levelLimit()).toBe("10");
  });

  it("ignores self-entered harvest records for the level limit", () => {
    for (const grow of [GROW_A, GROW_B, GROW_C]) selfEnteredHarvest(USER, grow);
    expect(levelLimit()).toBe("10");
  });

  it("does not change level, tier or unlocks when harvest records are added or removed", () => {
    for (const grow of [GROW_A, GROW_B, GROW_C]) selfEnteredHarvest(USER, grow);
    expect(profile()).toBe("10|seedling");
    asUser(USER, `DELETE FROM public.harvests WHERE user_id = '${USER}';`);
    expect(profile()).toBe("10|seedling");
    expect(sql("SELECT count(*) FROM public.unlocks;")).toBe("0");
  });

  it("still lets a grower keep harvest records for their own grows only", () => {
    selfEnteredHarvest(USER, GROW_A);
    expect(asUser(USER, "SELECT count(*) FROM public.harvests;")).toBe("1");
    expect(failure(() => selfEnteredHarvest(USER, GROW_OTHER))).toContain("row-level security");
  });

  it("counts a harvest log saved 30 or more days after an earlier log on the grow", () => {
    verifiedHarvest(GROW_A);
    expect(levelLimit()).toBe("14");
  });

  it("does not count a harvest log on a grow with under 30 days of history", () => {
    log(USER, GROW_A, "watering", 29);
    log(USER, GROW_A, "harvest", 0);
    expect(levelLimit()).toBe("10");
  });

  it("does not count a harvest log with no earlier log", () => {
    log(USER, GROW_A, "harvest", 0);
    expect(levelLimit()).toBe("10");
  });

  it("does not let an earlier harvest log stand in for grow history", () => {
    log(USER, GROW_A, "harvest", 40);
    log(USER, GROW_A, "harvest", 0);
    expect(levelLimit()).toBe("10");
  });

  it("does not count history that was logged after the harvest", () => {
    log(USER, GROW_A, "harvest", 40);
    log(USER, GROW_A, "watering", 0);
    expect(levelLimit()).toBe("10");
  });

  it("counts repeated harvest logs on one grow once", () => {
    verifiedHarvest(GROW_A);
    log(USER, GROW_A, "harvest", 0);
    log(USER, GROW_A, "harvest", 1);
    expect(levelLimit()).toBe("14");
  });

  it("raises the limit with each further verified grow, up to three", () => {
    verifiedHarvest(GROW_A);
    verifiedHarvest(GROW_B);
    expect(levelLimit()).toBe("17");
    verifiedHarvest(GROW_C);
    expect(levelLimit()).toBe("20");
  });

  it("does not count a deleted harvest log", () => {
    log(USER, GROW_A, "watering", 40);
    log(USER, GROW_A, "harvest", 0, true);
    expect(levelLimit()).toBe("10");
  });

  it("does not count deleted history", () => {
    log(USER, GROW_A, "watering", 40, true);
    log(USER, GROW_A, "harvest", 0);
    expect(levelLimit()).toBe("10");
  });

  it("does not count history spread across different grows", () => {
    log(USER, GROW_A, "watering", 40);
    log(USER, GROW_B, "harvest", 0);
    expect(levelLimit()).toBe("10");
  });

  it("does not count logs on another account's grow", () => {
    log(USER, GROW_OTHER, "watering", 40);
    log(USER, GROW_OTHER, "harvest", 0);
    expect(levelLimit()).toBe("10");
  });

  it("does not count another account's logs on the grower's grow", () => {
    log(OTHER, GROW_A, "watering", 40);
    log(OTHER, GROW_A, "harvest", 0);
    expect(levelLimit()).toBe("10");
    expect(levelLimit(OTHER)).toBe("10");
  });

  it("ignores a save time the grower chose, and trusts only the database's record time", () => {
    sql(
      `INSERT INTO public.grow_events(user_id, grow_id, event_type, logged_at) VALUES
        ('${USER}', '${GROW_A}', 'watering', now() - interval '40 days'),
        ('${USER}', '${GROW_A}', 'harvest', now());`,
    );
    expect(levelLimit()).toBe("10");
  });

  it("keeps the level limit check closed to signed-in and anonymous callers", () => {
    expect(
      sql(
        "SELECT has_function_privilege('anon', 'public.max_level_for_user(uuid)', 'EXECUTE') || '|' || has_function_privilege('authenticated', 'public.max_level_for_user(uuid)', 'EXECUTE') || '|' || has_function_privilege('service_role', 'public.max_level_for_user(uuid)', 'EXECUTE');",
      ),
    ).toBe("false|false|true");
  });
});
