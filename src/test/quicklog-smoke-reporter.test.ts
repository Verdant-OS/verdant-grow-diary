import { describe, it, expect } from "vitest";
import {
  QuickLogStaleSnapshotSmokeSteps,
  SmokeChecklistReporter,
  type StaleSnapshotSmokeProbe,
} from "../../e2e/lib/smokeChecklistReporter";

function outcomesFor(report: SmokeChecklistReporter, step: number) {
  return report.getSteps().filter((entry) => entry.step === step);
}

function staleSteps(report: SmokeChecklistReporter) {
  return report.getSteps().filter((entry) => entry.step >= 9 && entry.step <= 11);
}

function absentFixtureProbe(): StaleSnapshotSmokeProbe {
  return {
    staleHelperCount: async () => 0,
    assertHelperShowsCapturedTimestamp: async () => {
      throw new Error("absent fixture must not run the stale-helper assertion");
    },
    snapshotJumpCount: async () => 0,
    activateSnapshotJump: async () => {
      throw new Error("absent fixture must not activate the snapshot jump");
    },
    assertAttachSectionFocused: async () => {
      throw new Error("absent fixture must not run the attach-section assertion");
    },
  };
}

function presentFixtureProbe(overrides: Partial<StaleSnapshotSmokeProbe> = {}): {
  probe: StaleSnapshotSmokeProbe;
  calls: string[];
} {
  const calls: string[] = [];
  const probe: StaleSnapshotSmokeProbe = {
    staleHelperCount: async () => 1,
    assertHelperShowsCapturedTimestamp: async () => {
      calls.push("helper");
    },
    snapshotJumpCount: async () => 1,
    activateSnapshotJump: async () => {
      calls.push("jump");
    },
    assertAttachSectionFocused: async () => {
      calls.push("focus");
    },
    ...overrides,
  };
  return { probe, calls };
}

describe("SmokeChecklistReporter", () => {
  it("records pass/fail/skip and totals", async () => {
    const r = new SmokeChecklistReporter();
    await r.run(1, "first", async () => "ok");
    r.skip(2, "second", "not applicable");
    await expect(
      r.run(3, "third", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow(/Smoke step 3 failed/);
    const j = r.toJSON();
    expect(j).toMatchObject({ total: 3, passed: 1, failed: 1, skipped: 1 });
    expect(r.firstFailure()?.step).toBe(3);
    expect(r.toText()).toContain("✓ [1] first");
    expect(r.toText()).toContain("✗ [3] third");
    expect(r.toText()).toContain("· [2] second");
  });

  it("records exactly one outcome per step", async () => {
    const r = new SmokeChecklistReporter();
    r.skip(9, "Stale helper not present for this fixture", "no stale snapshot");
    await expect(
      r.run(9, "Stale snapshot helper shows captured timestamp", async () => {
        return "skipped (no stale snapshot)";
      }),
    ).rejects.toThrow(/already recorded/);
    expect(outcomesFor(r, 9)).toHaveLength(1);
    expect(outcomesFor(r, 9)[0]?.status).toBe("skipped");
  });
});

describe("Quick Log smoke steps 9-11 stale fixture outcomes", () => {
  it("records three skips and zero passes when the stale fixture is absent", async () => {
    const report = new SmokeChecklistReporter();
    await QuickLogStaleSnapshotSmokeSteps.record(report, absentFixtureProbe());
    const steps = staleSteps(report);
    expect(steps.map((entry) => entry.step)).toEqual([9, 10, 11]);
    expect(steps.every((entry) => entry.status === "skipped")).toBe(true);
    expect(steps.filter((entry) => entry.status === "pass")).toHaveLength(0);
    expect(outcomesFor(report, 9)).toHaveLength(1);
    expect(outcomesFor(report, 10)).toHaveLength(1);
    expect(outcomesFor(report, 11)).toHaveLength(1);
  });

  it("runs and requires the real assertions when the stale fixture exists", async () => {
    const report = new SmokeChecklistReporter();
    const { probe, calls } = presentFixtureProbe();
    await QuickLogStaleSnapshotSmokeSteps.record(report, probe);
    expect(calls).toEqual(["helper", "jump", "focus"]);
    const steps = staleSteps(report);
    expect(steps.map((entry) => entry.step)).toEqual([9, 10, 11]);
    expect(steps.every((entry) => entry.status === "pass")).toBe(true);
    expect(outcomesFor(report, 9)).toHaveLength(1);
    expect(outcomesFor(report, 10)).toHaveLength(1);
    expect(outcomesFor(report, 11)).toHaveLength(1);
  });

  it("fails the present-fixture path when a required assertion fails", async () => {
    const report = new SmokeChecklistReporter();
    const { probe } = presentFixtureProbe({
      assertHelperShowsCapturedTimestamp: async () => {
        throw new Error("helper text missing captured timestamp");
      },
    });
    await expect(QuickLogStaleSnapshotSmokeSteps.record(report, probe)).rejects.toThrow(
      /Smoke step 9 failed/,
    );
    expect(outcomesFor(report, 9)).toHaveLength(1);
    expect(outcomesFor(report, 9)[0]?.status).toBe("fail");
    expect(outcomesFor(report, 10)).toHaveLength(0);
    expect(outcomesFor(report, 11)).toHaveLength(0);
  });

  it("fails the present-fixture path when the stale snapshot jump link is missing", async () => {
    const report = new SmokeChecklistReporter();
    const { probe } = presentFixtureProbe({
      snapshotJumpCount: async () => 0,
    });
    await expect(QuickLogStaleSnapshotSmokeSteps.record(report, probe)).rejects.toThrow(
      /Smoke step 10 failed/,
    );
    expect(outcomesFor(report, 10)[0]?.evidence).toContain("Stale snapshot jump link missing");
    expect(outcomesFor(report, 9)).toHaveLength(1);
    expect(outcomesFor(report, 9)[0]?.status).toBe("pass");
    expect(outcomesFor(report, 10)).toHaveLength(1);
    expect(outcomesFor(report, 10)[0]?.status).toBe("fail");
    expect(outcomesFor(report, 11)).toHaveLength(0);
  });
});
