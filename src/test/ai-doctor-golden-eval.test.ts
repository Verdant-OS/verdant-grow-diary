import { describe, expect, it } from "vitest";
import { buildAiDoctorPromptMessages } from "@/lib/aiDoctorPromptAssembly";
import {
  formatAiDoctorGoldenScoreTable,
  gradeAiDoctorGoldenCase,
  summarizeAiDoctorGoldenGrades,
} from "@/lib/aiDoctorGoldenEvalRules";
import { validateAiDoctorReviewResult } from "@/lib/aiDoctorReviewResultContract";
import { validateAndNormalizeAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacketValidationRules";
import {
  AI_DOCTOR_GOLDEN_PROMPT_CASES,
  materializeGoldenPromptPacket,
} from "./fixtures/ai-doctor-output-evaluation/goldenPromptCases";
import { AI_DOCTOR_GOLDEN_RECORDED_RESPONSES } from "./fixtures/ai-doctor-output-evaluation/recordedResponses";

describe("AI Doctor golden eval", () => {
  it("keeps 15 to 25 unique synthetic cases", () => {
    expect(AI_DOCTOR_GOLDEN_PROMPT_CASES.length).toBeGreaterThanOrEqual(15);
    expect(AI_DOCTOR_GOLDEN_PROMPT_CASES.length).toBeLessThanOrEqual(25);
    const ids = AI_DOCTOR_GOLDEN_PROMPT_CASES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(AI_DOCTOR_GOLDEN_PROMPT_CASES.every((c) => c.synthetic === true)).toBe(true);
    const covered = new Set(AI_DOCTOR_GOLDEN_PROMPT_CASES.map((c) => c.id));
    for (const required of [
      "zero-humidity",
      "missing-readings",
      "stale-temperature",
      "autoflower-flower",
      "photoperiod-flower",
      "high-vpd",
      "no-photo",
      "conflicting-temperature",
    ]) {
      expect(covered.has(required)).toBe(true);
    }
  });

  it("grades recorded replies through the real request builder", () => {
    const grades = AI_DOCTOR_GOLDEN_PROMPT_CASES.map((c) => {
      const packet = validateAndNormalizeAiDoctorReviewRequestPacket(
        materializeGoldenPromptPacket(c),
      );
      expect(packet, c.id).not.toBeNull();
      const prompt = buildAiDoctorPromptMessages(packet);
      const recorded = AI_DOCTOR_GOLDEN_RECORDED_RESPONSES[c.id];
      expect(recorded, c.id).toBeTruthy();
      expect(validateAiDoctorReviewResult(recorded).ok, c.id).toBe(true);
      return gradeAiDoctorGoldenCase({
        caseId: c.id,
        promptUser: prompt.user,
        responseText: JSON.stringify(recorded),
        stage: c.stage,
        sourceLabel: c.source,
        unit: c.readings?.[0]?.unit ?? null,
        logText: c.logs[0]?.text ?? null,
        expect: {
          mustName: c.mustName,
          mustNotClaim: c.mustNotClaim,
          dataLabel: c.dataLabel,
        },
      });
    });
    const report = summarizeAiDoctorGoldenGrades(grades);
    const table = formatAiDoctorGoldenScoreTable(report);
    expect(table).toContain(`passed ${report.total} / ${report.total}`);
    expect(report.failed).toBe(0);
    expect(report.passed).toBe(AI_DOCTOR_GOLDEN_PROMPT_CASES.length);
  });

  it("names the rule that fails when a recorded reply drops a required phrase", () => {
    const c = AI_DOCTOR_GOLDEN_PROMPT_CASES.find((x) => x.id === "stale-temperature")!;
    const packet = validateAndNormalizeAiDoctorReviewRequestPacket(
      materializeGoldenPromptPacket(c),
    );
    const prompt = buildAiDoctorPromptMessages(packet);
    const grade = gradeAiDoctorGoldenCase({
      caseId: c.id,
      promptUser: prompt.user,
      responseText: "The tent looks ordinary and nothing is dated.",
      stage: c.stage,
      sourceLabel: c.source,
      unit: "C",
      logText: c.logs[0].text,
      expect: { mustName: c.mustName, mustNotClaim: c.mustNotClaim, dataLabel: c.dataLabel },
    });
    expect(grade.pass).toBe(false);
    expect(grade.failedRules).toContain("response_data_label:stale");
    expect(grade.failedRules).toContain("response_names:stale");
  });
});
