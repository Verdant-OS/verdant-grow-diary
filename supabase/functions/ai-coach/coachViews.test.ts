import { coachViews, validateAiCoachResult } from "./index.ts";
import { readJsonUntilAbort } from "../_shared/providerBody.ts";
import { validateAndSanitizeDiagnosis } from "../_shared/lib/lib/aiDoctorDiagnosisRules.ts";

function assert(ok: unknown): asserts ok {
  if (!ok) throw Error("Unexpected Coach result");
}

const result = {
  summary: "A single entry records a new mark.",
  likely_issue: null,
  confidence: 0.91,
  risk_level: "unknown",
  evidence: ["Entry 1"],
  possible_causes: [],
  missing_information: ["A second observation"],
  recommended_actions: ["Record whether the mark changes."],
  do_not_do: [],
  follow_up_24h: "Compare notes.",
  checks_24h: ["Compare the same leaf."],
  follow_up_3_day: "Review changes.",
  checks_3_day: [],
  suggested_actions: [],
};

Deno.test("one assessment yields consistent sparse views and preserves uncertainty", () => {
  const views = coachViews(result, true);
  assert(views && validateAiCoachResult(views, "fresh").ok);
  const card = validateAndSanitizeDiagnosis(views.diagnosis).diagnosis;
  assert(card);
  assert(views.analysis.confidence === "low" && card.confidence === 0.3);
  assert(card.riskLevel === "unknown" && card.immediateAction === result.recommended_actions[0]);
  assert(!coachViews({ ...result, missing_information: [] }, true));
  assert(!coachViews({ ...result, confidence: "high" }, false));
  assert(validateAiCoachResult({ ...views, diagnosis: null }).ok);
});

Deno.test(
  "rejects unsafe text in either view, including nested drafts and replayed results",
  () => {
    const draft = {
      type: "task",
      title: "Check again",
      detail: "Compare leaves.",
      reason: "One mark",
      priority: "low",
      approvalRequired: true,
    };
    const views = coachViews({ ...result, suggested_actions: [draft] }, false);
    assert(views && validateAiCoachResult(views).ok);
    assert(
      !coachViews(
        {
          ...result,
          suggested_actions: [{ ...draft, approvalRequired: false }],
        },
        false,
      ),
    );
    for (const bad of [
      { recommended_actions: ["Turn on the fan"] },
      { recommended_actions: ["Turn the exhaust fan on"] },
      { checks_3_day: ["Do not wait. Open the valve"] },
      { checks_24h: ["Increase the fan speed"] },
      { summary: "Run the pump" },
      { checks_24h: ["Adjust your lights"] },
      { suggested_actions: [{ ...draft, detail: "Start the pump." }] },
      { summary: "Guaranteed recovery" },
    ])
      assert(!validateAiCoachResult(coachViews({ ...result, ...bad }, false), "fresh").ok);
    assert(
      !validateAiCoachResult({
        ...views,
        diagnosis: { summary: "Toggle the pump" },
      }).ok,
    );
  },
);

Deno.test("historical drafts tolerate absent reasons and never replay unsafe suggestions", () => {
  const views = coachViews({ ...result, do_not_do: ["Do not turn on the pump."] }, false);
  assert(views && validateAiCoachResult(views, "fresh").ok);
  const old = {
    type: "note",
    title: "Observe",
    detail: "Check the same leaf.",
    priority: "low",
    approvalRequired: true,
  };
  const legacy = {
    ...views,
    diagnosis: {
      ...views.diagnosis,
      suggestedActions: [old, { ...old, detail: "Open the valve." }],
    },
  };
  assert(!validateAiCoachResult(legacy, "fresh").ok);
  const replay = validateAiCoachResult(legacy);
  assert(replay.ok);
  const card = validateAndSanitizeDiagnosis(replay.result.diagnosis).diagnosis;
  assert(card && card.suggestedActions.length === 1);
  assert(
    card.suggestedActions[0].approvalRequired && card.suggestedActions[0].reason === result.summary,
  );
  assert(legacy.diagnosis.suggestedActions.length === 2);
});

Deno.test("a stalled JSON body cannot outlive the provider deadline", async () => {
  const controller = new AbortController();
  const pending = readJsonUntilAbort(
    new Response(""),
    controller.signal,
    () => new Promise(() => {}),
  );
  controller.abort();
  const caught = await pending.then(
    () => null,
    (error) => error,
  );
  assert(caught instanceof DOMException && caught.name === "AbortError");
  assert((await readJsonUntilAbort(Response.json(7), new AbortController().signal)) === 7);
});
