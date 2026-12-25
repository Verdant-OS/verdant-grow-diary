/** Executes the Action Queue timestamp migration on disposable PostgreSQL, never Cloud. */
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

const USER = "00000000-0000-4000-8000-000000000021";
const OTHER = "00000000-0000-4000-8000-000000000022";
const MARKER = "-- Only lov_finding_687793e8f39ba887.";
const PORT = "55442";
const PAST = "2001-01-01 00:00:00+00";
const FUTURE = "2999-01-01 00:00:00+00";
let dir = "";
let started = false;
const root = process.getuid?.() === 0;
const env = { PATH: process.env.PATH, LC_ALL: "C" };

function run(binary: string, args: string[], input?: string) {
  const executable = realpathSync(`/usr/bin/${binary}`);
  return execFileSync(
    root ? "runuser" : executable,
    root ? ["-u", "nobody", "--", executable, ...args] : args,
    { env, input, encoding: "utf8", timeout: 20000 },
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

function selectedMigration() {
  for (const file of readdirSync("drizzle/migrations").filter((name) => name.endsWith(".sql"))) {
    const text = readFileSync(join("drizzle/migrations", file), "utf8");
    if (text.includes(MARKER)) return text;
  }
  return ""; // Baseline execution exercises the unguarded table without failing at import.
}

/** True when the stored value is within a minute of the database clock. */
function isServerTime(column: "created_at" | "updated_at", id: string) {
  return sql(
    `SELECT abs(extract(epoch FROM (clock_timestamp() - ${column}))) < 60 FROM public.action_queue WHERE id = '${id}'`,
  );
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "aq-created-at-"));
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
  sql(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE ROLE postgres SUPERUSER;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
    CREATE TABLE public.action_queue(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      status text NOT NULL DEFAULT 'pending_approval',
      suggested_change text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE public.action_queue OWNER TO postgres;
    ALTER TABLE public.action_queue ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT ON public.action_queue TO authenticated;
    GRANT ALL ON public.action_queue TO service_role;
    CREATE POLICY "Users view own action_queue" ON public.action_queue FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
    CREATE POLICY "Users insert own action_queue" ON public.action_queue FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id AND status = 'pending_approval');
    -- Stand-in for the controlled creation function: trusted owner, own timestamp.
    CREATE FUNCTION public.action_queue_create_stub(p_change text, p_at timestamptz)
    RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
    DECLARE v_id uuid;
    BEGIN
      INSERT INTO public.action_queue(user_id, suggested_change, created_at, updated_at)
      VALUES (auth.uid(), p_change, p_at, p_at) RETURNING id INTO v_id;
      RETURN v_id;
    END;
    $function$;
    ALTER FUNCTION public.action_queue_create_stub(text, timestamptz) OWNER TO postgres;
    GRANT EXECUTE ON FUNCTION public.action_queue_create_stub(text, timestamptz) TO authenticated;
  `);
  sql(`
    CREATE TABLE public.grows(id uuid PRIMARY KEY, user_id uuid);
    CREATE TABLE public.tents(id uuid PRIMARY KEY, user_id uuid, grow_id uuid);
    CREATE TABLE public.plants(id uuid PRIMARY KEY, user_id uuid, grow_id uuid, tent_id uuid);
    ALTER TABLE public.action_queue
      ADD COLUMN grow_id uuid, ADD COLUMN tent_id uuid, ADD COLUMN plant_id uuid,
      ADD COLUMN action_type text, ADD COLUMN target_metric text, ADD COLUMN target_device text,
      ADD COLUMN reason text, ADD COLUMN risk_level text, ADD COLUMN source text,
      ADD COLUMN originating_timeline_events jsonb, ADD COLUMN dedupe_key text;
    CREATE TABLE public.action_queue_events(
      id uuid DEFAULT gen_random_uuid(), user_id uuid, action_queue_id uuid,
      grow_id uuid, event_type text, previous_status text, new_status text,
      note text, created_at timestamptz
    );
    GRANT ALL ON public.grows, public.tents, public.plants, public.action_queue_events TO postgres;
    INSERT INTO public.grows VALUES ('${USER}', '${USER}'), ('${OTHER}', '${OTHER}');
  `);
  const prerequisite = readFileSync(
    "supabase/migrations/20260807140000_action_queue_create_allow_ai_coach.sql",
    "utf8",
  );
  const start = prerequisite.indexOf("CREATE OR REPLACE FUNCTION public.action_queue_create(");
  const end = prerequisite.indexOf("$function$;", start) + "$function$;".length;
  if (start < 0 || end <= start) throw new Error("Missing controlled creation prerequisite");
  sql(prerequisite.slice(start, end));
  sql(
    `ALTER FUNCTION public.action_queue_create(uuid,text,text,text,text,text,text,uuid,uuid,jsonb,text,text) OWNER TO postgres;`,
  );
  sql(selectedMigration());
}, 60000);

beforeEach(() => {
  sql("TRUNCATE public.action_queue, public.action_queue_events;");
});

afterAll(() => {
  if (started) {
    try {
      run("pg_ctl", ["-D", join(dir, "data"), "-m", "immediate", "-w", "stop"]);
    } catch {
      // Best effort: the temp directory is removed below either way.
    }
  }
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("Action Queue creation time is set by the database", () => {
  it("replaces a backdated created_at on a direct insert with server time", () => {
    const id = asUser(
      USER,
      `INSERT INTO public.action_queue(user_id, suggested_change, created_at, updated_at)
       VALUES ('${USER}', 'backdated', '${PAST}', '${PAST}') RETURNING id;`,
    );
    expect(isServerTime("created_at", id)).toBe("t");
    expect(isServerTime("updated_at", id)).toBe("t");
  });

  it("replaces a future-dated created_at on a direct insert with server time", () => {
    const id = asUser(
      USER,
      `INSERT INTO public.action_queue(user_id, suggested_change, created_at)
       VALUES ('${USER}', 'future', '${FUTURE}') RETURNING id;`,
    );
    expect(isServerTime("created_at", id)).toBe("t");
  });

  it("stamps server time when a direct insert omits the timestamps", () => {
    const id = asUser(
      USER,
      `INSERT INTO public.action_queue(user_id, suggested_change) VALUES ('${USER}', 'plain') RETURNING id;`,
    );
    expect(isServerTime("created_at", id)).toBe("t");
  });

  it("stamps every row of a multi-row direct insert", () => {
    asUser(
      USER,
      `INSERT INTO public.action_queue(user_id, suggested_change, created_at) VALUES
         ('${USER}', 'a', '${PAST}'), ('${USER}', 'b', '${FUTURE}');`,
    );
    expect(
      sql(
        "SELECT count(*) FROM public.action_queue WHERE abs(extract(epoch FROM (clock_timestamp() - created_at))) < 60",
      ),
    ).toBe("2");
  });

  it("keeps the controlled creation path's own timestamp so row and audit event match", () => {
    const id = asUser(USER, `SELECT public.action_queue_create_stub('controlled', '${PAST}');`);
    expect(
      sql(`SELECT created_at = '${PAST}'::timestamptz FROM public.action_queue WHERE id = '${id}'`),
    ).toBe("t");
  });

  it("the real controlled creation RPC keeps row and audit timestamps identical", () => {
    const result = JSON.parse(
      asUser(
        USER,
        `SELECT public.action_queue_create('${USER}', 'advisory', 'observe', 'test', 'low', 'manual', 'general');`,
      ),
    ) as { ok: boolean; action_queue_id: string; event_id: string };
    expect(result.ok).toBe(true);
    expect(isServerTime("created_at", result.action_queue_id)).toBe("t");
    expect(
      sql(`SELECT aq.created_at = e.created_at AND aq.status = 'pending_approval'
      FROM public.action_queue aq JOIN public.action_queue_events e ON e.action_queue_id = aq.id
      WHERE aq.id = '${result.action_queue_id}' AND e.id = '${result.event_id}'`),
    ).toBe("t");
  });

  it("the real controlled creation RPC rejects another account's grow", () => {
    const result = JSON.parse(
      asUser(
        USER,
        `SELECT public.action_queue_create('${OTHER}', 'advisory', 'observe', 'test', 'low', 'manual', 'general');`,
      ),
    ) as { ok: boolean; reason: string };
    expect(result).toEqual({ ok: false, reason: "grow_not_found" });
    expect(sql("SELECT count(*) FROM public.action_queue")).toBe("0");
  });

  it("keeps trusted server sessions able to write historical rows", () => {
    const id = sql(
      `SET ROLE service_role;
       INSERT INTO public.action_queue(user_id, suggested_change, created_at, updated_at)
       VALUES ('${USER}', 'server', '${PAST}', '${PAST}') RETURNING id;`,
    );
    expect(
      sql(`SELECT created_at = '${PAST}'::timestamptz FROM public.action_queue WHERE id = '${id}'`),
    ).toBe("t");
  });

  it("still refuses a direct insert for another account", () => {
    expect(() =>
      asUser(
        USER,
        `INSERT INTO public.action_queue(user_id, suggested_change) VALUES ('${OTHER}', 'not mine');`,
      ),
    ).toThrow(/row-level security/);
  });

  it("runs the stamping trigger with the caller's identity and no public execute right", () => {
    expect(
      sql(
        `SELECT p.prosecdef::text || '|' ||
                has_function_privilege('authenticated', p.oid, 'EXECUTE')::text || '|' ||
                has_function_privilege('anon', p.oid, 'EXECUTE')::text
           FROM pg_proc p WHERE p.proname = 'action_queue_stamp_server_created_at'`,
      ),
    ).toBe("false|false|false");
  });
});
