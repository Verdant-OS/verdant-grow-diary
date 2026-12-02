/**
 * Display copy for the public /how-ai-doctor-works page.
 * The route slug stays /how-ai-doctor-works. The visible name is AI Plant Check.
 * This file does not define the AI output schema.
 */

export const HOW_AI_DOCTOR_WORKS_PATH = "/how-ai-doctor-works";

export const HOW_AI_DOCTOR_WORKS_SEO = {
  title: "How AI Plant Check Works | Verdant Grow Diary",
  description:
    "See how Verdant AI Plant Check uses logs, photos, source-labeled sensor context, evidence, confidence, and missing information to support grower-approved decisions.",
  imageAlt: "How Verdant AI Plant Check works",
} as const;

export const HOW_AI_DOCTOR_WORKS_PAGE_COPY = {
  eyebrow: "Verdant AI Plant Check",
  h1: "How AI Plant Check Works",
  healthBoundary:
    "AI Plant Check covers plant care only. It never gives advice about people's health.",
  lede: "AI Plant Check reviews your plant history, recent logs, photos, and source-labeled sensor context — then shows its evidence, confidence, missing information, and what not to do.",
  evidenceHeading: "Evidence first, not guesses",
  evidenceParagraphs: [
    "AI Plant Check does not pretend certainty from one photo or one sensor reading. The stronger your plant memory — diary entries, photos, and source-labeled sensor context — the more useful the guidance becomes.",
    'When context is thin, AI Plant Check names what is missing instead of guessing around it. A cautious "I need more information" is a valid answer.',
    "Sensor readings carry their source label at every step: live, manual, csv, demo, stale, or invalid. Bad or unknown telemetry is never treated as healthy.",
  ],
  contractHeading: "The 12-field output contract",
  contractIntro:
    "Every AI Plant Check review returns the same structured fields, so the grower always knows what was considered and what was not.",
  missingHeading: 'What "missing information" means',
  missingIntro:
    "AI Plant Check surfaces the specific gaps that would make its next review more useful. Common examples:",
  missingClose:
    "The next Quick Log or sensor snapshot the grower captures closes those gaps for the next review.",
  decisionsHeading: "Grower-approved decisions",
  decisionsParagraphs: [
    "AI Plant Check may suggest actions. The grower decides. A suggestion reaches the approval-required Action Queue only when the grower chooses to add it, and every meaningful step still waits on the grower.",
    "Verdant does not control lights, fans, irrigation, humidifiers, or other equipment. AI Plant Check cannot touch equipment. Its job is to make the next grower decision safer, not to execute it.",
  ],
  tagline: "Plant memory. Sensor truth. Grower-approved decisions.",
  creatorBetaLabel: "Read the Creator & Breeder Beta walkthrough",
  creatorBetaNote:
    ". A written walkthrough of the controlled beta; access is granted after a short walkthrough.",
  keepExploringHeading: "Keep exploring",
} as const;

type OutputField = {
  readonly title: string;
  readonly body: string;
};

/** Labels shown on this page. The model output contract is unchanged. */
export const AI_DOCTOR_OUTPUT_FIELDS: readonly OutputField[] = [
  {
    title: "Summary",
    body: "A short, plain-language read of what AI Plant Check saw in your logs, photos, and source-labeled sensor context.",
  },
  {
    title: "Likely issue",
    body: "The single most probable issue given the evidence. Named cautiously, not asserted as fact.",
  },
  {
    title: "Confidence",
    body: "How strong the evidence is. Weak context produces low confidence — never a false certainty.",
  },
  {
    title: "Evidence",
    body: "The specific logs, photos, and readings AI Plant Check used, with their source labels (live, manual, csv, demo, stale, invalid).",
  },
  {
    title: "Missing information",
    body: "What AI Plant Check did not have. Named openly instead of guessed around.",
  },
  {
    title: "Possible causes",
    body: "Alternative explanations worth ruling out before acting.",
  },
  {
    title: "Immediate action",
    body: "A cautious next step the grower can take now. AI Plant Check suggests; the grower decides.",
  },
  {
    title: "What not to do",
    body: "Actions to avoid — especially aggressive nutrient, irrigation, or high-stress moves from weak evidence.",
  },
  {
    title: "24-hour follow-up",
    body: "What to check tomorrow so the grower can tell whether the plant is responding.",
  },
  {
    title: "3-day care plan",
    body: "A short, reversible plan the grower can adjust as new logs and readings come in.",
  },
  {
    title: "Risk level",
    body: "How urgent this looks. Bad or unknown telemetry is never treated as healthy.",
  },
  {
    title: "Action Queue suggestion, if appropriate",
    body: "When useful, AI Plant Check proposes a suggestion. It reaches the approval-required Action Queue only when the grower chooses to add it, and the grower still confirms before anything is marked done.",
  },
];

export const AI_DOCTOR_MISSING_INFO_EXAMPLES: readonly string[] = [
  "No recent watering log",
  "No pH or EC context for the most recent feed",
  "Stale sensor snapshot older than the freshness window",
  "Photo-only evidence with no environmental readings",
  "Unknown medium or growth stage",
  "Missing recent feeding information",
  "Unknown pot size or reservoir volume",
  "No stated grow target for the current stage",
  "No plant history to compare earlier stress or recovery",
];
