import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "@/lib/react-router-compat";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import {
  buildDashboardReadingTiles,
  dashboardActivityNeedsPlant,
  dashboardAttentionCoverage,
  dashboardLogDestinationLabel,
  dashboardRedesignLogBarBottom,
  DASHBOARD_REDESIGN_GAP_SEAL_CLASS,
  plantsInTent,
  readingWordCopy,
  resolveDashboardLogTarget,
  selectDashboardTent,
  visiblePlants,
  type DashboardPlantChoice,
  type DashboardReadingTile,
  type DashboardTentChoice,
} from "@/lib/dashboardRedesignRules";
import {
  buildDashboardReadingVerdicts,
  type DashboardReadingVerdict,
  type DashboardVerdictContext,
} from "@/lib/dashboardReadingVerdictRules";
import type { ReadingSlot } from "@/lib/fieldNotebookViewModel";
import { more, primary } from "@/components/MobileNav";
import { resolveMobilePrimaryHref } from "@/lib/growerNavigationRules";
import { plantDetailPath, tentDetailPath } from "@/lib/routes";

export interface DashboardRedesignRecentItem {
  id: string;
  title: string;
  detail?: string | null;
}

export interface DashboardRedesignAlertItem {
  id: string;
  title: string;
  tentId: string | null;
  /** Grow the alert belongs to. Omitted means it belongs to every tent's grow. */
  growId?: string | null;
  firstSeen?: string;
  range?: string;
}

export interface DashboardRedesignPendingItem {
  id: string;
  suggestedChange: string;
  tentId: string | null;
  growId?: string | null;
}

/** Which grows the alert and suggestion reads cover. */
export interface DashboardRedesignAttentionReads {
  alertsKnown: boolean;
  /** Null when the alert read covered every grow. */
  alertsGrowId: string | null;
  pendingKnown: boolean;
  pendingGrowId: string | null;
}

export interface DashboardRedesignSaveRequest {
  action: "note" | "water";
  tentId: string;
  tentName: string;
  growId: string;
  plantId: string | null;
  plantName: string | null;
  note: string;
  volumeMl: string;
}

export interface DashboardRedesignSurfaceProps {
  tents: DashboardTentChoice[];
  changeTents: DashboardTentChoice[];
  plants: DashboardPlantChoice[];
  readingsByTent: Record<string, ReadingSlot[]>;
  /** What a reading is compared with. Null until targets have loaded: no words. */
  verdictContext?: DashboardVerdictContext | null;
  recent: DashboardRedesignRecentItem[];
  alerts: DashboardRedesignAlertItem[];
  pending: DashboardRedesignPendingItem[];
  weekLabel: string;
  growName: string | null;
  timelineHref: string;
  sensorsHref: string;
  manualHref: string;
  csvHref: string;
  alertsHref: string;
  actionsHref: string;
  doctorHref: string;
  dailyCheckHref?: string;
  growId?: string | null;
  attentionReads?: DashboardRedesignAttentionReads;
  preferredTentId?: string | null;
  confirmation: string | null;
  onDismissConfirmation?: () => void;
  onEditTargets?: () => void;
  onSave: (request: DashboardRedesignSaveRequest) => Promise<boolean>;
  onOpenFeed: (target: { tentId: string; plantId: string | null }) => void;
  onOpenExistingLog: (target: {
    tentId: string;
    growId: string;
    plantId: string | null;
    activityId: string;
  }) => void;
  onSelectTent?: (tent: DashboardTentChoice) => void;
}

type LogKind = "water" | "feed" | "note" | "photo" | "more" | null;

interface PlantPrompt {
  activityId: string;
  label: string;
}

function belongsToTentGrow(itemGrowId: string | null | undefined, tentGrowId: string | null) {
  return itemGrowId == null || itemGrowId === tentGrowId;
}

export default function DashboardRedesignSurface({
  tents,
  changeTents,
  plants,
  readingsByTent,
  verdictContext = null,
  recent,
  alerts,
  pending,
  weekLabel,
  growName,
  timelineHref,
  sensorsHref,
  manualHref,
  csvHref,
  alertsHref,
  actionsHref,
  doctorHref,
  dailyCheckHref = "/daily-check",
  growId = null,
  attentionReads,
  preferredTentId = null,
  confirmation,
  onDismissConfirmation,
  onSave,
  onOpenFeed,
  onOpenExistingLog,
  onSelectTent,
  onEditTargets,
}: DashboardRedesignSurfaceProps) {
  const restoredTentId =
    preferredTentId && tents.some((row) => row.id === preferredTentId) ? preferredTentId : null;
  const [selectedTentId, setSelectedTentId] = useState<string | null>(
    restoredTentId ?? tents[0]?.id ?? null,
  );
  const [plantTargetId, setPlantTargetId] = useState<string | null>(null);
  const [showAllPlants, setShowAllPlants] = useState(false);
  const [logKind, setLogKind] = useState<LogKind>(null);
  const [note, setNote] = useState("");
  const [volumeMl, setVolumeMl] = useState("");
  const [changeOpen, setChangeOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [plantPrompt, setPlantPrompt] = useState<PlantPrompt | null>(null);
  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const waterRef = useRef<HTMLInputElement | null>(null);

  const tent = selectDashboardTent(tents, selectedTentId);
  const tabTents = tents;
  const tentPlants = tent ? plantsInTent(plants, tent.id) : [];
  const shownPlants = visiblePlants(tentPlants, showAllPlants);
  const target = resolveDashboardLogTarget({
    tent,
    plantId: plantTargetId,
    plants,
  });
  const destination = target ? dashboardLogDestinationLabel(target) : (tent?.name ?? "");
  const slots = tent ? readingsByTent[tent.id] : undefined;
  const tiles = buildDashboardReadingTiles(slots);
  const verdicts = tent
    ? buildDashboardReadingVerdicts({
        tiles,
        slots,
        tentId: tent.id,
        tentGrowId: tent.growId,
        context: verdictContext,
      })
    : {};
  const inTent = (
    item: { tentId: string | null; growId?: string | null },
    row: DashboardTentChoice,
  ) => belongsToTentGrow(item.growId, row.growId) && (!item.tentId || item.tentId === row.id);
  const tentAlerts = tent ? alerts.filter((alert) => inTent(alert, tent)) : alerts;
  const tentPending = tent ? pending.filter((item) => inTent(item, tent)) : pending;
  const attentionCount = tentAlerts.length + tentPending.length;
  const attentionCountForTent = (row: DashboardTentChoice) =>
    alerts.filter((alert) => inTent(alert, row)).length +
    pending.filter((item) => inTent(item, row)).length;
  const coverage = attentionReads
    ? dashboardAttentionCoverage({ tentGrowId: tent?.growId ?? null, ...attentionReads })
    : "complete";
  const coverageNote =
    coverage === "partial-alerts"
      ? DASHBOARD_REDESIGN_COPY.needsAttentionPartialAlerts
      : coverage === "partial-suggestions"
        ? DASHBOARD_REDESIGN_COPY.needsAttentionPartialSuggestions
        : coverage === "unknown"
          ? DASHBOARD_REDESIGN_COPY.needsAttentionUnknown
          : null;

  useEffect(() => {
    if (selectedTentId && tents.some((row) => row.id === selectedTentId)) {
      if (preferredTentId && tents.some((row) => row.id === preferredTentId)) {
        setSelectedTentId(preferredTentId);
      }
      return;
    }
    const restored =
      preferredTentId && tents.some((row) => row.id === preferredTentId) ? preferredTentId : null;
    setSelectedTentId(restored ?? tents[0]?.id ?? null);
  }, [preferredTentId, selectedTentId, tents]);

  useEffect(() => {
    if (!plantTargetId) return;
    const tentId = tent?.id ?? null;
    const stillHere = plants.some((row) => row.id === plantTargetId && row.tentId === tentId);
    if (!stillHere) setPlantTargetId(null);
  }, [plantTargetId, plants, tent?.id]);

  useEffect(() => {
    setPlantPrompt(null);
  }, [tent?.id]);

  useEffect(() => {
    document.body.dataset.dashboardRedesign = "1";
    return () => {
      delete document.body.dataset.dashboardRedesign;
      delete document.body.dataset.dashboardRedesignForm;
    };
  }, []);

  useEffect(() => {
    if (logKind === "note" || logKind === "water") {
      document.body.dataset.dashboardRedesignForm = "1";
    } else {
      delete document.body.dataset.dashboardRedesignForm;
    }
  }, [logKind]);

  useEffect(() => {
    if (logKind === "note") noteRef.current?.focus();
    if (logKind === "water") waterRef.current?.focus();
  }, [logKind]);

  const libraryLinks = useMemo(() => {
    const seen = new Set<string>();
    const rows: Array<{ to: string; label: string }> = [];
    for (const item of [...primary, ...more]) {
      if (seen.has(item.to + item.label)) continue;
      seen.add(item.to + item.label);
      rows.push({ to: item.to, label: item.label });
    }
    return rows;
  }, []);

  function chooseTent(next: DashboardTentChoice) {
    if (saving) return;
    setSelectedTentId(next.id);
    setPlantTargetId(null);
    setShowAllPlants(false);
    setChangeOpen(false);
    setPlantPrompt(null);
    onSelectTent?.(next);
  }

  function openExisting(activityId: string, label: string) {
    if (!target) return;
    if (!target.plantId && dashboardActivityNeedsPlant(activityId)) {
      setLogKind(null);
      setPlantPrompt({ activityId, label });
      return;
    }
    setPlantPrompt(null);
    onOpenExistingLog({
      tentId: target.tentId,
      growId: target.growId,
      plantId: target.plantId,
      activityId,
    });
  }

  function openWithPlant(plant: DashboardPlantChoice) {
    if (!plantPrompt || !tent?.growId) return;
    const activityId = plantPrompt.activityId;
    setPlantPrompt(null);
    onOpenExistingLog({
      tentId: tent.id,
      growId: tent.growId,
      plantId: plant.id,
      activityId,
    });
  }

  async function saveCurrent() {
    if (!target || !logKind || (logKind !== "note" && logKind !== "water")) return;
    setSaving(true);
    const ok = await onSave({
      action: logKind,
      tentId: target.tentId,
      tentName: target.tentName,
      growId: target.growId,
      plantId: target.plantId,
      plantName: target.plantName,
      note,
      volumeMl,
    });
    setSaving(false);
    if (ok) {
      setNote("");
      setVolumeMl("");
      setLogKind(null);
      setPlantTargetId(null);
    }
  }

  if (!tent) return null;

  const plantPromptText = !plantPrompt
    ? ""
    : tentPlants.length > 0
      ? DASHBOARD_REDESIGN_COPY.plantRequired(plantPrompt.label, tent.name)
      : DASHBOARD_REDESIGN_COPY.plantRequiredEmpty(plantPrompt.label, tent.name);

  return (
    <div data-testid="dashboard-redesign" className="dashboard-redesign space-y-4">
      <nav
        aria-label={DASHBOARD_REDESIGN_COPY.navLabel}
        className="sr-only md:not-sr-only md:flex md:gap-2"
        data-testid="dashboard-redesign-nav"
      >
        <Link
          to="/"
          aria-current="page"
          className="inline-flex min-h-11 items-center rounded-xl border border-primary px-3 text-sm font-semibold"
        >
          {DASHBOARD_REDESIGN_COPY.grow}
        </Link>
        <Link
          to={timelineHref}
          className="inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-sm"
        >
          {DASHBOARD_REDESIGN_COPY.timeline}
        </Link>
        <button
          type="button"
          className="inline-flex min-h-11 items-center rounded-xl border border-border px-3 text-sm"
          aria-expanded={libraryOpen}
          onClick={() => setLibraryOpen((open) => !open)}
        >
          {DASHBOARD_REDESIGN_COPY.library}
        </button>
      </nav>

      {libraryOpen ? (
        <section
          data-testid="dashboard-redesign-library"
          className="rounded-2xl border border-border bg-card p-4"
        >
          <h2 className="font-display text-lg font-semibold">
            {DASHBOARD_REDESIGN_COPY.libraryTitle}
          </h2>
          <p className="text-sm text-muted-foreground">{DASHBOARD_REDESIGN_COPY.libraryHint}</p>
          <ul className="mt-3 grid gap-1 sm:grid-cols-2">
            {libraryLinks.map((item) => (
              <li key={`${item.to}-${item.label}`}>
                <Link
                  to={resolveMobilePrimaryHref(item.to, growId)}
                  className="inline-flex min-h-11 items-center text-sm underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div
        role="tablist"
        aria-label={DASHBOARD_REDESIGN_COPY.tentTabsLabel}
        className="flex gap-2 overflow-x-auto"
      >
        {tabTents.map((row) => (
          <button
            key={row.id}
            type="button"
            role="tab"
            aria-selected={row.id === tent.id}
            aria-label={row.name}
            disabled={saving}
            className={`min-h-11 shrink-0 rounded-t-xl border px-3 text-sm ${
              row.id === tent.id
                ? "border-primary font-semibold"
                : "border-border text-muted-foreground"
            }`}
            onClick={() => chooseTent(row)}
          >
            {row.name}
            {attentionCountForTent(row) > 0 ? (
              <span
                aria-hidden="true"
                className="ml-2 rounded-full bg-amber-500 px-1.5 text-xs text-black"
              >
                {attentionCountForTent(row)}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h1 className="font-display text-2xl font-semibold">
          <Link to={tentDetailPath(tent.id)} className="underline underline-offset-4">
            {tent.name}
          </Link>
        </h1>
        <p className="text-sm text-muted-foreground">
          {[tent.stage, weekLabel, tent.growName ?? growName].filter(Boolean).join(" · ")}
        </p>

        <h2 className="mt-4 font-display text-lg font-semibold">
          {DASHBOARD_REDESIGN_COPY.needsAttention}
          {attentionCount > 0 ? (
            <span className="ml-2 rounded-full bg-amber-500 px-2 text-sm text-black">
              {attentionCount}
            </span>
          ) : null}
        </h2>
        {attentionCount === 0 ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="dashboard-redesign-attention-note"
          >
            {coverageNote ?? DASHBOARD_REDESIGN_COPY.needsAttentionEmpty}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {coverageNote && coverage !== "unknown" ? (
              <li
                className="text-sm text-muted-foreground"
                data-testid="dashboard-redesign-attention-note"
              >
                {coverageNote}
              </li>
            ) : null}
            {tentAlerts.map((alert) => (
              <li key={alert.id} className="rounded-xl border border-border/50 p-3">
                <p className="text-sm font-medium [overflow-wrap:anywhere]">{alert.title}</p>
                {alert.firstSeen ? (
                  <p className="text-xs text-muted-foreground">{alert.firstSeen}</p>
                ) : null}
                {alert.range ? (
                  <p className="text-xs text-muted-foreground">{alert.range}</p>
                ) : null}
                <Link to={alertsHref} className="text-sm underline">
                  {DASHBOARD_REDESIGN_COPY.seeTrend}
                </Link>
              </li>
            ))}
            {tentPending.map((item) => (
              <li key={item.id} className="rounded-xl border border-border/50 p-3">
                <p className="text-sm font-medium">{item.suggestedChange}</p>
                <Link to={actionsHref} className="text-sm underline">
                  {DASHBOARD_REDESIGN_COPY.review}
                </Link>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mt-4 font-display text-lg font-semibold">
          {DASHBOARD_REDESIGN_COPY.tentReadings}
        </h2>
        <dl className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
          {tiles.map((tile) => (
            <ReadingTile
              key={`${tent.id}-${tile.label}`}
              tile={tile}
              verdict={tile.label === "LIGHT" ? undefined : verdicts[tile.label]}
            />
          ))}
        </dl>

        <WhatTheseMean />

        <h2 className="mt-4 font-display text-lg font-semibold">
          {DASHBOARD_REDESIGN_COPY.plantsIn(tent.name)}
        </h2>
        {tentPlants.length === 0 ? (
          <p className="text-sm text-muted-foreground">{DASHBOARD_REDESIGN_COPY.plantsEmpty}</p>
        ) : (
          <ul className="mt-2">
            {shownPlants.map((plant) => (
              <li
                key={plant.id}
                className="flex items-center justify-between gap-2 border-t border-border/40 py-2"
              >
                {/* The whole text block is the tap target; the name alone names the link. */}
                <Link
                  to={plantDetailPath(plant.id, { tentId: tent.id })}
                  aria-labelledby={`dashboard-plant-${plant.id}-name`}
                  aria-describedby={`dashboard-plant-${plant.id}-log`}
                  className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"
                >
                  <span
                    id={`dashboard-plant-${plant.id}-name`}
                    className="block truncate text-sm underline underline-offset-4"
                  >
                    {plant.name}
                  </span>
                  <span
                    id={`dashboard-plant-${plant.id}-log`}
                    className="block truncate text-xs text-muted-foreground"
                  >
                    {plant.lastLogKnown === false
                      ? DASHBOARD_REDESIGN_COPY.logHistoryUnavailable
                      : plant.lastNote.trim()
                        ? DASHBOARD_REDESIGN_COPY.lastLog(plant.lastNote.trim())
                        : DASHBOARD_REDESIGN_COPY.noLogYet}
                  </span>
                </Link>
                <button
                  type="button"
                  aria-label={`${DASHBOARD_REDESIGN_COPY.notePlant} ${plant.name}`}
                  className="min-h-11 rounded-xl border border-border px-3 text-sm"
                  onClick={() => {
                    setPlantPrompt(null);
                    setPlantTargetId(plant.id);
                    setLogKind("note");
                  }}
                >
                  {DASHBOARD_REDESIGN_COPY.notePlant}
                </button>
              </li>
            ))}
          </ul>
        )}
        {tentPlants.length > 3 && !showAllPlants ? (
          <button
            type="button"
            className="mt-2 text-sm underline"
            onClick={() => setShowAllPlants(true)}
          >
            {DASHBOARD_REDESIGN_COPY.showAllPlants(tentPlants.length)}
          </button>
        ) : null}
        <Link to={dailyCheckHref} className="mt-2 inline-block text-sm underline">
          {DASHBOARD_REDESIGN_COPY.guidedCheck(tent.name)}
        </Link>
      </section>

      <section
        data-testid="dashboard-redesign-recent"
        className="rounded-2xl border border-border bg-card p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">
            {DASHBOARD_REDESIGN_COPY.recentLogs}
          </h2>
          <Link to={timelineHref} className="text-sm underline">
            {DASHBOARD_REDESIGN_COPY.openTimeline}
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent logs yet.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {recent.map((item) => (
              <li key={item.id} className="text-sm">
                <p className="font-medium">{item.title}</p>
                {item.detail ? <p className="text-muted-foreground">{item.detail}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.trends}
        </summary>
        <p className="text-sm text-muted-foreground">{DASHBOARD_REDESIGN_COPY.trendsSummary}</p>
        <Link to={timelineHref} className="text-sm underline">
          {DASHBOARD_REDESIGN_COPY.openTimeline}
        </Link>
      </details>
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.allReadings}
        </summary>
        <p className="text-sm text-muted-foreground">
          {DASHBOARD_REDESIGN_COPY.allReadingsSummary}
        </p>
        <Link to={sensorsHref} className="text-sm underline">
          {DASHBOARD_REDESIGN_COPY.openSensors}
        </Link>
      </details>
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.targets}
        </summary>
        <button type="button" className="text-sm underline" onClick={() => onEditTargets?.()}>
          {DASHBOARD_REDESIGN_COPY.editTargets}
        </button>
      </details>
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.alerts}
        </summary>
        <Link to={alertsHref} className="text-sm underline">
          {DASHBOARD_REDESIGN_COPY.alerts}
        </Link>
      </details>
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.suggestions}
        </summary>
        <Link to={actionsHref} className="text-sm underline">
          {DASHBOARD_REDESIGN_COPY.openActionQueue}
        </Link>
      </details>
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.plantCheck}
        </summary>
        <p className="text-sm text-muted-foreground">{DASHBOARD_REDESIGN_COPY.plantCheckSummary}</p>
        <Link to={doctorHref} className="text-sm underline">
          {DASHBOARD_REDESIGN_COPY.plantCheck}
        </Link>
      </details>
      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {DASHBOARD_REDESIGN_COPY.importExport}
        </summary>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link to={csvHref} className="text-sm underline">
            {DASHBOARD_REDESIGN_COPY.importSensor}
          </Link>
          <Link to={sensorsHref} className="text-sm underline">
            {DASHBOARD_REDESIGN_COPY.exportCsv}
          </Link>
          <Link to={manualHref} className="text-sm underline">
            {DASHBOARD_REDESIGN_COPY.addReading}
          </Link>
        </div>
      </details>

      <div
        aria-hidden="true"
        data-testid="dashboard-redesign-gap-seal"
        className={`${DASHBOARD_REDESIGN_GAP_SEAL_CLASS} md:hidden`}
      />

      <div
        data-testid="dashboard-redesign-log-bar"
        className="dashboard-redesign-log-bar fixed inset-x-0 z-40 border-t border-border bg-card px-3 pt-2 pb-0 md:static md:rounded-2xl md:border md:py-2"
        data-bottom={dashboardRedesignLogBarBottom()}
        style={{ bottom: dashboardRedesignLogBarBottom() }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="min-w-0 text-sm">
            <span className="block text-xs text-muted-foreground">Logging to</span>
            <span className="font-semibold">
              {plantTargetId && target?.plantName ? target.plantName : `${tent.name} whole tent`}
            </span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="text-sm underline"
              disabled={saving}
              onClick={() => setChangeOpen(true)}
            >
              {DASHBOARD_REDESIGN_COPY.change}
            </button>
            {logKind ? (
              <button
                type="button"
                className="text-sm underline"
                disabled={saving}
                onClick={() => setLogKind(null)}
              >
                {DASHBOARD_REDESIGN_COPY.close}
              </button>
            ) : null}
          </div>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {(
            [
              ["water", DASHBOARD_REDESIGN_COPY.water],
              ["feed", DASHBOARD_REDESIGN_COPY.feed],
              ["note", DASHBOARD_REDESIGN_COPY.note],
              ["photo", DASHBOARD_REDESIGN_COPY.photo],
              ["more", DASHBOARD_REDESIGN_COPY.more],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              aria-pressed={logKind === kind}
              className="min-h-12 rounded-xl border border-border text-sm font-semibold"
              disabled={saving}
              onClick={() => {
                if (kind === "feed" && target) {
                  onOpenFeed({ tentId: target.tentId, plantId: target.plantId });
                  return;
                }
                if (kind === "photo") {
                  setMoreOpen(false);
                  openExisting("photo", DASHBOARD_REDESIGN_COPY.photo);
                  return;
                }
                if (kind === "more") {
                  setPlantPrompt(null);
                  setMoreOpen((open) => !open);
                  return;
                }
                setMoreOpen(false);
                setPlantPrompt(null);
                setLogKind(kind);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {logKind === "note" ? (
          <div className="mt-3 grid gap-2">
            <label className="text-sm font-semibold" htmlFor="dashboard-redesign-note">
              {DASHBOARD_REDESIGN_COPY.whatDidYouSee}
            </label>
            <textarea
              id="dashboard-redesign-note"
              ref={noteRef}
              value={note}
              readOnly={saving}
              onChange={(event) => setNote(event.target.value)}
              className="min-h-24 rounded-xl border border-border bg-background p-3"
            />
            <button
              type="button"
              disabled={saving || note.trim() === ""}
              className="min-h-12 rounded-xl bg-primary font-semibold text-primary-foreground"
              onClick={() => void saveCurrent()}
            >
              {DASHBOARD_REDESIGN_COPY.saveTo(destination)}
            </button>
          </div>
        ) : null}

        {logKind === "water" ? (
          <div className="mt-3 grid gap-2">
            <label className="text-sm font-semibold" htmlFor="dashboard-redesign-water">
              {DASHBOARD_REDESIGN_COPY.waterAmount}
            </label>
            <input
              id="dashboard-redesign-water"
              ref={waterRef}
              inputMode="decimal"
              value={volumeMl}
              readOnly={saving}
              onChange={(event) => setVolumeMl(event.target.value)}
              className="min-h-12 rounded-xl border border-border bg-background px-3"
            />
            <details>
              <summary className="min-h-11 cursor-pointer text-sm underline">
                {DASHBOARD_REDESIGN_COPY.addDetails}
              </summary>
              <p className="text-xs text-muted-foreground">
                {DASHBOARD_REDESIGN_COPY.ph}, {DASHBOARD_REDESIGN_COPY.ec}, and{" "}
                {DASHBOARD_REDESIGN_COPY.runoff} stay optional. Open the existing water form to add
                them.
              </p>
              <button
                type="button"
                className="mt-2 text-sm underline"
                disabled={saving}
                onClick={() => {
                  if (!target) return;
                  onOpenExistingLog({
                    tentId: target.tentId,
                    growId: target.growId,
                    plantId: target.plantId,
                    activityId: "watering",
                  });
                }}
              >
                {DASHBOARD_REDESIGN_COPY.openWaterDetails}
              </button>
            </details>
            <button
              type="button"
              disabled={saving || volumeMl.trim() === ""}
              className="min-h-12 rounded-xl bg-primary font-semibold text-primary-foreground"
              onClick={() => void saveCurrent()}
            >
              {DASHBOARD_REDESIGN_COPY.saveTo(destination)}
            </button>
          </div>
        ) : null}

        {moreOpen && target ? (
          <ul className="mt-3 grid gap-1" data-testid="dashboard-redesign-more">
            {(
              [
                ["issue_observation", DASHBOARD_REDESIGN_COPY.moreProblem],
                ["manual_sensor_snapshot", DASHBOARD_REDESIGN_COPY.moreReading],
                ["environment_check", DASHBOARD_REDESIGN_COPY.moreEnvironment],
                ["issue_observation", DASHBOARD_REDESIGN_COPY.moreSymptom],
                ["training", DASHBOARD_REDESIGN_COPY.moreTraining],
                ["defoliation", DASHBOARD_REDESIGN_COPY.moreDefoliation],
                ["harvest", DASHBOARD_REDESIGN_COPY.moreHarvest],
              ] as const
            ).map(([activityId, label]) => (
              <li key={label}>
                <button
                  type="button"
                  className="min-h-11 w-full rounded-xl border border-border px-3 text-left text-sm"
                  disabled={saving}
                  onClick={() => {
                    setMoreOpen(false);
                    openExisting(activityId, label);
                  }}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {/* Always mounted, so screen readers announce the prompt when it appears. */}
        <p
          aria-live="polite"
          className="sr-only"
          data-testid="dashboard-redesign-plant-prompt-announcement"
        >
          {plantPromptText}
        </p>
        {plantPrompt ? (
          <div
            role="group"
            aria-labelledby="dashboard-redesign-plant-prompt-label"
            className="mt-3 grid gap-2"
            data-testid="dashboard-redesign-plant-prompt"
          >
            <p id="dashboard-redesign-plant-prompt-label" className="text-sm">
              {plantPromptText}
            </p>
            {tentPlants.length > 0 ? (
              <ul className="grid max-h-[min(16rem,40dvh)] gap-1 overflow-y-auto overscroll-contain md:max-h-none">
                {tentPlants.map((plant) => (
                  <li key={plant.id}>
                    <button
                      type="button"
                      className="min-h-11 w-full rounded-xl border border-border px-3 text-left text-sm"
                      disabled={saving}
                      onClick={() => openWithPlant(plant)}
                    >
                      {DASHBOARD_REDESIGN_COPY.pickPlant(plant.name)}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <button
              type="button"
              className="justify-self-start text-sm underline"
              onClick={() => setPlantPrompt(null)}
            >
              {DASHBOARD_REDESIGN_COPY.close}
            </button>
          </div>
        ) : null}

        {confirmation ? (
          <div
            className="mt-2 flex items-start justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2"
            data-testid="dashboard-redesign-feedback"
          >
            <p role="status" data-testid="dashboard-redesign-confirmation" className="text-sm">
              {confirmation}
            </p>
            {onDismissConfirmation ? (
              <button
                type="button"
                className="shrink-0 text-sm underline"
                onClick={onDismissConfirmation}
              >
                {DASHBOARD_REDESIGN_COPY.dismiss}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {changeOpen ? (
        <div
          role="dialog"
          aria-label={DASHBOARD_REDESIGN_COPY.changeTitle}
          className="fixed inset-0 z-50 flex items-end bg-black/50 p-4 md:items-center md:justify-center"
        >
          <div className="flex max-h-[min(32rem,calc(100dvh-2rem))] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border bg-card p-4">
            <h2 className="shrink-0 font-display text-lg font-semibold">
              {DASHBOARD_REDESIGN_COPY.changeTitle}
            </h2>
            <ul className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto">
              {changeTents.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className="min-h-11 w-full rounded-xl border border-border px-3 text-left"
                    aria-current={row.id === tent.id}
                    onClick={() => chooseTent(row)}
                  >
                    {row.name}
                    {row.growName ? ` · ${row.growName}` : ""}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="mt-3 text-sm underline"
              onClick={() => setChangeOpen(false)}
            >
              {DASHBOARD_REDESIGN_COPY.close}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ReadingTile({
  tile,
  verdict,
}: {
  tile: DashboardReadingTile;
  verdict: DashboardReadingVerdict | undefined;
}) {
  const [open, setOpen] = useState(false);
  const targetId = useId();
  return (
    <div className="min-w-0 rounded-xl border border-border/50 p-3">
      <dt className="text-xs text-muted-foreground">{tile.label}</dt>
      <dd className="font-display text-xl">
        {tile.word === "not trusted" || tile.value === null
          ? readingWordCopy(tile.word)
          : tile.value}
      </dd>
      {verdict ? (
        <dd>
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-left text-sm font-semibold underline decoration-dotted underline-offset-4"
            aria-expanded={open}
            aria-controls={targetId}
            onClick={() => setOpen((value) => !value)}
          >
            {verdict.word}
          </button>
          <div id={targetId} hidden={!open} className="pb-1 text-xs text-muted-foreground">
            <p>{verdict.target}</p>
            {verdict.note ? <p className="mt-1">{verdict.note}</p> : null}
          </div>
        </dd>
      ) : null}
      <dd className="text-xs text-muted-foreground">
        {readingWordCopy(tile.word)}
        {tile.source ? ` · ${tile.source}` : ""}
        {tile.ageLabel ? ` · ${tile.ageLabel}` : ""}
      </dd>
    </div>
  );
}

function WhatTheseMean() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        className="text-sm underline"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? DASHBOARD_REDESIGN_COPY.hideWhatTheseMean : DASHBOARD_REDESIGN_COPY.whatTheseMean}
      </button>
      {open ? (
        <dl className="mt-2 space-y-2 text-sm text-muted-foreground">
          <div>
            <dt className="font-medium text-foreground">VPD</dt>
            <dd>{DASHBOARD_REDESIGN_COPY.vpdMeaning}</dd>
          </div>
          <div>
            <dt className="font-medium text-foreground">Light</dt>
            <dd>{DASHBOARD_REDESIGN_COPY.lightMeaning}</dd>
          </div>
          <div>
            <dt className="font-medium text-foreground">Fresh and stale</dt>
            <dd>{DASHBOARD_REDESIGN_COPY.freshMeaning}</dd>
          </div>
          <div>
            <dt className="font-medium text-foreground">
              {DASHBOARD_REDESIGN_COPY.verdictMeaningTitle}
            </dt>
            <dd>{DASHBOARD_REDESIGN_COPY.verdictMeaning}</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}
