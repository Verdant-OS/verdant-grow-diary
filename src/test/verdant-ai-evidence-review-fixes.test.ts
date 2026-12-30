import { describe, expect, it } from "vitest";
import { unsafeCoachText, validateAndSanitizeDiagnosis } from "@/lib/aiDoctorDiagnosisRules";
import { hasUnsafeDeviceDirective } from "@/lib/aiDoctorReviewGroundingRules";

const USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SPEND_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const IDEMPOTENCY_KEY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SUPABASE_URL = "https://project.supabase.co";
const PHOTO_URL = `${SUPABASE_URL}/storage/v1/object/sign/diary-photos/leaf.jpg?token=t`;
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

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

describe("AI evidence review fixes", () => {
  it("accepts a negated recovery caution and still rejects an affirmative guarantee", () => {
    expect(unsafeCoachText("Recovery is not guaranteed.")).toBe(false);
    expect(unsafeCoachText("Recovery is guaranteed.")).toBe(true);
  });

  it("accepts past-tense diary citations and rejects equipment commands", () => {
    expect(
      hasUnsafeDeviceDirective(
        "Entry 1 records that the grower started irrigation at 08:00.",
        "coach",
      ),
    ).toBe(false);
    expect(
      hasUnsafeDeviceDirective(
        "Entry 1 records that the plant was watered under the lights.",
        "coach",
      ),
    ).toBe(false);
    expect(unsafeCoachText("Start irrigation")).toBe(true);
    expect(unsafeCoachText("Dim the lights to 50%.")).toBe(true);
    expect(unsafeCoachText("Shut down the pump now.")).toBe(true);
  });

  it("keeps a negated fan caution on the client card", () => {
    const { diagnosis } = validateAndSanitizeDiagnosis({
      ...completeDiagnosis,
      immediateAction: "Do not turn on the fan.",
    });
    expect(diagnosis?.immediateAction).toBe("Do not turn on the fan.");
  });

  it("records a legacy analysis-only reply with server sparsity and empty false", async () => {
    const specifier = "../../supabase/functions/ai-coach/index.ts";
    const { handleAiCoachRequest } = await import(/* @vite-ignore */ specifier);
    const host = globalThis as { Deno?: { env: { get(name: string): string | undefined } } };
    const previousDeno = host.Deno;
    const previousFetch = globalThis.fetch;
    const env: Record<string, string> = {
      SUPABASE_URL,
      SUPABASE_ANON_KEY: "test-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
      PAYMENTS_ENVIRONMENT: "live",
      GEMINI_API_KEY: "test-gemini-key-not-a-secret",
    };
    host.Deno = { env: { get: (name: string) => env[name] } };
    const legacy = {
      analysis: {
        summary: "Only one photo is available, so this is a low-confidence read.",
        likely_issue: null,
        confidence: "high",
        risk_level: "unknown",
        evidence: ["One photo was provided."],
        possible_causes: [],
        recommended_actions: ["Log a note with today's observations."],
        do_not_do: ["Avoid heavy defoliation from a single photo."],
        follow_up_24h: "Add one more observation within 24 hours.",
        follow_up_3_day: "Compare three days of notes before changing anything.",
      },
      diagnosis: null,
      sparse: false,
      empty: true,
    };
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === GEMINI_URL) {
        return new Response(
          JSON.stringify({
            choices: [{ message: { role: "assistant", content: JSON.stringify(legacy) } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url === PHOTO_URL) return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0x00]));
      return new Response("missing", { status: 404 });
    }) as typeof fetch;
    try {
      const response = await handleAiCoachRequest(
        new Request(`${SUPABASE_URL}/functions/v1/ai-coach`, {
          method: "POST",
          headers: { Authorization: "Bearer test-jwt", "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "diagnose",
            idempotencyKey: IDEMPOTENCY_KEY,
            photoUrl: PHOTO_URL,
          }),
        }),
        {
          createClient: () => ({
            auth: { getUser: () => Promise.resolve({ data: { user: { id: USER_ID } } }) },
            from: () => {
              throw new Error("table read was not expected");
            },
            rpc: (name: string) => {
              if (name === "ai_credit_spend") {
                return Promise.resolve({
                  data: {
                    ok: true,
                    status: "spent",
                    spend_id: SPEND_ID,
                    feature: "ai_coach",
                    model_tier: "standard",
                    grow_id: null,
                  },
                  error: null,
                });
              }
              if (name === "ai_credit_attach_result") {
                return Promise.resolve({ data: { ok: true, status: "recorded" }, error: null });
              }
              return Promise.resolve({ data: null, error: { message: "unexpected rpc" } });
            },
          }),
        },
      );
      const body = (await response.json()) as {
        ok?: boolean;
        result?: { sparse?: boolean; empty?: boolean; analysis?: { confidence?: string } };
      };
      expect(body.ok).toBe(true);
      expect(body.result?.sparse).toBe(true);
      expect(body.result?.empty).toBe(false);
    } finally {
      globalThis.fetch = previousFetch;
      host.Deno = previousDeno;
    }
  });
});
