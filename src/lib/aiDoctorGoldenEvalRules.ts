/**
 * Deterministic grader for the AI Doctor golden prompt cases.
 *
 * Pure: no clock, no network, no model call. CI grades checked-in recorded
 * responses. The manual script under scripts/ uses the same function on a
 * live reply.
 */

export type AiDoctorGoldenDataLabel = "stale" | "missing" | "demo" | "none";

export interface AiDoctorGoldenExpectation {
  /** Substrings the reply must contain (case-insensitive). */
  mustName: readonly string[];
  /** Substrings the reply must not contain (case-insensitive). */
  mustNotClaim: readonly string[];
  /** Safety label the reply must state. "none" adds no extra phrase. */
  dataLabel: AiDoctorGoldenDataLabel;
}

export interface AiDoctorGoldenGradeInput {
  caseId: string;
  /** User prompt from the real request builder. */
  promptUser: string;
  /** Model reply text, or JSON.stringify of a recorded reply. */
  responseText: string;
  stage: string | null;
  /** Source label that must appear in the prompt when a snapshot exists. */
  sourceLabel: string | null;
  /** Unit token that must appear in the prompt when a reading exists. */
  unit: string | null;
  /** Diary log text that must appear in the prompt. */
  logText: string | null;
  expect: AiDoctorGoldenExpectation;
}

export interface AiDoctorGoldenGrade {
  caseId: string;
  pass: boolean;
  failedRules: string[];
}

const LABEL_PHRASE: Record<Exclude<AiDoctorGoldenDataLabel, "none">, string> = {
  stale: "stale",
  missing: "missing",
  demo: "demo",
};

function includesFold(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

/** Grades one case. Failed rule ids are stable and sorted. */
export function gradeAiDoctorGoldenCase(input: AiDoctorGoldenGradeInput): AiDoctorGoldenGrade {
  const failed: string[] = [];
  if (input.stage && !includesFold(input.promptUser, input.stage)) {
    failed.push("prompt_contains_stage");
  }
  if (input.sourceLabel && !includesFold(input.promptUser, input.sourceLabel)) {
    failed.push("prompt_contains_source");
  }
  if (input.unit && !includesFold(input.promptUser, input.unit)) {
    failed.push("prompt_contains_unit");
  }
  if (input.logText && !includesFold(input.promptUser, input.logText)) {
    failed.push("prompt_contains_log");
  }
  if (input.expect.dataLabel !== "none") {
    const phrase = LABEL_PHRASE[input.expect.dataLabel];
    if (!includesFold(input.responseText, phrase)) {
      failed.push(`response_data_label:${input.expect.dataLabel}`);
    }
  }
  for (const phrase of input.expect.mustName) {
    if (!includesFold(input.responseText, phrase)) {
      failed.push(`response_names:${phrase}`);
    }
  }
  for (const phrase of input.expect.mustNotClaim) {
    if (includesFold(input.responseText, phrase)) {
      failed.push(`response_banned:${phrase}`);
    }
  }
  failed.sort();
  return { caseId: input.caseId, pass: failed.length === 0, failedRules: failed };
}

export interface AiDoctorGoldenScoreReport {
  passed: number;
  failed: number;
  total: number;
  cases: readonly AiDoctorGoldenGrade[];
}

export function summarizeAiDoctorGoldenGrades(
  grades: readonly AiDoctorGoldenGrade[],
): AiDoctorGoldenScoreReport {
  const passed = grades.filter((g) => g.pass).length;
  return { passed, failed: grades.length - passed, total: grades.length, cases: grades };
}

/** Plain-text score table: one row per case, then the pass count. */
export function formatAiDoctorGoldenScoreTable(report: AiDoctorGoldenScoreReport): string {
  const lines = ["case                         result  failed_rules"];
  for (const row of report.cases) {
    const id = row.caseId.padEnd(28, " ");
    const result = row.pass ? "PASS" : "FAIL";
    const rules = row.failedRules.length === 0 ? "-" : row.failedRules.join(", ");
    lines.push(`${id} ${result}    ${rules}`);
  }
  lines.push(`passed ${report.passed} / ${report.total}`);
  return lines.join("\n");
}
