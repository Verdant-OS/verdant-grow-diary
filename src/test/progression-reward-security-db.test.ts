/** Executes the progression-reward migration on disposable PostgreSQL, never Cloud. */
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

const USER = "00000000-0000-4000-8000-000000000031";
const OTHER = "00000000-0000-4000-8000-000000000032";
const DIARY = "00000000-0000-4000-8000-0000000000a1";
const DIARY_2 = "00000000-0000-4000-8000-0000000000a2";
const DIARY_RETRACTED = "00000000-0000-4000-8000-0000000000a3";
const DIARY_OTHER = "00000000-0000-4000-8000-0000000000a4";
const EVENT = "00000000-0000-4000-8000-0000000000b1";
const EVENT_DELETED = "00000000-0000-4000-8000-0000000000b2";
const PHOTO = "00000000-0000-4000-8000-0000000000c1";
const READING = "00000000-0000-4000-8000-0000000000d1";
const READING_DEMO = "00000000-0000-4000-8000-0000000000d2";
const SPEND = "00000000-0000-4000-8000-0000000000e1";
const SPEND_REFUNDED = "00000000-0000-4000-8000-0000000000e2";
const SPEND_DOCTOR = "00000000-0000-4000-8000-0000000000e3";
const MARKER = "-- Only lov_finding_6a10c12eff9a62f3.";
const MIGRATIONS = "drizzle/migrations";
const PORT = "55443";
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

function claim(userId: string, kind: string, sourceId: string | null, amount = 1500) {
  const meta = sourceId === null ? "{}" : JSON.stringify({ source_id: sourceId });
  return JSON.parse(
    asUser(userId, `SELECT public.award_nugs('${kind}', ${amount}, '${meta}'::jsonb, NULL);`),
  ) as Record<string, unknown>;
}

function failure(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    return String((error as { stderr?: string }).stderr ?? error);
  }
  return "";
}

function profile(userId: string) {
  return sql(
    `SELECT nugs_total || '|' || level || '|' || tier FROM public.profiles WHERE user_id = '${userId}';`,
  );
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
  return ""; // Baseline execution exercises the earlier function without failing at import.
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "progression-reward-"));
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
  const baselineAward = between(
    readFileSync(
      "supabase/migrations/20260606034030_34571397-aefe-4b17-9b40-c239b4038253.sql",
      "utf8",
    ),
    "CREATE OR REPLACE FUNCTION public.award_nugs",
    "GRANT EXECUTE ON FUNCTION public.award_nugs(text, integer, jsonb, text) TO authenticated;",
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
      user_id uuid PRIMARY KEY, display_name text, nugs_total bigint NOT NULL DEFAULT 0,
      level int NOT NULL DEFAULT 0, tier text NOT NULL DEFAULT 'seedling', current_badge text,
      referral_code text);
    CREATE TABLE public.nug_events(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, kind text NOT NULL,
      amount int NOT NULL, meta jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.unlocks(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, key text NOT NULL,
      UNIQUE (user_id, key));
    CREATE TABLE public.user_quests(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
      quest_key text NOT NULL, UNIQUE (user_id, quest_key));
    CREATE TABLE public.harvests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL);
    CREATE TABLE public.diary_entries(id uuid PRIMARY KEY, user_id uuid NOT NULL, retracted_at timestamptz);
    CREATE TABLE public.grow_events(id uuid PRIMARY KEY, user_id uuid NOT NULL, is_deleted boolean NOT NULL DEFAULT false);
    CREATE TABLE public.photo_events(event_id uuid PRIMARY KEY, user_id uuid NOT NULL);
    CREATE TABLE public.sensor_readings(id uuid PRIMARY KEY, user_id uuid NOT NULL, source text);
    CREATE TABLE public.ai_credit_spends(
      id uuid PRIMARY KEY, user_id uuid NOT NULL, feature text NOT NULL, status text NOT NULL,
      refund_of uuid);
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.nug_events ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.unlocks ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.user_quests ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
    GRANT ALL ON public.profiles TO service_role;
    GRANT SELECT, INSERT ON public.nug_events, public.unlocks, public.user_quests TO authenticated;
    CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
    CREATE POLICY "Users view own events" ON public.nug_events FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users view own unlocks" ON public.unlocks FOR SELECT USING (auth.uid() = user_id);
    CREATE POLICY "Users view own quests" ON public.user_quests FOR SELECT USING (auth.uid() = user_id);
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
    ${baselineAward}
    CREATE FUNCTION public.profiles_block_gamification_updates() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $f$
    BEGIN
      IF current_setting('role', true) = 'service_role' THEN RETURN NEW; END IF;
      IF NEW.nugs_total IS DISTINCT FROM OLD.nugs_total
         OR NEW.level IS DISTINCT FROM OLD.level
         OR NEW.tier  IS DISTINCT FROM OLD.tier
         OR NEW.current_badge IS DISTINCT FROM OLD.current_badge THEN
        RAISE EXCEPTION 'gamification fields (nugs_total, level, tier, current_badge) are not directly writable';
      END IF;
      IF NEW.referral_code IS DISTINCT FROM OLD.referral_code THEN
        RAISE EXCEPTION 'referral_code is not directly writable';
      END IF;
      RETURN NEW;
    END; $f$;
    REVOKE EXECUTE ON FUNCTION public.profiles_block_gamification_updates() FROM PUBLIC, anon, authenticated;
    CREATE TRIGGER profiles_block_gamification_updates BEFORE UPDATE ON public.profiles
      FOR EACH ROW EXECUTE FUNCTION public.profiles_block_gamification_updates();
  `);
  const migration = selectedMigration();
  if (migration) sql(`SET ROLE postgres; ${migration}`);
}, 60000);

beforeEach(() => {
  sql(`
    TRUNCATE public.profiles, public.nug_events, public.unlocks, public.user_quests,
      public.harvests, public.diary_entries, public.grow_events, public.photo_events,
      public.sensor_readings, public.ai_credit_spends;
    INSERT INTO public.profiles(user_id) VALUES ('${USER}'), ('${OTHER}');
    INSERT INTO public.diary_entries VALUES
      ('${DIARY}', '${USER}', NULL), ('${DIARY_2}', '${USER}', NULL),
      ('${DIARY_RETRACTED}', '${USER}', now()), ('${DIARY_OTHER}', '${OTHER}', NULL);
    INSERT INTO public.grow_events VALUES ('${EVENT}', '${USER}', false), ('${EVENT_DELETED}', '${USER}', true);
    INSERT INTO public.photo_events VALUES ('${PHOTO}', '${USER}');
    INSERT INTO public.sensor_readings VALUES ('${READING}', '${USER}', 'live'), ('${READING_DEMO}', '${USER}', 'demo');
    INSERT INTO public.ai_credit_spends VALUES
      ('${SPEND}', '${USER}', 'ai_coach', 'spent', NULL),
      ('${SPEND_REFUNDED}', '${USER}', 'ai_coach', 'spent', NULL),
      ('00000000-0000-4000-8000-0000000000e9', '${USER}', 'ai_coach', 'refunded', '${SPEND_REFUNDED}'),
      ('${SPEND_DOCTOR}', '${USER}', 'ai_doctor_review', 'spent', NULL);
  `);
});

afterAll(() => {
  if (started) run("pg_ctl", ["-D", join(dir, "data"), "-m", "immediate", "-w", "stop"]);
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("progression reward claims", () => {
  it("awards the fixed amount for an owned diary entry, whatever amount the caller sends", () => {
    expect(claim(USER, "daily_log", DIARY, 50).awarded).toBe(25);
    expect(profile(USER)).toBe("25|0|seedling");
  });

  it.each([
    ["quick_log", EVENT, 10],
    ["photo_log", PHOTO, 15],
    ["sensor_snapshot", READING, 10],
    ["ai_coach", SPEND, 20],
  ])("awards the fixed %s amount for a verified owned source", (kind, source, amount) => {
    expect(claim(USER, kind, source, 1).awarded).toBe(amount);
    expect(profile(USER)).toBe(`${amount}|0|seedling`);
  });

  it("records the server-verified source and not the caller's metadata", () => {
    asUser(
      USER,
      `SELECT public.award_nugs('daily_log', 50, '{"source_id":"${DIARY}","note":"caller text"}'::jsonb, NULL);`,
    );
    expect(
      sql(
        "SELECT amount || '|' || source_table || '|' || source_id || '|' || meta FROM public.nug_events;",
      ),
    ).toBe(`25|diary_entries|${DIARY}|{"source_id": "${DIARY}", "source_table": "diary_entries"}`);
  });

  it("rejects a claim that names no source", () => {
    expect(failure(() => claim(USER, "daily_log", null, 50))).toContain(
      "reward source not verified",
    );
    expect(profile(USER)).toBe("0|0|seedling");
  });

  it("rejects a malformed source id", () => {
    expect(failure(() => claim(USER, "daily_log", "not-a-uuid"))).toContain(
      "reward source not verified",
    );
  });

  it("rejects another account's activity", () => {
    expect(failure(() => claim(USER, "daily_log", DIARY_OTHER))).toContain(
      "reward source not verified",
    );
    expect(profile(USER)).toBe("0|0|seedling");
  });

  it.each([
    ["daily_log", DIARY_RETRACTED],
    ["quick_log", EVENT_DELETED],
    ["sensor_snapshot", READING_DEMO],
    ["ai_coach", SPEND_REFUNDED],
    ["ai_coach", SPEND_DOCTOR],
    ["quick_log", DIARY],
  ])("rejects an unqualified %s source", (kind, source) => {
    expect(failure(() => claim(USER, kind, source))).toContain("reward source not verified");
    expect(sql("SELECT count(*) FROM public.nug_events;")).toBe("0");
  });

  it.each(["harvest", "quest", "made_up"])("keeps the %s reward closed", (kind) => {
    expect(failure(() => claim(USER, kind, DIARY))).toContain("reward kind not available");
    expect(profile(USER)).toBe("0|0|seedling");
  });

  it("rejects quest keys, which have no verifiable event", () => {
    expect(
      failure(() =>
        asUser(
          USER,
          `SELECT public.award_nugs('daily_log', 25, '{"source_id":"${DIARY}"}'::jsonb, 'any_key');`,
        ),
      ),
    ).toContain("reward kind not available");
    expect(sql("SELECT count(*) FROM public.user_quests;")).toBe("0");
  });

  it("awards a source once and reports the repeat as a duplicate", () => {
    expect(claim(USER, "quick_log", EVENT).awarded).toBe(10);
    const repeat = claim(USER, "quick_log", EVENT);
    expect([repeat.awarded, repeat.duplicate]).toEqual([0, true]);
    expect(profile(USER)).toBe("10|0|seedling");
    expect(sql("SELECT count(*) FROM public.nug_events;")).toBe("1");
  });

  it("enforces one award per source in the ledger itself", () => {
    claim(USER, "quick_log", EVENT);
    expect(
      failure(() =>
        sql(
          `INSERT INTO public.nug_events(user_id, kind, amount, source_table, source_id) VALUES ('${USER}', 'quick_log', 10, 'grow_events', '${EVENT}');`,
        ),
      ),
    ).toContain("nug_events_user_kind_source_uidx");
  });

  it("limits the daily log reward to one per day", () => {
    expect(claim(USER, "daily_log", DIARY).awarded).toBe(25);
    const second = claim(USER, "daily_log", DIARY_2);
    expect([second.awarded, second.daily_limit_reached]).toEqual([0, true]);
    expect(profile(USER)).toBe("25|0|seedling");
  });

  it("allows the daily log reward again on a later day", () => {
    claim(USER, "daily_log", DIARY);
    sql("UPDATE public.nug_events SET award_day = award_day - 1;");
    expect(claim(USER, "daily_log", DIARY_2).awarded).toBe(25);
    expect(profile(USER)).toBe("50|0|seedling");
  });

  it("raises level and unlocks from verified points only", () => {
    sql(
      `SET session_replication_role = replica; UPDATE public.profiles SET nugs_total = 5290 WHERE user_id = '${USER}';`,
    );
    const result = claim(USER, "ai_coach", SPEND);
    expect([result.awarded, result.new_total, result.new_level]).toEqual([20, 5310, 10]);
    expect(sql("SELECT string_agg(key, ',' ORDER BY key) FROM public.unlocks;")).toBe(
      "custom_reminders,grow_badge,second_grow,strain_library",
    );
  });

  it("requires a signed-in caller", () => {
    expect(failure(() => claim("", "daily_log", DIARY))).toContain("not authenticated");
  });

  it("still blocks direct point, level and tier edits", () => {
    for (const change of ["nugs_total = 99999", "level = 50", "tier = 'harvest_master'"]) {
      expect(
        failure(() =>
          asUser(USER, `UPDATE public.profiles SET ${change} WHERE user_id = '${USER}';`),
        ),
      ).toContain("not directly writable");
    }
    expect(profile(USER)).toBe("0|0|seedling");
  });

  it("does not let a caller forge the reward marker", () => {
    expect(
      failure(() =>
        asUser(
          USER,
          `SELECT set_config('verdant.reward_write', 'award_nugs', false); UPDATE public.profiles SET nugs_total = 99999 WHERE user_id = '${USER}';`,
        ),
      ),
    ).toContain("not directly writable");
  });

  it("clears the reward marker after an award", () => {
    expect(
      asUser(
        USER,
        `BEGIN; SELECT public.award_nugs('daily_log', 1, '{"source_id":"${DIARY}"}'::jsonb, NULL) \\gset
         SELECT coalesce(current_setting('verdant.reward_write', true), ''); COMMIT;`,
      ),
    ).toBe("");
  });

  it("still blocks badge and referral code edits, and allows display name edits", () => {
    expect(
      failure(() =>
        asUser(USER, `UPDATE public.profiles SET current_badge = 'x' WHERE user_id = '${USER}';`),
      ),
    ).toContain("not directly writable");
    expect(
      failure(() =>
        asUser(USER, `UPDATE public.profiles SET referral_code = 'x' WHERE user_id = '${USER}';`),
      ),
    ).toContain("referral_code is not directly writable");
    asUser(USER, `UPDATE public.profiles SET display_name = 'Grower' WHERE user_id = '${USER}';`);
    expect(sql(`SELECT display_name FROM public.profiles WHERE user_id = '${USER}';`)).toBe(
      "Grower",
    );
  });

  it("keeps direct ledger writes closed to signed-in users", () => {
    expect(
      failure(() =>
        asUser(
          USER,
          `INSERT INTO public.nug_events(user_id, kind, amount) VALUES ('${USER}', 'daily_log', 50);`,
        ),
      ),
    ).toContain("row-level security");
  });

  it("keeps the reward function closed to anonymous callers and open to signed-in ones", () => {
    expect(
      sql(
        "SELECT has_function_privilege('anon', 'public.award_nugs(text, integer, jsonb, text)', 'EXECUTE') || '|' || has_function_privilege('authenticated', 'public.award_nugs(text, integer, jsonb, text)', 'EXECUTE');",
      ),
    ).toBe("false|true");
  });
});
