/**
 * Pure rules for the redesigned Dashboard.
 * No React, no Supabase, no clock. Callers inject readings and ids.
 */

import { isHumidityStuckExtreme } from "@/lib/sensorTruthRules";
import { isStuckZeroOrHundredPct } from "@/lib/ecowittTentSnapshotV0Rules";
import { vpdAllowed, type ReadingSlot } from "@/lib/fieldNotebookViewModel";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import {
  selectDashboardSensorEvidenceRows,
  type DashboardSensorEvidenceRow,
} from "@/lib/dashboardSensorEvidenceRules";
import { classifyPpfd } from "@/lib/ppfdRules";
import { resolveSensorObservationTime } from "@/lib/sensorObservationTimeRules";
import { formatAgeLabel } from "@/lib/sensorSnapshotFreshnessRules";
import { isCurrentStateStale } from "@/lib/sensorTruthCanon";
import {
  defaultAlertTimestampFormatter,
  formatAlertReasonForDisplay,
} from "@/lib/alertReasonDisplayRules";
import type { TemperatureUnitPreference } from "@/lib/temperatureUnitPreference";

export type DashboardReadingWord = "fresh" | "stale" | "missing" | "not trusted";

export interface DashboardTentChoice {
  id: string;
  name: string;
  growId: string | null;
  growName: string | null;
  stage: string | null;
}

export interface DashboardPlantChoice {
  id: string;
  name: string;
  tentId: string;
  lastNote: string;
  /** False until this plant's diary read has finished. Omitted means known. */
  lastLogKnown?: boolean;
  stage: string | null;
}

export interface DashboardLogTarget {
  tentId: string;
  tentName: string;
  growId: string;
  plantId: string | null;
  plantName: string | null;
}

export interface DashboardReadingTile {
  label: "TEMP" | "RH" | "VPD" | "LIGHT";
  value: string | null;
  word: DashboardReadingWord;
  source: string | null;
  ageLabel: string | null;
}

/**
 * Phone log bar sits on the existing MobileNav.
 * MobileNav is `bottom-2` (0.5rem) plus `h-16` (4rem) plus the 1px top and
 * bottom border plus the safe-area inset.
 */
export const DASHBOARD_REDESIGN_LOG_BAR_BOTTOM =
  "calc(0.5rem + 4rem + 2px + env(safe-area-inset-bottom, 0px) + var(--analytics-consent-banner-offset, 0px))";

/** Opaque seal under the log bar so page text cannot show through the nav gap. */
export const DASHBOARD_REDESIGN_GAP_SEAL_CLASS = "dashboard-redesign-gap-seal";

export function dashboardRedesignLogBarBottom(): string {
  return DASHBOARD_REDESIGN_LOG_BAR_BOTTOM;
}

export function selectDashboardTent(
  tents: readonly DashboardTentChoice[],
  selectedTentId: string | null,
): DashboardTentChoice | null {
  if (tents.length === 0) return null;
  if (selectedTentId) {
    const match = tents.find((tent) => tent.id === selectedTentId);
    if (match) return match;
  }
  return tents[0] ?? null;
}

export function plantsInTent(
  plants: readonly DashboardPlantChoice[],
  tentId: string,
): DashboardPlantChoice[] {
  return plants
    .filter((plant) => plant.tentId === tentId)
    .slice()
    .sort((a, b) => {
      const aUnchecked = a.lastNote.trim() === "" ? 0 : 1;
      const bUnchecked = b.lastNote.trim() === "" ? 0 : 1;
      if (aUnchecked !== bUnchecked) return aUnchecked - bUnchecked;
      return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    });
}

export function visiblePlants(
  plants: readonly DashboardPlantChoice[],
  showAll: boolean,
): DashboardPlantChoice[] {
  if (showAll || plants.length <= 3) return plants.slice();
  return plants.slice(0, 3);
}

/**
 * The save target is the tent on screen, or the chosen plant in that tent.
 * A missing grow id fails closed so a log cannot be filed under another grow.
 */
export function resolveDashboardLogTarget(input: {
  tent: DashboardTentChoice | null;
  plantId: string | null;
  plants: readonly DashboardPlantChoice[];
}): DashboardLogTarget | null {
  const tent = input.tent;
  if (!tent || !tent.growId) return null;
  if (!input.plantId) {
    return {
      tentId: tent.id,
      tentName: tent.name,
      growId: tent.growId,
      plantId: null,
      plantName: null,
    };
  }
  const plant = input.plants.find((row) => row.id === input.plantId && row.tentId === tent.id);
  if (!plant) return null;
  return {
    tentId: tent.id,
    tentName: tent.name,
    growId: tent.growId,
    plantId: plant.id,
    plantName: plant.name,
  };
}

export function dashboardLogDestinationLabel(target: DashboardLogTarget): string {
  return target.plantName ?? target.tentName;
}

function numericFromDisplay(value: string | null): number | null {
  if (value === null) return null;
  const match = value.trim().match(/^-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}

function slotWord(slot: ReadingSlot | undefined, stuck: boolean): DashboardReadingWord {
  if (!slot || slot.value === null || slot.value.trim() === "") return "missing";
  if (stuck) return "not trusted";
  const source = (slot.source ?? "").toLowerCase();
  if (source.includes("stale") || source.includes("historical")) return "stale";
  if (
    source.includes("degraded") ||
    source.includes("needs verification") ||
    source.includes("invalid") ||
    source.includes("unknown")
  ) {
    return "not trusted";
  }
  return "fresh";
}

function ppfdObservedMs(row: DashboardSensorEvidenceRow): number {
  const at = resolveSensorObservationTime(row);
  const ms = at === null ? Number.NaN : Date.parse(at);
  return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
}

/**
 * Newest trusted PPFD row for one tent. Field-notebook slots omit PPFD, so
 * the Light tile reads the same evidence rows the Dashboard already loaded.
 * A missing row stays absent. An implausible value is labeled not trusted.
 */
export function dashboardPpfdSlotFromRows(
  rows: readonly DashboardSensorEvidenceRow[] | undefined,
  nowMs: number,
): ReadingSlot | null {
  const candidates = selectDashboardSensorEvidenceRows(rows ?? []).filter(
    (row) => row.metric === "ppfd" || row.metric === "ppfd_umol_m2_s",
  );
  if (candidates.length === 0) return null;
  const newest = candidates.slice().sort((a, b) => ppfdObservedMs(b) - ppfdObservedMs(a))[0];
  if (!newest) return null;
  const classified = classifyPpfd(newest.value);
  if (classified.kind === "unknown") return null;
  const capturedAt = resolveSensorObservationTime(newest);
  const capturedAtMs = capturedAt === null ? null : Date.parse(capturedAt);
  const ageLabel =
    capturedAtMs !== null && Number.isFinite(capturedAtMs)
      ? formatAgeLabel(Math.max(0, nowMs - capturedAtMs))
      : null;
  if (classified.kind === "invalid") {
    return {
      label: "PPFD",
      value: `${classified.value} µmol`,
      source: "invalid",
      ageLabel,
      capturedAtMs: capturedAtMs !== null && Number.isFinite(capturedAtMs) ? capturedAtMs : null,
    };
  }
  const source = (newest.source ?? "").trim().toLowerCase();
  const stale =
    capturedAt !== null &&
    isCurrentStateStale(capturedAt, { now: nowMs, source: newest.source ?? null });
  return {
    label: "PPFD",
    value: `${Math.round(classified.value)} µmol`,
    source: stale ? "stale" : source || "unknown",
    ageLabel,
    capturedAtMs: capturedAtMs !== null && Number.isFinite(capturedAtMs) ? capturedAtMs : null,
  };
}

export function withDashboardPpfdSlot(
  slots: readonly ReadingSlot[] | undefined,
  ppfd: ReadingSlot | null,
): ReadingSlot[] {
  const withoutLight = (slots ?? []).filter((slot) => slot.label !== "PPFD");
  return ppfd ? [...withoutLight, ppfd] : withoutLight;
}

export function buildDashboardReadingTiles(
  slots: readonly ReadingSlot[] | undefined,
): DashboardReadingTile[] {
  const byLabel = new Map((slots ?? []).map((slot) => [slot.label, slot]));
  const temp = byLabel.get("TEMP");
  const rh = byLabel.get("RH");
  const vpd = byLabel.get("VPD");
  const light = byLabel.get("PPFD");
  const rhNumber = numericFromDisplay(rh?.value ?? null);
  const rhStuck =
    rhNumber !== null && (isHumidityStuckExtreme(rhNumber) || isStuckZeroOrHundredPct(rhNumber));
  const tempStuck = false;
  const vpdOk =
    temp && rh && vpdAllowed(temp, rh) && !rhStuck && vpd?.value != null && vpd.value.trim() !== "";

  const tiles: DashboardReadingTile[] = [
    {
      label: "TEMP",
      value: tempStuck || !temp?.value ? null : temp.value,
      word: slotWord(temp, tempStuck),
      source: temp?.source ?? null,
      ageLabel: temp?.ageLabel ?? null,
    },
    {
      label: "RH",
      value: rhStuck || !rh?.value ? null : rh.value,
      word: slotWord(rh, rhStuck),
      source: rh?.source ?? null,
      ageLabel: rh?.ageLabel ?? null,
    },
    {
      label: "VPD",
      value: vpdOk ? (vpd?.value ?? null) : null,
      word: vpdOk ? slotWord(vpd, false) : "missing",
      source: vpdOk ? (vpd?.source ?? null) : null,
      ageLabel: vpdOk ? (vpd?.ageLabel ?? null) : null,
    },
    {
      label: "LIGHT",
      value: light?.value && light.value.trim() !== "" ? light.value : null,
      word: slotWord(light, false),
      source: light?.source ?? null,
      ageLabel: light?.ageLabel ?? null,
    },
  ];
  return tiles;
}

export function readingWordCopy(word: DashboardReadingWord): string {
  switch (word) {
    case "fresh":
      return DASHBOARD_REDESIGN_COPY.fresh;
    case "stale":
      return DASHBOARD_REDESIGN_COPY.stale;
    case "missing":
      return DASHBOARD_REDESIGN_COPY.missing;
    case "not trusted":
      return DASHBOARD_REDESIGN_COPY.notTrusted;
    default: {
      const _exhaustive: never = word;
      return _exhaustive;
    }
  }
}

export function newDashboardIdempotencyKey(nowMs: number, nonce: string): string {
  return `dash-${nowMs}-${nonce}`.slice(0, 200);
}

/**
 * Logs that open the legacy Quick Log form, which saves only to one plant.
 * Water, note, and feed accept the whole tent and are not listed.
 */
export const DASHBOARD_PLANT_REQUIRED_ACTIVITIES = ["photo", "issue_observation"] as const;

export function dashboardActivityNeedsPlant(activityId: string): boolean {
  return (DASHBOARD_PLANT_REQUIRED_ACTIVITIES as readonly string[]).includes(activityId);
}

export type DashboardAttentionCoverage =
  "complete" | "partial-alerts" | "partial-suggestions" | "unknown";

/**
 * Whether Needs attention for one tent is complete. A read only covers the
 * tent when it was made for that tent's grow. `alertsGrowId` null means the
 * alert read covered every grow.
 */
export function dashboardAttentionCoverage(input: {
  tentGrowId: string | null;
  alertsKnown: boolean;
  alertsGrowId: string | null;
  pendingKnown: boolean;
  pendingGrowId: string | null;
}): DashboardAttentionCoverage {
  const alertsOk =
    input.alertsKnown && (input.alertsGrowId === null || input.alertsGrowId === input.tentGrowId);
  const pendingOk =
    input.pendingKnown && input.pendingGrowId !== null && input.pendingGrowId === input.tentGrowId;
  if (alertsOk && pendingOk) return "complete";
  if (alertsOk) return "partial-suggestions";
  if (pendingOk) return "partial-alerts";
  return "unknown";
}

export interface DashboardAlertContext {
  firstSeen: string;
  range: string;
}

// Stage names can be more than one word: "late flower range", "pre-flower range".
const PAREN_RANGE_RE = /\(((?:configured target|[a-z]+(?:[ _-][a-z]+)* range) [^()]+)\)/i;
const SENTENCE_RANGE_RE = /(Configured target .+?)\.(?=\s|$)/;
/** Configured targets print the unit once ("20–26°C"); give both bounds a unit to convert. */
const SHARED_CELSIUS_PAIR_RE = /(-?\d+(?:\.\d+)?)–(-?\d+(?:\.\d+)?°C)/g;

/**
 * First-seen date and evaluated range for a saved alert row. The range is
 * read from the wording Verdant's alert rules store ("<stage> range",
 * "default range", "configured target") and shown in the grower's temperature
 * unit. A reason in any other wording says the range was not recorded.
 */
export function dashboardAlertContext(
  input: { firstSeenAt: string | null | undefined; reason: string | null | undefined },
  formatTimestamp: (date: Date) => string = defaultAlertTimestampFormatter,
  temperatureUnit: TemperatureUnitPreference = "celsius",
): DashboardAlertContext {
  const seenMs = input.firstSeenAt ? Date.parse(input.firstSeenAt) : Number.NaN;
  const firstSeen = Number.isFinite(seenMs)
    ? DASHBOARD_REDESIGN_COPY.alertFirstSeen(formatTimestamp(new Date(seenMs)))
    : DASHBOARD_REDESIGN_COPY.alertFirstSeenMissing;
  const stored =
    temperatureUnit === "fahrenheit"
      ? input.reason?.replace(SHARED_CELSIUS_PAIR_RE, "$1°C–$2")
      : input.reason;
  const reason = formatAlertReasonForDisplay(stored, { temperatureUnit, formatTimestamp });
  const match = reason.match(PAREN_RANGE_RE) ?? reason.match(SENTENCE_RANGE_RE);
  const raw = match?.[1]?.trim() ?? "";
  const range = raw
    ? raw.charAt(0).toUpperCase() + raw.slice(1)
    : DASHBOARD_REDESIGN_COPY.alertRangeMissing;
  return { firstSeen, range };
}

const AUDIT_FROM_ALERT_RE = /^Created from persisted alert [0-9a-f-]{8,}\.?$/i;
const AUDIT_FROM_PLANT_CHECK_RE = /^Created from AI Doctor session [\w-]{8,}\.?$/i;

/**
 * Recent logs text for one row. Only Action Queue events are rewritten, and
 * only the system audit notes Verdant generates with internal ids. Grower
 * notes and stored rows are left as they are.
 */
export function dashboardRecentDetail(item: {
  kind: string;
  detail?: string | null;
}): string | null {
  const detail = item.detail ?? null;
  if (item.kind !== "action_event" || !detail) return detail;
  const text = detail.trim();
  if (AUDIT_FROM_ALERT_RE.test(text)) return DASHBOARD_REDESIGN_COPY.auditFromAlert;
  if (AUDIT_FROM_PLANT_CHECK_RE.test(text)) return DASHBOARD_REDESIGN_COPY.auditFromPlantCheck;
  return detail;
}
