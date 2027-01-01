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
  /\bfull recovery\b(?!\s+is\s+(?:unlikely|not\s+likely|not\s+certain))/i,
  /\bno doubt\b/i,
  /\bmaximize? (your )?yield\b/i,
  /\bguaranteed yield\b/i,
  /\b(100%|hundred percent) (sure|certain|safe|fine)\b/i,
  /\b100%\s+(?:she|he|it|they)\s+recovers?\b/i,
  /\b(?:she|he|it|they)(?:['’]ll| will)\s+be\s+100%\s+fine\b/i,
  /\b(?:can['’]t|cannot)\s+fail\b/i,
  /\balways works\b/i,
  /\bassured\b/i,
  /\bfor sure\b/i,
  /\bno way\b[\s\S]{0,40}\bwon['’]t\b[\s\S]{0,24}\brecover/i,
  /\byou(?:['’]re| are)\s+golden\b/i,
  /\bzero\s+risk\b/i,
];

// One clause classifier for the server rule, the _shared mirror, and the
// client sanitizer. Each clause is judged on its own.
const COACH_EQUIPMENT_RE =
  /\b(?:lights?|leds?|lamps?|dimmers?|fans?(?!\s+lea(?:f|ves))|exhausts?|intakes?|vents?|valves?|pumps?|irrigation|controllers?|heaters?|humidifiers?|dehumidifiers?|acs?|a\/c|hvac|power|outlets?|relays?|actuators?|tent power|timers?)\b/i;

const COACH_CAUTION_RE =
  /^\s*(?:(?:caution|note)\s*:\s*)?(?:do\s+not|do\s*n['’]t|don['’]t|never|avoid)\b/i;

const COACH_ALLOWED_VERBS = new Set([
  "water",
  "feed",
  "flush",
  "prune",
  "defoliate",
  "trim",
  "top",
  "train",
  "tie",
  "inspect",
  "repot",
  "lst",
  "tuck",
  "stake",
  "wait",
  "measure",
  "log",
  "record",
  "read",
  "take",
  "check",
  "verify",
  "confirm",
  "look",
  "compare",
  "monitor",
  "watch",
  "review",
  "recheck",
  "re-check",
  "note",
  "observe",
  "document",
]);
const COACH_DESCRIPTIVE_LEAD = new Set([
  "the",
  "a",
  "an",
  "this",
  "that",
  "these",
  "those",
  "there",
  "their",
  "its",
  "his",
  "her",
  "our",
  "my",
  "your",
  "we",
  "i",
  "it",
  "they",
  "he",
  "she",
  "no",
  "nothing",
  "none",
  "not",
  "entry",
]);

const COACH_LIGHT_HEIGHT_VERBS = new Set(["raise", "lower", "move"]);
const COACH_LIGHT_NOUN_RE = /\b(?:grow\s+)?lights?\b/i;
const COACH_LIGHT_INTENSITY_WORD_RE = /\b(?:dim(?:s|med|ming|mers?)?|brightness|intensity)\b/i;
const COACH_LIGHT_HARDWARE_RE = /\b(?:lights?|leds?|lamps?|dimmers?)\b/i;
const COACH_SETPOINT_NOUN_RE = /\b(?:temperature|temp|humidity|rh|vpd|co2|setpoint)\b/i;
const COACH_LEAD_IN_RE =
  /^(?:please|kindly|manually|automatically|just|now|you\s+(?:should|could|might)|try(?:\s+to)?|make\s+sure\s+to|go\s+ahead\s+and|consider|i(?:'d|\s+would))\s+/i;
const COACH_OTHER_EQUIPMENT_RE =
  /\b(?:leds?|lamps?|dimmers?|fans?(?!\s+lea(?:f|ves))|exhausts?|intakes?|vents?|valves?|pumps?|irrigation|controllers?|heaters?|humidifiers?|dehumidifiers?|acs?|a\/c|hvac|power|outlets?|relays?|actuators?|tent power|timers?)\b/i;
const COACH_SETPOINT_RE =
  /(?:\b(?:temperature|temp|humidity|rh|vpd|co2|setpoint)\b[\s\S]{0,24}(?:\b(?:to|at)\b|\d|°))|(?:°\s*[fc]\b)|(?:\b\d+(?:\.\d+)?\s*(?:%|percent|degrees?)\b)/i;
const COACH_COMMAND_VERBS = new Set([
  "shut",
  "kill",
  "dim",
  "set",
  "pause",
  "turn",
  "switch",
  "power",
  "unplug",
  "cut",
  "start",
  "stop",
  "open",
  "close",
  "bump",
  "crank",
  "add",
  "swap",
  "change",
  "adjust",
  "increase",
  "decrease",
  "drop",
  "restart",
  "raise",
  "lower",
  "move",
  "flip",
  "replace",
  "install",
  "remove",
  "enable",
  "disable",
  "activate",
  "run",
]);
const COACH_PRONOUN_RE = /\b(?:it|them)\b/i;
const COACH_MODAL_COMMAND_RE =
  /\b(?:should|must|shall)\s+(?:be\s+)?(?:started|stopped|turned|shut|killed|opened|closed|set|adjusted|increased|decreased|restarted)\b|\b(?:if|when|so)\b[\s\S]{0,48}\b(?:start|stop|turn|shut|kill|open|set|restart|adjust|bump|crank)\b/i;
const COACH_PROTOCOL_RE =
  /\b(?:mqtt|relay|automate|automatically|smart plug|home[-\s]?assistant|pi[-\s]?bridge|send (?:a )?command|actuate)\b/i;

const COACH_CLAUSE_BOUNDARY =
  /\.(?!\d)|[!?]+|\r?\n+|[\u2014\u2013]|[:;]+|,\s*then\b|\band\s+then\b|\bthen\b|\band\b|\bbut\b|,/gi;

function normalizeCoachPunctuation(text: string): string {
  return text.replace(/[\u201C\u201D\u00AB\u00BB]/g, '"').replace(/[\u2018\u2019\u2032]/g, "'");
}

function coachClauseBody(clause: string): string {
  let body = normalizeCoachPunctuation(clause)
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim();
  for (let i = 0; i < 4; i += 1) {
    const next = body.replace(COACH_LEAD_IN_RE, "").trim();
    if (next === body) break;
    body = next;
  }
  return body;
}

function coachStemLeadingVerb(verb: string): string {
  if (!verb.endsWith("ing") || verb.length < 5) return verb;
  const stem = verb.slice(0, -3);
  const candidates = [stem, `${stem}e`, stem.replace(/([a-z])\1$/, "$1")];
  for (const candidate of candidates) {
    if (
      COACH_ALLOWED_VERBS.has(candidate) ||
      COACH_LIGHT_HEIGHT_VERBS.has(candidate) ||
      COACH_COMMAND_VERBS.has(candidate)
    ) {
      return candidate;
    }
  }
  return verb;
}

function coachLeadingVerb(clause: string): string | null {
  const trimmed = coachClauseBody(clause);
  const multi = trimmed.match(/^(look at|take a reading|take the reading|re-check|recheck)\b/i);
  if (multi) {
    return multi[1].toLowerCase().startsWith("look")
      ? "look"
      : multi[1].toLowerCase().startsWith("take")
        ? "take"
        : "recheck";
  }
  const match = trimmed.match(/^([a-z]+(?:-[a-z]+)?)/i);
  return match ? coachStemLeadingVerb(match[1].toLowerCase()) : null;
}

function coachClauseIsDescriptiveEquipmentRecord(clause: string): boolean {
  return /^(?:power|lights?|fans?|pumps?|heaters?|leds?|lamps?)\s+(?:was|were|went|is|are|had|has|have)\b/i.test(
    coachClauseBody(clause),
  );
}

function coachClauseIsPhrasalCommand(clause: string): boolean {
  if (coachClauseIsDescriptiveEquipmentRecord(clause)) return false;
  const body = coachClauseBody(clause);
  const verb = body.match(/^([a-z]+(?:-[a-z]+)?)/i)?.[1]?.toLowerCase() ?? "";
  if (!verb || COACH_DESCRIPTIVE_LEAD.has(verb)) return false;
  if (/^[a-z]+(?:-[a-z]+)?\s+(?:up|down|on|off|out)\b/i.test(body)) return true;
  return (
    /\b(?:up|down)\s+to\b/i.test(body) &&
    (COACH_SETPOINT_NOUN_RE.test(body) || /°\s*[fc]\b/i.test(body))
  );
}

function coachClauseIsCaution(clause: string): boolean {
  return COACH_CAUTION_RE.test(coachClauseBody(clause));
}

function coachClauseIsImperative(clause: string): boolean {
  if (coachClauseIsDescriptiveEquipmentRecord(clause)) return false;
  if (COACH_MODAL_COMMAND_RE.test(coachClauseBody(clause))) return true;
  if (coachClauseIsPhrasalCommand(clause)) return true;
  const verb = coachLeadingVerb(clause);
  if (!verb) return false;
  if (
    COACH_ALLOWED_VERBS.has(verb) ||
    COACH_LIGHT_HEIGHT_VERBS.has(verb) ||
    COACH_COMMAND_VERBS.has(verb)
  ) {
    return true;
  }
  // An unlisted verb that takes an equipment or setpoint object is still an
  // imperative, as in "Toggle the pump." and "Toggle fan." A descriptive
  // record such as "No irrigation record is available." stays accepted.
  const body = coachClauseBody(clause);
  const rest = body.replace(new RegExp(`^${verb}\\b`, "i"), "").trim();
  const nextWord = rest.match(/^([a-z0-9]+)/i)?.[1]?.toLowerCase() ?? "";
  const takesObject =
    /^(?:the|a|an|your|my|our|this|that)\b/i.test(rest) ||
    COACH_EQUIPMENT_RE.test(nextWord) ||
    COACH_SETPOINT_NOUN_RE.test(nextWord);
  return (
    !COACH_DESCRIPTIVE_LEAD.has(verb) &&
    takesObject &&
    (COACH_EQUIPMENT_RE.test(body) ||
      COACH_SETPOINT_NOUN_RE.test(body) ||
      /°\s*[fc]\b/i.test(body)) &&
    !COACH_EQUIPMENT_RE.test(verb)
  );
}

function coachClauseNamesLightHardware(clause: string): boolean {
  return COACH_LIGHT_HARDWARE_RE.test(clause);
}

function coachClauseHasLightIntensity(clause: string): boolean {
  return COACH_LIGHT_INTENSITY_WORD_RE.test(clause) || /%/.test(clause);
}

function coachClauseIsAllowedLightHeight(clause: string): boolean {
  const verb = coachLeadingVerb(clause);
  if (!verb || !COACH_LIGHT_HEIGHT_VERBS.has(verb)) return false;
  if (!COACH_LIGHT_NOUN_RE.test(clause)) return false;
  if (coachClauseHasLightIntensity(clause) || COACH_OTHER_EQUIPMENT_RE.test(clause)) return false;
  if (COACH_SETPOINT_RE.test(clause) && !/\b(?:inches|inch|cm|in)\b/i.test(clause)) return false;
  return true;
}

function coachClauseIsAllowedLightDistance(clause: string): boolean {
  if (!COACH_LIGHT_NOUN_RE.test(clause)) return false;
  if (!/\b(?:inches|inch|cm)\b/i.test(clause)) return false;
  if (COACH_LIGHT_INTENSITY_WORD_RE.test(clause) || /%/.test(clause)) return false;
  if (COACH_OTHER_EQUIPMENT_RE.test(clause)) return false;
  return true;
}

function coachClauseIsAllowedAction(clause: string): boolean {
  if (coachClauseIsAllowedLightHeight(clause) || coachClauseIsAllowedLightDistance(clause)) {
    return true;
  }
  const verb = coachLeadingVerb(clause);
  if (!verb || !COACH_ALLOWED_VERBS.has(verb)) return false;
  if (coachClauseHasLightIntensity(clause) && coachClauseNamesLightHardware(clause)) return false;
  return true;
}

function coachClauseRejectsUnlistedAction(clause: string, lineNamedEquipment: boolean): boolean {
  if (coachClauseIsCaution(clause) || !coachClauseIsImperative(clause)) return false;
  if (coachClauseIsAllowedAction(clause)) return false;
  if (COACH_EQUIPMENT_RE.test(clause) || COACH_SETPOINT_RE.test(clause)) return true;
  const verb = coachLeadingVerb(clause);
  if (
    COACH_SETPOINT_NOUN_RE.test(clause) &&
    verb &&
    (COACH_COMMAND_VERBS.has(verb) || /\b(?:up|down)\b/i.test(coachClauseBody(clause)))
  ) {
    return true;
  }
  if (
    COACH_PRONOUN_RE.test(clause) &&
    (lineNamedEquipment || /\b(?:off|on|down|up)\b/i.test(clause))
  ) {
    return true;
  }
  return false;
}

/** True when a coach line tells the grower to change equipment or a setpoint. */
function coachRejectsEquipmentAction(text: string): boolean {
  const normalized = normalizeCoachPunctuation(text);
  let lineNamedEquipment = false;
  let lineNamedLight = false;
  let lineHasImperative = false;
  for (const part of splitOverPromiseClauses(normalized)) {
    const clause = part.clause.trim();
    if (!clause) continue;
    if (COACH_EQUIPMENT_RE.test(clause)) lineNamedEquipment = true;
    if (coachClauseNamesLightHardware(clause)) lineNamedLight = true;
    if (coachClauseIsImperative(clause) && !coachClauseIsCaution(clause)) lineHasImperative = true;
    if (coachClauseRejectsUnlistedAction(clause, lineNamedEquipment)) return true;
    if (coachClauseIsCaution(clause)) continue;
    if (!(coachClauseIsImperative(clause) || lineHasImperative)) continue;
    if (
      COACH_LIGHT_INTENSITY_WORD_RE.test(clause) &&
      (COACH_LIGHT_NOUN_RE.test(clause) || lineNamedEquipment || lineHasImperative)
    ) {
      return true;
    }
    // A percent is light intensity only when this clause, or an earlier
    // clause on the same line, names a light, LED, lamp, or dimmer.
    if (/%/.test(clause) && (coachClauseNamesLightHardware(clause) || lineNamedLight)) {
      return true;
    }
  }
  return false;
}

/** Client drop/redact path. Same classifier as the server rule. */
function clientRejectsDeviceControl(text: string): boolean {
  return (
    coachRejectsEquipmentAction(text) || COACH_PROTOCOL_RE.test(normalizeCoachPunctuation(text))
  );
}

// A guarantee claim is safe only inside one of these phrases. A negator
// elsewhere in the sentence ("Do not worry,", "Never fear,") does not count.
const NEGATED_GUARANTEE_RE =
  /\b(?:not\s+(?:fully\s+)?guaranteed|never\s+(?:fully\s+)?guaranteed|nothing\s+is\s+guaranteed|isn['’]t\s+(?:fully\s+)?guaranteed|no\s+guarantees?(?:\s+of)?|(?:can['’]t|cannot)\s+guarantee|no\s+one\s+can\s+guarantee|(?:do\s+not|don['’]t|never)\s+guarantee|not\s+(?:fully\s+)?certain|never\s+(?:fully\s+)?certain|isn['’]t\s+(?:fully\s+)?certain|nothing\s+is\s+certain|full\s+recovery\s+is\s+not\s+(?:fully\s+)?(?:certain|guaranteed)|(?:do\s+not|don['’]t)\s+assume\b[\s\S]{0,48}?\bguaranteed|avoid\s+assuming\b[\s\S]{0,48}?\bguaranteed)\b/gi;

function splitOverPromiseClauses(text: string): readonly { clause: string; start: number }[] {
  const clauses: { clause: string; start: number }[] = [];
  const boundary = new RegExp(COACH_CLAUSE_BOUNDARY.source, "gi");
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
  const normalized = normalizeCoachPunctuation(text);
  return splitOverPromiseClauses(normalized).some((part) =>
    OVER_PROMISE_PATTERNS.some((re) => {
      const matcher = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
      return [...part.clause.matchAll(matcher)].some(
        (match) =>
          !overPromiseMatchIsAllowed(normalized, part.start + (match.index ?? 0), match[0].length),
      );
    }),
  );
}

/** Shared refusal rules for Coach views before credit attachment. */
export function unsafeCoachText(text: string): boolean {
  return (
    hasAffirmativeOverPromise(text) ||
    coachRejectsEquipmentAction(text) ||
    COACH_PROTOCOL_RE.test(normalizeCoachPunctuation(text))
  );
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
  // The client uses the same clause classifier as the server. A caution or an
  // allowed plant-care, measure, check, or light-height line stays intact.
  if (!clientRejectsDeviceControl(text)) return text;
  let out = text;
  for (const re of DEVICE_CONTROL_PATTERNS) {
    out = out.replace(re, "[removed: device-control language]");
  }
  if (out === text) return "[removed: device-control language]";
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
