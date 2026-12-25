/** Executes the selected security migration on disposable PostgreSQL, never Cloud. */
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
      "55439",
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
function migration() {
  for (const folder of ["drizzle/migrations", "supabase/migrations"]) {
    let files: string[];
    try {
      files = readdirSync(folder);
    } catch {
      continue;
    }
    for (const file of files.filter((f) => f.endsWith(".sql"))) {
      const text = readFileSync(join(folder, file), "utf8");
      if (text.includes("-- Only lov_finding_39ce478e5701dd07 and lov_finding_5e2260304726ef1e."))
        return text;
    }
  }
  throw new Error("Selected verification migration is missing");
}
const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const c = "00000000-0000-4000-8000-000000000003";
const sent = "2026-12-24T00:00:00Z";
const confirmed = "2026-12-24T00:01:00Z";
function googleIdentity(id: string, email: string, verified: unknown = true, provider = "google") {
  const data = JSON.stringify({ email, email_verified: verified }).replaceAll("'", "''");
  sql(`INSERT INTO auth.identities VALUES ('${id}','${provider}','${data}'::jsonb);`);
}
function correction() {
  if (process.env.VERIFICATION_CORRECTION_SQL)
    return readFileSync(process.env.VERIFICATION_CORRECTION_SQL, "utf8");
  const files = readdirSync("drizzle/migrations").filter((file) => file.endsWith(".sql"));
  for (const file of files) {
    const text = readFileSync(join("drizzle/migrations", file), "utf8");
    if (text.includes("-- Corrective Google proof for the two selected verification findings."))
      return text;
  }
  return ""; // Baseline execution must exercise the existing gate, not fail at import.
}
function user(id: string, email: string, proof: boolean) {
  sql(
    `INSERT INTO auth.users(id,email,email_confirmed_at,confirmation_sent_at) VALUES ('${id}', '${email}', '${confirmed}', ${proof ? `'${sent}'` : "NULL"});`,
  );
}
function convert(verified = true) {
  return JSON.parse(
    sql(
      `SET ROLE service_role; SELECT public.convert_referral('${a}','${b}','CODE','live',${verified});`,
    ),
  );
}
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "email-security-"));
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
    `-k ${dir} -p 55439 -h ''`,
    "-w",
    "start",
  ]);
  started = true;
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,confirmation_sent_at timestamptz,last_sign_in_at timestamptz);
    CREATE TABLE auth.identities(user_id uuid,provider text,identity_data jsonb);
    CREATE TYPE public.app_role AS ENUM ('staff','operator','customer');
    CREATE TABLE public.user_roles(user_id uuid,role public.app_role, UNIQUE(user_id,role));
    CREATE TABLE public.referrals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),referrer_user_id uuid,referee_user_id uuid UNIQUE,code text,status text,environment text,referrer_credits int DEFAULT 0,referee_credits int DEFAULT 0,converted_at timestamptz,meta jsonb DEFAULT '{}');
    CREATE TABLE public.ai_credit_grants(user_id uuid,credits int,grant_key text UNIQUE);
    CREATE FUNCTION public.convert_referral(uuid,uuid,text,text,boolean) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
    CREATE FUNCTION public.grant_lovable_credits(uuid,integer,text,text,text) RETURNS void LANGUAGE sql AS $$ INSERT INTO public.ai_credit_grants VALUES ($1,$2,$4) ON CONFLICT DO NOTHING $$;
  `);
  sql(
    readFileSync(
      "supabase/migrations/20260709015647_065119c0-6151-4d81-90b7-9ae48fac6d02.sql",
      "utf8",
    ),
  );
  sql(
    readFileSync(
      "supabase/migrations/20260709015758_d49efeac-492c-4f7b-9746-3638f44fa287.sql",
      "utf8",
    ),
  );
  sql(readFileSync("supabase/migrations/20261003020000_referral_referrer_monthly_cap.sql", "utf8"));
  // Existing automatic grant must be removed, operator and unrelated staff retained.
  user(a, "matt@verdantgrowdiary.com", false);
  sql(`INSERT INTO public.user_roles VALUES ('${a}','operator'),('${b}','staff');`);
  sql(migration());
  preservedRoles = sql("SELECT role FROM public.user_roles ORDER BY role::text;");
  user(c, "cheekhimself@gmail.com", false);
  googleIdentity(c, "cheekhimself@gmail.com");
  sql(`INSERT INTO public.referrals(referrer_user_id,referee_user_id,code,status,environment,referrer_credits,referee_credits) VALUES ('${a}','${b}','SETTLED','converted','live',10,10);
    INSERT INTO public.ai_credit_grants VALUES ('${a}',10,'settled-referrer'),('${b}',10,'settled-referee');`);
  const settledBefore =
    sql("SELECT row_to_json(r)::text FROM public.referrals r;") +
    sql("SELECT row_to_json(g)::text FROM public.ai_credit_grants g ORDER BY grant_key;");
  sql(correction());
  restoredGoogleStaff = sql(
    `SELECT count(*) FROM public.user_roles WHERE user_id='${c}' AND role='staff';`,
  );
  settledPreserved =
    settledBefore ===
    sql("SELECT row_to_json(r)::text FROM public.referrals r;") +
      sql("SELECT row_to_json(g)::text FROM public.ai_credit_grants g ORDER BY grant_key;");
}, 60000);
afterAll(() => {
  if (started) run("pg_ctl", ["-D", join(dir, "data"), "-m", "immediate", "-w", "stop"]);
  if (dir) rmSync(dir, { recursive: true, force: true });
});
let preservedRoles = "";
let restoredGoogleStaff = "";
let settledPreserved = false;
beforeEach(() => {
  sql(
    "TRUNCATE auth.identities,auth.users,public.user_roles,public.referrals,public.ai_credit_grants;",
  );
});
describe("genuine confirmation for staff and referral rewards", () => {
  it("removes existing unproven automatic staff without removing operator or unrelated staff", () => {
    expect(preservedRoles).toBe("operator\nstaff");
  });
  it("does not grant staff from auto-confirm alone", () => {
    user(a, "matt@verdantgrowdiary.com", false);
    expect(sql("SELECT count(*) FROM public.user_roles;")).toBe("0");
  });
  it("grants allowlisted staff after a real confirmation", () => {
    user(a, "matt@verdantgrowdiary.com", true);
    expect(sql("SELECT role FROM public.user_roles;")).toBe("staff");
  });
  it("allows an existing auto-confirmed account to complete confirmation without duplicate grants", () => {
    user(a, "matt@verdantgrowdiary.com", false);
    sql(
      `UPDATE auth.users SET confirmation_sent_at='${sent}' WHERE id='${a}'; UPDATE auth.users SET email_confirmed_at='${confirmed}' WHERE id='${a}';`,
    );
    expect(sql("SELECT count(*) FROM public.user_roles;")).toBe("1");
  });
  it("rejects missing and reversed confirmation timestamps", () => {
    expect(
      sql(
        `SELECT public.email_confirmation_has_receipt(NULL,'${sent}'),public.email_confirmation_has_receipt('${sent}','${confirmed}');`,
      ),
    ).toBe("f|f");
  });
  it("does not grant staff to a verified non-allowlisted address", () => {
    user(a, "someone@example.com", true);
    expect(sql("SELECT count(*) FROM public.user_roles;")).toBe("0");
  });
  it("keeps referral pending when caller claims verification without referee proof", () => {
    user(a, "referrer@example.com", true);
    user(b, "referee@example.com", false);
    expect(convert().status).toBe("pending");
    expect(sql("SELECT count(*) FROM public.ai_credit_grants;")).toBe("0");
  });
  it("keeps referral pending without referrer proof", () => {
    user(a, "referrer@example.com", false);
    user(b, "referee@example.com", true);
    expect(convert().status).toBe("pending");
    expect(sql("SELECT count(*) FROM public.ai_credit_grants;")).toBe("0");
  });
  it("preserves caller rejection even when both accounts have proof", () => {
    user(a, "referrer@example.com", true);
    user(b, "referee@example.com", true);
    expect(convert(false).status).toBe("pending");
    expect(sql("SELECT count(*) FROM public.ai_credit_grants;")).toBe("0");
  });
  it("rewards verified accounts once and preserves idempotency", () => {
    user(a, "referrer@example.com", true);
    user(b, "referee@example.com", true);
    expect(convert().reason).toBe("converted");
    expect(convert().reason).toBe("idempotent");
    expect(sql("SELECT credits FROM public.ai_credit_grants ORDER BY user_id;")).toBe("10\n10");
  });
  it("does not expose confirmation helper or conversion to signed-in clients", () => {
    expect(
      sql(
        "SELECT has_function_privilege('authenticated','public.email_confirmation_has_receipt(timestamptz,timestamptz)','EXECUTE'),has_function_privilege('anon','public.convert_referral(uuid,uuid,text,text,boolean)','EXECUTE');",
      ),
    ).toBe("f|f");
  });
});

describe("verified Google accounts retain staff and referral eligibility", () => {
  it("restores an existing eligible Google staff account", () => {
    expect(restoredGoogleStaff).toBe("1");
  });
  it("leaves settled referral records and credit grants unchanged", () => {
    expect(settledPreserved).toBe(true);
  });
  it("keeps the trusted identity helper inaccessible to ordinary clients", () => {
    expect(
      sql(
        "SELECT has_function_privilege('anon','public.email_confirmation_has_trusted_identity(uuid,text,timestamptz,timestamptz)','EXECUTE'),has_function_privilege('authenticated','public.email_confirmation_has_trusted_identity(uuid,text,timestamptz,timestamptz)','EXECUTE');",
      ),
    ).toBe("f|f");
  });
  it("rewards a verified Google referee without an email confirmation send", () => {
    user(a, "referrer@example.com", true);
    user(b, "google@example.com", false);
    googleIdentity(b, "google@example.com");
    expect(convert().reason).toBe("converted");
    expect(convert().reason).toBe("idempotent");
    expect(sql("SELECT credits FROM public.ai_credit_grants ORDER BY user_id;")).toBe("10\n10");
  });
  it("rewards a verified Google referrer", () => {
    user(a, "google@example.com", false);
    user(b, "referee@example.com", true);
    googleIdentity(a, "google@example.com");
    expect(convert().reason).toBe("converted");
  });
  it("retries a pending referral after a trusted Google identity is linked", () => {
    user(a, "referrer@example.com", true);
    user(b, "google@example.com", false);
    expect(convert().status).toBe("pending");
    googleIdentity(b, "google@example.com");
    expect(convert().reason).toBe("converted");
    expect(sql("SELECT count(*) FROM public.ai_credit_grants;")).toBe("2");
  });
  it("grants staff on sign-in once the allowlisted Google identity exists", () => {
    user(a, "matt@verdantgrowdiary.com", false);
    googleIdentity(a, "matt@verdantgrowdiary.com");
    sql(`UPDATE auth.users SET last_sign_in_at='${confirmed}' WHERE id='${a}';`);
    expect(sql("SELECT role FROM public.user_roles;")).toBe("staff");
    sql(`UPDATE auth.users SET last_sign_in_at='${confirmed}' WHERE id='${a}';`);
    expect(sql("SELECT count(*) FROM public.user_roles;")).toBe("1");
  });
  it("does not trust an email-provider identity claiming verification", () => {
    user(a, "referrer@example.com", true);
    user(b, "referee@example.com", false);
    googleIdentity(b, "referee@example.com", true, "email");
    expect(convert().status).toBe("pending");
    expect(sql("SELECT count(*) FROM public.ai_credit_grants;")).toBe("0");
  });
  it("does not accept a Google identity for a different mailbox", () => {
    user(a, "referrer@example.com", true);
    user(b, "claimed@example.com", false);
    googleIdentity(b, "actual@example.com");
    expect(convert().status).toBe("pending");
  });
  it.each([false, null, "not-a-boolean", 1])(
    "fails closed for invalid Google verification %s",
    (verified) => {
      user(a, "referrer@example.com", true);
      user(b, "google@example.com", false);
      googleIdentity(b, "google@example.com", verified);
      expect(convert().status).toBe("pending");
    },
  );
  it("does not use another account's verified Google identity", () => {
    user(a, "same@example.com", true);
    user(b, "same@example.com", false);
    googleIdentity(a, "same@example.com");
    expect(convert().status).toBe("pending");
  });
  it("does not grant non-allowlisted Google accounts staff", () => {
    user(a, "other@example.com", false);
    googleIdentity(a, "other@example.com");
    sql(`UPDATE auth.users SET last_sign_in_at='${confirmed}' WHERE id='${a}';`);
    expect(sql("SELECT count(*) FROM public.user_roles;")).toBe("0");
  });
});
