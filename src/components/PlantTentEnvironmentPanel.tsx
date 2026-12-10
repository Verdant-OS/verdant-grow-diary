import VpdStageMissingBadge from "@/components/VpdStageMissingBadge";
import { Link } from "@/lib/react-router-compat";
import { ArrowRight, Box, Gauge, NotebookPen } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { usePlantTentLatestReadings } from "@/hooks/usePlantTentLatestReadings";
import { usePlantManualEnvironmentReadings } from "@/hooks/usePlantManualEnvironmentReadings";
import {
  combinePlantEnvironmentReads,
  mergePlantTentReadingsWithManualEvents,
} from "@/lib/plantManualEnvironmentEventRules";
import { useNowTick } from "@/hooks/useNowTick";
import {
  buildPlantEnvironmentReadView,
  buildPlantTentEnvironmentView,
  PLANT_ENVIRONMENT_NO_VERIFIED_READING_COPY,
  selectPlantCurrentEnvironmentRows,
  selectPlantRecentHistoryRows,
} from "@/lib/plantTentEnvironmentRules";
import { buildRecentSensorSnapshotHistory } from "@/lib/recentSensorSnapshotHistoryRules";
import { SOURCE_LABEL, formatValue, snapshotFromReadings } from "@/lib/sensorSnapshot";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import {
  convertCelsiusForDisplay,
  getTemperatureUnitSymbol,
} from "@/lib/temperatureUnitPreference";
import {
  classifyVpdAgainstStage,
  normalizeVpdStage,
  VPD_STAGE_HELPER_TEXT,
} from "@/lib/vpdStageTargetRules";
import {
  buildPlantQuickLogPrefill,
  PLANT_QUICKLOG_PREFILL_EVENT,
} from "@/lib/plantQuickLogPrefillRules";

import { tentDetailPath } from "@/lib/routes";

interface Props {
  tentId: string | null | undefined;
  tentName?: string | null;
  plantId?: string | null;
  plantName?: string | null;
  growId?: string | null;
  /** Plant cultivation stage — drives stage-aware VPD classification. */
  plantStage?: string | null;
}

export default function PlantTentEnvironmentPanel({
  tentId,
  tentName,
  plantId,
  plantName,
  growId,
  plantStage,
}: Props) {
  const nowMs = useNowTick();
  const enabled = !!tentId;
  const temperatureUnit = useTemperatureUnitPreference();
  const temperatureUnitSymbol = getTemperatureUnitSymbol(temperatureUnit);
  const readingsQuery = usePlantTentLatestReadings(tentId ?? null);
  const manualQuery = usePlantManualEnvironmentReadings(tentId ?? null, plantId ?? null);
  // Every row, each labeled with its own source.
  const rows = enabled
    ? mergePlantTentReadingsWithManualEvents(readingsQuery.data ?? [], manualQuery.data ?? [])
    : [];
  // Only rows the Dashboard would also accept may stand as the current reading:
  // a simulated or unverified row never shows as this tent's environment.
  const currentRows = enabled
    ? selectPlantCurrentEnvironmentRows(readingsQuery.data, manualQuery.data)
    : [];
  // Both reads gate the panel: a pending, paused or failed manual read must
  // not let older sensor rows present as current; Retry refetches both.
  const environmentRead = combinePlantEnvironmentReads({
    sensor: readingsQuery,
    manual: manualQuery,
    manualEnabled: enabled && !!plantId,
  });
  const readView = buildPlantEnvironmentReadView({
    ...environmentRead,
    enabled,
    hasCachedReadings: rows.length > 0,
  });
  const view = buildPlantTentEnvironmentView(currentRows, nowMs, temperatureUnit);
  // Recent Sensor Readings leaves out simulated and demo rows.
  const recent = buildRecentSensorSnapshotHistory(selectPlantRecentHistoryRows(rows), {
    limit: 5,
  });
  const prefill = buildPlantQuickLogPrefill({ plantId, plantName, growId, tentId, tentName });
  const snap = enabled ? snapshotFromReadings(currentRows) : null;
  const vpdClassification = classifyVpdAgainstStage({
    value: snap?.vpd ?? null,
    stage: plantStage ?? null,
    stale: view.stale,
  });

  function openQuickLog() {
    if (!prefill) return;
    window.dispatchEvent(new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, { detail: prefill }));
  }

  return (
    <Card data-testid="plant-tent-environment-panel" className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base flex items-center gap-2">
          <Gauge className="h-4 w-4" /> Current Environment
        </CardTitle>
        {tentId ? (
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-7 px-2 gap-1"
            data-testid="plant-tent-environment-view-tent"
          >
            <Link to={tentDetailPath(tentId)}>
              <Box className="h-3.5 w-3.5" /> View Tent <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="text-sm">
        {readView.message ? (
          <div className="mb-3 space-y-2">
            <p role="status" className="text-muted-foreground">
              {readView.message}
            </p>
            {readView.kind === "error" ? (
              <Button
                variant="outline"
                size="sm"
                disabled={!readView.canRetry}
                onClick={() => environmentRead.refetch()}
              >
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}
        {!enabled ? (
          <p className="text-muted-foreground" data-testid="plant-tent-environment-empty-no-tent">
            Assign this plant to a tent to see its latest environment context.
          </p>
        ) : !view.hasReadings ? (
          readView.kind === "ready" ? (
            rows.length > 0 ? (
              <p
                className="text-muted-foreground"
                data-testid="plant-tent-environment-empty-no-verified-reading"
              >
                {PLANT_ENVIRONMENT_NO_VERIFIED_READING_COPY}
              </p>
            ) : (
              <p
                className="text-muted-foreground"
                data-testid="plant-tent-environment-empty-no-readings"
              >
                No sensor readings found for this tent yet.
              </p>
            )
          ) : null
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {tentName ? <span>{tentName}</span> : null}
              {view.capturedAt ? (
                <span data-testid="plant-tent-environment-captured">
                  Captured {formatDistanceToNow(new Date(view.capturedAt), { addSuffix: true })}
                </span>
              ) : null}
              {view.sourceLabel ? (
                <span
                  className="rounded-md border px-1.5 py-0.5"
                  data-testid="plant-tent-environment-source"
                >
                  {view.sourceLabel}
                </span>
              ) : null}
              {view.stale ? (
                <span
                  className="rounded-md border border-[hsl(var(--warning))] px-1.5 py-0.5 text-[hsl(var(--warning))]"
                  data-testid="plant-tent-environment-stale"
                >
                  Stale
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {view.metrics.map((m) => (
                <div key={m.key} data-testid={`plant-tent-environment-metric-${m.key}`}>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider">
                    {m.label}
                  </div>
                  <div className={m.hasValue ? "" : "text-muted-foreground"}>{m.display}</div>
                  {m.originLabel ? (
                    <div
                      className="text-[11px] text-muted-foreground"
                      data-testid={`plant-tent-environment-metric-${m.key}-origin`}
                    >
                      {m.originLabel}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            {readView.canAssessCurrent &&
            snap?.vpd !== null &&
            snap?.vpd !== undefined &&
            view.canAssessStage ? (
              <p
                className="text-[11px] text-muted-foreground"
                data-testid="plant-tent-environment-vpd-stage-hint"
              >
                {vpdClassification.label}. {VPD_STAGE_HELPER_TEXT}
              </p>
            ) : null}
            {readView.canAssessCurrent &&
              snap?.vpd !== null &&
              snap?.vpd !== undefined &&
              view.canAssessStage &&
              normalizeVpdStage(plantStage) === "unknown" && (
                <VpdStageMissingBadge
                  testId="plant-tent-vpd-stage-missing-badge"
                  className="mt-2"
                />
              )}
          </div>
        )}
        {enabled && (readView.kind === "ready" || recent.length > 0) ? (
          <div className="mt-5 border-t pt-3" data-testid="plant-tent-environment-recent-history">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Recent Sensor Readings
            </div>
            {recent.length === 0 ? (
              <p
                className="text-xs text-muted-foreground"
                data-testid="plant-tent-environment-recent-empty"
              >
                No recent sensor readings yet. Add a manual snapshot to start tracking tent
                conditions.
              </p>
            ) : (
              <ul className="space-y-2">
                {recent.map((r) => {
                  const tempDisplay = convertCelsiusForDisplay(r.temp, temperatureUnit);
                  return (
                    <li
                      key={r.ts}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                      data-testid="plant-tent-environment-recent-row"
                    >
                      <span
                        className="rounded-md border px-1.5 py-0.5"
                        data-testid="plant-tent-environment-recent-source"
                      >
                        {SOURCE_LABEL[r.source]}
                      </span>
                      {r.deviceDetail ? (
                        <span
                          className="rounded-md border px-1.5 py-0.5 text-muted-foreground"
                          data-testid="plant-tent-environment-recent-device"
                        >
                          {r.deviceDetail}
                        </span>
                      ) : null}
                      <span
                        className="text-muted-foreground"
                        data-testid="plant-tent-environment-recent-captured"
                      >
                        {formatDistanceToNow(new Date(r.ts), { addSuffix: true })}
                      </span>
                      {r.stale ? (
                        <span
                          className="rounded-md border border-[hsl(var(--warning))] px-1.5 py-0.5 text-[hsl(var(--warning))]"
                          data-testid="plant-tent-environment-recent-stale"
                        >
                          Stale
                        </span>
                      ) : null}
                      {tempDisplay !== null ? (
                        <span>{formatValue(tempDisplay, temperatureUnitSymbol, 1)}</span>
                      ) : null}
                      {r.rh !== null ? <span>{formatValue(r.rh, "%", 0)}</span> : null}
                      {r.vpd !== null ? <span>{formatValue(r.vpd, " kPa", 2)}</span> : null}
                      {r.co2 !== null ? <span>{formatValue(r.co2, " ppm", 0)}</span> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}
        {enabled && prefill ? (
          <div className="mt-4 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-auto min-h-11 min-w-0 w-full gap-1 whitespace-normal sm:w-auto sm:min-h-9"
              onClick={openQuickLog}
              data-testid="plant-tent-environment-log-with-context"
            >
              <NotebookPen className="h-3.5 w-3.5" /> Log observation with this context
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
