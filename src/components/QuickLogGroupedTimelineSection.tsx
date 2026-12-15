import { useCallback, useMemo, useState } from "react";

import { Droplets, NotebookPen, History, PlusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import ManualSnapshotTimelineCard from "@/components/ManualSnapshotTimelineCard";
import { MISSING_SNAPSHOT_NOTE_LABEL } from "@/lib/manualSensorSnapshotViewModel";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { useQuickLogGroupedTimeline } from "@/hooks/useQuickLogGroupedTimeline";
import { useTimelineMemoryFilter } from "@/lib/timelineMemoryFilterContext";
import { TIMELINE_FILTER_RESET_KEY } from "@/lib/timelineFilterViewModel";
import { correctionValuesForTimelineAction } from "@/lib/quick-log/quickLogRevisionRules";
import type {
  QuickLogActionEvent,
  QuickLogTimelineEntry,
} from "@/lib/quickLogTimelineGroupingViewModel";
import { AiDoctorPhase1TimelineEvidenceCard } from "@/components/AiDoctorPhase1TimelineEvidenceCard";
import PhenoEvidenceTimelineCard from "@/components/PhenoEvidenceTimelineCard";
import {
  buildAiDoctorPhase1TimelineEvidenceViewModel,
  buildAiDoctorPhase1TimelineReviewHref,
} from "@/lib/aiDoctorPhase1TimelineEvidenceViewModel";
import {
  QUICK_LOG_GROUPED_TIMELINE_FILTERS,
  QUICK_LOG_GROUPED_TIMELINE_FILTER_LABELS,
  QUICK_LOG_GROUPED_TIMELINE_EMPTY_OVERALL_TEXT,
  QUICK_LOG_GROUPED_TIMELINE_EMPTY_FILTERED_TEXT,
  QUICK_LOG_GROUPED_TIMELINE_EMPTY_TITLE_TEXT,
  QUICK_LOG_GROUPED_TIMELINE_EMPTY_HINT_TEXT,
  QUICK_LOG_GROUPED_TIMELINE_AI_EVIDENCE_EMPTY_TITLE_TEXT,
  QUICK_LOG_GROUPED_TIMELINE_AI_EVIDENCE_EMPTY_HINT_TEXT,
  QUICK_LOG_GROUPED_TIMELINE_AI_EVIDENCE_RESULTS_BUTTON_LABEL,
  QUICK_LOG_GROUPED_TIMELINE_CREATE_BUTTON_LABEL,
  QUICK_LOG_MANUAL_SOURCE_LABEL,
  QUICK_LOG_DEMO_SOURCE_LABEL,
  QUICK_LOG_SAMPLE_SOURCE_LABEL,
  quickLogActionLabel,
  formatQuickLogOccurredAt,
  quickLogSourceAccessibleLabel,
  quickLogOccurredAtAccessibleLabel,
  filterQuickLogGroupedTimelineEntries,
  type QuickLogGroupedTimelineFilter,
} from "@/lib/quickLogGroupedTimelineFilterViewModel";
import {
  QUICK_LOG_AUDIT_ACTION_SUBCARD_TITLE,
  QUICK_LOG_AUDIT_ENVIRONMENT_SUBCARD_TITLE,
  auditToggleLabel,
  isAuditableQuickLogEntry,
} from "@/lib/quickLogTimelineAuditViewModel";
import {
  QUICK_LOG_REVIEW_ACTION_SECTION_TITLE,
  QUICK_LOG_REVIEW_ENVIRONMENT_SECTION_TITLE,
  QUICK_LOG_REVIEW_PANEL_TITLE,
  buildQuickLogReviewActionSection,
  isReviewableQuickLogEntry,
  reviewTriggerLabel,
} from "@/lib/quickLogGroupedReviewViewModel";
import QuickLogEntryIntegrityControls, {
  QuickLogEditedBadge,
} from "@/components/QuickLogEntryIntegrityControls";
import {
  QUICK_LOG_REVISION_BADGES_UNAVAILABLE_NOTE,
  useQuickLogRevisionBadges,
} from "@/hooks/useQuickLogRevisionBadges";
import { useDiaryPhotoDisplayRows } from "@/hooks/useDiaryPhotoDisplayRows";
import TimelinePhotoLightbox from "@/components/TimelinePhotoLightbox";
import {
  buildOrderedTimelinePhotoLightboxList,
  findTimelinePhotoIndexById,
  type TimelinePhotoSourceRow,
} from "@/lib/timelinePhotoLightboxRules";
import {
  QUICK_LOG_MEMORY_PHOTO_LOADING_LABEL,
  QUICK_LOG_MEMORY_PHOTO_UNAVAILABLE_LABEL,
  buildQuickLogMemoryPhotoSigningRows,
  listQuickLogMemoryPhotoDiaryEntryIds,
  mapQuickLogMemoryPhotoDisplayUrls,
  quickLogMemoryPhotoLoadKey,
  resolveQuickLogMemoryPhotoView,
  type QuickLogMemoryPhotoView,
} from "@/lib/quickLogMemoryPhotoRules";

export interface DemoQuickLogTimelineEntry {
  entry: QuickLogTimelineEntry;
  variant: "demo" | "sample";
}

type Props =
  | {
      scope: "plant";
      plantId: string | null | undefined;
      tentId: string | null | undefined;
      growId?: string | null | undefined;
      demoEntries?: ReadonlyArray<DemoQuickLogTimelineEntry>;
    }
  | {
      scope: "tent";
      tentId: string | null | undefined;
      growId?: string | null | undefined;
      demoEntries?: ReadonlyArray<DemoQuickLogTimelineEntry>;
    };

/** The viewer's zone, so AI Doctor evidence times read as local time (same idiom as Timeline.tsx). */
const VIEWER_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

function actionIcon(a: QuickLogActionEvent) {
  return a.kind === "water" ? (
    <Droplets className="h-4 w-4" aria-hidden />
  ) : (
    <NotebookPen className="h-4 w-4" aria-hidden />
  );
}

/** Photo wiring for one card. Absent for demo rows and photo-less entries. */
interface EntryPhotoProps {
  view: QuickLogMemoryPhotoView;
  onOpen: (diaryEntryId: string) => void;
  onLoadError: (diaryEntryId: string, url: string) => void;
}

function ActionPhoto({ photo }: { photo: EntryPhotoProps | undefined }) {
  const view = photo?.view;
  if (!photo || !view || view.status === "none") return null;
  if (view.status === "loading") {
    return (
      <div
        role="status"
        aria-label={QUICK_LOG_MEMORY_PHOTO_LOADING_LABEL}
        className="mt-2 h-28 w-28 rounded-md bg-muted/40 animate-pulse sm:h-32 sm:w-32"
        data-testid="quick-log-grouped-action-photo-loading"
      />
    );
  }
  if (view.status === "unavailable") {
    return (
      <p
        className="text-xs text-muted-foreground"
        data-testid="quick-log-grouped-action-photo-unavailable"
      >
        {QUICK_LOG_MEMORY_PHOTO_UNAVAILABLE_LABEL}
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => photo.onOpen(view.diaryEntryId)}
      aria-label={`Open photo: ${view.alt}`}
      data-testid="quick-log-grouped-action-photo-open"
      className="mt-2 block overflow-hidden rounded-md border focus:outline-hidden focus:ring-2 focus:ring-primary/60"
    >
      <img
        src={view.url}
        alt={view.alt}
        loading="lazy"
        decoding="async"
        onError={() => photo.onLoadError(view.diaryEntryId, view.url)}
        className="h-28 w-28 object-cover sm:h-32 sm:w-32"
        data-testid="quick-log-grouped-action-photo"
      />
    </button>
  );
}

function ActionDetails({
  action,
  sourceLabel,
  sourceTestId,
  photo,
}: {
  action: QuickLogActionEvent;
  sourceLabel: string;
  sourceTestId: string;
  photo?: EntryPhotoProps;
}) {
  const occurredAtDisplay = formatQuickLogOccurredAt(action.occurredAt);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-medium">
          {actionIcon(action)}
          <span data-testid="quick-log-grouped-action-title">
            {quickLogActionLabel(action.kind)}
          </span>
        </div>
        <Badge
          variant="secondary"
          data-testid={sourceTestId}
          aria-label={quickLogSourceAccessibleLabel(sourceLabel)}
        >
          {sourceLabel}
        </Badge>
      </div>
      <p
        className="text-xs text-muted-foreground"
        data-testid="quick-log-grouped-action-occurred-at"
        aria-label={quickLogOccurredAtAccessibleLabel(occurredAtDisplay)}
      >
        {occurredAtDisplay}
      </p>
      {action.kind === "water" && action.volumeMl != null && (
        <p className="text-xs" data-testid="quick-log-grouped-action-volume">
          {action.volumeMl} ml
        </p>
      )}
      {action.noteText && (
        <p
          className="text-sm text-foreground/90 break-words"
          data-testid="quick-log-grouped-action-note"
        >
          {action.noteText}
        </p>
      )}
      <ActionPhoto photo={photo} />
    </div>
  );
}

interface EntryItemProps {
  entry: QuickLogTimelineEntry;
  demoVariant?: "demo" | "sample";
  /** Correction/retraction affordances (issue #786). Absent for demo rows. */
  correctionCount?: number;
  /** Saved photo for this card's action. Absent for demo rows. */
  photo?: EntryPhotoProps;
}

function EntryItem({ entry, demoVariant, correctionCount, photo }: EntryItemProps) {
  const isDemo = !!demoVariant;
  const sourceLabel = isDemo
    ? demoVariant === "demo"
      ? QUICK_LOG_DEMO_SOURCE_LABEL
      : QUICK_LOG_SAMPLE_SOURCE_LABEL
    : QUICK_LOG_MANUAL_SOURCE_LABEL;
  const sourceTestId = isDemo
    ? "quick-log-grouped-action-demo-source"
    : "quick-log-grouped-action-source";

  const commonDataAttrs = {
    "data-testid": "quick-log-grouped-card",
    "data-occurred-at": entry.occurredAt,
    "data-demo": isDemo ? "true" : "false",
    "data-demo-variant": demoVariant ?? "",
  } as const;

  const [auditExpanded, setAuditExpanded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const auditable = isAuditableQuickLogEntry(entry);
  const reviewable = entry.kind === "grouped" && isReviewableQuickLogEntry(entry);
  const reviewActionSection =
    entry.kind === "grouped" ? buildQuickLogReviewActionSection(entry) : null;

  const evidence =
    entry.kind === "action" || entry.kind === "grouped"
      ? (entry.action.aiDoctorPhase1Evidence ?? null)
      : null;
  const evidenceViewModel = evidence
    ? buildAiDoctorPhase1TimelineEvidenceViewModel(
        {
          id: evidence.diaryEntryId,
          plant_id: evidence.plantId,
          tent_id: evidence.tentId,
          grow_id: evidence.growId,
          entry_at: evidence.entryAt,
          occurred_at: evidence.entryAt,
          details: evidence.details,
        },
        { timeZone: VIEWER_TIME_ZONE },
      )
    : null;

  const phenoReceipt =
    entry.kind === "action" || entry.kind === "grouped"
      ? (entry.action.phenoEvidenceReceipt ?? null)
      : null;

  const integrityControls =
    !isDemo && (entry.kind === "action" || entry.kind === "grouped") ? (
      <>
        <QuickLogEditedBadge correctionCount={correctionCount ?? 0} />
        <QuickLogEntryIntegrityControls
          handle={{ growEventId: entry.action.id }}
          currentNote={entry.action.noteText ?? null}
          currentOccurredAt={entry.action.occurredAt}
          currentPlantId={entry.action.plantId}
          plantId={entry.action.plantId}
          tentId={entry.action.tentId}
          correctionValues={correctionValuesForTimelineAction(
            entry.action,
            entry.kind === "grouped" ? entry.environmentCard.readings : undefined,
          )}
        />
      </>
    ) : null;

  if (phenoReceipt && (entry.kind === "action" || entry.kind === "grouped")) {
    return (
      <Card
        {...commonDataAttrs}
        data-entry-kind="pheno-evidence-receipt"
        data-action-id={entry.action.id}
      >
        <CardContent className="p-3 space-y-3">
          <PhenoEvidenceTimelineCard
            receipt={phenoReceipt}
            noteText={entry.action.noteText ?? null}
          />
          {entry.kind === "grouped" && <ManualSnapshotTimelineCard card={entry.environmentCard} />}
          {integrityControls && (
            <div className="flex flex-wrap items-center gap-2">{integrityControls}</div>
          )}
        </CardContent>
      </Card>
    );
  }

  if (evidenceViewModel && (entry.kind === "action" || entry.kind === "grouped")) {
    return (
      <Card
        {...commonDataAttrs}
        data-entry-kind="ai-doctor-phase1-evidence"
        data-action-id={entry.action.id}
      >
        <CardContent className="p-3 space-y-3">
          <AiDoctorPhase1TimelineEvidenceCard viewModel={evidenceViewModel} />
          {entry.kind === "grouped" && <ManualSnapshotTimelineCard card={entry.environmentCard} />}
          {integrityControls && (
            <div className="flex flex-wrap items-center gap-2">{integrityControls}</div>
          )}
        </CardContent>
      </Card>
    );
  }

  if (entry.kind === "grouped") {
    return (
      <Card
        {...commonDataAttrs}
        data-entry-kind="grouped"
        data-action-id={entry.action.id}
        data-environment-id={entry.environment.id}
        data-audit-expanded={auditExpanded ? "true" : "false"}
        data-review-open={reviewOpen ? "true" : "false"}
      >
        <CardContent className="space-y-3 p-3">
          {auditExpanded ? (
            <div className="space-y-3" data-testid="quick-log-grouped-audit-expanded">
              <div
                className="rounded-md border border-border/60 p-3 space-y-1"
                data-testid="quick-log-grouped-audit-action-subcard"
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  data-testid="quick-log-grouped-audit-action-subcard-title"
                >
                  {QUICK_LOG_AUDIT_ACTION_SUBCARD_TITLE}
                </p>
                <ActionDetails
                  action={entry.action}
                  sourceLabel={sourceLabel}
                  sourceTestId={sourceTestId}
                  photo={photo}
                />
              </div>
              <div
                className="rounded-md border border-border/60 p-3 space-y-2"
                data-testid="quick-log-grouped-audit-environment-subcard"
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  data-testid="quick-log-grouped-audit-environment-subcard-title"
                >
                  {QUICK_LOG_AUDIT_ENVIRONMENT_SUBCARD_TITLE}
                </p>
                <ManualSnapshotTimelineCard card={entry.environmentCard} />
              </div>
            </div>
          ) : (
            <>
              <ActionDetails
                action={entry.action}
                sourceLabel={sourceLabel}
                sourceTestId={sourceTestId}
                photo={photo}
              />
              <ManualSnapshotTimelineCard card={entry.environmentCard} />
            </>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {integrityControls}
            {auditable && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAuditExpanded((v) => !v)}
                aria-expanded={auditExpanded}
                data-testid="quick-log-grouped-audit-toggle"
              >
                {auditToggleLabel(auditExpanded)}
              </Button>
            )}
            {reviewable && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setReviewOpen((v) => !v)}
                aria-expanded={reviewOpen}
                data-testid="quick-log-grouped-review-trigger"
              >
                {reviewTriggerLabel(reviewOpen)}
              </Button>
            )}
          </div>
          {reviewOpen && reviewActionSection && (
            <section
              className="rounded-md border border-border/60 bg-muted/20 p-3 space-y-3"
              aria-label={QUICK_LOG_REVIEW_PANEL_TITLE}
              data-testid="quick-log-grouped-review-panel"
            >
              <header className="flex items-center justify-between gap-2">
                <h4
                  className="text-sm font-semibold"
                  data-testid="quick-log-grouped-review-panel-title"
                >
                  {QUICK_LOG_REVIEW_PANEL_TITLE}
                </h4>
              </header>
              <div
                className="rounded-md border border-border/40 bg-background p-3 space-y-1"
                data-testid="quick-log-grouped-review-action-section"
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  data-testid="quick-log-grouped-review-action-section-title"
                >
                  {QUICK_LOG_REVIEW_ACTION_SECTION_TITLE}
                </p>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className="text-sm font-medium"
                    data-testid="quick-log-grouped-review-action-kind"
                  >
                    {reviewActionSection.kindLabel}
                  </span>
                  <Badge variant="secondary" data-testid="quick-log-grouped-review-action-source">
                    {reviewActionSection.sourceLabel}
                  </Badge>
                </div>
                <p
                  className="text-xs text-muted-foreground"
                  data-testid="quick-log-grouped-review-action-occurred-at"
                >
                  {reviewActionSection.occurredAt}
                </p>
                {reviewActionSection.volumeMl != null && (
                  <p className="text-xs" data-testid="quick-log-grouped-review-action-volume">
                    {reviewActionSection.volumeMl} ml
                  </p>
                )}
                {reviewActionSection.noteText && (
                  <p
                    className="text-sm text-foreground/90 break-words"
                    data-testid="quick-log-grouped-review-action-note"
                  >
                    {reviewActionSection.noteText}
                  </p>
                )}
              </div>
              <div
                className="rounded-md border border-border/40 bg-background p-3 space-y-2"
                data-testid="quick-log-grouped-review-environment-section"
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  data-testid="quick-log-grouped-review-environment-section-title"
                >
                  {QUICK_LOG_REVIEW_ENVIRONMENT_SECTION_TITLE}
                </p>
                <ManualSnapshotTimelineCard card={entry.environmentCard} />
              </div>
            </section>
          )}
        </CardContent>
      </Card>
    );
  }

  if (entry.kind === "action") {
    return (
      <Card
        {...commonDataAttrs}
        data-entry-kind="action"
        data-action-id={entry.action.id}
        data-has-snapshot="false"
      >
        <CardContent className="p-3 space-y-2">
          <ActionDetails
            action={entry.action}
            sourceLabel={sourceLabel}
            sourceTestId={sourceTestId}
            photo={photo}
          />
          <p
            className="text-xs text-muted-foreground italic"
            data-testid="quick-log-grouped-action-missing-snapshot"
          >
            {MISSING_SNAPSHOT_NOTE_LABEL}
          </p>
          {integrityControls && (
            <div className="flex flex-wrap items-center gap-2">{integrityControls}</div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      {...commonDataAttrs}
      data-entry-kind="environment"
      data-environment-id={entry.environment.id}
    >
      {isDemo && (
        <div className="mb-1">
          <Badge variant="secondary" data-testid="quick-log-grouped-env-demo-source">
            {sourceLabel}
          </Badge>
        </div>
      )}
      <ManualSnapshotTimelineCard card={entry.environmentCard} />
    </div>
  );
}

function toScope(props: Props) {
  if (props.scope === "plant") {
    if (!props.plantId) return null;
    return {
      kind: "plant" as const,
      plantId: props.plantId,
      tentId: props.tentId ?? null,
    };
  }
  if (!props.tentId) return null;
  return { kind: "tent" as const, tentId: props.tentId };
}

function defaultTargetKeyFor(props: Props): string | null {
  if (props.scope === "plant") {
    return props.plantId ? `plant:${props.plantId}` : null;
  }
  return props.tentId ? `tent:${props.tentId}` : null;
}

function aiDoctorResultsHrefFor(props: Props): string {
  return buildAiDoctorPhase1TimelineReviewHref({
    plantId: props.scope === "plant" ? (props.plantId ?? null) : null,
    growId: props.growId ?? null,
    tentId: props.tentId ?? null,
  }).href;
}

export const QUICK_LOG_GROUPED_TIMELINE_UPDATING_LABEL = "Updating QuickLog timeline…";

export default function QuickLogGroupedTimelineSection(props: Props) {
  const scope = toScope(props);
  const {
    entries,
    allEntries = entries,
    isLoading,
    isFetching,
    isError,
  } = useQuickLogGroupedTimeline(scope);
  const [ownFilter, setOwnFilter] = useState<QuickLogGroupedTimelineFilter>("all");
  const sharedFilter = useTimelineMemoryFilter();
  const filter = sharedFilter?.groupedFilter ?? ownFilter;
  const setFilter = sharedFilter?.setGroupedFilter ?? setOwnFilter;
  const [quickLogOpen, setQuickLogOpen] = useState(false);

  type Wrapped = { entry: QuickLogTimelineEntry; demoVariant?: "demo" | "sample" };
  const wrapped: Wrapped[] = useMemo(() => {
    const real: Wrapped[] = entries.map((e) => ({ entry: e }));
    const demo: Wrapped[] = (props.demoEntries ?? []).map((d) => ({
      entry: d.entry,
      demoVariant: d.variant,
    }));
    return [...real, ...demo];
  }, [entries, props.demoEntries]);

  const filteredWrapped = useMemo(
    () =>
      sharedFilter
        ? wrapped
        : wrapped.filter((w) => filterQuickLogGroupedTimelineEntries([w.entry], filter).length > 0),
    [wrapped, filter, sharedFilter],
  );

  // "edited" badge data (issue #786) for the real (non-demo) action cards.
  const actionRootIds = useMemo(
    () =>
      entries
        .filter((e) => e.kind === "action" || e.kind === "grouped")
        .map((e) => (e.kind === "action" || e.kind === "grouped" ? e.action.id : ""))
        .filter((id) => id.length > 0),
    [entries],
  );
  const { badges: revisionBadges, status: revisionBadgesStatus } =
    useQuickLogRevisionBadges(actionRootIds);
  const revisionBadgesReady = revisionBadgesStatus === "ok";
  const revisionLedgerUnread = revisionBadgesStatus === "unavailable";

  // Saved photos. Every photo-bearing entry is signed once (a stable request
  // across filter changes); the viewer steps through the cards as rendered.
  const photoSigningRows = useMemo(() => buildQuickLogMemoryPhotoSigningRows(entries), [entries]);
  const photoDisplay = useDiaryPhotoDisplayRows(photoSigningRows);
  const photoItems = useMemo(
    () =>
      buildOrderedTimelinePhotoLightboxList(
        photoDisplay.rows as unknown as TimelinePhotoSourceRow[],
        listQuickLogMemoryPhotoDiaryEntryIds(
          filteredWrapped.filter((w) => !w.demoVariant).map((w) => w.entry),
        ),
      ),
    [photoDisplay.rows, filteredWrapped],
  );
  const photoUrlByDiaryEntryId = useMemo(
    () => mapQuickLogMemoryPhotoDisplayUrls(photoDisplay.rows),
    [photoDisplay.rows],
  );
  const [failedPhotoLoadKeys, setFailedPhotoLoadKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const notePhotoLoadError = useCallback((diaryEntryId: string, url: string) => {
    const key = quickLogMemoryPhotoLoadKey(diaryEntryId, url);
    setFailedPhotoLoadKeys((previous) =>
      previous.has(key) ? previous : new Set([...previous, key]),
    );
  }, []);
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const lightboxIndex = findTimelinePhotoIndexById(photoItems, lightboxPhotoId);

  const hasAnyEntries = allEntries.length > 0 || (props.demoEntries?.length ?? 0) > 0;
  const aiDoctorResultsHref = aiDoctorResultsHrefFor(props);
  const isAiDoctorEvidenceFilter = filter === "ai-doctor-evidence";

  return (
    <Card
      data-testid="quick-log-grouped-timeline-section"
      data-scope={props.scope}
      data-revision-badges-status={revisionBadgesStatus}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4" aria-hidden /> QuickLog memory
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Recent Water and Note logs, grouped with the sensor snapshot saved at the same time.
        </p>
        <div
          className="flex flex-wrap gap-2 pt-2"
          role="group"
          aria-label="QuickLog timeline filter"
          data-testid="quick-log-grouped-timeline-filters"
        >
          {QUICK_LOG_GROUPED_TIMELINE_FILTERS.filter(
            (f) => f !== "ai-doctor-evidence" || !sharedFilter,
          ).map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={active}
                data-testid={`quick-log-grouped-timeline-filter-${f}`}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-foreground hover:bg-muted",
                )}
              >
                {QUICK_LOG_GROUPED_TIMELINE_FILTER_LABELS[f]}
              </button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isFetching && !isLoading && scope !== null && (
          <p
            className="text-xs text-muted-foreground"
            data-testid="quick-log-grouped-timeline-updating"
            role="status"
          >
            {QUICK_LOG_GROUPED_TIMELINE_UPDATING_LABEL}
          </p>
        )}
        {scope === null ? (
          <p
            className="text-sm text-muted-foreground"
            data-testid="quick-log-grouped-timeline-no-scope"
          >
            Open a {props.scope} to see its QuickLog memory.
          </p>
        ) : isLoading ? (
          <div
            className="h-16 rounded-md bg-muted/40 animate-pulse"
            data-testid="quick-log-grouped-timeline-loading"
          />
        ) : isError ? (
          <p
            role="status"
            className="text-sm text-muted-foreground"
            data-testid="quick-log-grouped-timeline-error"
          >
            Couldn't load QuickLog memory right now.
          </p>
        ) : isAiDoctorEvidenceFilter && filteredWrapped.length === 0 ? (
          <div
            className="space-y-3 rounded-md border border-border/60 bg-muted/20 p-3"
            data-testid="quick-log-grouped-timeline-ai-evidence-empty"
          >
            <p
              className="text-sm font-medium text-foreground"
              data-testid="quick-log-grouped-timeline-ai-evidence-empty-title"
            >
              {QUICK_LOG_GROUPED_TIMELINE_AI_EVIDENCE_EMPTY_TITLE_TEXT}
            </p>
            <p
              className="text-sm text-muted-foreground"
              data-testid="quick-log-grouped-timeline-ai-evidence-empty-hint"
            >
              {QUICK_LOG_GROUPED_TIMELINE_AI_EVIDENCE_EMPTY_HINT_TEXT}
            </p>
            <Button asChild size="sm" variant="outline">
              <a
                href={aiDoctorResultsHref}
                data-testid="quick-log-grouped-timeline-ai-evidence-results-link"
              >
                {QUICK_LOG_GROUPED_TIMELINE_AI_EVIDENCE_RESULTS_BUTTON_LABEL}
              </a>
            </Button>
          </div>
        ) : !hasAnyEntries ? (
          <div className="space-y-3" data-testid="quick-log-grouped-timeline-empty">
            <p
              className="text-sm font-medium text-foreground"
              data-testid="quick-log-grouped-timeline-empty-title"
            >
              {QUICK_LOG_GROUPED_TIMELINE_EMPTY_TITLE_TEXT}
            </p>
            <p
              className="text-sm text-muted-foreground"
              data-testid="quick-log-grouped-timeline-empty-hint"
            >
              {QUICK_LOG_GROUPED_TIMELINE_EMPTY_HINT_TEXT}
            </p>
            <p className="text-xs text-muted-foreground">
              {QUICK_LOG_GROUPED_TIMELINE_EMPTY_OVERALL_TEXT}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => setQuickLogOpen(true)}
              data-testid="quick-log-grouped-timeline-create-button"
            >
              <PlusCircle className="mr-2 h-4 w-4" aria-hidden />
              {QUICK_LOG_GROUPED_TIMELINE_CREATE_BUTTON_LABEL}
            </Button>
          </div>
        ) : filteredWrapped.length === 0 ? (
          <div className="space-y-3">
            <p
              className="text-sm text-muted-foreground"
              data-testid="quick-log-grouped-timeline-empty-filtered"
            >
              {QUICK_LOG_GROUPED_TIMELINE_EMPTY_FILTERED_TEXT}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="quick-log-grouped-timeline-show-all"
              onClick={() => {
                if (sharedFilter) sharedFilter.setFilter(TIMELINE_FILTER_RESET_KEY);
                else setOwnFilter("all");
              }}
            >
              Show all
            </Button>
          </div>
        ) : (
          <>
            {revisionLedgerUnread ? (
              <p
                className="text-xs text-muted-foreground"
                role="status"
                data-testid="quicklog-revision-badges-unavailable"
              >
                {QUICK_LOG_REVISION_BADGES_UNAVAILABLE_NOTE}
              </p>
            ) : null}
            <ul className="space-y-3" data-testid="quick-log-grouped-timeline-list">
              {filteredWrapped.map((w, i) => {
                const entry = w.entry;
                const key =
                  entry.kind === "environment"
                    ? `env:${entry.environment.id}:${i}`
                    : `act:${entry.action.id}:${i}`;
                const actionId =
                  entry.kind === "action" || entry.kind === "grouped" ? entry.action.id : null;
                const correctionCount =
                  revisionBadgesReady && actionId
                    ? (revisionBadges.get(actionId)?.correctionCount ?? 0)
                    : 0;
                const photo =
                  !w.demoVariant && entry.kind !== "environment" && entry.action.photo
                    ? {
                        view: resolveQuickLogMemoryPhotoView({
                          action: entry.action,
                          displayUrlByDiaryEntryId: photoUrlByDiaryEntryId,
                          isResolving: photoDisplay.isResolvingPrivatePhotos,
                          failedLoadKeys: failedPhotoLoadKeys,
                        }),
                        onOpen: setLightboxPhotoId,
                        onLoadError: notePhotoLoadError,
                      }
                    : undefined;
                return (
                  <li key={key}>
                    <EntryItem
                      entry={entry}
                      demoVariant={w.demoVariant}
                      correctionCount={correctionCount}
                      photo={photo}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
      {lightboxIndex >= 0 && (
        <TimelinePhotoLightbox
          items={photoItems}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxPhotoId(null)}
          onNavigate={(i) => setLightboxPhotoId(photoItems[i]?.id ?? null)}
        />
      )}
      <QuickLogV2Sheet
        open={quickLogOpen}
        onOpenChange={setQuickLogOpen}
        defaultTargetKey={defaultTargetKeyFor(props)}
      />
    </Card>
  );
}
