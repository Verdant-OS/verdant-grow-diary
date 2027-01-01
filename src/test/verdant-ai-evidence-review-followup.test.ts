import { describe, expect, it } from "vitest";
import { unsafeCoachText, validateAndSanitizeDiagnosis } from "@/lib/aiDoctorDiagnosisRules";

const completeDiagnosis = {
  summary: "One diary entry records a new leaf mark.",
  likelyIssue: null,
  confidence: 0.4,
  evidence: ["Entry 1"],
  missingInformation: ["A second observation"],
  possibleCauses: [],
  immediateAction: "Record whether the mark changes.",
  whatNotToDo: ["Do not change feeding from one photo."],
  followUp24h: { summary: "Compare notes.", checklist: ["Compare the same leaf."] },
  recoveryPlan3d: { summary: "Review changes.", checklist: [] },
  riskLevel: "unknown",
  suggestedActions: [],
};

describe("AI evidence review follow-up", () => {
  it("still rejects guarantees that only look negated", () => {
    expect(unsafeCoachText("This is not only guaranteed to recover.")).toBe(true);
    expect(unsafeCoachText("No doubt recovery is guaranteed.")).toBe(true);
    expect(unsafeCoachText("Recovery is not guaranteed.")).toBe(false);
  });

  it("keeps a titled caution and ignores plant-decline shut down notes", () => {
    const titled = validateAndSanitizeDiagnosis({
      ...completeDiagnosis,
      suggestedActions: [
        {
          type: "task",
          title: "Fan caution",
          detail: "Do not turn on the fan.",
          priority: "low",
          reason: "Keep the caution.",
          approvalRequired: true,
        },
      ],
    });
    expect(titled.diagnosis?.suggestedActions).toHaveLength(1);
    expect(titled.diagnosis?.suggestedActions[0]?.detail).toBe("Do not turn on the fan.");
    expect(unsafeCoachText("Entry 2 records that the plant shut down overnight.")).toBe(false);
    expect(unsafeCoachText("Growth shut down after the transplant.")).toBe(false);
    expect(unsafeCoachText("Shut down the pump now.")).toBe(true);
  });
});
