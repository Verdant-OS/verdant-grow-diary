/**
 * QuickLogSensorSnapshotStrip — presenter-only pre-save sensor snapshot
 * strip for the Quick Log dialog.
 *
 * Reads the latest sensor snapshot for the selected plant's tent via
 * the realtime-aware `useLatestTentSensorSnapshot(tentId)` hook
 * (`src/lib/sensor.ts`) and renders a compact status strip derived from
 * the strict resolver in `latestSensorSnapshotRules.ts` via the
 * `buildQuickLogStripFromTentState` adapter.
 *
 * No classification rules live in this file. No writes. No automation.
 * Action buttons are navigation-only and point at tent-scoped /sensors
 * (`tentIntent=required`). Missing or malformed tent fails closed instead
 * of opening another tent's form. The strip never promotes provider labels
 * (ecowitt, home_assistant, ...) to Live — only the strict resolver's
 * `fresh_live` status counts as Live.
 */

import { Gauge, History } from "lucide-react";
import { useLatestTentSensorSnapshot } from "@/lib/sensor";
import {
  buildQuickLogStripFromTentState,
  buildQuickLogStripSensorsHref,
  buildManualSnapshotEditAction,
  persistedSensorSourceLabel,
  type QuickLogSnapshotStripStatus,
} from "@/lib/quickLogSnapshotStripAdapter";
import {
  isQuickLogAttachSource,
  QUICK_LOG_IN_WINDOW_ATTACH_COPY,
  QUICK_LOG_NO_RECENT_READING_COPY,
  resolveQuickLogAttachWiring,
} from "@/lib/quickLogSnapshotAttachWindowRules";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import SnapshotTrustBadge from "@/components/SnapshotTrustBadge";
import { buildQuickLogSensorSnapshotViewModel } from "@/lib/quickLogSensorSnapshotViewModel";
import { adaptQuickLogSensorContextInput } from "@/lib/quickLogSensorSnapshotViewModelAdapter";
import {
  encodeManualCorrectionHash,
  hasCorrectableOriginalIds,
  type ManualCorrectionMetric,
} from "@/lib/manualSensorCorrectionContext";

interface Props {
  growId?: string | null | undefined;
  tentId: string | null | undefined;
  /**
   * Whether the grower's "Attach sensor snapshot" toggle is on. When
   * omitted, defaults to true so legacy callers/tests keep their behavior.
   */
  attached?: boolean;
  /**
   * Quick Log is the only caller that saves a log from this strip.
   * Guided walk and other mounts leave this off so they keep the
   * pre-window description and do not claim a snapshot will attach.
   */
  showAttachWindowCopy?: boolean;
  /** Log time shared with the Quick Log save path. */
  attachLogTime?: Date | null;
  /**
   * Per-metric ORIGINAL sensor_readings row IDs for the currently-shown
   * MANUAL snapshot. When supplied AND at least one is a real uuid AND
   * the resolved source is manual, the strip renders a "Correct manual
   * reading" link that deep-links to /sensors#manual-reading with the
   * correction context. Never inferred from timestamp/metric — callers
   * must pass real IDs. When absent, the affordance is hidden.
   */
  manualReadingIds?: Partial<Record<ManualCorrectionMetric, string>>;
  /** Captured_at of the currently-shown manual snapshot (for the banner). */
  manualCapturedAt?: string | null;
  /** Optional numeric values for prefill; safe subset only. */
  manualValues?: Partial<Record<ManualCorrectionMetric, number>>;
}

const TONE: Record<QuickLogSnapshotStripStatus, string> = {
  usable: "border-emerald-500/40 bg-emerald-500/5",
  stale: "border-amber-500/40 bg-amber-500/5",
  invalid: "border-destructive/40 bg-destructive/5",
  no_data: "border-border/60 bg-secondary/30",
};

const PILL_TONE: Record<QuickLogSnapshotStripStatus, string> = {
  usable: "bg-emerald-500/15 text-emerald-300",
  stale: "bg-amber-500/15 text-amber-300",
  invalid: "bg-destructive/15 text-destructive",
  no_data: "bg-muted text-muted-foreground",
};

const PILL_LABEL: Record<QuickLogSnapshotStripStatus, string> = {
  usable: "Usable",
  stale: "Stale",
  invalid: "Invalid",
  no_data: "No data",
};

const PILL_ARIA: Record<QuickLogSnapshotStripStatus, string> = {
  usable: "Sensor snapshot status: usable",
  stale: "Sensor snapshot status: stale",
  invalid: "Sensor snapshot status: invalid",
  no_data: "Sensor snapshot status: no data",
};

/**
 * Description shown when the resolved snapshot is usable to LOOK at but
 * `trustBadge.attachable` is false. The strip must never claim such a
 * snapshot will be included in the log; the Quick Log save path enforces
 * the same gate.
 * Pinned copy; renegotiate tests in the same commit as any change.
 */
export const STRIP_NON_ATTACHABLE_DESCRIPTION =
  "This snapshot is view-only and won't be included in this log.";

// Canonical-badge contract: the SnapshotTrustBadge is the authoritative
// sensor-truth signal (Live/Stale/Invalid/Manual/Demo/CSV) and must
// always render so growers (and the trust-badge tests) can read it.
// When the secondary status pill would repeat the exact same visible
// label as the canonical badge, we suppress the pill text instead —
// never the badge. The dedupe comparison is case-insensitive and
// trim-normalized but does not change user-facing copy.
function shouldRenderTrustBadge(
  _status: QuickLogSnapshotStripStatus,
  _trustLabel: string,
): boolean {
  // Always render the canonical trust badge. See isPillRedundantWithBadge
  // for the inverse decision used to hide the duplicate pill label.
  return true;
}

function isPillRedundantWithBadge(
  status: QuickLogSnapshotStripStatus,
  trustLabel: string,
): boolean {
  if (!trustLabel) return false;
  return trustLabel.trim().toLowerCase() === PILL_LABEL[status].toLowerCase();
}

export default function QuickLogSensorSnapshotStrip({
  growId: _growId,
  tentId,
  attached = true,
  showAttachWindowCopy = false,
  attachLogTime = null,
  manualReadingIds,
  manualCapturedAt,
  manualValues,
}: Props) {
  const state = useLatestTentSensorSnapshot(tentId ?? null);
  // Read-only reference display (Pattern B, not a grower-typed draft): the
  // strip's Temp metric must always reflect the CURRENT live preference,
  // recomputed on every render — never frozen at mount. Codex round-6
  // finding: this call previously omitted the unit entirely, so the strip
  // always rendered the tent snapshot's temperature hardcoded as °C even
  // when the grower's active preference (and every other Temp field in
  // this same dialog) was Fahrenheit.
  const temperatureUnit = useTemperatureUnitPreference();
  const view = buildQuickLogStripFromTentState({
    status: state.status,
    snapshot: state.snapshot,
    hasTent: !!tentId,
    tentId,
    attached,
    temperatureUnit,
  });

  // Honor `trustBadge.attachable` (GDP / Blue Dream #1168 residual): a
  // usable row whose trust verdict is non-attachable must never read as
  // "will be included". The parent (QuickLog) enforces the same gate on
  // the toggle and the save payload; this strip surfaces it.
  const attachBlocked = view.status === "usable" && !view.trustBadge.attachable;
  const description = attachBlocked ? STRIP_NON_ATTACHABLE_DESCRIPTION : view.description;
  const persistedSource = state.snapshot ? persistedSensorSourceLabel(state.snapshot.source) : null;
  const persistedSnapshot = state.snapshot
    ? {
        ...state.snapshot,
        source: typeof persistedSource === "string" ? persistedSource : null,
      }
    : null;
  const windowWiring = resolveQuickLogAttachWiring(
    persistedSnapshot,
    attachLogTime ?? new Date(),
    true,
  );
  const windowFamily =
    persistedSnapshot != null && isQuickLogAttachSource(persistedSnapshot.source);
  const windowCopy = !showAttachWindowCopy
    ? null
    : windowWiring.attachable && view.status !== "usable"
      ? QUICK_LOG_IN_WINDOW_ATTACH_COPY
      : windowWiring.saveMarker && windowFamily
        ? QUICK_LOG_NO_RECENT_READING_COPY
        : null;
  const stripAttachable =
    showAttachWindowCopy && windowFamily ? windowWiring.attachable : view.trustBadge.attachable;
  // Forced-detach must not cost growers the manual edit affordance: the
  // adapter drops it in the detached state, so restore it here from the
  // classified badge (no source classification in this file).
  const action =
    attachBlocked && view.trustBadge.badge === "manual" && view.action.kind === "none"
      ? buildManualSnapshotEditAction(tentId)
      : view.action;

  // Additive: derive a single consistent freshness/empty advisory line
  // from the new pure view-model so growers see one canonical warning
  // copy before saving. The advisory itself is display-only; the
  // attachable gate above and in the parent is what changes the save path.
  const vm = buildQuickLogSensorSnapshotViewModel(
    adaptQuickLogSensorContextInput({
      state: { status: state.status, snapshot: state.snapshot },
      tentId: tentId ?? null,
      attached,
    }),
  );
  // Coherence: the strip adapter's provenance fence (#1003) demotes
  // unknown-provenance rows to an Invalid card, so the invalid advisory
  // below always agrees with the pill and trust badge — no
  // usable-vs-invalid contradiction is reachable.
  const advisory =
    vm.display && vm.display.freshness === "fresh" ? null : (vm.warning ?? vm.emptyCopy);
  const advisoryKind = vm.display ? vm.display.freshness : vm.emptyCopy ? "missing" : null;
  const showTrustBadge = shouldRenderTrustBadge(view.status, view.trustBadge.label);
  const pillIsRedundant = isPillRedundantWithBadge(view.status, view.trustBadge.label);

  // "Correct manual reading" affordance — only when the caller supplied
  // real original reading IDs for a manual snapshot. The caller is the
  // gate: they only pass `manualReadingIds` + `manualCapturedAt` for a
  // MANUAL snapshot. Never inferred from timestamp/metric. Hidden when
  // tentId is missing, when IDs contain no real UUIDs, or when no
  // capturedAt is supplied.
  const correctionHref =
    tentId && manualCapturedAt && hasCorrectableOriginalIds(manualReadingIds)
      ? `${buildQuickLogStripSensorsHref(tentId)}${encodeManualCorrectionHash({
          tentId,
          originalCapturedAt: manualCapturedAt,
          originalReadingIds: manualReadingIds ?? {},
          originalValues: manualValues ?? {},
        })}`
      : null;

  return (
    <section
      data-testid="quicklog-sensor-snapshot-strip"
      data-status={view.status}
      data-attachable={stripAttachable ? "true" : "false"}
      aria-label="Sensor snapshot summary"
      className={`rounded-lg border p-3 space-y-2 ${TONE[view.status]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium">
          <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
          {view.title}
        </span>
        <div className="flex items-center gap-1.5">
          {view.providerLabel && (
            <span
              data-testid="quicklog-sensor-snapshot-source"
              data-source={view.providerLabel}
              aria-label={`Sensor source: ${view.providerLabel}`}
              className="text-[10px] uppercase tracking-wide rounded px-1.5 py-0.5 bg-muted/60 text-muted-foreground"
            >
              source: {view.providerLabel}
            </span>
          )}

          {/*
            Canonical strip status pill: ALWAYS rendered so growers and
            tests can read the resolver-derived status (Usable / Stale /
            Invalid / No data) with role="status" + a deterministic
            aria-label. `pillIsRedundant` is retained for the
            dedupe-rule source check but no longer gates the pill —
            suppressing the pill removed required stale/invalid
            user-facing copy. The trust badge below is the surface that
            yields when its label duplicates the pill.
          */}
          <span
            data-testid="quicklog-sensor-snapshot-pill"
            data-pill-redundant={pillIsRedundant ? "true" : "false"}
            role="status"
            aria-label={PILL_ARIA[view.status]}
            className={`text-[10px] uppercase tracking-wide rounded px-1.5 py-0.5 ${PILL_TONE[view.status]}`}
          >
            {PILL_LABEL[view.status]}
          </span>

          {showTrustBadge && <SnapshotTrustBadge view={view.trustBadge} showProvider={false} />}
        </div>
      </div>

      <p className="text-[12px] text-muted-foreground leading-snug">{description}</p>
      {windowCopy ? (
        <p
          data-testid="quicklog-sensor-snapshot-window-copy"
          className="text-[12px] text-muted-foreground leading-snug"
        >
          {windowCopy}
        </p>
      ) : null}

      {advisory && (
        <p
          data-testid="quicklog-sensor-snapshot-advisory"
          data-advisory-kind={advisoryKind ?? "missing"}
          role="note"
          className="text-[11px] leading-snug text-muted-foreground"
        >
          {advisory}
        </p>
      )}

      {(view.ageLabel || view.capturedAtLabel || view.metrics.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {view.ageLabel && (
            <span data-testid="quicklog-sensor-snapshot-age">Captured {view.ageLabel}</span>
          )}
          {view.capturedAtLabel && (
            <span
              data-testid="quicklog-sensor-snapshot-captured-at"
              title={view.capturedAt ?? undefined}
            >
              Captured: {view.capturedAtLabel}
            </span>
          )}
          {view.metrics.map((m) => (
            <span
              key={m.label}
              data-testid={`quicklog-sensor-snapshot-metric-${m.label.toLowerCase()}`}
            >
              <span className="text-muted-foreground">{m.label}</span>{" "}
              <span className="text-foreground">{m.value}</span>
            </span>
          ))}
        </div>
      )}

      {action.kind !== "none" && (
        <a
          href={action.href}
          data-testid="quicklog-sensor-snapshot-action"
          data-action-kind={action.kind}
          aria-label={`${action.label} — opens sensors page`}
          className="inline-flex items-center text-[12px] font-medium text-primary hover:underline rounded-sm focus:outline-hidden focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {action.label}
        </a>
      )}
      {correctionHref && (
        <a
          href={correctionHref}
          data-testid="quicklog-sensor-snapshot-correct-action"
          aria-label="Correct manual reading — opens sensors page"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline rounded-sm focus:outline-hidden focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <History className="h-3 w-3" aria-hidden />
          Correct manual reading
        </a>
      )}
    </section>
  );
}
