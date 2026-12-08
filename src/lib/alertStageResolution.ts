/**
 * alertStageResolution — resolve the stage that alert/threshold surfaces
 * evaluate VPD / temperature / humidity targets against.
 *
 * Why this exists (live audit, bug #14): the Alerts surface resolved its
 * "Alert context: Using <stage> targets" header and its alert persistence
 * from `grows.stage` alone, while every environment surface rendering the
 * SAME tent readings (Dashboard Environment Snapshot, Tent Detail, Sensors)
 * uses `tents.stage`. The two columns are written by different flows —
 * Quick Log writes `grows.stage` only when the grower touches the stage
 * select; Edit Tent writes `tents.stage`; both rows start at the "seedling"
 * creation default — so either column can lag the other, and the Alerts
 * surface claimed "Seedling targets" for a grow the grower had already
 * advanced to Vegetative.
 *
 * PRECEDENCE (explicit, deterministic):
 *  1. Every value is classified with the live `normalizeVpdStage` alias
 *     table (the same normalizer the downstream classifiers use, covering
 *     legacy tokens like "Vegetative", "transition", "bloom", "flush",
 *     "curing"); values it cannot recognize drop out.
 *  2. The grow row contributes its recognized stage as one candidate.
 *  3. The tents contribute at most ONE candidate, by CONSENSUS: when every
 *     recognized tent stage normalizes to the same stage, that stage is the
 *     tent candidate; when recognized tent stages disagree with each other,
 *     no stage is resolved (rule 9). (A grow running tents at mixed
 *     stages has no single tent truth. Callers classifying a reading
 *     from one specific tent should pass only that tent's stage — the
 *     scoped Dashboard passes the snapshot-selection tents.)
 *  4. HARVEST CAP: a tent-sourced candidate that normalizes to "harvest"
 *     (incl. drying/cure/curing) is ignored while the grow row holds a
 *     recognized pre-harvest stage. Tents reach harvest/cure and then get
 *     reused — GrowLineageRepair repoints `tents.grow_id` without touching
 *     the stage — and harvest bands are null/context-only, so letting a
 *     leftover harvest tent outrank an actively-staged grow row would
 *     silently switch every stage-band alert off for a live grow. Closing
 *     out a grow's alerting is the grow row's call. (When the grow stage
 *     is unknown, an agreeing harvest tent stands — it is the only signal.)
 *  5. Between the grow candidate and the tent candidate, the MOST ADVANCED
 *     stage in progression order wins (seedling → veg → preflower →
 *     flower → late_flower → harvest): a trailing value is a stale
 *     leftover the grower stopped updating (tents and grows both start at
 *     the "seedling" creation default; Quick Log writes `grows.stage` only
 *     when the stage select is touched, Edit Tent writes `tents.stage`).
 *     The grow wins rank ties, preserving its historical primacy.
 *  6. The winner is returned as the field's RAW stored value, not the
 *     normalized token, so downstream consumers (`classifyVpdAgainstStage`,
 *     `classifyTempAgainstStage`, header copy) receive exactly the string
 *     they would have received before this helper and keep their own alias
 *     handling.
 *  7. When no candidate is recognized the result is null — callers keep
 *     their existing "no active stage target" handling. Never guess. (This
 *     is stricter than the old raw passthrough only for garbage values the
 *     classifiers already treated as stage-unknown; the header now says
 *     "no active stage" instead of echoing the garbage token.)
 *
 *  8. PLANTS (QA 2026-09-24, BUG-006): the plants in scope contribute one
 *     more candidate under the same CONSENSUS (rule 3) and HARVEST CAP
 *     (rule 4) rules. `plants.stage` is the stage the grower sets on the
 *     plant itself, and it was ignored: a single Flower plant in a grow
 *     still marked Veg had RH 60% judged by Veg (55–70%) and no alert,
 *     although Flower targets are 40–55%. Rank ties go grow > tent > plant,
 *     and omitting `plantStages` behaves exactly as before.
 *
 *  9. MIXED TENTS (Vegetation Alpha, 2026-12-07; Cheek, 2026-12-08): a tent
 *     still at the creation-default seedling (Create Tent and the tent
 *     migration) does not vote when another tent has a recognized
 *     non-seedling stage, so it cannot override the grow's stage or turn a
 *     flower grow with a seedling tent and a flower or veg tent into "no
 *     stage". When the remaining recognized tent stages still disagree, the
 *     result is null. Callers then use the stage-agnostic default band for
 *     extremes. They do not apply the grow's seedling band to flower plants.
 *     Callers that know the reading's tent pass that tent alone, so they
 *     never reach this rule.
 *
 * Net contract: tent stages can RESCUE a stale-trailing grow row (the
 * audited bug), but can never silently regress an actively-staged grow to
 * harvest/context-only. In a mixed-stage layout no stage is guessed. Every
 * path where the tents are ignored behaves exactly like the pre-resolver
 * code (grow row governs).
 *
 * Pure: no I/O, no React, no Supabase, no time.
 */
import { normalizeVpdStage, type VpdStage } from "@/lib/vpdStageTargetRules";

/** Stage progression rank. `unknown` is not a candidate and has no rank. */
const STAGE_PROGRESSION: readonly Exclude<VpdStage, "unknown">[] = [
  "seedling",
  "veg",
  "preflower",
  "flower",
  "late_flower",
  "harvest",
];

function progressionRank(stage: VpdStage): number {
  return STAGE_PROGRESSION.indexOf(stage as Exclude<VpdStage, "unknown">);
}

export interface ResolveAlertContextStageInput {
  /** The grow row's stage (raw stored value; unknown text tolerated). */
  growStage?: unknown;
  /** The grow's tents' stages (raw stored values; unknowns drop out). */
  tentStages?: ReadonlyArray<unknown> | null;
  /** Stages of the active plants in the same scope (rule 8); optional. */
  plantStages?: ReadonlyArray<unknown> | null;
}

export interface ResolvedAlertContextStage {
  /** RAW stored value of the winning field, or null when none recognized. */
  stage: string | null;
  /** The winner classified via `normalizeVpdStage`; "unknown" only when
   * `stage` is null. */
  normalizedStage: VpdStage;
  /** Which field supplied the winning stage. "grow" also covers ties. */
  source: "grow" | "tent" | "plant" | null;
}

function asRawStage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** CONSENSUS candidate (rule 3): every recognized stage must agree, else abstain. */
function consensusCandidate(stages: ReadonlyArray<unknown> | null | undefined): {
  raw: string | null;
  normalized: VpdStage;
  /** True when two recognized stages disagree (the candidate abstained). */
  disagreed: boolean;
} {
  let raw: string | null = null;
  let normalized: VpdStage = "unknown";
  for (const candidate of stages ?? []) {
    const value = asRawStage(candidate);
    if (!value) continue;
    const stage = normalizeVpdStage(value);
    if (stage === "unknown") continue;
    if (normalized === "unknown") {
      raw = value;
      normalized = stage;
    } else if (stage !== normalized) {
      return { raw: null, normalized: "unknown", disagreed: true };
    }
  }
  return { raw, normalized, disagreed: false };
}

/**
 * Tent stages that are still the creation default. A seedling tent beside a
 * tent the grower has actually staged does not vote.
 */
export class AlertTentStageVotes {
  static withoutCreationDefaultSeedlings(
    stages: ReadonlyArray<unknown> | null | undefined,
  ): ReadonlyArray<unknown> {
    const list = stages ?? [];
    let hasSeedling = false;
    let hasOther = false;
    for (const candidate of list) {
      const value = asRawStage(candidate);
      if (!value) continue;
      const stage = normalizeVpdStage(value);
      if (stage === "unknown") continue;
      if (stage === "seedling") hasSeedling = true;
      else hasOther = true;
    }
    if (!hasSeedling || !hasOther) return list;
    return list.filter((candidate) => normalizeVpdStage(asRawStage(candidate)) !== "seedling");
  }
}

const NO_STAGE: ResolvedAlertContextStage = {
  stage: null,
  normalizedStage: "unknown",
  source: null,
};

export function resolveAlertContextStage(
  input: ResolveAlertContextStageInput,
): ResolvedAlertContextStage {
  const growRaw = asRawStage(input.growStage);
  const growNormalized = growRaw ? normalizeVpdStage(growRaw) : "unknown";
  const growKnown = growNormalized !== "unknown";

  // HARVEST CAP (rule 4): a leftover harvest/cure tent or plant must not
  // switch an actively-staged grow's alerting off.
  const capHarvest = (candidate: { raw: string | null; normalized: VpdStage }) =>
    candidate.normalized === "harvest" && growKnown && growNormalized !== "harvest"
      ? { raw: null, normalized: "unknown" as VpdStage }
      : candidate;
  // MIXED TENTS (rule 9): tents at different stages leave no single stage
  // for a reading that spans them, so nothing is graded. A leftover
  // harvest/cure tent the HARVEST CAP already ignores does not count as a
  // disagreement, so it cannot switch an active grow's alerting off here
  // either.
  const harvestCapped = growKnown && growNormalized !== "harvest";
  const comparableTentStages = AlertTentStageVotes.withoutCreationDefaultSeedlings(
    (input.tentStages ?? []).filter(
      (s) => !(harvestCapped && normalizeVpdStage(asRawStage(s)) === "harvest"),
    ),
  );
  if (consensusCandidate(comparableTentStages).disagreed) return NO_STAGE;
  // The tent candidate still sees a harvest tent the cap will drop, so a
  // leftover harvest tent beside a live stage abstains instead of winning.
  const tent = capHarvest(
    consensusCandidate(AlertTentStageVotes.withoutCreationDefaultSeedlings(input.tentStages)),
  );
  const plant = capHarvest(consensusCandidate(input.plantStages));

  // Most advanced wins; ties go grow > tent > plant (rules 5 and 8). An
  // unknown grow ranks below every recognized stage, so a lone consensus
  // stands.
  let best: ResolvedAlertContextStage = growKnown
    ? { stage: growRaw, normalizedStage: growNormalized, source: "grow" }
    : NO_STAGE;
  let bestRank = growKnown ? progressionRank(growNormalized) : -1;
  for (const [candidate, source] of [
    [tent, "tent"],
    [plant, "plant"],
  ] as const) {
    if (candidate.raw !== null && progressionRank(candidate.normalized) > bestRank) {
      best = { stage: candidate.raw, normalizedStage: candidate.normalized, source };
      bestRank = progressionRank(candidate.normalized);
    }
  }
  return best;
}
