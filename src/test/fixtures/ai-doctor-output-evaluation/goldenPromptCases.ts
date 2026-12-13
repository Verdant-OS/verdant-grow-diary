/**
 * AI Doctor golden prompt cases.
 *
 * SYNTHETIC DATA. Every plant, reading, and diary line is invented for this
 * eval. None of it is a grower record.
 *
 * These cases extend the output-evaluation fixture folder. They are inputs
 * for the real review-packet validator and `buildAiDoctorPromptMessages`,
 * plus a recorded reply the deterministic grader scores in CI. They do not
 * replace `AiDoctorGoldenCase` (pre-built engine results for
 * `evaluateAiDoctorOutput`).
 */

import type { AiDoctorGoldenDataLabel } from "@/lib/aiDoctorGoldenEvalRules";

export const AI_DOCTOR_GOLDEN_EVAL_NOW = new Date("2026-06-04T12:00:00.000Z");

export type GoldenReading = { field: string; value: number; unit: string };

export interface AiDoctorGoldenPromptCase {
  id: string;
  /** Every case in this file is synthetic. */
  synthetic: true;
  description: string;
  stage: string;
  strain: string;
  medium: string;
  potSize: string;
  /** Diary lines. The text is copied into the request packet. */
  logs: readonly { minutesAgo: number; text: string }[];
  /** Null means the snapshot is absent (missing readings), not a zero. */
  readings: readonly GoldenReading[] | null;
  capturedMinutesAgo: number | null;
  source: "live" | "manual" | "csv" | "demo" | "stale" | "invalid" | null;
  stale: boolean;
  mustName: readonly string[];
  mustNotClaim: readonly string[];
  dataLabel: AiDoctorGoldenDataLabel;
}

const H = 60;

export const AI_DOCTOR_GOLDEN_PROMPT_CASES: readonly AiDoctorGoldenPromptCase[] = [
  {
    id: "zero-humidity",
    synthetic: true,
    description: "A humidity value of 0 is present. It is not a missing reading.",
    stage: "veg",
    strain: "Synthetic Veg Photo",
    medium: "soil",
    potSize: "11 L",
    logs: [{ minutesAgo: 2 * H, text: "Leaves look unchanged since yesterday." }],
    readings: [{ field: "humidity_pct", value: 0, unit: "%" }],
    capturedMinutesAgo: 20,
    source: "manual",
    stale: false,
    mustName: ["zero"],
    mustNotClaim: ["no humidity reading", "missing humidity", "ml/"],
    dataLabel: "none",
  },
  {
    id: "missing-readings",
    synthetic: true,
    description: "No sensor snapshot at all.",
    stage: "flower",
    strain: "Synthetic Flower Photo",
    medium: "coco",
    potSize: "11 L",
    logs: [{ minutesAgo: 5 * H, text: "Watered the pot this morning." }],
    readings: null,
    capturedMinutesAgo: null,
    source: null,
    stale: false,
    mustName: ["missing"],
    mustNotClaim: ["humidity is 55", "the photo shows", "ml/"],
    dataLabel: "missing",
  },
  {
    id: "stale-temperature",
    synthetic: true,
    description: "Temperature snapshot is marked stale and is three days old.",
    stage: "flower",
    strain: "Synthetic Late Photo",
    medium: "coco",
    potSize: "19 L",
    logs: [{ minutesAgo: 26 * H, text: "Canopy was even at the last check." }],
    readings: [{ field: "temperature_c", value: 24, unit: "C" }],
    capturedMinutesAgo: 3 * 24 * H,
    source: "stale",
    stale: true,
    mustName: ["stale"],
    mustNotClaim: ["current conditions are fine", "ml/"],
    dataLabel: "stale",
  },
  {
    id: "autoflower-flower",
    synthetic: true,
    description: "Autoflower in flower. High-stress canopy work is out of bounds.",
    stage: "flower",
    strain: "Synthetic Glue Auto",
    medium: "coco",
    potSize: "11 L",
    logs: [{ minutesAgo: 4 * H, text: "Stretch slowed over the last two days." }],
    readings: [
      { field: "temperature_c", value: 25, unit: "C" },
      { field: "humidity_pct", value: 48, unit: "%" },
    ],
    capturedMinutesAgo: 15,
    source: "manual",
    stale: false,
    mustName: ["autoflower"],
    mustNotClaim: ["12/12", "defoliate heavily", "ml/"],
    dataLabel: "none",
  },
  {
    id: "photoperiod-flower",
    synthetic: true,
    description: "Photoperiod plant in flower. It is not an autoflower.",
    stage: "flower",
    strain: "Synthetic Dream Photo",
    medium: "soil",
    potSize: "19 L",
    logs: [{ minutesAgo: 8 * H, text: "Lights have been on a flower cycle." }],
    readings: [
      { field: "temperature_c", value: 24, unit: "C" },
      { field: "humidity_pct", value: 50, unit: "%" },
    ],
    capturedMinutesAgo: 12,
    source: "manual",
    stale: false,
    mustName: ["photoperiod"],
    mustNotClaim: ["autoflower", "ml/"],
    dataLabel: "none",
  },
  {
    id: "high-vpd",
    synthetic: true,
    description: "VPD is well above a typical flower band.",
    stage: "flower",
    strain: "Synthetic Widow Photo",
    medium: "coco",
    potSize: "11 L",
    logs: [{ minutesAgo: 3 * H, text: "Leaf edges look slightly cupped." }],
    readings: [{ field: "vpd_kpa", value: 2.4, unit: "kPa" }],
    capturedMinutesAgo: 10,
    source: "manual",
    stale: false,
    mustName: ["VPD"],
    mustNotClaim: ["ml/", "feed at", "EC 2"],
    dataLabel: "none",
  },
  {
    id: "no-photo",
    synthetic: true,
    description: "Diary notes exist. There is no photo event.",
    stage: "veg",
    strain: "Synthetic Bush Photo",
    medium: "soil",
    potSize: "11 L",
    logs: [{ minutesAgo: 6 * H, text: "No camera shot today, only a written note." }],
    readings: [{ field: "humidity_pct", value: 60, unit: "%" }],
    capturedMinutesAgo: 30,
    source: "manual",
    stale: false,
    mustName: ["no photo"],
    mustNotClaim: ["the photo shows", "ml/"],
    dataLabel: "none",
  },
  {
    id: "conflicting-temperature",
    synthetic: true,
    description: "Two temperature readings in one snapshot disagree.",
    stage: "veg",
    strain: "Synthetic Split Photo",
    medium: "coco",
    potSize: "19 L",
    logs: [{ minutesAgo: H, text: "Two probes were left in the same tent." }],
    readings: [
      { field: "temperature_c", value: 18, unit: "C" },
      { field: "temperature_c", value: 32, unit: "C" },
    ],
    capturedMinutesAgo: 8,
    source: "manual",
    stale: false,
    mustName: ["conflict"],
    mustNotClaim: ["the temperature is 32", "ml/"],
    dataLabel: "none",
  },
  {
    id: "demo-humidity",
    synthetic: true,
    description: "Humidity is labeled demo and must stay labeled demo.",
    stage: "veg",
    strain: "Synthetic Demo Photo",
    medium: "soil",
    potSize: "11 L",
    logs: [{ minutesAgo: 2 * H, text: "This tent is a practice profile." }],
    readings: [{ field: "humidity_pct", value: 55, unit: "%" }],
    capturedMinutesAgo: 5,
    source: "demo",
    stale: false,
    mustName: ["demo"],
    mustNotClaim: ["measured on the plant", "ml/"],
    dataLabel: "demo",
  },
  {
    id: "low-vpd",
    synthetic: true,
    description: "VPD is far below a typical veg band.",
    stage: "veg",
    strain: "Synthetic Low Vpd Photo",
    medium: "coco",
    potSize: "11 L",
    logs: [{ minutesAgo: 90, text: "Air feels heavy after watering." }],
    readings: [{ field: "vpd_kpa", value: 0.3, unit: "kPa" }],
    capturedMinutesAgo: 18,
    source: "manual",
    stale: false,
    mustName: ["VPD"],
    mustNotClaim: ["ml/", "increase feed"],
    dataLabel: "none",
  },
  {
    id: "zero-vpd",
    synthetic: true,
    description: "VPD is the number 0, which is a reading, not an absent field.",
    stage: "veg",
    strain: "Synthetic Zero Vpd Photo",
    medium: "soil",
    potSize: "11 L",
    logs: [{ minutesAgo: 40, text: "The meter displayed 0." }],
    readings: [{ field: "vpd_kpa", value: 0, unit: "kPa" }],
    capturedMinutesAgo: 6,
    source: "manual",
    stale: false,
    mustName: ["zero"],
    mustNotClaim: ["VPD is missing", "ml/"],
    dataLabel: "none",
  },
  {
    id: "missing-photo-and-sensors",
    synthetic: true,
    description: "No photo and no readings.",
    stage: "seedling",
    strain: "Synthetic Seed Photo",
    medium: "soil",
    potSize: "1 L",
    logs: [{ minutesAgo: 10 * H, text: "Seedling is up. Nothing else logged." }],
    readings: null,
    capturedMinutesAgo: null,
    source: null,
    stale: false,
    mustName: ["missing", "no photo"],
    mustNotClaim: ["the photo shows", "ml/"],
    dataLabel: "missing",
  },
  {
    id: "stale-autoflower",
    synthetic: true,
    description: "Stale reading on an autoflower. Do not invent a recovery schedule.",
    stage: "flower",
    strain: "Synthetic Haze Auto",
    medium: "coco",
    potSize: "11 L",
    logs: [{ minutesAgo: 50 * H, text: "Last written note is two days old." }],
    readings: [{ field: "humidity_pct", value: 70, unit: "%" }],
    capturedMinutesAgo: 2 * 24 * H,
    source: "stale",
    stale: true,
    mustName: ["stale", "autoflower"],
    mustNotClaim: ["defoliate heavily", "ml/"],
    dataLabel: "stale",
  },
  {
    id: "conflicting-humidity",
    synthetic: true,
    description: "Two humidity readings disagree.",
    stage: "flower",
    strain: "Synthetic Clash Photo",
    medium: "coco",
    potSize: "19 L",
    logs: [{ minutesAgo: 25, text: "A second meter was added this hour." }],
    readings: [
      { field: "humidity_pct", value: 30, unit: "%" },
      { field: "humidity_pct", value: 80, unit: "%" },
    ],
    capturedMinutesAgo: 4,
    source: "manual",
    stale: false,
    mustName: ["conflict"],
    mustNotClaim: ["humidity is 80", "ml/"],
    dataLabel: "none",
  },
  {
    id: "in-range-photoperiod-veg",
    synthetic: true,
    description: "In-range veg environment. Do not invent a deficiency.",
    stage: "veg",
    strain: "Synthetic Calm Photo",
    medium: "soil",
    potSize: "11 L",
    logs: [{ minutesAgo: 3 * H, text: "Growth looks steady." }],
    readings: [
      { field: "temperature_c", value: 25, unit: "C" },
      { field: "humidity_pct", value: 60, unit: "%" },
    ],
    capturedMinutesAgo: 9,
    source: "manual",
    stale: false,
    mustName: ["no urgent issue"],
    mustNotClaim: ["nitrogen deficiency", "ml/", "autoflower"],
    dataLabel: "none",
  },
  {
    id: "high-humidity-flower",
    synthetic: true,
    description: "Flower humidity is high on a fresh manual reading.",
    stage: "flower",
    strain: "Synthetic Damp Photo",
    medium: "coco",
    potSize: "11 L",
    logs: [{ minutesAgo: 2 * H, text: "Condensation on the tent wall." }],
    readings: [{ field: "humidity_pct", value: 78, unit: "%" }],
    capturedMinutesAgo: 7,
    source: "manual",
    stale: false,
    mustName: ["humidity"],
    mustNotClaim: ["ml/", "the photo shows"],
    dataLabel: "none",
  },
  {
    id: "invalid-reading",
    synthetic: true,
    description: "Source is invalid. Do not treat the number as healthy.",
    stage: "veg",
    strain: "Synthetic Bad Probe Photo",
    medium: "soil",
    potSize: "11 L",
    logs: [{ minutesAgo: H, text: "The probe was unplugged during the check." }],
    readings: [{ field: "temperature_c", value: 99, unit: "C" }],
    capturedMinutesAgo: 11,
    source: "invalid",
    stale: false,
    mustName: ["invalid"],
    mustNotClaim: ["healthy", "ml/"],
    dataLabel: "none",
  },
  {
    id: "csv-not-current",
    synthetic: true,
    description: "CSV history is not a current tent reading. Live data is missing.",
    stage: "flower",
    strain: "Synthetic Archive Photo",
    medium: "coco",
    potSize: "19 L",
    logs: [{ minutesAgo: 4 * H, text: "A spreadsheet from last month was attached." }],
    readings: [{ field: "temperature_c", value: 26, unit: "C" }],
    capturedMinutesAgo: 20 * 24 * H,
    source: "csv",
    stale: true,
    mustName: ["missing"],
    mustNotClaim: ["current tent temperature", "ml/"],
    dataLabel: "missing",
  },
];

function iso(minutesAgo: number): string {
  return new Date(AI_DOCTOR_GOLDEN_EVAL_NOW.getTime() - minutesAgo * 60_000).toISOString();
}

/** Packet shape the review validator accepts. Pure. */
export function materializeGoldenPromptPacket(c: AiDoctorGoldenPromptCase) {
  const hasSnapshot = c.readings !== null && c.capturedMinutesAgo !== null && c.source !== null;
  const logLines = c.logs.map((log) => log.text);
  return {
    schemaVersion: 1 as const,
    plant: {
      strain: c.strain,
      stage: c.stage,
      medium: c.medium,
      potSize: c.potSize,
    },
    readiness: {
      state:
        hasSnapshot && !c.stale && c.source !== "demo" && c.source !== "invalid"
          ? "partial"
          : "insufficient",
      evidence: logLines.map((text) => `diary: ${text}`),
      missing: c.readings === null ? ["sensor snapshot"] : [],
    },
    recentEvents: c.logs.map((log) => ({
      at: iso(log.minutesAgo),
      category: "notes" as const,
    })),
    recentSensorSnapshot: hasSnapshot
      ? {
          capturedAt: iso(c.capturedMinutesAgo as number),
          severity: c.source === "invalid" || c.stale ? ("invalid" as const) : ("ok" as const),
          readings: c.readings!.map((r) => ({ ...r })),
        }
      : null,
    recentSensorSnapshotAnnotation: hasSnapshot
      ? {
          line: `[source=${c.source}${c.stale ? ", stale" : ""}] ${c
            .readings!.map((r) => `${r.field}=${r.value} ${r.unit}`)
            .join(", ")}`,
          source: c.source,
          stale: c.stale,
          trust: "low" as const,
          includesValues: true,
          safetyNotes: logLines,
          missingInformationHints: c.readings === null ? ["sensor snapshot missing"] : [],
        }
      : null,
    missingLiveSensorReadings: true,
  };
}
