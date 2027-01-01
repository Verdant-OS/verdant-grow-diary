import { describe, expect, it } from "vitest";
import {
  AI_DOCTOR_LIVE_REVIEW_CREDIT_COPY,
  AI_DOCTOR_LIVE_REVIEW_REFUSAL_COPY,
  describeAiDoctorLiveReviewRefusal,
} from "@/lib/aiDoctorLiveReviewRefusalRules";

describe("describeAiDoctorLiveReviewRefusal", () => {
  it("maps each allowlisted server reason to its own explanation", () => {
    const cases = [
      ["invalid", "held_back"],
      ["timeout", "model_unavailable"],
      ["http", "model_unavailable"],
      ["parse", "answer_incomplete"],
      ["empty", "answer_incomplete"],
      ["shape", "request_rejected"],
      ["credit_rpc", "credit_check"],
      ["result_pending", "still_settling"],
      ["result_recording_failed", "not_recorded"],
    ] as const;
    for (const [reason, kind] of cases) {
      const refusal = describeAiDoctorLiveReviewRefusal({
        response: { ok: false, reason },
        adaptedReason: reason,
        requestRetained: false,
      });
      expect(refusal).toEqual({ kind, credit: "unknown", reference: `server_reason:${reason}` });
    }
  });

  it("never claims a credit was unused from a terminal refusal", () => {
    for (const reason of ["invalid", "timeout", "http", "parse", "empty", "shape"] as const) {
      const refusal = describeAiDoctorLiveReviewRefusal({
        response: { ok: false, reason },
        adaptedReason: reason,
        requestRetained: false,
      });
      expect(refusal?.credit).toBe("unknown");
    }
  });

  it("reports the retry outcome when the request identity is kept", () => {
    expect(
      describeAiDoctorLiveReviewRefusal({
        response: { ok: false, reason: "result_pending" },
        adaptedReason: "result_pending",
        requestRetained: true,
      })?.credit,
    ).toBe("same_request_on_retry");
  });

  it("states no credit was used for a credit-scope denial the adapter folded into invalid", () => {
    expect(
      describeAiDoctorLiveReviewRefusal({
        response: { ok: false, reason: "credit_denied", credit: { reason: "grow_not_owned" } },
        adaptedReason: "invalid",
        requestRetained: false,
      }),
    ).toEqual({ kind: "grow_scope", credit: "not_used", reference: "server_reason:credit_denied" });
  });

  it("leaves service, limit and provider-capacity failures to their own notices", () => {
    for (const reason of ["config", "credit_denied", "upstream_credit_exhausted"] as const) {
      expect(
        describeAiDoctorLiveReviewRefusal({
          response: { ok: false, reason },
          adaptedReason: reason,
          requestRetained: false,
        }),
      ).toBeNull();
    }
  });

  it("treats an unreadable success as client-side, never echoing the body", () => {
    expect(
      describeAiDoctorLiveReviewRefusal({
        response: { ok: true, result: { summary: "Turn on the humidifier." } },
        adaptedReason: "invalid",
        requestRetained: true,
      }),
    ).toEqual({
      kind: "answer_unreadable",
      credit: "same_request_on_retry",
      reference: "client_reason:invalid",
    });
  });

  it("keeps unknown server reasons generic and drops unsafe tokens", () => {
    expect(
      describeAiDoctorLiveReviewRefusal({
        response: { ok: false, reason: "newer_reason" },
        adaptedReason: "invalid",
        requestRetained: true,
      }),
    ).toEqual({
      kind: null,
      credit: "same_request_on_retry",
      reference: "server_reason:newer_reason",
    });
    expect(
      describeAiDoctorLiveReviewRefusal({
        response: { ok: false, reason: "see https://x.test/?a=b" },
        adaptedReason: "invalid",
        requestRetained: true,
      })?.reference,
    ).toBe("server_reason:unrecognized");
  });

  it("copy never claims a refund", () => {
    const all = [
      ...Object.values(AI_DOCTOR_LIVE_REVIEW_REFUSAL_COPY),
      ...Object.values(AI_DOCTOR_LIVE_REVIEW_CREDIT_COPY),
    ].join(" ");
    expect(all).not.toMatch(/refund|returned to you|credited back/i);
  });
});
