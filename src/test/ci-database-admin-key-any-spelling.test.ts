/**
 * The admin key boundary must hold for every static spelling of the secret.
 *
 * GitHub Actions expressions accept dot and bracket property access
 * (`secrets.NAME`, `secrets['NAME']`, `secrets["NAME"]`), and property names are
 * case-insensitive. ci-database-admin-key-environment-boundary.test.ts only
 * recognises the dot form, so a workflow using the bracket form would pass it.
 * This guard closes that gap without editing that locked scorer.
 * Reviewer C, #3025 review 6184945614, finding P2-2.
 *
 * Not covered: dynamic lookups such as `secrets[env.KEY_NAME]` or
 * `secrets[format(...)]`, whose key name is only known at run time. No workflow
 * uses them today (Reviewer C, #3170 review 6188071231, finding P2-2).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { load } from "js-yaml";
import { describe, expect, it } from "vitest";

type Job = { environment?: string | { name?: string } };
type Workflow = { jobs?: Record<string, Job> };

const WORKFLOWS_DIR = resolve(__dirname, "../../.github/workflows");
const ADMIN_ENVIRONMENT = "supabase-admin";

// Matched against each parsed string, not serialized JSON, so newlines and tabs
// inside a block scalar stay real whitespace that `\s*` can match.
const ADMIN_KEY_ANY_SPELLING =
  /secrets\s*(?:\.\s*SUPABASE_SERVICE_ROLE_KEY\b|\[\s*["']SUPABASE_SERVICE_ROLE_KEY["']\s*\])/i;

const stringsIn = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, v]) => [key, ...stringsIn(v)]);
  }
  return [];
};

const refersToKey = (value: unknown): boolean =>
  stringsIn(value).some((s) => ADMIN_KEY_ANY_SPELLING.test(s));

const workflows = readdirSync(WORKFLOWS_DIR)
  .filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"))
  .map((file) => ({
    file,
    wf: load(readFileSync(join(WORKFLOWS_DIR, file), "utf8")) as Workflow,
  }));

const environmentName = (job: Job): string | undefined =>
  typeof job.environment === "string" ? job.environment : job.environment?.name;

describe("CI database admin key boundary holds for every static spelling", () => {
  it("recognises the dot, bracket and lower-case spellings of the key", () => {
    const spellings = [
      "${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}",
      "${{ secrets['SUPABASE_SERVICE_ROLE_KEY'] }}",
      '${{ secrets["SUPABASE_SERVICE_ROLE_KEY"] }}',
      "${{ secrets[ 'SUPABASE_SERVICE_ROLE_KEY' ] }}",
      "${{ secrets.supabase_service_role_key }}",
      // A YAML block scalar can split an expression across lines.
      "${{ secrets[\n  'SUPABASE_SERVICE_ROLE_KEY'\n] }}",
      "${{ secrets\n  .SUPABASE_SERVICE_ROLE_KEY }}",
      '${{ secrets[\t"SUPABASE_SERVICE_ROLE_KEY"\t] }}',
    ];
    for (const value of spellings) {
      expect(refersToKey({ env: { KEY: value } }), value).toBe(true);
    }
  });

  it("does not match other secrets", () => {
    for (const value of [
      "${{ secrets.SUPABASE_URL }}",
      "${{ secrets.SUPABASE_SERVICE_ROLE_KEY_V2 }}",
      "${{ secrets['SUPABASE_ANON_KEY'] }}",
      "SUPABASE_SERVICE_ROLE_KEY",
    ]) {
      expect(refersToKey({ env: { KEY: value } }), value).toBe(false);
    }
  });

  it("binds every job naming the key, in any spelling, to the supabase-admin environment", () => {
    const jobs = workflows.flatMap(({ file, wf }) =>
      Object.entries(wf.jobs ?? {})
        .filter(([, job]) => refersToKey(job))
        .map(([id, job]) => ({ name: `${file}#${id}`, job })),
    );
    expect(jobs.map(({ name }) => name)).toEqual([
      "gamification-staging-smoke.yml#gamification-staging-smoke",
    ]);
    for (const { name, job } of jobs) {
      expect(environmentName(job), name).toBe(ADMIN_ENVIRONMENT);
    }
  });

  it("never names the key, in any spelling, outside a job", () => {
    for (const { file, wf } of workflows) {
      const outsideJobs = Object.fromEntries(Object.entries(wf).filter(([key]) => key !== "jobs"));
      expect(refersToKey(outsideJobs), file).toBe(false);
    }
  });
});
