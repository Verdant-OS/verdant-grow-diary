/** Executes the selected role-disclosure migration on disposable PostgreSQL, never Cloud. */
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

const USER = "00000000-0000-4000-8000-000000000011";
const OTHER = "00000000-0000-4000-8000-000000000012";
const OPERATOR = "00000000-0000-4000-8000-000000000013";
const MARKER = "-- Only lov_finding_20b7b9596bc5cc0a and lov_finding_2ec1a3a60c83703f.";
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
      "55441",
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
  return ""; // Baseline execution exercises the vulnerable function without failing at import.
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "role-disclosure-"));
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
    `-k ${dir} -p 55441 -h ''`,
    "-w",
    "start",
  ]);
  started = true;
  sql(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
    GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
    CREATE TYPE public.app_role AS ENUM ('operator', 'customer', 'staff');
    CREATE TABLE public.user_roles(user_id uuid NOT NULL, role public.app_role NOT NULL, UNIQUE(user_id, role));
    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.user_roles TO authenticated;
    GRANT ALL ON public.user_roles TO service_role;
    CREATE TABLE public.diary_entries(id uuid PRIMARY KEY, user_id uuid NOT NULL);
    ALTER TABLE public.diary_entries ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.diary_entries TO authenticated;
    CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
    RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $function$
      SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND role = _role
      );
    $function$;
    REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
    CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT TO authenticated
      USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'operator'));
    CREATE POLICY "Operators manage roles" ON public.user_roles FOR ALL TO authenticated
      USING (public.has_role(auth.uid(), 'operator'))
      WITH CHECK (public.has_role(auth.uid(), 'operator'));
    CREATE POLICY "Users view own entries" ON public.diary_entries FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
    CREATE POLICY "Operators view all entries" ON public.diary_entries FOR SELECT TO authenticated
      USING (public.has_role(auth.uid(), 'operator'));
  `);
  sql(selectedMigration());
}, 60000);

beforeEach(() => {
  sql(`
    TRUNCATE public.user_roles, public.diary_entries;
    INSERT INTO public.user_roles VALUES
      ('${USER}', 'customer'),
      ('${OTHER}', 'staff'),
      ('${OPERATOR}', 'operator');
    INSERT INTO public.diary_entries VALUES
      ('00000000-0000-4000-8000-000000000021', '${USER}'),
      ('00000000-0000-4000-8000-000000000022', '${OTHER}'),
      ('00000000-0000-4000-8000-000000000023', '${OPERATOR}');
  `);
});

afterAll(() => {
  if (started) run("pg_ctl", ["-D", join(dir, "data"), "-m", "immediate", "-w", "stop"]);
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("role disclosure protection", () => {
  it("allows a signed-in user to check their own roles", () => {
    expect(
      asUser(
        USER,
        `SELECT public.has_role('${USER}', 'customer'), public.has_role('${USER}', 'operator');`,
      ),
    ).toBe("t|f");
  });

  it("does not reveal another account's staff role", () => {
    expect(asUser(USER, `SELECT public.has_role('${OTHER}', 'staff');`)).toBe("f");
  });

  it("does not reveal another account's operator role", () => {
    expect(asUser(USER, `SELECT public.has_role('${OPERATOR}', 'operator');`)).toBe("f");
  });

  it("fails closed without an authenticated identity", () => {
    expect(asUser("", `SELECT public.has_role('${USER}', 'customer');`)).toBe("f");
  });

  it("does not give staff accounts cross-account role access", () => {
    expect(asUser(OTHER, `SELECT public.has_role('${OPERATOR}', 'operator');`)).toBe("f");
  });

  it("fails closed for null target accounts and roles", () => {
    expect(
      asUser(USER, "SELECT public.has_role(NULL, 'customer'), public.has_role(auth.uid(), NULL);"),
    ).toBe("f|f");
  });

  it("preserves operator checks for another account", () => {
    expect(asUser(OPERATOR, `SELECT public.has_role('${OTHER}', 'staff');`)).toBe("t");
  });

  it("preserves trusted service-role checks", () => {
    expect(sql(`SET ROLE service_role; SELECT public.has_role('${OTHER}', 'staff');`)).toBe("t");
  });

  it("keeps ordinary users limited to their own role rows", () => {
    expect(asUser(USER, "SELECT user_id || ':' || role FROM public.user_roles;")).toBe(
      `${USER}:customer`,
    );
  });

  it("preserves operator access to role rows", () => {
    expect(asUser(OPERATOR, "SELECT count(*) FROM public.user_roles;")).toBe("3");
  });

  it("preserves owner and operator diary policies", () => {
    expect(asUser(USER, "SELECT count(*) FROM public.diary_entries;")).toBe("1");
    expect(asUser(OPERATOR, "SELECT count(*) FROM public.diary_entries;")).toBe("3");
  });

  it("keeps execution restricted to authenticated and service-role callers", () => {
    expect(
      sql(`SELECT
        has_function_privilege('authenticated', 'public.has_role(uuid,public.app_role)', 'EXECUTE'),
        has_function_privilege('service_role', 'public.has_role(uuid,public.app_role)', 'EXECUTE'),
        has_function_privilege('anon', 'public.has_role(uuid,public.app_role)', 'EXECUTE'),
        has_function_privilege('public', 'public.has_role(uuid,public.app_role)', 'EXECUTE');`),
    ).toBe("t|t|f|f");
  });
});
