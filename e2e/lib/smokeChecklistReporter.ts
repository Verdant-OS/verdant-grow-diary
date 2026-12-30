/**
 * Pure step-by-step pass/fail reporter for Quick Log smoke checklist.
 *
 * Deterministic. No I/O side effects beyond returning a printable report.
 * Does NOT write to Supabase. Does NOT carry credentials.
 */
export type SmokeStepStatus = "pass" | "fail" | "skipped";

export interface SmokeStep {
  step: number;
  label: string;
  status: SmokeStepStatus;
  evidence: string;
}

export interface StaleSnapshotSmokeProbe {
  staleHelperCount(): Promise<number>;
  assertHelperShowsCapturedTimestamp(): Promise<void>;
  snapshotJumpCount(): Promise<number>;
  activateSnapshotJump(): Promise<void>;
  assertAttachSectionFocused(): Promise<void>;
}

export class SmokeChecklistReporter {
  private readonly steps: SmokeStep[] = [];

  record(step: number, label: string, status: SmokeStepStatus, evidence = "") {
    if (this.steps.some((entry) => entry.step === step)) {
      throw new Error(`Smoke step ${step} already recorded`);
    }
    this.steps.push({ step, label, status, evidence });
  }

  async run(step: number, label: string, fn: () => Promise<string | void>): Promise<void> {
    try {
      const result = await fn();
      const evidence = typeof result === "string" && result.length > 0 ? result : "ok";
      this.record(step, label, "pass", evidence);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.record(step, label, "fail", msg);
      throw new Error(`Smoke step ${step} failed: ${label}\n${msg}`);
    }
  }

  skip(step: number, label: string, reason: string) {
    this.record(step, label, "skipped", reason);
  }

  getSteps(): readonly SmokeStep[] {
    return this.steps;
  }

  firstFailure(): SmokeStep | undefined {
    return this.steps.find((s) => s.status === "fail");
  }

  toJSON() {
    return {
      total: this.steps.length,
      passed: this.steps.filter((s) => s.status === "pass").length,
      failed: this.steps.filter((s) => s.status === "fail").length,
      skipped: this.steps.filter((s) => s.status === "skipped").length,
      steps: this.steps,
    };
  }

  toText(): string {
    const lines: string[] = [];
    lines.push("Quick Log Smoke Checklist");
    lines.push("=========================");
    for (const s of this.steps) {
      const marker = s.status === "pass" ? "✓" : s.status === "fail" ? "✗" : "·";
      lines.push(`${marker} [${s.step}] ${s.label} — ${s.evidence}`);
    }
    const j = this.toJSON();
    lines.push("");
    lines.push(
      `Totals: ${j.passed} pass / ${j.failed} fail / ${j.skipped} skipped (of ${j.total})`,
    );
    return lines.join("\n");
  }
}

/**
 * Steps 9–11 of the Quick Log smoke checklist.
 *
 * An absent stale fixture records one skip per step. A present fixture
 * runs the captured-timestamp, jump-link, and attach-section assertions.
 */
export class QuickLogStaleSnapshotSmokeSteps {
  static readonly STEP_9_LABEL = "Stale snapshot helper shows captured timestamp";
  static readonly STEP_10_LABEL = "Activate stale-snapshot jump link";
  static readonly STEP_11_LABEL = "Focus moves to attach snapshot section";
  static readonly ABSENT_REASON = "no stale snapshot";

  static async record(
    report: SmokeChecklistReporter,
    probe: StaleSnapshotSmokeProbe,
  ): Promise<void> {
    const helperCount = await probe.staleHelperCount();
    if (helperCount === 0) {
      report.skip(
        9,
        QuickLogStaleSnapshotSmokeSteps.STEP_9_LABEL,
        QuickLogStaleSnapshotSmokeSteps.ABSENT_REASON,
      );
      report.skip(
        10,
        QuickLogStaleSnapshotSmokeSteps.STEP_10_LABEL,
        QuickLogStaleSnapshotSmokeSteps.ABSENT_REASON,
      );
      report.skip(
        11,
        QuickLogStaleSnapshotSmokeSteps.STEP_11_LABEL,
        QuickLogStaleSnapshotSmokeSteps.ABSENT_REASON,
      );
      return;
    }

    await report.run(9, QuickLogStaleSnapshotSmokeSteps.STEP_9_LABEL, async () => {
      await probe.assertHelperShowsCapturedTimestamp();
      return "helper text present";
    });

    await report.run(10, QuickLogStaleSnapshotSmokeSteps.STEP_10_LABEL, async () => {
      const jumpCount = await probe.snapshotJumpCount();
      if (jumpCount === 0) {
        throw new Error("Stale snapshot jump link missing");
      }
      await probe.activateSnapshotJump();
      return "activated";
    });

    await report.run(11, QuickLogStaleSnapshotSmokeSteps.STEP_11_LABEL, async () => {
      await probe.assertAttachSectionFocused();
      return "attach section focused";
    });
  }
}
