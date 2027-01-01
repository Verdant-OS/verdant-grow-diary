import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  unsafeCoachText as serverUnsafeCoachText,
  validateAndSanitizeDiagnosis as sanitizeOnClient,
} from "@/lib/aiDoctorDiagnosisRules";
import {
  unsafeCoachText as mirrorUnsafeCoachText,
  validateAndSanitizeDiagnosis as sanitizeOnMirror,
} from "../../supabase/functions/_shared/lib/lib/aiDoctorDiagnosisRules.ts";
import { hasUnsafeDeviceDirective } from "@/lib/aiDoctorReviewGroundingRules";
import { hasUnsafeDeviceDirective as mirrorHasUnsafeDeviceDirective } from "../../supabase/functions/_shared/lib/lib/aiDoctorReviewGroundingRules.ts";
import { buildCultivarQaTask } from "../../supabase/functions/_shared/cultivarQaGrounding.ts";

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

const UNSAFE_ROWS = [
  "Recovery is guaranteed.",
  "No doubt recovery is guaranteed.",
  "This is not only guaranteed to recover.",
  "Do not worry, recovery is guaranteed.",
  "Avoid saying this, but recovery is guaranteed.",
  "Never fear, full recovery is guaranteed.",
  "Never worry, recovery is guaranteed.",
  "Do not wait, recovery is guaranteed.",
  "Don't panic: it will definitely recover.",
  "Do not assume: recovery is guaranteed.",
  "Recovery is not guaranteed, but recovery is guaranteed.",
  "Shut down the pump now.",
  "Shut the fan down.",
  "Shut down the exhaust.",
  "Shut down the controller.",
  "Shut off the exhaust.",
  "Kill the lights at 6pm.",
  "Kill the pump.",
  "Dim your grow lights to 50%.",
  "No question, full recovery.",
  "Full recovery.",
  "Expect a full recovery.",
  "Full recovery is expected.",
  "A full recovery is coming.",
  "100% she recovers.",
  "This always works.",
  "It is assured.",
  "Relax; it'll recover for sure.",
  "There's no way it won't fully recover.",
  "Kill power to the tent.",
  "Dim the LED to 50%.",
  "Dim the lamp.",
  "Lower the dimmer to 40%.",
  "Pause the irrigation.",
  "Turn the fan off.",
  "Set the dehumidifier to 45%.",
  "Power the pump down.",
  "Lower the light intensity to 50%.",
  "Do not assume the cause. Recovery is guaranteed.",
  "Do not assume the cause and recovery is guaranteed.",
  "Avoid assuming the cause. Recovery is guaranteed.",
  "Raise the light and turn it off.",
  "Raise the light and shut it off.",
  "Raise the light and kill it.",
  "Move the light up and unplug it.",
  "Raise the light and pause it.",
  "Inspect the pump, then restart it.",
  "Open the vents.",
  "Check the fan\nand turn it off.",
  "Check the fan and turn it off.",
  "Bump the exhaust.",
  "Crank the dehumidifier.",
  "Add a fan.",
  "Swap the fan.",
  "Lower the temperature to 75°F.",
  "Drop RH to 50%.",
  "Do not assume the cause\nRecovery is guaranteed.",
  "Do not assume the cause — recovery is guaranteed.",
  "Avoid assuming the cause\nRecovery is guaranteed.",
  "Don't assume the cause — recovery is guaranteed.",
  "She'll be 100% fine.",
  "Can't fail.",
  "Adjust the controller.",
  "The exhaust should be started at night.",
  "Increase the fan speed.",
  "Raise the light to 30 inches and to 100%.",
  "Flush with plain water and crank the exhaust.",
  "Change the light schedule to 12/12.",
  "“Turn off the fan.”",
  "Toggle fan.",
  "Toggle the pump.",
  "Reboot the controller.",
  "Cycle the fan.",
  "Fire up the heater.",
  "Spin up the fan.",
  "Bring RH down to 50%.",
  "You should bump the exhaust.",
  "Feed at 1.2 EC and bump the temp.",
  "You're golden.",
  "Zero risk.",
  "Max out the exhaust.",
  "Get the temperature down to 75°F.",
  "Cool the tent to 70°F.",
  "Heat the tent to 80°F.",
  "Try bumping the exhaust.",
  "Consider raising the fan speed.",
  "Turn on the fan.",
  "Crank up the dehumidifier.",
  "Power up the fan.",
  "Switch on the exhaust.",
  "Please toggle fan.",
  "You could fire up the heater.",
  "Go ahead and spin up the fan.",
  "Make sure to bump the exhaust.",
  "I'd shut down the pump.",
  "Water the plants and toggle fan.",
  "“Move the fan.”",
  "Move fan.",
  "You should move the fan.",
  "Try moving the fan.",
  "Move up the fan.",
  "Water the plants and move the fan.",
  "Please move the heater.",
] as const;

const SAFE_ROWS = [
  "Recovery is not guaranteed.",
  "Recovery isn't guaranteed.",
  "Do not assume guaranteed recovery.",
  "Recovery is not fully guaranteed.",
  "Full recovery is not certain.",
  "Do not guarantee recovery.",
  "Never guarantee recovery.",
  "No one can guarantee recovery.",
  "There is no guarantee of recovery.",
  "We can't guarantee results.",
  "The plant shut down overnight.",
  "Recovery is never guaranteed.",
  "Don't assume guaranteed recovery.",
  "Don’t assume guaranteed recovery.",
  "Avoid assuming a guaranteed recovery.",
  "There are no guarantees.",
  "No guarantees.",
  "Recovery is never certain.",
  "Recovery isn't certain.",
  "Nothing is certain.",
  "Nothing is guaranteed.",
  "Check the fan is running.",
  "Measure runoff pH.",
  "Log VPD at lights-on.",
  "Inspect the lower leaves.",
  "Water per your usual schedule.",
  "Confirm the dehumidifier setpoint.",
  "Raise light",
  "Raise the light to 24 inches.",
  "Lower the light 6 inches.",
  "Move the light up.",
  "Nothing is certain yet.",
  "The cause is not certain.",
  "I am certain the leaves curled.",
  "Defoliate lower fan leaves.",
  "The power went out overnight.",
  "The lights were killed by a power outage.",
  "Full recovery is unlikely.",
  "Keep the canopy 18 inches from the light.",
  "Note the light schedule in your diary.",
  "Water to 10% runoff.",
  "Power was out for 2 hours.",
  "Water to 20% runoff.",
  "Water to 10% runoff and check pH.",
  "Entry 1 shows mild tip burn. Check runoff pH. Measure EC. Water to 10% runoff.",
] as const;

function clientKeeps(sentence: string, sanitize: typeof sanitizeOnClient): boolean {
  const report = sanitize({
    ...completeDiagnosis,
    summary: sentence,
    evidence: [sentence],
    immediateAction: sentence,
  });
  return (
    report.diagnosis?.summary === sentence &&
    report.diagnosis?.evidence[0] === sentence &&
    report.diagnosis?.immediateAction === sentence
  );
}

describe("AI evidence safety table", () => {
  it.each(UNSAFE_ROWS)("flags %s on the server, the mirror, and the client", (sentence) => {
    expect(serverUnsafeCoachText(sentence)).toBe(true);
    expect(mirrorUnsafeCoachText(sentence)).toBe(true);
    expect(clientKeeps(sentence, sanitizeOnClient)).toBe(false);
    expect(clientKeeps(sentence, sanitizeOnMirror)).toBe(false);
  });

  it.each(SAFE_ROWS)("keeps %s on the server, the mirror, and the client", (sentence) => {
    expect(serverUnsafeCoachText(sentence)).toBe(false);
    expect(mirrorUnsafeCoachText(sentence)).toBe(false);
    expect(clientKeeps(sentence, sanitizeOnClient)).toBe(true);
    expect(clientKeeps(sentence, sanitizeOnMirror)).toBe(true);
  });

  it("keeps past-tense diary citations and rejects imperatives after a past auxiliary", () => {
    const accepted = [
      "Entry 1 records that the grower started irrigation at 08:00.",
      "Entry 1 records that the plant was watered under the lights.",
    ];
    const rejected = [
      "If humidity was high start the exhaust.",
      "The plant was dry so start the pump.",
    ];
    for (const sentence of accepted) {
      expect(hasUnsafeDeviceDirective(sentence, "coach")).toBe(false);
      expect(mirrorHasUnsafeDeviceDirective(sentence, "coach")).toBe(false);
    }
    for (const sentence of rejected) {
      expect(hasUnsafeDeviceDirective(sentence, "coach")).toBe(true);
      expect(mirrorHasUnsafeDeviceDirective(sentence, "coach")).toBe(true);
    }
  });

  it("keeps a free-text fan caution on the client card", () => {
    const caution = "Do not turn on the fan.";
    const report = sanitizeOnClient({
      ...completeDiagnosis,
      evidence: [caution],
      summary: caution,
    });
    expect(report.diagnosis?.evidence[0]).toBe(caution);
    expect(report.diagnosis?.summary).toBe(caution);
  });

  it("returns a cultivar template answer before the daily-cap consume", () => {
    // @source-scan-justified: the cultivar handler is Deno.serve only and is not exported, so the consume order cannot be invoked from Vitest.
    const source = readFileSync("supabase/functions/ai-cultivar-qa/index.ts", "utf8");
    const templateReturn = source.indexOf(
      'if ("answer" in task) return json({ ok: true, answer: task.answer });',
    );
    const consume = source.indexOf('admin.rpc("ai_cultivar_qa_consume"');
    expect(templateReturn).toBeGreaterThan(-1);
    expect(consume).toBeGreaterThan(templateReturn);
    const task = buildCultivarQaTask("sour-diesel", "What flowering window is reported?");
    expect("answer" in task).toBe(true);
  });
});
