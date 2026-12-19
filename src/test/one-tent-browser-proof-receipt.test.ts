/**
 * One-Tent browser-proof receipt — pure contract tests.
 * No Playwright, no browser: the builder takes a staged result object.
 */
import { describe, it, expect } from "vitest";
import {
  ONE_TENT_BROWSER_PROOF_JSON_PREFIX,
  ONE_TENT_PROOF_STAGES,
  buildBlockedOneTentBrowserProofReceipt,
  buildOneTentBrowserProofReceipt,
  renderOneTentBrowserProofReceipt,
  type OneTentProofStage,
  type StageOutcome,
} from "../../e2e/helpers/oneTentBrowserProofReceipt";

function allPassStages(): Partial<Record<OneTentProofStage, StageOutcome>> {
  const out: Partial<Record<OneTentProofStage, StageOutcome>> = {};
  for (const key of ONE_TENT_PROOF_STAGES) out[key] = "pass";
  return out;
}

const retainedCleanup = {
  status: "completed_with_retained_history" as const,
  active_rows_removed: true,
  retained_history: true,
};

describe("blocked receipt", () => {
  const receipt = buildBlockedOneTentBrowserProofReceipt("managed_session_unavailable");

  it("status blocked, seed blocked, every stage blocked or not_run", () => {
    expect(receipt.status).toBe("blocked");
    expect(receipt.seed_status).toBe("blocked");
    for (const key of ONE_TENT_PROOF_STAGES) {
      expect(["blocked", "not_run"]).toContain(receipt.stages[key]);
    }
  });

  it("carries the blocker reason and null duplicate fences", () => {
    expect(receipt.blocker_reason).toBe("managed_session_unavailable");
    expect(receipt.duplicate_fences).toEqual({
      quick_log_count: null,
      alert_count: null,
      action_queue_count: null,
    });
  });

  it("remains valid parseable single-line JSON", () => {
    const line = renderOneTentBrowserProofReceipt(receipt);
    expect(line.startsWith(ONE_TENT_BROWSER_PROOF_JSON_PREFIX)).toBe(true);
    expect(line).not.toContain("\n");
    const parsed = JSON.parse(line.slice(ONE_TENT_BROWSER_PROOF_JSON_PREFIX.length));
    expect(parsed.schema_version).toBe("5");
    expect(parsed.proof).toBe("one-tent-loop-authenticated-ui");
  });

  it("a blocked receipt can never smuggle pass/fail stages", () => {
    const r = buildOneTentBrowserProofReceipt({
      restoreStrategy: "none",
      seedStatus: "blocked",
      cleanupRequired: false,
      blockerReason: "x",
      stages: { auth_restored: "pass", grow_resolved: "blocked" },
    });
    expect(r.status).toBe("blocked");
    for (const key of ONE_TENT_PROOF_STAGES) {
      expect(["blocked", "not_run"]).toContain(r.stages[key]);
    }
  });
});

describe("pass receipt", () => {
  const receipt = buildOneTentBrowserProofReceipt({
    restoreStrategy: "storage_session",
    seedStatus: "completed",
    cleanupRequired: true,
    stages: allPassStages(),
    duplicateFences: {
      quick_log_count: 1,
      alert_count: 1,
      action_queue_count: 1,
    },
    cleanup: retainedCleanup,
  });

  it("status pass, all stages pass, duplicate counts 1", () => {
    expect(receipt.status).toBe("pass");
    for (const key of ONE_TENT_PROOF_STAGES) expect(receipt.stages[key]).toBe("pass");
    expect(receipt.duplicate_fences.quick_log_count).toBe(1);
    expect(receipt.blocker_reason).toBeNull();
  });

  it("rejects the old sandbox stage in place of live pricing evidence", () => {
    const { paddle_live_display_verified: liveStage, ...otherStages } = allPassStages();
    const legacy = { ...otherStages, paddle_sandbox_verified: liveStage };
    const incomplete = buildOneTentBrowserProofReceipt({
      restoreStrategy: "storage_session",
      seedStatus: "completed",
      cleanupRequired: true,
      stages: legacy,
      duplicateFences: { quick_log_count: 1, alert_count: 1, action_queue_count: 1 },
      cleanup: retainedCleanup,
    });
    expect(incomplete.status).not.toBe("pass");
    expect(incomplete.stages.paddle_live_display_verified).toBe("not_run");
    expect(incomplete.stages).not.toHaveProperty("paddle_sandbox_verified");
  });

  it("ends at the approval boundary without an execution or follow-up stage", () => {
    expect(receipt.stages.approval_boundary_verified).toBe("pass");
    expect(receipt.stages).not.toHaveProperty("grower_decision_verified");
    expect(receipt.stages).not.toHaveProperty("follow_up_marker_verified");
    expect(receipt.stages).not.toHaveProperty("auto_diary_follow_up");
  });

  it("composites the honest retained-history cleanup outcome without row details", () => {
    expect(receipt.cleanup).toEqual(retainedCleanup);
    expect(receipt).not.toHaveProperty("ids");
    expect(receipt).not.toHaveProperty("marker");
  });

  it("safety booleans default false and fabricated_login_used is unrepresentable as true", () => {
    expect(receipt.safety).toEqual({
      fabricated_login_used: false,
      paid_ai_request_observed: false,
      device_control_request_observed: false,
      service_role_in_browser_observed: false,
      action_queue_approval_request_observed: false,
      paddle_checkout_request_observed: false,
    });
  });

  it("allows an honest manual pass when optional cleanup was not requested", () => {
    const manualReceipt = buildOneTentBrowserProofReceipt({
      restoreStrategy: "storage_session",
      seedStatus: "completed",
      stages: allPassStages(),
      cleanupRequired: false,
      cleanup: {
        status: "not_run",
        active_rows_removed: false,
        retained_history: false,
      },
    });

    expect(manualReceipt.status).toBe("pass");
    expect(manualReceipt.blocker_reason).toBeNull();
    expect(manualReceipt.cleanup).toEqual({
      status: "not_run",
      active_rows_removed: false,
      retained_history: false,
    });
  });

  it("keeps workflow-required cleanup fail-closed", () => {
    const requiredReceipt = buildOneTentBrowserProofReceipt({
      restoreStrategy: "storage_session",
      seedStatus: "completed",
      stages: allPassStages(),
      cleanupRequired: true,
      cleanup: {
        status: "not_run",
        active_rows_removed: false,
        retained_history: false,
      },
    });
    expect(requiredReceipt.status).toBe("fail");

    const failedOptionalCleanup = buildOneTentBrowserProofReceipt({
      restoreStrategy: "storage_session",
      seedStatus: "completed",
      stages: allPassStages(),
      cleanupRequired: false,
      cleanup: {
        status: "failed",
        active_rows_removed: false,
        retained_history: false,
      },
    });
    expect(failedOptionalCleanup.status).toBe("fail");
  });
});

describe("fail receipt", () => {
  const stages = allPassStages();
  stages.quick_log_persisted = "fail";
  stages.timeline_visible = "pass"; // later stage claiming pass — must be normalized
  const receipt = buildOneTentBrowserProofReceipt({
    restoreStrategy: "storage_plus_cookies",
    seedStatus: "completed",
    cleanupRequired: false,
    blockerReason: "quick_log_save_failed",
    stages,
  });

  it("status fail; earlier passes kept; first fail recorded; later stages not_run", () => {
    expect(receipt.status).toBe("fail");
    expect(receipt.stages.auth_restored).toBe("pass");
    expect(receipt.stages.plant_resolved).toBe("pass");
    expect(receipt.stages.quick_log_persisted).toBe("fail");
    expect(receipt.stages.timeline_visible).toBe("not_run");
    expect(receipt.stages.approval_boundary_verified).toBe("not_run");
  });
});

describe("safety violations force fail", () => {
  it("an observed safety boolean forbids a pass receipt even with all stages passing", () => {
    const r = buildOneTentBrowserProofReceipt({
      restoreStrategy: "storage_session",
      seedStatus: "completed",
      cleanupRequired: false,
      stages: allPassStages(),
      safety: { paid_ai_request_observed: true },
    });
    expect(r.status).toBe("fail");
    expect(r.safety.paid_ai_request_observed).toBe(true);
  });

  it("safetyViolationReason (e.g. password auth observed) forces fail and lands in blocker_reason", () => {
    const r = buildOneTentBrowserProofReceipt({
      restoreStrategy: "storage_session",
      seedStatus: "completed",
      cleanupRequired: false,
      stages: allPassStages(),
      safetyViolationReason: "password_auth_request_observed",
    });
    expect(r.status).toBe("fail");
    expect(r.blocker_reason).toBe("password_auth_request_observed");
  });

  it.each(["action_queue_approval_request_observed", "paddle_checkout_request_observed"] as const)(
    "%s forbids a pass receipt",
    (flag) => {
      const r = buildOneTentBrowserProofReceipt({
        restoreStrategy: "storage_session",
        seedStatus: "completed",
        cleanupRequired: false,
        stages: allPassStages(),
        safety: { [flag]: true },
      });
      expect(r.status).toBe("fail");
      expect(r.safety[flag]).toBe(true);
    },
  );
});

describe("determinism + hygiene", () => {
  it("the same staged result serializes byte-identically", () => {
    const staged = {
      restoreStrategy: "storage_session" as const,
      seedStatus: "completed" as const,
      cleanupRequired: false,
      stages: allPassStages(),
      duplicateFences: { quick_log_count: 1 },
    };
    const a = renderOneTentBrowserProofReceipt(buildOneTentBrowserProofReceipt(staged));
    const b = renderOneTentBrowserProofReceipt(buildOneTentBrowserProofReceipt(staged));
    expect(a).toBe(b);
  });

  it("receipt contains no timestamps, worker ids, uuids, or path-like strings", () => {
    const line = renderOneTentBrowserProofReceipt(
      buildBlockedOneTentBrowserProofReceipt("reported_signed_out"),
    );
    expect(line).not.toMatch(/\d{4}-\d{2}-\d{2}T/); // ISO timestamp
    expect(line).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    expect(line).not.toMatch(/worker/i);
    expect(line).not.toMatch(/\/home\/|\/tmp\/|[A-Z]:\\/);
  });

  it.each([
    "https://attacker.invalid/?token=secret",
    "C:\\Users\\runner\\proof.log",
    "[GOLDEN-PATH-FIXTURE-RUN-123-ATTEMPT-1]",
    "2026-08-21T12:34:56Z",
    "raw failure: credential=secret",
  ])("normalizes unsafe blocker detail instead of serializing %s", (unsafeReason) => {
    const line = renderOneTentBrowserProofReceipt(
      buildBlockedOneTentBrowserProofReceipt(unsafeReason),
    );
    expect(line).not.toContain(unsafeReason);
    expect(JSON.parse(line.slice(ONE_TENT_BROWSER_PROOF_JSON_PREFIX.length)).blocker_reason).toBe(
      "proof_blocked",
    );
  });

  it("stage key order is the documented contract order", () => {
    const receipt = buildBlockedOneTentBrowserProofReceipt("x");
    expect(Object.keys(receipt.stages)).toEqual([...ONE_TENT_PROOF_STAGES]);
    expect(ONE_TENT_PROOF_STAGES.slice(0, 7)).toEqual([
      "auth_restored",
      "deployment_sha_verified",
      "hierarchy_created_via_ui",
      "grow_resolved",
      "tent_resolved",
      "plant_resolved",
      "quick_log_context_verified",
    ]);
    expect(ONE_TENT_PROOF_STAGES).toContain("quick_log_manual_tent_snapshot_verified");
    expect(ONE_TENT_PROOF_STAGES).toContain("operator_sensor_evidence_seeded");
  });
});
