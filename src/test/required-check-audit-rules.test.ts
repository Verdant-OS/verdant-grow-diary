/**
 * Tests for the post-merge required-status-check audit.
 *
 * The regression case is not synthetic: it replays the real check-run payload
 * from the head of PR #769, the merge that shipped a red `Full test suite
 * (shard 26/32)` onto the deploy branch behind an admin bypass.
 *
 * Safety:
 *  - Pure module. No network, no clock, no randomness.
 *  - Read-only: the audit reports, it never mutates a ruleset or a merge.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { load as loadYaml } from "js-yaml";
import {
  AUDIT_VERDICT,
  CHECK_STATUS,
  PR_RESOLUTION,
  auditRequiredChecks,
  diffPinnedAgainstRuleset,
  formatAuditReport,
  normalizeMustBeGreen,
  normalizeObservedChecks,
} from "../../scripts/lib/requiredCheckAuditRules.mjs";

const ROOT = resolve(__dirname, "../..");
const PINNED = JSON.parse(
  readFileSync(resolve(ROOT, "config/required-status-checks.json"), "utf8"),
);
const PR_769 = JSON.parse(
  readFileSync(resolve(ROOT, "src/test/fixtures/pr-769-check-runs.json"), "utf8"),
);
const AUDIT_SCRIPT = readFileSync(resolve(ROOT, "scripts/audit-required-checks.mjs"), "utf8");

const MERGED = { kind: PR_RESOLUTION.PULL_REQUEST, number: 1, headSha: "abc", mergedBy: "x" };

/** Every pinned context green, so a test can then flip exactly one thing. */
function allGreen(contexts: string[]) {
  return contexts.map((name, i) => ({
    name,
    status: "completed",
    conclusion: "success",
    id: 1000 + i,
    started_at: "2026-08-07T01:00:00Z",
    completed_at: "2026-08-07T01:30:00Z",
  }));
}

const MUST_BE_GREEN: string[] = normalizeMustBeGreen(PINNED.mustBeGreen).map(
  (e: { context: string }) => e.context,
);
const SUPPLEMENTAL_REQUIRED: string[] = (
  Array.isArray(PINNED.supplementalRequired) ? PINNED.supplementalRequired : []
).map((entry: { context: string }) => entry.context);
const EVERY_PINNED = [...PINNED.required, ...MUST_BE_GREEN, ...SUPPLEMENTAL_REQUIRED];
const SUPPLEMENTAL_ALWAYS_GREEN = allGreen(
  SUPPLEMENTAL_REQUIRED.filter((context) => context !== "Claude locked paths"),
);

describe("queued merges with supplemental PR-only checks", () => {
  const supplementalWorkflows = [
    ["test:security-db-local", "security-db-local.yml"],
    ["pgTAP irrigation (feeding + watering)", "irrigation-pgtap-rls-gate.yml"],
    ["irrigation harness typecheck (tsc --noEmit)", "irrigation-pgtap-rls-gate.yml"],
    ["Deno bridge auth + handler E2E", "sensor-ingest-webhook-edge-tests.yml"],
    ["Mocked E2E closure (15 previously unrun specs)", "mocked-e2e-unwired-closure.yml"],
    ["Timeline local-day date filter (mocked)", "mocked-e2e-unwired-closure.yml"],
  ] as const;
  const resolution = {
    kind: PR_RESOLUTION.PULL_REQUEST,
    number: 1776,
    headSha: "pr-head",
    landedSha: "landed",
    mergedAt: "2026-09-29T02:18:08Z",
  };
  const supplemental = "test:security-db-local";
  const pinned = {
    required: ["required"],
    mustBeGreen: [{ context: supplemental, alwaysRuns: false, allowPrHeadEvidence: true }],
  };
  const run = (name: string, sha: string, overrides = {}) => ({
    name,
    head_sha: sha,
    id: 1,
    status: "completed",
    conclusion: "success",
    started_at: "2026-09-29T00:35:39Z",
    completed_at: "2026-09-29T00:39:29Z",
    ...overrides,
  });
  const late = {
    id: 3,
    started_at: "2026-09-29T02:33:25Z",
    completed_at: "2026-09-29T02:37:01Z",
  };
  const audit = (checks: ReturnType<typeof run>[], overrides = {}) =>
    auditRequiredChecks({
      pinned,
      checkRuns: [run("required", "landed"), ...checks],
      prResolution: resolution,
      ...overrides,
    });

  it.each(supplementalWorkflows)(
    "permits PR-head evidence only for declared PR-only lane %s",
    (context, filename) => {
      const entry = PINNED.mustBeGreen.find(
        (item: { context: string }) => item.context === context,
      );
      expect(entry?.allowPrHeadEvidence).toBe(true);
      const workflow = loadYaml(
        readFileSync(resolve(ROOT, ".github/workflows", filename), "utf8"),
      ) as { on: Record<string, unknown>; jobs: Record<string, { name: string }> };
      expect(workflow.on).toHaveProperty("pull_request");
      expect(workflow.on).not.toHaveProperty("merge_group");
      expect(Object.values(workflow.jobs).map((job) => job.name)).toContain(context);
      expect(
        auditRequiredChecks({
          pinned: { required: ["required"], mustBeGreen: [entry] },
          checkRuns: [
            run("required", "landed"),
            run(context, "pr-head"),
            run(context, "landed", late),
          ],
          prResolution: resolution,
        }).verdict,
      ).toBe(AUDIT_VERDICT.PASS);
    },
  );

  it("does not opt the merge-group security gate into PR-head fallback", () => {
    const entry = PINNED.mustBeGreen.find(
      (item: { context: string }) => item.context === "test:security-regression",
    );
    expect(entry?.allowPrHeadEvidence).not.toBe(true);
    const workflow = loadYaml(
      readFileSync(resolve(ROOT, ".github/workflows/security-regression.yml"), "utf8"),
    ) as { on: Record<string, unknown> };
    expect(workflow.on).toHaveProperty("merge_group");
  });

  it("preserves pre-merge PR success instead of crediting the later push run", () => {
    const result = audit([run(supplemental, "pr-head"), run(supplemental, "landed", late)]);
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    const finding = result.findings.find((item) => item.context === supplemental);
    expect(finding).toMatchObject({
      status: CHECK_STATUS.PASS,
      lateForMerge: false,
      source: "check_run",
    });
    expect(result.rulesetDrift.status).toBe("BLOCKED");
  });

  it.each(["failure", "cancelled", "timed_out"])(
    "retains a pre-merge PR %s despite a later push success",
    (conclusion) => {
      const result = audit([
        run(supplemental, "pr-head", { conclusion }),
        run(supplemental, "landed", late),
      ]);
      expect(result.failingFindings).toEqual([
        expect.objectContaining({
          context: supplemental,
          status: CHECK_STATUS.FAIL,
          observed: conclusion,
        }),
      ]);
    },
  );

  it.each([
    { status: "in_progress", conclusion: null, completed_at: null },
    { started_at: "not-a-time", completed_at: "not-a-time" },
    { started_at: "", completed_at: null },
    { completed_at: "2026-09-29T02:20:00Z" },
    late,
  ])("rejects PR evidence that cannot prove completion before merge: %j", (overrides) => {
    expect(audit([run(supplemental, "pr-head", overrides)]).verdict).toBe(AUDIT_VERDICT.FAIL);
  });

  it("keeps a new PR run in flight from borrowing an older green result", () => {
    expect(
      audit([
        run(supplemental, "pr-head"),
        run(supplemental, "pr-head", { id: 2, status: "in_progress", completed_at: null }),
      ]).failingFindings[0],
    ).toMatchObject({ context: supplemental, status: CHECK_STATUS.FAIL });
  });

  it.each(["failure", "skipped", "in_progress"])(
    "uses landed %s evidence instead of a green PR result",
    (outcome) => {
      const result = audit([
        run(supplemental, "pr-head"),
        run(
          supplemental,
          "landed",
          outcome === "in_progress"
            ? { status: outcome, conclusion: null, completed_at: null }
            : { conclusion: outcome },
        ),
      ]);
      expect(result.findings.find((item) => item.context === supplemental)?.observed).toBe(outcome);
      expect(result.verdict).toBe(outcome === "skipped" ? AUDIT_VERDICT.PASS : AUDIT_VERDICT.FAIL);
    },
  );

  it("does not borrow checks from an unrelated SHA or an unidentified PR head", () => {
    expect(
      audit([run(supplemental, "old-head")]).findings.find((item) => item.context === supplemental)
        ?.status,
    ).toBe(CHECK_STATUS.MISSING);
    expect(
      audit([run(supplemental, "pr-head"), run(supplemental, "landed", late)], {
        prResolution: { ...resolution, headSha: null },
      }).verdict,
    ).toBe(AUDIT_VERDICT.FAIL);
  });

  it.each(["missing", "failure", "skipped", "in_progress"])(
    "preserves the required merge-group %s failure",
    (outcome) => {
      const requiredRun =
        outcome === "missing"
          ? []
          : [
              run(
                "required",
                "landed",
                outcome === "in_progress"
                  ? { status: outcome, conclusion: null, completed_at: null }
                  : { conclusion: outcome },
              ),
            ];
      const result = audit([], {
        pinned: {
          required: ["required"],
          mustBeGreen: [{ context: "required", allowPrHeadEvidence: true }],
        },
        checkRuns: [run("other", "landed"), run("required", "pr-head"), ...requiredRun],
      });
      expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
      expect(result.failingFindings.some((item) => item.provenance === "required")).toBe(true);
    },
  );

  it("requires literal opt-in and preserves the default landed-SHA policy", () => {
    const checks = [run(supplemental, "pr-head"), run(supplemental, "landed", late)];
    for (const eligibility of [undefined, false, "true"]) {
      expect(
        audit(checks, {
          pinned: {
            required: ["required"],
            mustBeGreen: [{ context: supplemental, allowPrHeadEvidence: eligibility }],
          },
        }).verdict,
      ).toBe(AUDIT_VERDICT.FAIL);
    }
  });

  it("keeps conflicting legacy-status failures and evaluates deterministically", () => {
    const checks = [run(supplemental, "pr-head"), run(supplemental, "landed", late)];
    const statuses = [
      {
        context: supplemental,
        sha: "pr-head",
        state: "failure",
        id: 9,
        created_at: "2026-09-29T00:35:39Z",
        updated_at: "2026-09-29T00:39:29Z",
      },
    ];
    const result = audit(checks, { commitStatuses: statuses });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(result).toEqual(audit([...checks].reverse(), { commitStatuses: statuses }));
  });
});

describe("config/required-status-checks.json", () => {
  it("pins the 35 contexts of ruleset 24445196 and targets the deploy branch", () => {
    expect(PINNED.rulesetId).toBe(24445196);
    expect(PINNED.branch).toBe("verdant-grow-diary");
    expect(PINNED.enforcement).toBe("active");
    expect(PINNED.refNameConditions).toEqual({
      include: ["refs/heads/verdant-grow-diary"],
      exclude: [],
    });
    expect(PINNED.required).toHaveLength(35);
    expect(PINNED.strictRequiredStatusChecksPolicy).toBe(false);
    // 32 sharded full-suite contexts plus three named gates.
    expect(PINNED.required.filter((c: string) => c.startsWith("Full test suite"))).toHaveLength(32);
    expect(PINNED.required).toContain("Lint, typecheck, test, build");
    expect(PINNED.required).toContain("test:legal-seo");
  });

  it("keeps mustBeGreen disjoint from required (a context has one provenance)", () => {
    const required = new Set(PINNED.required);
    for (const context of MUST_BE_GREEN) expect(required.has(context)).toBe(false);
  });

  it("lists every self-declared gate that the ruleset does not actually enforce", () => {
    // Six workflows call themselves a required gate or stop-ship check, or were
    // created by this remediation to run coverage nothing else runs; only ci.yml
    // has a job name in `required`. The other five are coverage holes, and
    // `required-check-audit.yml` can only catch a hole that is declared. The
    // closure lane is the one P2(b) added — a PR that wires 15 specs and then
    // leaves its own job ungated repeats exactly what P4 exists to close
    // (Codex, round 3 on #1221). #1702 added a second job to that lane, the
    // Timeline local-day proof, and the same rule applies to it (Copilot on #1702).
    for (const context of [
      "test:security-regression",
      "test:security-db-local",
      "pgTAP irrigation (feeding + watering)",
      "irrigation harness typecheck (tsc --noEmit)",
      "Deno bridge auth + handler E2E",
      "Mocked E2E closure (15 previously unrun specs)",
      "Timeline local-day date filter (mocked)",
    ]) {
      expect(MUST_BE_GREEN).toContain(context);
      expect(PINNED.required).not.toContain(context);
    }
  });

  it("marks the opt-in and path-filtered lanes conditional, so a legitimate skip is not a red", () => {
    const entries = normalizeMustBeGreen(PINNED.mustBeGreen);
    for (const context of [
      "test:security-db-local",
      "pgTAP irrigation (feeding + watering)",
      "irrigation harness typecheck (tsc --noEmit)",
      "Deno bridge auth + handler E2E",
      "Mocked E2E closure (15 previously unrun specs)",
      "Timeline local-day date filter (mocked)",
    ]) {
      const entry = entries.find((e: { context: string }) => e.context === context);
      expect(entry?.alwaysRuns).toBe(false);
    }
  });

  it("lists test:security-regression as a coverage hole, not a ruleset gate", () => {
    // The workflow's own header calls it "the required PR gate". It is not in
    // the ruleset, so nothing enforces it — that is the whole point of the list.
    expect(MUST_BE_GREEN).toContain("test:security-regression");
    expect(PINNED.required).not.toContain("test:security-regression");
  });

  it("marks test:security-regression alwaysRuns — it has no path filter (Codex, PR #818)", () => {
    const entry = normalizeMustBeGreen(PINNED.mustBeGreen).find(
      (e: { context: string }) => e.context === "test:security-regression",
    );
    expect(entry?.alwaysRuns).toBe(true);
  });
});

type WorkflowStep = { name?: string; run?: string; shell?: string };
type WorkflowJob = {
  name?: string;
  steps?: WorkflowStep[];
  defaults?: { run?: { shell?: string } };
};
type Workflow = { jobs?: Record<string, WorkflowJob>; defaults?: { run?: { shell?: string } } };

/** Every job, across every workflow, whose name is `context` — the job that produces it. */
function jobsProducing(context: string) {
  const dir = resolve(ROOT, ".github/workflows");
  const found: { file: string; workflow: Workflow; job: WorkflowJob }[] = [];
  for (const file of readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .sort()) {
    const workflow = loadYaml(readFileSync(resolve(dir, file), "utf8")) as Workflow;
    for (const job of Object.values(workflow?.jobs ?? {})) {
      if (job?.name === context) found.push({ file, workflow, job });
    }
  }
  return found;
}

/**
 * A `run:` step with no `shell:` executes as `bash -e {0}` — no pipefail — so in
 * `deno test … 2>&1 | tee log` the step's status is tee's, and a failing suite
 * reports success. `shell: bash` runs `bash --noprofile --norc -eo pipefail {0}`;
 * a `set -o pipefail` (or `set -eo pipefail`) before the pipe does the same. Bash's
 * `|& tee` (stdout and stderr) is the same pipe and is counted too (round 15).
 * A pipe whose left side is only `echo`/`printf` cannot hide a failure and is not
 * counted. The left side is the command just before the pipe, after the last `;`,
 * `&&`, `||` or `|`, not the start of the line: `echo starting; deno test … | tee`
 * pipes `deno test` (round 16). Every `| tee` on a line is read, so an exempt echo
 * pipeline cannot hide a later test pipeline (round 17).
 */
function pipesHidingFailure(workflow: Workflow, job: WorkflowJob): string[] {
  const shell = (step: WorkflowStep) =>
    step.shell ?? job.defaults?.run?.shell ?? workflow.defaults?.run?.shell;
  const hidden: string[] = [];
  for (const step of job.steps ?? []) {
    if (typeof step.run !== "string" || shell(step) === "bash") continue;
    const lines = step.run.replace(/\\\n/g, " ").split("\n");
    let pipefail = false;
    for (const line of lines) {
      if (/^\s*set\s+-[a-z]*o\s+pipefail\b/.test(line)) pipefail = true;
      if (pipefail) continue;
      const hides = [...line.matchAll(/(?<!\|)\|&?(?!\|)\s*tee\b/g)].some((pipe) => {
        const left =
          line
            .slice(0, pipe.index)
            .split(/&&|\|\||;|\|&?/)
            .pop() ?? "";
        return !/^\s*(?:(?:then|do|else)\s+)?(?:echo|printf)\b/.test(left);
      });
      if (hides) hidden.push(`${step.name ?? "(unnamed step)"}: ${line.trim()}`);
    }
  }
  return hidden;
}

describe("mustBeGreen lanes report the status of the command they gate", () => {
  // CodeRabbit, #1221 round 14: `Deno bridge auth + handler E2E` joined mustBeGreen
  // in this PR while its step piped `deno test` into `tee` with no pipefail, so a
  // red suite was a green check and the audit would have counted it as passing.
  it("resolves every mustBeGreen context to the job that produces it", () => {
    for (const context of MUST_BE_GREEN) {
      expect(jobsProducing(context).length, context).toBeGreaterThan(0);
    }
  });

  it("pipes no gated command into tee without pipefail", () => {
    const hidden = MUST_BE_GREEN.flatMap((context) =>
      jobsProducing(context).flatMap(({ file, workflow, job }) =>
        pipesHidingFailure(workflow, job).map((where) => `${file} › ${context} › ${where}`),
      ),
    );
    expect(hidden).toEqual([]);
  });

  it("classifies the shapes it exists to catch", () => {
    const job = (step: WorkflowStep): WorkflowJob => ({ steps: [step] });
    const run = "deno test \\\n  a_test.ts \\\n  2>&1 | tee log\n";
    expect(pipesHidingFailure({}, job({ name: "s", run }))).toHaveLength(1);
    expect(pipesHidingFailure({}, job({ name: "s", run, shell: "bash" }))).toEqual([]);
    expect(pipesHidingFailure({}, job({ name: "s", run: `set -eo pipefail\n${run}` }))).toEqual([]);
    expect(
      pipesHidingFailure({ defaults: { run: { shell: "bash" } } }, job({ name: "s", run })),
    ).toEqual([]);
    // A custom shell string is not GitHub's `bash` shortcut and gets no pipefail.
    expect(pipesHidingFailure({}, job({ name: "s", run, shell: "bash -e {0}" }))).toHaveLength(1);
    // `set -o pipefail` AFTER the pipe does not cover it.
    expect(pipesHidingFailure({}, job({ name: "s", run: `${run}set -o pipefail\n` }))).toHaveLength(
      1,
    );
    expect(pipesHidingFailure({}, job({ name: "s", run: 'echo "x" | tee -a "$F"\n' }))).toEqual([]);
    expect(pipesHidingFailure({}, job({ name: "s", run: "a || tee x\n" }))).toEqual([]);
    expect(
      pipesHidingFailure({}, job({ name: "s", run: "deno test a_test.ts |& tee log\n" })),
    ).toHaveLength(1);
    // The echo/printf exemption reads the command just before the pipe, not the start
    // of the line (CodeRabbit, #1221 round 16).
    const piped = (line: string) => pipesHidingFailure({}, job({ name: "s", run: `${line}\n` }));
    expect(piped("echo starting; deno test a_test.ts | tee log")).toHaveLength(1);
    expect(piped("echo starting && deno test a_test.ts | tee log")).toHaveLength(1);
    expect(piped('printf "x" | deno test a_test.ts | tee log')).toHaveLength(1);
    expect(piped("deno test a_test.ts; echo done | tee log")).toEqual([]);
    expect(piped("if true; then echo done | tee log; fi")).toEqual([]);
    // Every `| tee` on a line is read: an exempt echo pipeline first must not hide a test
    // pipeline after it (CodeRabbit, #1221 round 17).
    expect(piped("echo start | tee start.log; deno test a_test.ts | tee test.log")).toHaveLength(1);
    expect(piped("echo a | tee a.log; echo b | tee b.log")).toEqual([]);
  });
});

describe("normalizeMustBeGreen", () => {
  it("reads a bare string as the conservative alwaysRuns: false", () => {
    expect(normalizeMustBeGreen(["a"])).toEqual([{ context: "a", alwaysRuns: false }]);
  });

  it("honours an explicit declaration object", () => {
    expect(normalizeMustBeGreen([{ context: "a", alwaysRuns: true }])).toEqual([
      { context: "a", alwaysRuns: true },
    ]);
    expect(normalizeMustBeGreen([{ context: "b", alwaysRuns: false }])).toEqual([
      { context: "b", alwaysRuns: false },
    ]);
  });

  it("drops junk without throwing", () => {
    expect(normalizeMustBeGreen(null)).toEqual([]);
    expect(normalizeMustBeGreen([null, "", "  ", { context: "" }, {}])).toEqual([]);
  });

  it("treats a truthy-but-not-true alwaysRuns as false (no accidental opt-in)", () => {
    expect(normalizeMustBeGreen([{ context: "a", alwaysRuns: "yes" }])).toEqual([
      { context: "a", alwaysRuns: false },
    ]);
  });
});

describe("normalizeObservedChecks", () => {
  it("unions check runs and legacy commit statuses", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [{ name: "a", status: "completed", conclusion: "success", id: 1 }],
      commitStatuses: [{ context: "b", state: "success", id: 2 }],
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.PASS);
    expect(observed.get("b")?.status).toBe(CHECK_STATUS.PASS);
    expect(observed.get("b")?.source).toBe("commit_status");
  });

  it("keeps the newest observation of a re-run context, with a stable tie-break", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "a",
          status: "completed",
          conclusion: "failure",
          id: 1,
          completed_at: "2026-08-07T01:00:00Z",
        },
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 2,
          completed_at: "2026-08-07T02:00:00Z",
        },
      ],
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.PASS);

    // Identical timestamps must not resolve randomly — highest id wins.
    const tied = normalizeObservedChecks({
      checkRuns: [
        {
          name: "a",
          status: "completed",
          conclusion: "failure",
          id: 7,
          completed_at: "2026-08-07T01:00:00Z",
        },
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 9,
          completed_at: "2026-08-07T01:00:00Z",
        },
      ],
    });
    expect(tied.get("a")?.status).toBe(CHECK_STATUS.PASS);
  });

  it("treats neutral as NEUTRAL and skipped as NOT_MEASURED, not as a measured success", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        { name: "n", status: "completed", conclusion: "neutral", id: 1 },
        { name: "s", status: "completed", conclusion: "skipped", id: 2 },
      ],
    });
    expect(observed.get("n")?.status).toBe(CHECK_STATUS.NEUTRAL);
    expect(observed.get("n")?.status).not.toBe(CHECK_STATUS.PASS);
    expect(observed.get("s")?.status).toBe(CHECK_STATUS.NOT_MEASURED);
  });

  it("counts an unfinished run as failing — it merged before the check finished", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [{ name: "a", status: "in_progress", conclusion: null, id: 1 }],
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.FAIL);
    expect(observed.get("a")?.incomplete).toBe(true);
  });

  it("fails a rerun that was already in flight at the merge despite an older success", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        {
          name: "a",
          status: "in_progress",
          conclusion: null,
          id: 2,
          started_at: "2026-08-07T01:10:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:15:00Z",
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.FAIL);
    expect(observed.get("a")?.unfinishedAtMerge).toBe(true);
    expect(observed.get("a")?.lateForMerge).toBeUndefined();
  });

  it("fails a rerun that finished after the merge but started before it", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 2,
          started_at: "2026-08-07T01:10:00Z",
          completed_at: "2026-08-07T01:20:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:15:00Z",
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.FAIL);
    expect(observed.get("a")?.incomplete).toBe(false);
    expect(observed.get("a")?.unfinishedAtMerge).toBe(true);
  });

  it("fails closed when an unfinished attempt has no usable start timestamp", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        { name: "a", status: "in_progress", conclusion: null, id: 2 },
      ],
      mergedAt: "2026-08-07T01:15:00Z",
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.FAIL);
    expect(observed.get("a")?.unfinishedAtMerge).toBe(true);
  });

  it("ignores a rerun that began only after the merge", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "a",
          status: "completed",
          conclusion: "success",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        {
          name: "a",
          status: "in_progress",
          conclusion: null,
          id: 2,
          started_at: "2026-08-07T01:20:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:15:00Z",
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.PASS);
    expect(observed.get("a")?.unfinishedAtMerge).toBeUndefined();
  });

  it("survives null, undefined and nameless junk without throwing", () => {
    expect(normalizeObservedChecks().size).toBe(0);
    expect(normalizeObservedChecks({ checkRuns: null, commitStatuses: null } as never).size).toBe(
      0,
    );
    expect(
      normalizeObservedChecks({
        checkRuns: [null, { name: "" }, { name: "   " }] as never,
        commitStatuses: [null, { context: null }] as never,
      }).size,
    ).toBe(0);
  });
});

describe("auditRequiredChecks — happy path", () => {
  it("passes when every pinned context ran green on a merged PR head", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.failingFindings).toHaveLength(0);
    expect(result.counts.required).toBe(35);
  });

  it("is deterministic — identical evidence yields an identical report", () => {
    const args = { pinned: PINNED, checkRuns: allGreen(EVERY_PINNED), prResolution: MERGED };
    expect(JSON.stringify(auditRequiredChecks(args))).toBe(
      JSON.stringify(auditRequiredChecks(args)),
    );
  });

  it("orders findings stably regardless of the order checks arrive in", () => {
    const forward = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
    });
    const reversed = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED).reverse(),
      prResolution: MERGED,
    });
    expect(forward.findings.map((f) => f.context)).toEqual(reversed.findings.map((f) => f.context));
  });
});

describe("auditRequiredChecks — the failures it exists to catch", () => {
  it("fails when a required context is red (the bypass case)", () => {
    const runs = allGreen(EVERY_PINNED);
    const shard = runs.find((r) => r.name === "Full test suite (shard 26/32)")!;
    shard.conclusion = "failure";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(result.failingFindings.map((f) => f.context)).toEqual(["Full test suite (shard 26/32)"]);
    expect(result.failingFindings[0].provenance).toBe("required");
  });

  it("fails when a required context never reported at all", () => {
    const runs = allGreen(EVERY_PINNED).filter((r) => r.name !== "test:legal-seo");
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((f) => f.context === "test:legal-seo");
    expect(finding?.status).toBe(CHECK_STATUS.MISSING);
  });

  it("fails when a must-be-green context is red even though nothing gates it", () => {
    const runs = allGreen(EVERY_PINNED);
    runs.find((r) => r.name === "test:security-regression")!.conclusion = "failure";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(result.failingFindings[0].provenance).toBe("mustBeGreen");
  });

  it("fails when an alwaysRuns must-be-green context never reported (Codex, PR #818)", () => {
    // test:security-regression has no path filter. If it is renamed, disabled,
    // or fails to schedule, MISSING is the silent-gate failure its own workflow
    // header documents — not "did not apply".
    const runs = allGreen(EVERY_PINNED).filter((r) => r.name !== "test:security-regression");
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((f) => f.context === "test:security-regression");
    expect(finding?.status).toBe(CHECK_STATUS.MISSING);
    expect(finding?.provenance).toBe("mustBeGreen");
  });

  it("fails when an alwaysRuns must-be-green context was skipped", () => {
    const runs = allGreen(EVERY_PINNED);
    runs.find((r) => r.name === "test:security-regression")!.conclusion = "skipped";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((f) => f.context === "test:security-regression");
    expect(finding?.status).toBe(CHECK_STATUS.NOT_MEASURED);
  });

  it("does NOT fail when a CONDITIONAL must-be-green context did not run", () => {
    // Path-filtered and opt-in workflows legitimately do not run. Failing on
    // absent for these would fire every merge and get the job switched off.
    const pinned = { ...PINNED, mustBeGreen: [{ context: "opt-in-lane", alwaysRuns: false }] };
    const result = auditRequiredChecks({
      pinned,
      checkRuns: [...allGreen(PINNED.required), ...SUPPLEMENTAL_ALWAYS_GREEN],
      prResolution: MERGED,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    const finding = result.findings.find((f) => f.context === "opt-in-lane");
    expect(finding?.status).toBe(CHECK_STATUS.MISSING);
    expect(finding?.failing).toBe(false);
  });

  it("fails a direct push with no pull request — nothing was ever verified", () => {
    // Lovable pushes straight to the deploy branch; three commits touching the
    // file that started this work are literally titled "Changes". With no PR,
    // required checks never ran on any head, and silence must not read as pass.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: { kind: PR_RESOLUTION.NO_PULL_REQUEST },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(result.blockers.map((b) => b.code)).toContain("no_pull_request");
  });

  it("fails a merge that landed while a required check was still running", () => {
    const runs = allGreen(EVERY_PINNED);
    const shard = runs.find((r) => r.name === "Full test suite (shard 1/32)")!;
    shard.status = "in_progress";
    shard.conclusion = null as never;
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(result.failingFindings[0].reason).toContain("still");
  });

  it("fails a skipped required context — unmeasured is not proof (Codex, PR #818)", () => {
    // A skipped required check did not run. AGENTS.md is explicit that an
    // unmeasured verification is never a pass, and tolerating it here while the
    // weaker mustBeGreen list rejected it was incoherent. Measured first: zero
    // skipped required contexts across the last 20 merges, so this is free.
    const runs = allGreen(EVERY_PINNED);
    runs.find((r) => r.name === "test:legal-seo")!.conclusion = "skipped";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((f) => f.context === "test:legal-seo");
    expect(finding?.status).toBe(CHECK_STATUS.NOT_MEASURED);
    expect(finding?.reason).toContain("proves nothing");
  });

  it("fails when a red check run is contradicted by a green commit status (Codex, PR #818)", () => {
    // GitHub treats both sources as independently required. Folding them into
    // one slot let the newer green status overwrite direct evidence of failure.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [
        ...allGreen(EVERY_PINNED).filter((r) => r.name !== "test:legal-seo"),
        {
          name: "test:legal-seo",
          status: "completed",
          conclusion: "failure",
          id: 1,
          completed_at: "2026-08-07T01:00:00Z",
        },
      ],
      commitStatuses: [
        {
          context: "test:legal-seo",
          state: "success",
          id: 2,
          created_at: "2026-08-07T02:00:00Z",
          updated_at: "2026-08-07T02:00:00Z",
        },
      ],
      prResolution: MERGED,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((f) => f.context === "test:legal-seo");
    expect(finding?.status).toBe(CHECK_STATUS.FAIL);
    expect(finding?.source).toBe("check_run");
  });

  it("does not let a PR-head rerun hide a red merge-group result (Codex, PR #818)", () => {
    // Queued merge: the merge-group run on the LANDED sha failed at 01:30, a
    // same-named rerun on the PR HEAD succeeded at 01:40 — both before the
    // merge. Keying only on (source, context) let the later head success win
    // on recency and bury the red that actually gated.
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "Full test suite (shard 1/32)",
          head_sha: "landed",
          status: "completed",
          conclusion: "failure",
          id: 1,
          completed_at: "2026-08-07T01:30:00Z",
        },
        {
          name: "Full test suite (shard 1/32)",
          head_sha: "prhead",
          status: "completed",
          conclusion: "success",
          id: 2,
          completed_at: "2026-08-07T01:40:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:42:45Z",
    });
    expect(observed.get("Full test suite (shard 1/32)")?.status).toBe(CHECK_STATUS.FAIL);
    expect(observed.get("Full test suite (shard 1/32)")?.sha).toBe("landed");
  });

  it("uses green landed merge-group evidence over a stale PR-head failure", () => {
    const observed = normalizeObservedChecks({
      landedSha: "landed",
      checkRuns: [
        {
          name: "a",
          head_sha: "landed",
          status: "completed",
          conclusion: "success",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        {
          name: "a",
          head_sha: "prhead",
          status: "completed",
          conclusion: "failure",
          id: 2,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:15:00Z",
    });
    expect(observed.get("a")?.status).toBe(CHECK_STATUS.PASS);
    expect(observed.get("a")?.sha).toBe("landed");
  });

  it("does not let PR-head evidence fill a missing queued-merge context", () => {
    const result = auditRequiredChecks({
      pinned: { required: ["a", "b"], mustBeGreen: [] },
      checkRuns: [
        {
          name: "a",
          head_sha: "landed",
          status: "completed",
          conclusion: "success",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        {
          name: "a",
          head_sha: "prhead",
          status: "completed",
          conclusion: "success",
          id: 2,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
        {
          name: "b",
          head_sha: "prhead",
          status: "completed",
          conclusion: "success",
          id: 3,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:05:00Z",
        },
      ],
      prResolution: {
        kind: PR_RESOLUTION.PULL_REQUEST,
        number: 1,
        headSha: "prhead",
        landedSha: "landed",
        mergedAt: "2026-08-07T01:15:00Z",
      },
      rulesetDrift: { status: "PASS" },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(result.failingFindings.find((finding) => finding.context === "b")?.status).toBe(
      CHECK_STATUS.MISSING,
    );
  });

  it("still passes when the same context is green on both SHAs", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "x",
          head_sha: "landed",
          status: "completed",
          conclusion: "success",
          id: 1,
          completed_at: "2026-08-07T01:30:00Z",
        },
        {
          name: "x",
          head_sha: "prhead",
          status: "completed",
          conclusion: "success",
          id: 2,
          completed_at: "2026-08-07T01:40:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:42:45Z",
    });
    expect(observed.get("x")?.status).toBe(CHECK_STATUS.PASS);
  });

  it("still passes when both sources agree the context is green", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      commitStatuses: [
        {
          context: "test:legal-seo",
          state: "success",
          id: 2,
          created_at: "2026-08-07T02:00:00Z",
          updated_at: "2026-08-07T02:00:00Z",
        },
      ],
      prResolution: MERGED,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
  });
});

describe("auditRequiredChecks — PR #769 regression (real evidence)", () => {
  const AT_FINAL_STATE = {
    kind: PR_RESOLUTION.PULL_REQUEST,
    number: PR_769.pullRequest,
    headSha: PR_769.headSha,
  };
  const AT_MERGE = { ...AT_FINAL_STATE, mergedAt: PR_769.mergedAt };

  it("reading final state alone, flags the red shard and BOTH ungated security gates", () => {
    // What the audit sees with no merge timestamp: the right outcome, but it
    // credits results that only landed after the merge.
    //
    // This count was 2 until `test:security-db-local` joined `mustBeGreen`.
    // Widening that list did not change the audit's logic; it changed what the
    // audit can see. #769 shipped TWO ungated red checks, not one, and the
    // second was invisible for as long as the list omitted it. Renegotiated
    // here in the same commit as the config change, per CLAUDE.md.
    //
    // The other three contexts added alongside it produce no finding on this
    // fixture and that is correct: the two irrigation jobs are `skipped`
    // (NOT_MEASURED) and `Deno bridge auth + handler E2E` is absent (MISSING),
    // and a conditional entry fails only on FAIL.
    //
    // badge pgTAP (disposable local DB) is alwaysRuns with no path filter, so
    // its absence from this 2026-08-07 fixture is a failing MISSING finding.
    // The length moved from 3 to 4 in the same commit that added that entry
    // (Cheek, 2026-11-01, #2681 slice 1).
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: PR_769.checkRuns,
      prResolution: AT_FINAL_STATE,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const failing = result.failingFindings.map((f) => f.context);
    expect(failing).toContain("Full test suite (shard 26/32)");
    expect(failing).toContain("test:security-regression");
    expect(failing).toContain("test:security-db-local");
    expect(failing).toContain("badge pgTAP (disposable local DB)");
    // Analyze (actions) and Analyze (python) already reported success on this
    // fixture. The EcoWitt pgTAP context did not exist yet, and it is always-on,
    // so its absence is a failing MISSING finding. Claude locked paths is
    // conditional and stays out of the failing list when absent.
    expect(failing).toContain("EcoWitt custom-upload claims pgTAP (disposable local Postgres)");
    expect(failing).not.toContain("Claude locked paths");
    expect(result.failingFindings).toHaveLength(5);
  });

  it("stays quiet about conditional gates that skipped or never reported on #769", () => {
    // The guard against the obvious failure mode of widening `mustBeGreen`:
    // a path-filtered or opt-in lane that legitimately did not apply must not
    // become a false red, or the audit gets switched off within a week.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: PR_769.checkRuns,
      prResolution: AT_FINAL_STATE,
    });
    const failing = result.failingFindings.map((f) => f.context);
    expect(failing).not.toContain("pgTAP irrigation (feeding + watering)");
    expect(failing).not.toContain("irrigation harness typecheck (tsc --noEmit)");
    expect(failing).not.toContain("Deno bridge auth + handler E2E");
  });

  it("read as of the merge, shows the truth: nothing had finished (Copilot, PR #818)", () => {
    // #769 merged at 01:42:45Z. Only 3 of 89 runs had completed by then, all
    // neutral or skipped, and shard 26 did not start until 01:46:15Z. This
    // merge was not "shipped despite one red shard" — no required check had
    // finished at all, and the red was recorded minutes later.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: PR_769.checkRuns,
      prResolution: AT_MERGE,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);

    const requiredFailures = result.failingFindings.filter((f) => f.provenance === "required");
    expect(requiredFailures).toHaveLength(35);

    const shard26 = requiredFailures.find((f) => f.context === "Full test suite (shard 26/32)");
    expect(shard26?.lateForMerge).toBe(true);
    expect(shard26?.reason).toContain("had not finished when the merge landed");

    // A shard that eventually went green is still a failure — it gated nothing.
    const shard1 = requiredFailures.find((f) => f.context === "Full test suite (shard 1/32)");
    expect(shard1?.lateForMerge).toBe(true);
    expect(shard1?.observed).toBe("success");

    expect(result.counts.lateForMerge).toBeGreaterThanOrEqual(35);
  });

  it("does not let a post-merge re-run launder a pre-merge red", () => {
    const observed = normalizeObservedChecks({
      checkRuns: [
        {
          name: "Full test suite (shard 1/32)",
          status: "completed",
          conclusion: "failure",
          id: 1,
          started_at: "2026-08-07T01:00:00Z",
          completed_at: "2026-08-07T01:30:00Z",
        },
        {
          name: "Full test suite (shard 1/32)",
          status: "completed",
          conclusion: "success",
          id: 2,
          started_at: "2026-08-07T02:00:00Z",
          completed_at: "2026-08-07T02:30:00Z",
        },
      ],
      mergedAt: "2026-08-07T01:42:45Z",
    });
    // Newer, but irrelevant: the merge shipped on the red result.
    expect(observed.get("Full test suite (shard 1/32)")?.status).toBe(CHECK_STATUS.FAIL);
    expect(observed.get("Full test suite (shard 1/32)")?.observed).toBe("failure");
  });

  it("still passes a merge whose checks genuinely finished first", () => {
    // The guard must not turn every merge red. A normal merge-queue merge has
    // every required context complete before it lands.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: { ...MERGED, mergedAt: "2026-08-07T02:00:00Z" },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.counts.lateForMerge).toBe(0);
  });
});

describe("ruleset drift", () => {
  it("reports BLOCKED, never PASS, when no admin token was supplied", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
    });
    expect(result.rulesetDrift.status).toBe("BLOCKED");
    // A blocked drift axis must not itself turn the audit red.
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
  });

  it("fails the run on a VERIFIED drift, not just prints it (Copilot, PR #818)", () => {
    // A context added to the live ruleset but absent from the pin is a context
    // this audit never checks. Reporting PASS beside that is the false-green
    // the job exists to prevent.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
      rulesetDrift: {
        status: "FAIL",
        addedToRuleset: ["Full test suite (shard 33/32)"],
        removedFromRuleset: [],
      },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const blocker = result.blockers.find((b) => b.code === "ruleset_drift");
    expect(blocker?.message).toContain("Full test suite (shard 33/32)");
    expect(blocker?.message).toContain("never audited");
  });

  it("keeps a BLOCKED drift advisory — unverified is not the same as wrong", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
      rulesetDrift: { status: "BLOCKED", reason: "no token" },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.blockers).toHaveLength(0);
  });

  it("detects a context quietly dropped from the live ruleset", () => {
    const drift = diffPinnedAgainstRuleset(["a", "b"], ["a"]);
    expect(drift.status).toBe("FAIL");
    expect(drift.removedFromRuleset).toEqual(["b"]);
  });

  it("detects a context added to the ruleset but not pinned", () => {
    const drift = diffPinnedAgainstRuleset(["a"], ["a", "c"]);
    expect(drift.status).toBe("FAIL");
    expect(drift.addedToRuleset).toEqual(["c"]);
  });

  it("passes only when both sides match exactly", () => {
    expect(diffPinnedAgainstRuleset(["b", "a"], ["a", "b"]).status).toBe("PASS");
  });

  it("fails when strict_required_status_checks_policy is turned off (Codex, PR #818)", () => {
    // Context names can match exactly while `strict` flips off, which admits
    // checks proven against a stale base. Names alone would report PASS.
    const drift = diffPinnedAgainstRuleset(["a"], ["a"], { pinnedStrict: true, liveStrict: false });
    expect(drift.status).toBe("FAIL");
    expect(drift.strictPolicy).toEqual({ pinned: true, live: false, changed: true });
  });

  it("fails when ruleset enforcement or deploy-branch conditions drift", () => {
    const drift = diffPinnedAgainstRuleset(["a"], ["a"], {
      pinnedStrict: true,
      liveStrict: true,
      pinnedEnforcement: "active",
      liveEnforcement: "disabled",
      pinnedRefNameConditions: {
        include: ["refs/heads/verdant-grow-diary"],
        exclude: [],
      },
      liveRefNameConditions: {
        include: ["refs/heads/main"],
        exclude: [],
      },
    });
    expect(drift.status).toBe("FAIL");
    expect(drift.enforcement).toEqual({ pinned: "active", live: "disabled", changed: true });
    expect(drift.refNameConditions?.changed).toBe(true);
  });

  it("fails closed when a pinned enforcement or ref-name value is absent from live evidence", () => {
    const drift = diffPinnedAgainstRuleset(["a"], ["a"], {
      pinnedEnforcement: "active",
      pinnedRefNameConditions: {
        include: ["refs/heads/verdant-grow-diary"],
        exclude: [],
      },
    });
    expect(drift.status).toBe("FAIL");
    expect(drift.enforcement).toEqual({ pinned: "active", live: null, changed: true });
    expect(drift.refNameConditions).toEqual({
      pinned: { include: ["refs/heads/verdant-grow-diary"], exclude: [] },
      live: null,
      changed: true,
    });
  });

  it("passes when enforcement and ref-name conditions still match, regardless of list order", () => {
    const drift = diffPinnedAgainstRuleset(["a"], ["a"], {
      pinnedEnforcement: "active",
      liveEnforcement: "active",
      pinnedRefNameConditions: {
        include: ["refs/heads/b", "refs/heads/a"],
        exclude: ["refs/heads/legacy"],
      },
      liveRefNameConditions: {
        include: ["refs/heads/a", "refs/heads/b"],
        exclude: ["refs/heads/legacy"],
      },
    });
    expect(drift.status).toBe("PASS");
    expect(drift.enforcement?.changed).toBe(false);
    expect(drift.refNameConditions?.changed).toBe(false);
  });

  it("passes when the strict policy still matches", () => {
    const drift = diffPinnedAgainstRuleset(["a"], ["a"], { pinnedStrict: true, liveStrict: true });
    expect(drift.status).toBe("PASS");
    expect(drift.strictPolicy?.changed).toBe(false);
  });

  it("does not invent a strict-policy verdict when either side is unknown", () => {
    const drift = diffPinnedAgainstRuleset(["a"], ["a"], { pinnedStrict: true });
    expect(drift.status).toBe("PASS");
    expect(drift.strictPolicy).toBeNull();
  });

  it("treats a deleted ruleset as verified FAIL, not BLOCKED (Codex, PR #818)", () => {
    // A 404 is a verified answer, not an inability to verify: the pinned
    // ruleset does not exist, so nothing enforces the 35 contexts. BLOCKED is
    // advisory and would let an otherwise-green run report PASS beside it.
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
      rulesetDrift: {
        status: "FAIL",
        addedToRuleset: [],
        removedFromRuleset: [],
        strictPolicy: null,
        reason:
          "ruleset 20421416 does not exist (404) — the pinned required contexts are not enforced by anything",
      },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const blocker = result.blockers.find((b) => b.code === "ruleset_drift");
    expect(blocker?.message).toContain("does not exist (404)");
  });

  it("names the strict-policy change in the blocker message", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
      rulesetDrift: {
        status: "FAIL",
        addedToRuleset: [],
        removedFromRuleset: [],
        strictPolicy: { pinned: true, live: false, changed: true },
      },
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const blocker = result.blockers.find((b) => b.code === "ruleset_drift");
    expect(blocker?.message).toContain("stale base");
  });

  it("names enforcement and branch-scope drift in the blocker message", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
      rulesetDrift: {
        status: "FAIL",
        addedToRuleset: [],
        removedFromRuleset: [],
        enforcement: { pinned: "active", live: "disabled", changed: true },
        refNameConditions: {
          pinned: { include: ["refs/heads/verdant-grow-diary"], exclude: [] },
          live: { include: ["refs/heads/main"], exclude: [] },
          changed: true,
        },
      },
    });
    const blocker = result.blockers.find((b) => b.code === "ruleset_drift");
    expect(blocker?.message).toContain("ruleset enforcement is now disabled");
    expect(blocker?.message).toContain("ref_name conditions are now include [refs/heads/main]");
  });

  it("wires the landed SHA and full ruleset policy into the post-merge IO boundary", () => {
    expect(AUDIT_SCRIPT).toContain("landedSha: sha");
    expect(AUDIT_SCRIPT).toContain("pinnedEnforcement: pinned.enforcement");
    expect(AUDIT_SCRIPT).toContain("liveEnforcement: ruleset?.enforcement");
    expect(AUDIT_SCRIPT).toContain("pinnedRefNameConditions: pinned.refNameConditions");
    expect(AUDIT_SCRIPT).toContain("liveRefNameConditions: ruleset?.conditions?.ref_name");
  });
});

describe("formatAuditReport", () => {
  it("names the failing contexts and the pull request", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: PR_769.checkRuns,
      prResolution: { kind: PR_RESOLUTION.PULL_REQUEST, number: 769, headSha: PR_769.headSha },
    });
    const report = formatAuditReport(result, { sha: PR_769.mergeCommitSha, prNumber: 769 });
    expect(report).toContain("Required-check audit — FAIL");
    expect(report).toContain("Full test suite (shard 26/32)");
    expect(report).toContain("#769");
  });

  it("does not claim everything went green when something was skipped (Copilot, PR #818)", () => {
    // Only a CONDITIONAL must-be-green entry can be skipped and still pass —
    // required and alwaysRuns entries both fail on NOT_MEASURED now. That case
    // is exactly where the summary must not overclaim.
    const pinned = { ...PINNED, mustBeGreen: [{ context: "opt-in-lane", alwaysRuns: false }] };
    const result = auditRequiredChecks({
      pinned,
      checkRuns: [
        ...allGreen(PINNED.required),
        ...SUPPLEMENTAL_ALWAYS_GREEN,
        { name: "opt-in-lane", status: "completed", conclusion: "skipped", id: 9001 },
      ],
      prResolution: MERGED,
    });
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(report).not.toContain("Every pinned context ran and went green");
    expect(report).toContain("No pinned context blocked this merge");
    expect(report).toContain("1 skipped");
  });

  it("does not claim everything went green when a conditional must-be-green never reported", () => {
    const pinned = { ...PINNED, mustBeGreen: [{ context: "opt-in-lane", alwaysRuns: false }] };
    const result = auditRequiredChecks({
      pinned,
      checkRuns: [...allGreen(PINNED.required), ...SUPPLEMENTAL_ALWAYS_GREEN],
      prResolution: MERGED,
    });
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(report).toContain("2 never reported");
  });

  it("says 'went green' only when that is literally true", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
    });
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(report).toContain("Every pinned context ran and went green before this merge landed");
  });

  it("never calls a failing skipped context 'surfaced, not failed' (Codex, PR #818)", () => {
    // Since skipped became a failure for required contexts, an unconditional
    // "surfaced, not failed" heading contradicted both the verdict and the
    // failing-contexts table directly above it.
    const runs = allGreen(EVERY_PINNED);
    runs.find((r) => r.name === "test:legal-seo")!.conclusion = "skipped";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(report).toContain("| `test:legal-seo` | required | NOT_MEASURED |");
    expect(report).not.toContain("surfaced, not failed");
  });

  it("still shows the heading for a genuinely non-failing skipped context", () => {
    const pinned = { ...PINNED, mustBeGreen: [{ context: "opt-in-lane", alwaysRuns: false }] };
    const result = auditRequiredChecks({
      pinned,
      checkRuns: [
        ...allGreen(PINNED.required),
        ...SUPPLEMENTAL_ALWAYS_GREEN,
        { name: "opt-in-lane", status: "completed", conclusion: "skipped", id: 9002 },
      ],
      prResolution: MERGED,
    });
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(report).toContain("surfaced, not failed");
  });

  it("marks an unverified drift axis as unproved in the PASS summary", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: allGreen(EVERY_PINNED),
      prResolution: MERGED,
    });
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(report).toContain("Ruleset drift is BLOCKED, not PASS");
    expect(report).toContain("has not been verified");
  });

  it("calls out a missing pull request in the header, not just the blocker list", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [],
      prResolution: { kind: PR_RESOLUTION.NO_PULL_REQUEST },
    });
    const report = formatAuditReport(result, { sha: "deadbeef" });
    expect(report).toContain("none — see blockers");
    expect(report).toContain("no_pull_request");
  });
});

describe("ruleset 26731444 supplemental contexts and neutral (#3222)", () => {
  const SUPPLEMENTAL = [
    "Claude locked paths",
    "EcoWitt custom-upload claims pgTAP (disposable local Postgres)",
    "Analyze (actions)",
    "Analyze (python)",
  ] as const;

  function supplementalEntries() {
    return Array.isArray(PINNED.supplementalRequired) ? PINNED.supplementalRequired : [];
  }

  function greenWithSupplemental() {
    return allGreen(EVERY_PINNED);
  }

  it("models the four ruleset 26731444 contexts outside required", () => {
    const entries = supplementalEntries();
    expect(PINNED.supplementalRulesetId).toBe(26731444);
    expect(entries.map((entry: { context: string }) => entry.context).sort()).toEqual(
      [...SUPPLEMENTAL].sort(),
    );
    for (const context of SUPPLEMENTAL) {
      expect(PINNED.required).not.toContain(context);
      expect(MUST_BE_GREEN).not.toContain(context);
    }
    expect(PINNED.rulesetId).toBe(24445196);
    expect(PINNED.required).toHaveLength(35);
    expect(PINNED.strictRequiredStatusChecksPolicy).toBe(false);
  });

  it("marks Claude locked paths conditional and the other three always-on", () => {
    const entries = supplementalEntries();
    const claude = entries.find(
      (entry: { context: string }) => entry.context === "Claude locked paths",
    );
    expect(claude?.alwaysRuns).toBe(false);
    for (const context of SUPPLEMENTAL.filter((name) => name !== "Claude locked paths")) {
      const entry = entries.find((item: { context: string }) => item.context === context);
      expect(entry?.alwaysRuns).toBe(true);
    }
  });

  it("fails when a present supplemental context from ruleset 26731444 is red", () => {
    const runs = greenWithSupplemental();
    runs.find((run) => run.name === "Analyze (python)")!.conclusion = "failure";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((item) => item.context === "Analyze (python)");
    expect(finding?.status).toBe(CHECK_STATUS.FAIL);
    expect(finding?.provenance).toBe("supplementalRequired");
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(report).toContain("Analyze (python)");
    expect(report).toContain("supplementalRequired");
  });

  it("reports a conditional skip of Claude locked paths as not measured, not success and not a red", () => {
    const runs = greenWithSupplemental();
    runs.find((run) => run.name === "Claude locked paths")!.conclusion = "skipped";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    const finding = result.findings.find((item) => item.context === "Claude locked paths");
    expect(finding?.status).toBe(CHECK_STATUS.NOT_MEASURED);
    expect(finding?.failing).toBe(false);
    expect(result.failingFindings.map((item) => item.context)).not.toContain("Claude locked paths");
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(report).toContain("Claude locked paths");
    expect(report).toContain("NOT_MEASURED");
    expect(report).not.toContain("Every pinned context ran and went green");
  });

  it("fails when an always-on supplemental context is missing", () => {
    const runs = greenWithSupplemental().filter((run) => run.name !== "Analyze (actions)");
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((item) => item.context === "Analyze (actions)");
    expect(finding?.status).toBe(CHECK_STATUS.MISSING);
  });

  it("fails when an always-on supplemental context was skipped", () => {
    const runs = greenWithSupplemental();
    runs.find(
      (run) => run.name === "EcoWitt custom-upload claims pgTAP (disposable local Postgres)",
    )!.conclusion = "skipped";
    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find(
      (item) => item.context === "EcoWitt custom-upload claims pgTAP (disposable local Postgres)",
    );
    expect(finding?.status).toBe(CHECK_STATUS.NOT_MEASURED);
  });

  it("passes when every supplemental context that must run is green", () => {
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: greenWithSupplemental(),
      prResolution: MERGED,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.counts.supplementalRequired).toBe(4);
    for (const context of SUPPLEMENTAL) {
      const finding = result.findings.find((item) => item.context === context);
      expect(finding?.status).toBe(CHECK_STATUS.PASS);
    }
  });

  it("does not treat a neutral required check as a measured success or as a false red", () => {
    const runs = greenWithSupplemental();
    runs.find((run) => run.name === "test:legal-seo")!.conclusion = "neutral";
    const observed = normalizeObservedChecks({ checkRuns: runs });
    expect(observed.get("test:legal-seo")?.status).not.toBe(CHECK_STATUS.PASS);
    expect(observed.get("test:legal-seo")?.observed).toBe("neutral");

    const result = auditRequiredChecks({ pinned: PINNED, checkRuns: runs, prResolution: MERGED });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.failingFindings).toHaveLength(0);
    const finding = result.findings.find((item) => item.context === "test:legal-seo");
    expect(finding?.status).not.toBe(CHECK_STATUS.PASS);
    expect(finding?.failing).toBe(false);

    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(report).toContain("test:legal-seo");
    expect(report).toMatch(/neutral/i);
    expect(report).not.toContain("Every pinned context ran and went green");
  });

  it("keeps a neutral check run when a newer successful commit status shares the context", () => {
    const runs = greenWithSupplemental().map((run) =>
      run.name === "test:legal-seo"
        ? { ...run, conclusion: "neutral", completed_at: "2026-08-07T01:30:00Z" }
        : run,
    );
    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: runs,
      commitStatuses: [
        {
          context: "test:legal-seo",
          sha: "abc",
          state: "success",
          id: 9,
          created_at: "2026-08-07T01:40:00Z",
          updated_at: "2026-08-07T01:45:00Z",
        },
      ],
      prResolution: MERGED,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.failingFindings).toHaveLength(0);
    const finding = result.findings.find((item) => item.context === "test:legal-seo");
    expect(finding?.status).toBe(CHECK_STATUS.NEUTRAL);
    expect(finding?.status).not.toBe(CHECK_STATUS.PASS);
    const report = formatAuditReport(result, { sha: "abc", prNumber: 1 });
    expect(report).toMatch(/neutral/i);
    expect(report).not.toContain("Every pinned context ran and went green");
  });

  it("fails a queued claude-slice merge when the PR-head Claude locked paths guard failed", () => {
    const resolution = {
      kind: PR_RESOLUTION.PULL_REQUEST,
      number: 3222,
      headSha: "pr-head",
      landedSha: "landed",
      mergedAt: "2026-09-29T02:18:08Z",
    };
    const shaRuns = (sha: string, claude: string, idBase: number) =>
      allGreen(EVERY_PINNED).map((run, index) => ({
        ...run,
        head_sha: sha,
        id: idBase + index,
        conclusion: run.name === "Claude locked paths" ? claude : "success",
        started_at: "2026-09-29T00:35:39Z",
        completed_at: "2026-09-29T01:00:00Z",
      }));

    const skippedLanded = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [...shaRuns("pr-head", "failure", 1000), ...shaRuns("landed", "skipped", 2000)],
      prResolution: resolution,
    });
    expect(skippedLanded.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(
      skippedLanded.failingFindings.find((item) => item.context === "Claude locked paths")?.status,
    ).toBe(CHECK_STATUS.FAIL);

    const absentLanded = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [
        ...shaRuns("pr-head", "failure", 3000),
        ...shaRuns("landed", "skipped", 4000).filter((run) => run.name !== "Claude locked paths"),
      ],
      prResolution: resolution,
    });
    expect(absentLanded.verdict).toBe(AUDIT_VERDICT.FAIL);
    expect(
      absentLanded.failingFindings.find((item) => item.context === "Claude locked paths")?.status,
    ).toBe(CHECK_STATUS.FAIL);

    const landedRan = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [...shaRuns("pr-head", "failure", 5000), ...shaRuns("landed", "success", 6000)],
      prResolution: resolution,
    });
    expect(landedRan.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(landedRan.findings.find((item) => item.context === "Claude locked paths")?.status).toBe(
      CHECK_STATUS.PASS,
    );
  });

  it("fails when a landed Claude locked paths skip was still unfinished at merge", () => {
    const resolution = {
      kind: PR_RESOLUTION.PULL_REQUEST,
      number: 3222,
      headSha: "pr-head",
      landedSha: "landed",
      mergedAt: "2026-09-29T02:18:08Z",
    };
    const shaRuns = (sha: string, idBase: number, claude: Record<string, string>) =>
      allGreen(EVERY_PINNED).map((run, index) => ({
        ...run,
        head_sha: sha,
        id: idBase + index,
        conclusion: run.name === "Claude locked paths" ? claude.conclusion : "success",
        started_at: run.name === "Claude locked paths" ? claude.started_at : "2026-09-29T00:35:39Z",
        completed_at:
          run.name === "Claude locked paths" ? claude.completed_at : "2026-09-29T01:00:00Z",
      }));

    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [
        ...shaRuns("pr-head", 7000, {
          conclusion: "success",
          started_at: "2026-09-29T00:35:39Z",
          completed_at: "2026-09-29T01:00:00Z",
        }),
        ...shaRuns("landed", 8000, {
          conclusion: "skipped",
          started_at: "2026-09-29T02:00:00Z",
          completed_at: "2026-09-29T02:30:00Z",
        }),
      ],
      prResolution: resolution,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
    const finding = result.failingFindings.find((item) => item.context === "Claude locked paths");
    expect(finding?.status).toBe(CHECK_STATUS.FAIL);
  });

  it.each(["failure", "success"] as const)(
    "fails when the only PR-head Claude locked paths guard starts after merge: %s",
    (conclusion) => {
      const resolution = {
        kind: PR_RESOLUTION.PULL_REQUEST,
        number: 3222,
        headSha: "pr-head",
        landedSha: "landed",
        mergedAt: "2026-09-29T02:18:08Z",
      };
      const shaRuns = (sha: string, idBase: number, claude: Record<string, string>) =>
        allGreen(EVERY_PINNED).map((run, index) => ({
          ...run,
          head_sha: sha,
          id: idBase + index,
          conclusion: run.name === "Claude locked paths" ? claude.conclusion : "success",
          started_at:
            run.name === "Claude locked paths" ? claude.started_at : "2026-09-29T00:35:39Z",
          completed_at:
            run.name === "Claude locked paths" ? claude.completed_at : "2026-09-29T01:00:00Z",
        }));

      const result = auditRequiredChecks({
        pinned: PINNED,
        checkRuns: [
          ...shaRuns("pr-head", 9000, {
            conclusion,
            started_at: "2026-09-29T02:33:25Z",
            completed_at: "2026-09-29T02:37:01Z",
          }).filter((run) => run.name === "Claude locked paths"),
          ...shaRuns("landed", 10000, {
            conclusion: "skipped",
            started_at: "2026-09-29T00:35:39Z",
            completed_at: "2026-09-29T01:00:00Z",
          }),
        ],
        prResolution: resolution,
      });
      expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
      const finding = result.failingFindings.find((item) => item.context === "Claude locked paths");
      expect(finding?.status).toBe(CHECK_STATUS.FAIL);
      expect(finding?.lateForMerge).toBe(true);
      expect(finding?.observed).toBe(conclusion);
    },
  );

  it.each(["skipped", "absent"] as const)(
    "fails when a landed commit status success hides a failed PR-head Claude locked paths check run: %s",
    (landedCheckRun) => {
      const resolution = {
        kind: PR_RESOLUTION.PULL_REQUEST,
        number: 3222,
        headSha: "pr-head",
        landedSha: "landed",
        mergedAt: "2026-09-29T02:18:08Z",
      };
      const shaRuns = (sha: string, idBase: number, claude: string) =>
        allGreen(EVERY_PINNED).map((run, index) => ({
          ...run,
          head_sha: sha,
          id: idBase + index,
          conclusion: run.name === "Claude locked paths" ? claude : "success",
          started_at: "2026-09-29T00:35:39Z",
          completed_at: "2026-09-29T01:00:00Z",
        }));

      const landedRuns = shaRuns("landed", 12000, "skipped");
      const result = auditRequiredChecks({
        pinned: PINNED,
        checkRuns: [
          ...shaRuns("pr-head", 11000, "failure"),
          ...(landedCheckRun === "absent"
            ? landedRuns.filter((run) => run.name !== "Claude locked paths")
            : landedRuns),
        ],
        commitStatuses: [
          {
            context: "Claude locked paths",
            sha: "landed",
            state: "success",
            id: 13000,
            created_at: "2026-09-29T00:40:00Z",
            updated_at: "2026-09-29T01:00:00Z",
          },
        ],
        prResolution: resolution,
      });
      expect(result.verdict).toBe(AUDIT_VERDICT.FAIL);
      const finding = result.failingFindings.find((item) => item.context === "Claude locked paths");
      expect(finding?.status).toBe(CHECK_STATUS.FAIL);
      expect(finding?.source).toBe("check_run");
    },
  );

  it("keeps a landed Claude locked paths check run that actually ran authoritative beside a commit status", () => {
    const resolution = {
      kind: PR_RESOLUTION.PULL_REQUEST,
      number: 3222,
      headSha: "pr-head",
      landedSha: "landed",
      mergedAt: "2026-09-29T02:18:08Z",
    };
    const shaRuns = (sha: string, idBase: number, claude: string) =>
      allGreen(EVERY_PINNED).map((run, index) => ({
        ...run,
        head_sha: sha,
        id: idBase + index,
        conclusion: run.name === "Claude locked paths" ? claude : "success",
        started_at: "2026-09-29T00:35:39Z",
        completed_at: "2026-09-29T01:00:00Z",
      }));

    const result = auditRequiredChecks({
      pinned: PINNED,
      checkRuns: [...shaRuns("pr-head", 14000, "failure"), ...shaRuns("landed", 15000, "success")],
      commitStatuses: [
        {
          context: "Claude locked paths",
          sha: "landed",
          state: "success",
          id: 16000,
          created_at: "2026-09-29T00:40:00Z",
          updated_at: "2026-09-29T01:00:00Z",
        },
      ],
      prResolution: resolution,
    });
    expect(result.verdict).toBe(AUDIT_VERDICT.PASS);
    expect(result.findings.find((item) => item.context === "Claude locked paths")?.status).toBe(
      CHECK_STATUS.PASS,
    );
  });
});
