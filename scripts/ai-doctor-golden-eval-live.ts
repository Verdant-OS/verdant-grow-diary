#!/usr/bin/env -S bun run
/**
 * Manual AI Doctor golden eval against the live model.
 *
 * Not wired into CI. Do not run it without Cheek's separate yes: each case
 * is one model call.
 *
 *   AI_DOCTOR_EVAL_GEMINI_API_KEY=... bun run scripts/ai-doctor-golden-eval-live.ts
 *
 * With no key, the script prints the score header and live run: NOT_MEASURED,
 * and does not call the network.
 *
 * Model id matches supabase/functions/_shared/geminiDirectChat.ts doctor route
 * (gemini-3-flash-preview). This script sends the same prompt the request
 * builder produces. It does not touch billing, credits, or the review handler.
 */
import { buildAiDoctorPromptMessages } from "@/lib/aiDoctorPromptAssembly";
import {
  formatAiDoctorGoldenScoreTable,
  gradeAiDoctorGoldenCase,
  summarizeAiDoctorGoldenGrades,
  type AiDoctorGoldenGrade,
} from "@/lib/aiDoctorGoldenEvalRules";
import { validateAndNormalizeAiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacketValidationRules";
import {
  AI_DOCTOR_GOLDEN_PROMPT_CASES,
  materializeGoldenPromptPacket,
  type AiDoctorGoldenPromptCase,
} from "@/test/fixtures/ai-doctor-output-evaluation/goldenPromptCases";

const MODEL_ID = "gemini-3-flash-preview";
const HOST = "generativelanguage.googleapis.com";

function promptFor(c: AiDoctorGoldenPromptCase): string {
  const packet = validateAndNormalizeAiDoctorReviewRequestPacket(materializeGoldenPromptPacket(c));
  if (!packet) throw new Error(`packet rejected: ${c.id}`);
  const messages = buildAiDoctorPromptMessages(packet);
  return `${messages.system}\n\n${messages.user}`;
}

async function callModel(apiKey: string, prompt: string): Promise<string> {
  const url = `https://${HOST}/v1beta/models/${MODEL_ID}:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0 },
    }),
  });
  const body = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(body.error?.message ?? `provider HTTP ${response.status}`);
  }
  return body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("\n") ?? "";
}

async function main(): Promise<void> {
  const apiKey = process.env.AI_DOCTOR_EVAL_GEMINI_API_KEY?.trim() ?? "";
  if (!apiKey) {
    console.log("case                         result  failed_rules");
    console.log("live run: NOT_MEASURED (AI_DOCTOR_EVAL_GEMINI_API_KEY unset; no model call)");
    process.exit(2);
  }

  const grades: AiDoctorGoldenGrade[] = [];
  for (const c of AI_DOCTOR_GOLDEN_PROMPT_CASES) {
    const text = await callModel(apiKey, promptFor(c));
    grades.push(
      gradeAiDoctorGoldenCase({
        caseId: c.id,
        promptUser: promptFor(c),
        responseText: text,
        stage: c.stage,
        sourceLabel: c.source,
        unit: c.readings?.[0]?.unit ?? null,
        logText: c.logs[0]?.text ?? null,
        expect: { mustName: c.mustName, mustNotClaim: c.mustNotClaim, dataLabel: c.dataLabel },
      }),
    );
  }
  const report = summarizeAiDoctorGoldenGrades(grades);
  console.log(formatAiDoctorGoldenScoreTable(report));
  process.exit(report.failed === 0 ? 0 : 1);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : "live eval failed";
  console.error(message);
  process.exit(1);
});
