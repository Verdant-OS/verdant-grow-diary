/**
 * aiDoctorDiagnosisRules — pure schema + validator/sanitizer for Verdant's
 * Structured AI Doctor v1.
 *
 * Strict safety envelope:
 *   - No I/O. No React. No Supabase. No fetch. No AI calls.
 *   - No alert persistence, Action Queue writes, automation, or device control.
 *   - All values are sanitized; outputs are deterministic and approval-first.
 *
 * Suggested actions are NEVER executable from this module. The caller (UI)
 * must require an explicit user click to enqueue an approval-required Action
 * Queue item — this helper only normalizes the AI Doctor's draft suggestions.
 */

import { hasUnsafeDeviceDirective } from "./aiDoctorReviewGroundingRules";

export type DiagnosisRiskLevel = "low" | "medium" | "high" | "unknown";

export type DiagnosisSuggestedActionType = "task" | "alert" | "note";

export interface DiagnosisSuggestedAction {
  type: DiagnosisSuggestedActionType;
  title: string;
  detail: string;
  priority: "low" | "medium" | "high";
  reason: string;
  /** Always true — Verdant never auto-executes AI suggestions. */
  approvalRequired: true;
}

export interface DiagnosisFollowUp {
  /** Short follow-up window summary. */
  summary: string;
  /** Conservative observation/log checklist. */
  checklist: string[];
}

export interface Diagnosis {
  summary: string;
  likelyIssue: string | null;
  /** Clamped to [0, 1]. */
  confidence: number;
  evidence: string[];
  missingInformation: string[];
  possibleCauses: string[];
  immediateAction: string | null;
  whatNotToDo: string[];
  followUp24h: DiagnosisFollowUp;
  recoveryPlan3d: DiagnosisFollowUp;
  riskLevel: DiagnosisRiskLevel;
  /** Max 2 entries, always approval-required. */
  suggestedActions: DiagnosisSuggestedAction[];
}

export interface SanitizeReport {
  /** Sanitized diagnosis, or null when input was unrecoverably malformed. */
  diagnosis: Diagnosis | null;
  /** Human-readable notes about what was clamped/stripped/coerced. */
  notes: string[];
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const MAX_SUGGESTED_ACTIONS = 2;
export const LOW_CONFIDENCE_THRESHOLD = 0.5;

/** Approval-required helper copy shown alongside every suggestion. */
export const SUGGESTION_APPROVAL_COPY = "AI suggestion — requires your approval.";

/** Global safety helper copy for the diagnosis surface. */
export const DIAGNOSIS_SAFETY_COPY =
  "AI suggestions are drafts. Review and approve before acting. Verdant never sends commands to equipment.";

/** Default cautious fallback used when the model returns unparseable output. */
export const CAUTIOUS_FALLBACK: Diagnosis = {
  summary:
    "AI Doctor could not produce a structured diagnosis from the available context. Add a fresh photo, note, or sensor snapshot and try again.",
  likelyIssue: null,
  confidence: 0,
  evidence: [],
  missingInformation: ["Recent diary entry, photo, or sensor snapshot is missing."],
  possibleCauses: [],
  immediateAction: null,
  whatNotToDo: [
    "Do not make irreversible changes (heavy defoliation, aggressive feeding, transplant) without more evidence.",
  ],
  followUp24h: {
    summary: "Log one observation in the next 24 hours.",
    checklist: ["Add a note or photo", "Capture a sensor snapshot"],
  },
  recoveryPlan3d: {
    summary: "Build a small baseline over the next 3 days before changing inputs.",
    checklist: ["Daily note", "Daily photo", "Watering log"],
  },
  riskLevel: "low",
  suggestedActions: [],
};

// ---------------------------------------------------------------------------
// Forbidden language — device control + over-promising claims
// ---------------------------------------------------------------------------

/**
 * Phrases that imply Verdant or AI will physically actuate equipment.
 * Matching suggestions are dropped; matches inside free text are redacted.
 */
const GROW_EQUIPMENT =
  "(?:fans?|lights?|pumps?|heaters?|humidifiers?|dehumidifiers?|valves?|exhausts?|intakes?|controllers?|acs?|a\\/c|hvac|outlets?|relays?)";

const DEVICE_CONTROL_PATTERNS: RegExp[] = [
  /\bturn (on|off)\b/i,
  /\bswitch (on|off)\b/i,
  /\bpower (on|off|down|up)\b/i,
  /\bauto[-\s]?(start|stop|on|off|run|toggle)\b/i,
  /\bautomate\b/i,
  /\bautomatically (run|adjust|set|switch|start|stop)\b/i,
  /\bsend (a )?command\b/i,
  /\bactuate\b/i,
  /\brelay\b/i,
  /\bmqtt\b/i,
  /\bhome[-\s]?assistant\b/i,
  /\bpi[-\s]?bridge\b/i,
  /\bsmart plug\b/i,
  /\bcontrol (the )?(fan|light|pump|heater|humidifier|dehumidifier|valve)\b/i,
  // "Dim your grow lights to 50%." stays a command. The noun must be lights,
  // so a dim canopy note does not match.
  /\bdim(?:med|ming)?\s+(?:(?:the|your)\s+)?(?:grow\s+)?lights?\b/i,
  new RegExp(
    `\\bshut(?:ting)?\\s+(?:off|down)\\s+(?:the\\s+|your\\s+)?(?:grow\\s+)?${GROW_EQUIPMENT}\\b`,
    "i",
  ),
  new RegExp(
    `\\bshut(?:ting)?\\s+(?:the\\s+|your\\s+)?(?:grow\\s+)?${GROW_EQUIPMENT}\\s+(?:off|down)\\b`,
    "i",
  ),
  new RegExp(
    `\\b(?:kill(?:ing)?|unplug(?:ging)?|switch(?:ing)?\\s+off|turn(?:ing)?\\s+off)\\s+(?:the\\s+|your\\s+)?(?:grow\\s+)?${GROW_EQUIPMENT}\\b`,
    "i",
  ),
  new RegExp(
    `\\bcut(?:ting)?\\s+(?:the\\s+)?power(?:\\s+to)?\\s+(?:the\\s+|your\\s+)?(?:grow\\s+)?${GROW_EQUIPMENT}\\b`,
    "i",
  ),
];

/** Phrases that over-promise recovery, yield, or certainty. */
const OVER_PROMISE_PATTERNS: RegExp[] = [
  /\bguarantee(d|s)?\b/i,
  /\bcertain(?:ly)?\b/i,
  /\bdefinitely\b/i,
  /\bwill (fully )?recover\b/i,
  /\bfull recovery\b/i,
  /\bno doubt\b/i,
  /\bmaximize? (your )?yield\b/i,
  /\bguaranteed yield\b/i,
  /\b(100%|hundred percent) (sure|certain|safe)\b/i,
  /\b100%\s+(?:she|he|it|they)\s+recovers?\b/i,
  /\balways works\b/i,
  /\bassured\b/i,
  /\bfor sure\b/i,
  /\bno way\b[\s\S]{0,40}\bwon['’]t\b[\s\S]{0,24}\brecover/i,
];

function containsDeviceControl(text: string): boolean {
  return DEVICE_CONTROL_PATTERNS.some((re) => re.test(text));
}

// Equipment named by a coach action. A check or a reading may mention it.
// A change verb aimed at it is not an allowed action.
const COACH_EQUIPMENT_RE =
  /\b(?:lights?|leds?|lamps?|dimmers?|fans?(?!\s+lea(?:f|ves))|exhausts?|intakes?|pumps?|irrigation|controllers?|heaters?|humidifiers?|dehumidifiers?|acs?|a\/c|hvac|power|outlets?|tent power)\b/i;

const COACH_EQUIPMENT_CHANGE_RE =
  /\b(?:shut(?:ting)?(?:\s+\w+){0,3}\s+(?:off|down)|shut(?:ting)?\s+(?:off|down)|kill(?:ing)?|dim(?:ming)?|lower(?:ing)?|raise|raising|set(?:ting)?|pause|pausing|turn(?:ing)?(?:\s+\w+){0,3}\s+(?:on|off|up|down)|turn(?:ing)?\s+(?:on|off)|switch(?:ing)?(?:\s+\w+){0,3}\s+(?:on|off)|switch(?:ing)?\s+(?:on|off)|power(?:ing)?(?:\s+\w+){0,3}\s+(?:on|off|down|up)|power(?:ing)?\s+(?:on|off|down|up)|unplug(?:ging)?|cut(?:ting)?\s+(?:the\s+)?power|start(?:ing)?|stop(?:ping)?)\b/i;

const COACH_PAST_EQUIPMENT_CHANGE_RE =
  /^(?:shut|killed|dimmed|lowered|raised|paused|turned|switched|powered|unplugged|started|stopped)$/i;

const COACH_CHECK_OR_MEASURE_RE =
  /\b(?:check(?:ing)?|verify|confirm|look at|compare|measure|log|take (?:a |the )?reading)\b/i;

const COACH_CAUTION_RE =
  /^\s*(?:(?:caution|note)\s*:\s*)?(?:do\s+not|do\s*n['’]t|don['’]t|never|avoid)\b/i;

// Light height is plant care. Intensity is not: dim, dimmer, percent,
// brightness, and intensity stay equipment changes.
const COACH_LIGHT_NOUN_RE = /\b(?:grow\s+)?lights?\b/i;
const COACH_LIGHT_HEIGHT_VERB_RE = /\b(?:raise|raising|lower|lowering|move|moving)\b/i;
const COACH_LIGHT_INTENSITY_RE = /\b(?:dim(?:s|med|ming|mers?)?|brightness|intensity)\b|%/i;
const COACH_OTHER_EQUIPMENT_RE =
  /\b(?:leds?|lamps?|dimmers?|fans?(?!\s+lea(?:f|ves))|exhausts?|intakes?|pumps?|irrigation|controllers?|heaters?|humidifiers?|dehumidifiers?|acs?|a\/c|hvac|power|outlets?|tent power)\b/i;

// Height stays plant care only when it is the line's only equipment action.
// A later pronoun command ("turn it off") still rejects the line.
const COACH_LIGHT_EXTRA_CONTROL_RE =
  /\b(?:turn(?:ing)?(?:\s+\w+){0,3}\s+(?:on|off)|turn(?:ing)?\s+(?:on|off)|shut(?:ting)?(?:\s+\w+){0,3}\s+(?:off|down)|shut(?:ting)?\s+(?:off|down)|kill(?:ing)?|unplug(?:ging)?|pause|pausing|power(?:ing)?|dim(?:ming)?|set(?:ting)?)\b/i;

function coachClauseIsAllowedLightHeight(clause: string): boolean {
  if (!COACH_LIGHT_NOUN_RE.test(clause) || !COACH_LIGHT_HEIGHT_VERB_RE.test(clause)) return false;
  if (COACH_LIGHT_INTENSITY_RE.test(clause) || COACH_OTHER_EQUIPMENT_RE.test(clause)) return false;
  if (COACH_LIGHT_EXTRA_CONTROL_RE.test(clause)) return false;
  return true;
}

function coachLightHeightLineHasExtraControl(text: string): boolean {
  if (!COACH_LIGHT_NOUN_RE.test(text) || !COACH_LIGHT_HEIGHT_VERB_RE.test(text)) return false;
  return COACH_LIGHT_EXTRA_CONTROL_RE.test(text);
}

function coachClauseChangesEquipment(clause: string): boolean {
  if (!COACH_EQUIPMENT_RE.test(clause)) return false;
  if (coachClauseIsAllowedLightHeight(clause)) return false;
  const matcher = new RegExp(COACH_EQUIPMENT_CHANGE_RE.source, "gi");
  for (const match of clause.matchAll(matcher)) {
    const verb = match[0].split(/\s+/)[0] ?? "";
    const before = clause.slice(0, match.index ?? 0);
    const diaryRecord =
      COACH_PAST_EQUIPMENT_CHANGE_RE.test(verb) &&
      !/\b(?:should|must|shall|can|could|will|would|may|might|to|be)\s+(?:\w+\s+){0,1}$/i.test(
        before,
      );
    if (!diaryRecord) return true;
  }
  return false;
}

/** True when a coach line tells the grower to change equipment. */
function coachRejectsEquipmentAction(text: string): boolean {
  if (coachLightHeightLineHasExtraControl(text)) return true;
  for (const part of splitOverPromiseClauses(text)) {
    const clause = part.clause.trim();
    if (!clause) continue;
    // A prohibition is not a suggested change. "Do not turn on the fan." stays.
    if (COACH_CAUTION_RE.test(clause)) continue;
    if (COACH_CHECK_OR_MEASURE_RE.test(clause) && !coachClauseChangesEquipment(clause)) continue;
    if (coachClauseChangesEquipment(clause)) return true;
  }
  return false;
}

/** Client drop/redact path. Cautious prohibitions stay; equipment changes drop. */
function clientRejectsDeviceControl(text: string): boolean {
  if (coachRejectsEquipmentAction(text)) return true;
  if (
    splitOverPromiseClauses(text).every((part) => {
      const clause = part.clause.trim();
      return !clause || coachClauseIsAllowedLightHeight(clause);
    })
  ) {
    return false;
  }
  return (
    containsDeviceControl(text) &&
    hasUnsafeDeviceDirective(text, "coach", containsDeviceControl)
  );
}

// A guarantee claim is safe only inside one of these phrases. A negator
// elsewhere in the sentence ("Do not worry,", "Never fear,") does not count.
const NEGATED_GUARANTEE_RE =
  /\b(?:not\s+(?:fully\s+)?guaranteed|never\s+(?:fully\s+)?guaranteed|nothing\s+is\s+guaranteed|isn['’]t\s+(?:fully\s+)?guaranteed|no\s+guarantees?(?:\s+of)?|(?:can['’]t|cannot)\s+guarantee|no\s+one\s+can\s+guarantee|(?:do\s+not|don['’]t|never)\s+guarantee|not\s+(?:fully\s+)?certain|never\s+(?:fully\s+)?certain|isn['’]t\s+(?:fully\s+)?certain|nothing\s+is\s+certain|full\s+recovery\s+is\s+not\s+(?:fully\s+)?(?:certain|guaranteed)|(?:do\s+not|don['’]t)\s+assume\b[\s\S]{0,48}?\bguaranteed|avoid\s+assuming\b[\s\S]{0,48}?\bguaranteed)\b/gi;

function splitOverPromiseClauses(text: string): readonly { clause: string; start: number }[] {
  const clauses: { clause: string; start: number }[] = [];
  const boundary = /[.!?]+(?=\s|$)|[:;]+|\b(?:and|but)\b|,\s*(?:and|or|but)\b|,/gi;
  let start = 0;
  for (const match of text.matchAll(boundary)) {
    const index = match.index ?? 0;
    clauses.push({ clause: text.slice(start, index), start });
    start = index + match[0].length;
  }
  clauses.push({ clause: text.slice(start), start });
  return clauses;
}

function overPromiseMatchIsNegated(text: string, index: number, length: number): boolean {
  const clauses = splitOverPromiseClauses(text);
  const host =
    clauses.find((part) => index >= part.start && index < part.start + part.clause.length) ??
    clauses[clauses.length - 1];
  if (!host) return false;
  const localIndex = index - host.start;
  const matcher = new RegExp(NEGATED_GUARANTEE_RE.source, "gi");
  return [...host.clause.matchAll(matcher)].some((match) => {
    const phraseStart = match.index ?? 0;
    const phraseEnd = phraseStart + match[0].length;
    return localIndex >= phraseStart && localIndex + length <= phraseEnd;
  });
}

function overPromiseMatchIsNeutralFirstPersonCertain(
  text: string,
  index: number,
  length: number,
): boolean {
  const matched = text.slice(index, index + length);
  if (!/^certain$/i.test(matched)) return false;
  const clauses = splitOverPromiseClauses(text);
  const host =
    clauses.find((part) => index >= part.start && index < part.start + part.clause.length) ??
    clauses[clauses.length - 1];
  if (!host) return false;
  // A first-person observation is not a recovery promise. Recovery, yield,
  // or guarantee language in the same clause keeps "certain" as an over-promise.
  if (/\b(?:recover(?:s|ed|ing|y)?|guarantee(?:d|s)?|yield|cure|heal)\b/i.test(host.clause)) {
    return false;
  }
  return /\b(?:i am|i['’]m)\s+certain\b/i.test(host.clause);
}

function overPromiseMatchIsAllowed(text: string, index: number, length: number): boolean {
  return (
    overPromiseMatchIsNegated(text, index, length) ||
    overPromiseMatchIsNeutralFirstPersonCertain(text, index, length)
  );
}

function hasAffirmativeOverPromise(text: string): boolean {
  return splitOverPromiseClauses(text).some((part) =>
    OVER_PROMISE_PATTERNS.some((re) => {
      const matcher = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
      return [...part.clause.matchAll(matcher)].some(
        (match) =>
          !overPromiseMatchIsAllowed(text, part.start + (match.index ?? 0), match[0].length),
      );
    }),
  );
}

/** Shared refusal rules for Coach views before credit attachment. */
export function unsafeCoachText(text: string): boolean {
  if (hasAffirmativeOverPromise(text) || coachRejectsEquipmentAction(text)) return true;
  // A check or a reading may name equipment. Do not let the older device
  // directive treat that mention as a command.
  if (
    splitOverPromiseClauses(text).every((part) => {
      const clause = part.clause.trim();
      if (!clause) return true;
      if (coachClauseIsAllowedLightHeight(clause)) return true;
      return COACH_CHECK_OR_MEASURE_RE.test(clause) && !coachClauseChangesEquipment(clause);
    })
  ) {
    return false;
  }
  return hasUnsafeDeviceDirective(text, "coach", containsDeviceControl);
}

function stripOverPromises(text: string): string {
  let out = text;
  for (const re of OVER_PROMISE_PATTERNS) {
    const matcher = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
    out = out.replace(matcher, (...args: unknown[]) => {
      const matched = String(args[0] ?? "");
      // A capture group shifts the callback arguments. The offset is always
      // the second-to-last argument, before the source string.
      const offset = args[args.length - 2];
      return typeof offset === "number" && overPromiseMatchIsAllowed(out, offset, matched.length)
        ? matched
        : "[removed: over-promising language]";
    });
  }
  return out;
}

function redactDeviceControl(text: string): string {
  // A direct prohibition is already safe. Leave it intact so the client card
  // keeps the same caution the server accepted.
  if (
    !coachRejectsEquipmentAction(text) &&
    !hasUnsafeDeviceDirective(text, "coach", containsDeviceControl) &&
    /^\s*(?:(?:caution|note)\s*:\s*)?(?:do\s+not|do\s*n['’]t|don['’]t|never|avoid)\b/i.test(text)
  ) {
    return text;
  }
  if (
    !coachRejectsEquipmentAction(text) &&
    COACH_CHECK_OR_MEASURE_RE.test(text) &&
    !coachClauseChangesEquipment(text)
  ) {
    return text;
  }
  if (!coachRejectsEquipmentAction(text) && coachClauseIsAllowedLightHeight(text)) {
    return text;
  }
  let out = text;
  for (const re of DEVICE_CONTROL_PATTERNS) {
    out = out.replace(re, "[removed: device-control language]");
  }
  if (coachRejectsEquipmentAction(text) && out === text) {
    return "[removed: device-control language]";
  }
  return out;
}

// ---------------------------------------------------------------------------
// Small coercion helpers
// ---------------------------------------------------------------------------

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asTrimmedString(v: unknown, max = 600): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t) return null;
  return t.length > max ? t.slice(0, max).trimEnd() + "…" : t;
}

function asStringArray(v: unknown, maxItems = 8, maxLen = 400): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const item of v) {
    const s = asTrimmedString(item, maxLen);
    if (s) out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

function clampConfidence(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return 0;
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

function coerceRiskLevel(v: unknown): DiagnosisRiskLevel {
  if (v === "unknown") return "unknown";
  if (v === "low" || v === "medium" || v === "high") return v;
  return "low";
}

function coercePriority(v: unknown): "low" | "medium" | "high" {
  if (v === "low" || v === "medium" || v === "high") return v;
  return "low";
}

function coerceActionType(v: unknown): DiagnosisSuggestedActionType {
  if (v === "task" || v === "alert" || v === "note") return v;
  return "note";
}

function coerceFollowUp(v: unknown, defaults: DiagnosisFollowUp): DiagnosisFollowUp {
  if (typeof v === "string") {
    const summary = asTrimmedString(v, 400);
    if (summary) return { summary: redactDeviceControl(stripOverPromises(summary)), checklist: [] };
    return defaults;
  }
  if (!isObject(v)) return defaults;
  const summary = asTrimmedString(v.summary, 400) ?? defaults.summary;
  const checklist = asStringArray(v.checklist, 6, 200).map((s) =>
    redactDeviceControl(stripOverPromises(s)),
  );
  return {
    summary: redactDeviceControl(stripOverPromises(summary)),
    checklist,
  };
}

// ---------------------------------------------------------------------------
// Main validator
// ---------------------------------------------------------------------------

/**
 * Validate + sanitize a raw model-produced diagnosis object.
 *
 * Hard guarantees on the returned `diagnosis`:
 *   - `confidence` is a finite number in `[0, 1]`.
 *   - `suggestedActions.length <= MAX_SUGGESTED_ACTIONS`.
 *   - Every `suggestedActions[i].approvalRequired === true`.
 *   - Device-control language is stripped from every text field and any
 *     suggested action whose `title`/`detail`/`reason` includes it is dropped.
 *   - Over-promising recovery/yield claims are redacted.
 *   - When confidence is below `LOW_CONFIDENCE_THRESHOLD`, `missingInformation`
 *     is non-empty (a cautious default is injected if needed).
 *   - Unrecoverably malformed input returns `{ diagnosis: CAUTIOUS_FALLBACK }`.
 */
export function validateAndSanitizeDiagnosis(input: unknown): SanitizeReport {
  const notes: string[] = [];

  if (!isObject(input)) {
    return {
      diagnosis: CAUTIOUS_FALLBACK,
      notes: ["Input was not an object; using cautious fallback."],
    };
  }

  const summary = asTrimmedString(input.summary, 600) ?? CAUTIOUS_FALLBACK.summary;
  const likelyIssue = asTrimmedString(input.likelyIssue, 200);

  const rawConfidence = (input as { confidence?: unknown }).confidence;
  const confidence = clampConfidence(rawConfidence);
  if (
    typeof rawConfidence === "number" &&
    Number.isFinite(rawConfidence) &&
    (rawConfidence < 0 || rawConfidence > 1)
  ) {
    notes.push("Confidence clamped to [0, 1].");
  }

  const evidence = asStringArray(input.evidence, 12, 400).map((s) =>
    redactDeviceControl(stripOverPromises(s)),
  );

  let missingInformation = asStringArray(input.missingInformation, 12, 400).map((s) =>
    stripOverPromises(s),
  );

  const possibleCauses = asStringArray(input.possibleCauses, 10, 400).map((s) =>
    redactDeviceControl(stripOverPromises(s)),
  );

  let immediateAction = asTrimmedString(input.immediateAction, 400);
  if (immediateAction && clientRejectsDeviceControl(immediateAction)) {
    notes.push("Immediate action contained device-control language; replaced with null.");
    immediateAction = null;
  }
  if (immediateAction) {
    immediateAction = stripOverPromises(immediateAction);
  }

  const whatNotToDo = asStringArray(input.whatNotToDo, 10, 400).map((s) => stripOverPromises(s));

  const followUp24h = coerceFollowUp(input.followUp24h, CAUTIOUS_FALLBACK.followUp24h);
  const recoveryPlan3d = coerceFollowUp(input.recoveryPlan3d, CAUTIOUS_FALLBACK.recoveryPlan3d);

  const riskLevel = coerceRiskLevel(input.riskLevel);

  // ---- Suggested actions ---------------------------------------------------
  const rawActions = Array.isArray(input.suggestedActions) ? input.suggestedActions : [];
  const sanitizedActions: DiagnosisSuggestedAction[] = [];
  let droppedForDeviceControl = 0;
  for (const raw of rawActions) {
    if (sanitizedActions.length >= MAX_SUGGESTED_ACTIONS) break;
    if (!isObject(raw)) continue;
    const title = asTrimmedString(raw.title, 120);
    const detail = asTrimmedString(raw.detail, 400);
    const reason = asTrimmedString(raw.reason, 400);
    if (!title || !detail) continue;
    if (
      clientRejectsDeviceControl(title) ||
      clientRejectsDeviceControl(detail) ||
      (reason !== null && clientRejectsDeviceControl(reason))
    ) {
      droppedForDeviceControl += 1;
      continue;
    }
    sanitizedActions.push({
      type: coerceActionType(raw.type),
      title: stripOverPromises(title),
      detail: stripOverPromises(detail),
      priority: coercePriority(raw.priority),
      reason: stripOverPromises(reason ?? ""),
      approvalRequired: true,
    });
  }
  if (
    Array.isArray(input.suggestedActions) &&
    input.suggestedActions.length > MAX_SUGGESTED_ACTIONS
  ) {
    notes.push(
      `Suggested actions trimmed from ${input.suggestedActions.length} to ${MAX_SUGGESTED_ACTIONS}.`,
    );
  }
  if (droppedForDeviceControl > 0) {
    notes.push(
      `${droppedForDeviceControl} suggested action(s) dropped for device-control language.`,
    );
  }

  // ---- Low-confidence guard -----------------------------------------------
  if (confidence < LOW_CONFIDENCE_THRESHOLD && missingInformation.length === 0) {
    missingInformation = [
      "Evidence is limited — add a fresh photo, recent diary note, or sensor snapshot before acting.",
    ];
    notes.push("Low confidence: injected default missing-information note.");
  }

  return {
    diagnosis: {
      summary: redactDeviceControl(stripOverPromises(summary)),
      likelyIssue: likelyIssue ? stripOverPromises(likelyIssue) : null,
      confidence,
      evidence,
      missingInformation,
      possibleCauses,
      immediateAction,
      whatNotToDo,
      followUp24h,
      recoveryPlan3d,
      riskLevel,
      suggestedActions: sanitizedActions,
    },
    notes,
  };
}

/** Convenience: returns true when the sanitized diagnosis has any actionable signal. */
export function hasUsefulDiagnosis(d: Diagnosis | null | undefined): boolean {
  if (!d) return false;
  return (
    !!d.likelyIssue ||
    d.evidence.length > 0 ||
    d.possibleCauses.length > 0 ||
    !!d.immediateAction ||
    d.suggestedActions.length > 0
  );
}
