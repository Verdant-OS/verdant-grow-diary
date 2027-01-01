import { SENSOR_TRUTH_FUTURE_SKEW_MS } from "@/constants/sensorTruthRanges";
import { classifySnapshotTimestamp } from "@/lib/sensorTruthRules";
import { resolveCurrentStateStaleWindowMs } from "@/lib/sensorTruthCanon";
import { subscribeManualSensorCorrections } from "@/lib/manualSensorCorrectionEvents";
import {
  filterOlderThanCursor,
  orderNewestFirstStable,
  type TimelineKeysetCursor,
} from "@/lib/timelineQueryOrderRules";
import { selectWithRetractionCompat } from "@/lib/quick-log/retractionFilterCompat";
import { CriticalReadDeadlineError, withCriticalReadDeadline } from "@/lib/boundedReadRules";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TimelineEmptyState from "@/components/TimelineEmptyState";
import TimelineQuickFilterBar from "@/components/TimelineQuickFilterBar";
import TimelineQuickFilterResults from "@/components/TimelineQuickFilterResults";
import { TIMELINE_QUICK_FILTER_LISTED_ABOVE } from "@/constants/timelineQuickFilterCopy";
import {
  useTimelineActivePlants,
  useTimelineCachedTentStage,
} from "@/hooks/useTimelineActivePlants";
import { buildTimelinePlantPills, buildTimelineQuickFilterItem, matchTimelineQuickFilter, timelineOlderLogsState, timelineQuickFilterCategory, timelineQuickLogKind, toTimelineQuickFilterRow } from "@/lib/timelineQuickFilterRules";
import TimelineUnloggedGap from "@/components/TimelineUnloggedGap";
import {
  buildTimelineUnloggedGaps,
  timelineGapLanes,
  type TimelineGapLogSource,
} from "@/lib/timelineUnloggedGapRules";
import { resolveSensorObservationTime } from "@/lib/sensorObservationTimeRules";
import TimelineLightingGuideCard from "@/components/TimelineLightingGuideCard";
import SymptomEvidenceChecklistCard from "@/components/SymptomEvidenceChecklistCard";
import {
  resolveTimelineEmptyState,
  TIMELINE_EMPTY_STATE_FALLBACK,
} from "@/lib/timelineEmptyStateRules";
import { resolveTimelineLightingGuide } from "@/lib/timelineLightingGuideRules";
import {
  buildSymptomEvidenceChecklist,
  buildSymptomEvidenceTimelineRows,
  SYMPTOM_EVIDENCE_LOOKBACK_DAYS,
} from "@/lib/symptomEvidenceChecklistRules";
import { isTimelineSymptomEvidenceWindowComplete } from "@/lib/timelineSymptomEvidenceWindowCoverageRules";
import type { FastAddSelectionContext } from "@/lib/fastAddActionRules";
import PageHeader from "@/components/PageHeader";
import OneTentLoopNextStepCard from "@/components/OneTentLoopNextStepCard";
import { resolveTimelineSensorHandoffIds } from "@/lib/oneTentLoopNavigationRules";
import { supabase } from "@/integrations/supabase/client";
import {
  TIMELINE_LOAD_OLDER_ACTIVITY_ERROR_COPY,
  appendTimelineOlderActivity,
  mergeTimelineRefreshedActivity,
  mergeTimelineRefreshedFirstPage,
  timelineActivityCursor,
  timelineActivityTotalAfterOlderPage,
  timelineActivityTruncationNotice,
  timelineHiddenFetchedRows,
  timelineLoadOlderActivityLabel,
  type TimelinePagedRow,
} from "@/lib/timelinePagedHistoryRules";
import { useGrows } from "@/store/grows";
import { useAuth } from "@/store/auth";
import { stripBackPointerTokens } from "@/lib/actionQueueProvenanceRules";
import { localizeReadingAtTimestamps } from "@/lib/alertReasonDisplayRules";
import { STAGES } from "@/lib/grow";
import { timelineStagePresentationLabel } from "@/lib/timelineStagePresentationRules";
import { QUICK_LOG_FAB_TIMELINE_FILTER_CLEARANCE_CLASS } from "@/lib/quickLogFabClearanceRules";
import { TimelineGrowDayLabel } from "@/components/TimelineGrowDayLabel";
import { useTimelineHeaderStageFacts } from "@/hooks/useTimelineHeaderStageFacts";
import { useTimelineInViewPlantsStage } from "@/hooks/useTimelineInViewPlantsStage";
import { normalizeQuickLogStage } from "@/lib/quickLogStageDefaultRules";
import { formatTimelineEntryTimestamp } from "@/lib/timelineEntryTimestampFormat";
import { format, formatDistanceToNow } from "date-fns";
import {
  Sprout,
  Camera,
  FileText,
  FlaskConical,
  Check,
  Pencil,
  Leaf,
  Gauge,
  Bell,
  ListChecks,
  ClipboardCheck,
} from "lucide-react";
import {
  selectTimelineEagerPhotoIds,
  TIMELINE_DEFERRED_PHOTO_COPY,
  TIMELINE_DEFERRED_PHOTO_TESTID,
  buildTimelineDeferredPhotoAriaLabel,
} from "@/lib/timelinePhotoDeferralRules";
import { isActionResponseCandidateDetails } from "@/lib/actionResponseMemoryRules";
import { buildActionResponseMemoryCardViewModel } from "@/lib/actionResponseMemoryViewModel";
import { useActionResponseMemory } from "@/hooks/useActionResponseMemory";
import ActionResponseMemoryCard from "@/components/ActionResponseMemoryCard";
import { Button } from "@/components/ui/button";
import { Link, useLocation, useSearchParams } from "@/lib/react-router-compat";
import {
  SENSOR_PLANT_PARAM,
  SENSOR_SOURCES_PARAM,
  encodeSensorSourcesParam,
  parseTimelinePlantIdParam,
  parseSensorSourcesParam,
  sensorSourcesEqual,
} from "@/lib/sensorSourceUrlRules";

import EntryEditDialog from "@/components/EntryEditDialog";
import ScopedGrowBanner from "@/components/ScopedGrowBanner";
import GrowBreadcrumbs from "@/components/GrowBreadcrumbs";
import GrowDataLoadError, { GrowDataLoadingState } from "@/components/GrowDataLoadError";
import DiaryEntryBadges from "@/components/DiaryEntryBadges";
import EnvironmentCheckTimelineBadge from "@/components/EnvironmentCheckTimelineBadge";
import EnvironmentCheckSnapshotLinkButton from "@/components/EnvironmentCheckSnapshotLinkButton";
import {
  buildEnvironmentCheckDiaryEntryInput,
  resolveEffectiveQuickLogCareType,
} from "@/lib/environmentCheckTimelineViewModel";
import AiDoctorCheckInTimelineBadge from "@/components/AiDoctorCheckInTimelineBadge";
import AiDoctorReadinessTimelineBadge from "@/components/AiDoctorReadinessTimelineBadge";
import { isAiDoctorReadinessCheckEvent } from "@/lib/aiDoctorReadinessTimelineBadge";
import { buildEnvironmentCheckDiaryViewModel } from "@/lib/environmentCheckViewModel";
import WateringHistoryPanel from "@/components/WateringHistoryPanel";
import FeedingHistoryPanel from "@/components/FeedingHistoryPanel";
import PhotoHistoryPanel from "@/components/PhotoHistoryPanel";
import {
  RecentQuickLogActivityPanel,
  PestDiseaseHistoryPanel,
  TrainingHistoryPanel,
  MeasurementHistoryPanel,
} from "@/components/QuickLogHistoryPanels";
import { scopeTimelineQuickLogLaneRows } from "@/lib/timelineQuickLogLaneScopeRules";
import DiaryCalendarSection from "@/components/DiaryCalendarSection";
import { useScopedGrow } from "@/hooks/useScopedGrow";
import { TimelineGrowSwitcher } from "@/components/TimelineGrowSwitcher";
import {
  buildTimelineGrowSwitcher,
  timelineGrowSwitchSearch,
} from "@/lib/timelineGrowSwitcherRules";
import { TimelineUrlTentScope } from "@/lib/timelineUrlTentScopeRules";
import {
  actionDetailPath,
  alertDetailPath,
  growLearningPath,
  logsPath,
  timelinePath,
} from "@/lib/routes";
import {
  DECISION_LABELS,
  RUN_LEARNING_DECISION_EVENT_TYPE,
  isNextRunDecision,
} from "@/lib/plantMemoryEpisodeRules";

import {
  buildEnvironmentSummaryReportUrl,
  defaultEnvironmentSummaryRange,
} from "@/lib/environmentSummaryNavigationRules";
import {
  buildDiaryRangeReportUrl,
  defaultDiaryRangeReportRange,
} from "@/lib/diaryRangeReportNavigationRules";
import { TimelineCsvContextGate } from "@/components/TimelineCsvContextGate";
import { requireEffectiveSensorReadings } from "@/lib/effectiveSensorReadingRules";
import { TimelineActivityLaneReachRules } from "@/lib/timelineActivityLaneReachRules";
import { TimelineBoundedRead } from "@/lib/timelineBoundedRead";
import PhenoHuntTimelineSection from "@/components/PhenoHuntTimelineSection";
import { cn } from "@/lib/utils";
import { getEventType } from "@/lib/diary";
import {
  buildGrowDiaryTimeline,
  resolveTimelineDiaryEntryStage,
} from "@/lib/growDiaryTimelineRules";
import { parseDiaryPhotoDisplayReferenceFromRow } from "@/lib/diaryPhotoDisplayRules";
import {
  completeManualSensorTimelineRows,
  diaryEntryBelongsInTimelineMeasurements,
  formatTimelineManualSensorReceiptForUnit,
  isTimelineSensorDerivedDiaryId,
  manualSensorReadingsToTimelineEntries,
  mergeTimelineMeasurementDisplayEntries,
  TIMELINE_MANUAL_SENSOR_ROW_LIMIT,
  timelineManualSnapshotHistoryNotice,
} from "@/lib/timelineManualSensorMeasurementRules";
import { TimelineQuickLogEnvironmentSnapshotReadback } from "@/lib/timelineQuickLogEnvironmentSnapshotReadback";
import {
  describeReadingAtSave,
  formatReadingAtSaveCaption,
  projectSavedSensorEnvelope,
  resolveStageHintSensor,
  resolveTimelineReadingAtSave,
} from "@/lib/timelineReadingAtSaveRules";
import { mergeLinkedGrowEventVolume } from "@/lib/timelineLinkedGrowEventVolumeRules";
import {
  applyTimelineInitialSignedPhoto,
  collectTimelineDiaryPhotoIds,
  dedupeAlertEventsForTimeline,
  EMPTY_TIMELINE_DIARY_PHOTO_IDS,
  applyTimelineDiaryPhotoEdit,
  resolveTimelineDiaryPhotoReferenceSource,
  type TimelineDiaryPhotoReferenceSource,
  timelineDiaryRowsForChipCounts,
  timelineEntryCountsAsPhoto,
  timelineEntryHasNoteText,
  timelineMeasurementChipCount,
  timelineResultsCountReceiptSuffix,
  timelineStageChipRows,
  unionTimelineDiaryPhotoIds,
} from "@/lib/timelineChipCountRules";
import {
  dropBlankQuickLogPlaceholderRows,
  projectTimelineDiaryPage,
} from "@/lib/timelineQuickLogPlaceholderDedupeRules";
import { effectiveSensorReadingsQuery } from "@/lib/effectiveSensorReadings";
import { presentTimelineDiaryEntryDetails } from "@/lib/timelineDiaryEntryDetailPresentationRules";
import { classifyVpdAgainstStage } from "@/lib/vpdStageTargetRules";
import {
  mapGrowEventsToRecentRawEntries,
  type GrowEventRowForRecent,
} from "@/lib/growEventToDiaryRawEntry";
import { applyLinkedEventTypes, LINKED_SPINE_EVENT_TYPES } from "@/lib/diaryLinkedEventTypeRules";
import { ROOT_ZONE_GROW_EVENT_SELECT } from "@/lib/rootZoneObservationRules";
import {
  collapseQuickLogSaveFanOut,
  findMissingLinkedGrowEventIds,
  mergeTimelineSources,
} from "@/lib/timelineMergeRules";
import { buildTimelineLocalDateRangeBounds } from "@/lib/timelineDateRangeRules";
import {
  deriveTimelineEventTypeOptions,
  deriveTimelinePlantOptions,
  deriveTimelineRowSensorSource,
  deriveTimelineTentOptions,
  filterTimelineEvidenceRows,
  isTimelineDateFilterValue,
  isTimelineEvidenceFilterActive,
  timelineClearFiltersEnabled,
  resolveTimelineCardPlaceLabels,
  TIMELINE_EVIDENCE_SEARCH_PLACEHOLDER,
  withResolvedTimelinePlaceDetails,
} from "@/lib/timelineEvidenceFilterRules";
import { timelineDateParamsAfterSync } from "@/lib/timelineDateSearchParamRules";
import {
  buildMissingActionCopy,
  findNewestEntryIdForCategory,
  findNextMissingAction,
  MISSING_ACTION_DISCLAIMER_COPY,
  MISSING_ACTION_NOT_ENOUGH_HISTORY_COPY,
  MISSING_ACTION_NOTHING_MISSING_COPY,
  type MissingActionResult,
} from "@/lib/timelineMissingActionRules";
import { useMyEntitlements } from "@/hooks/useMyEntitlements";
import { useTimelineNameDirectory } from "@/hooks/useTimelineNameDirectory";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import { useWaterVolumeEntryUnit } from "@/hooks/useWaterVolumeEntryUnit";
import { canUseFeature } from "@/lib/featureEntitlements";
import {
  buildTimelinePhotoLightboxList,
  findTimelinePhotoIndexById,
  buildTimelinePhotoAltText,
} from "@/lib/timelinePhotoLightboxRules";
import TimelinePhotoLightbox from "@/components/TimelinePhotoLightbox";
import { TimelineEntryOpenButton } from "@/components/TimelineEntryOpenButton";
import {
  resolveCollidingOpenLabels,
  timelineEntryOpenAccessibleName,
  timelineEntryOpenContext,
} from "@/lib/timelineEntryOpenLabelRules";
import {
  PHOTO_NON_DIAGNOSTIC_LABEL,
  PHOTO_NON_DIAGNOSTIC_TESTID,
  shouldShowPhotoNonDiagnosticLabel,
} from "@/lib/photoEventNonDiagnosticLabelRules";
import TimelineEvidenceDetailPreview from "@/components/TimelineEvidenceDetailPreview";
import TimelineEntryDetailUnavailable from "@/components/TimelineEntryDetailUnavailable";
import { useTimelineEntryDetailRecord } from "@/hooks/useTimelineEntryDetailRecord";
import {
  TIMELINE_ENTRY_DETAIL_PARAM,
  parseTimelineEntryDetailId,
  resolveTimelineEntryDetailView,
  timelineEntryDetailGrowId,
  timelineEntryDetailSearch,
  timelineEntryDetailStatusCopy,
  type TimelineEntryDetailRecord,
} from "@/lib/timelineEntryDetailPermalinkRules";
import TimelineSnapshotClock from "@/components/TimelineSnapshotClock";
import TimelineSensorSourceBadge from "@/components/TimelineSensorSourceBadge";
import {
  buildTimelineCardSensorSnapshotViewModel,
  resolveTimelineCardSensorResolution,
  resolveTimelineCardVpdStageValue,
} from "@/lib/timelineSensorSnapshotViewModel";
import { resolveTimelineNoSensorBadge } from "@/lib/timelineCardSensorPresenceRules";
import { TimelineDiaryDetailsReadback } from "@/lib/timelineDiaryDetailsReadback";
import {
  classifyTimelineSensorSource,
  type TimelineSensorSourceKind,
} from "@/lib/timelineSensorSourceBadgeRules";
import SensorSourceLegendTooltip from "@/components/SensorSourceLegendTooltip";
import {
  SENSOR_SOURCE_SHORT_LABEL,
  timelineSensorSourceFilterKinds,
} from "@/constants/sensorSourceLabels";
import DiaryEntryRemoveButton from "@/components/DiaryEntryRemoveButton";
import QuickLogEntryIntegrityControls from "@/components/QuickLogEntryIntegrityControls";
import { correctionValuesForTimelineDiaryEntry } from "@/lib/quick-log/quickLogRevisionRules";
import {
  diaryEntriesTotalAfterRemoval,
  diaryRemovalCompletionStillCurrent,
  isLinkedQuickLogDiaryDetails,
} from "@/lib/diaryEntryRemovalRules";
import {
  parseTimelineHighlightToken,
  diaryEntryMatchesHighlight,
  highlightIsMissingFromList,
  detectTimelineHighlightBlockers,
  formatTimelineHighlightBlockersLine,
  TIMELINE_HIGHLIGHT_PARAM,
  TIMELINE_HIGHLIGHT_TESTID,
  TIMELINE_HIGHLIGHT_NOT_VISIBLE_COPY,
  TIMELINE_HIGHLIGHT_NO_BLOCKERS_COPY,
  TIMELINE_HIGHLIGHT_NOT_VISIBLE_TESTID,
  TIMELINE_HIGHLIGHT_BLOCKERS_TESTID,
  TIMELINE_HIGHLIGHT_CLEAR_FILTERS_TESTID,
  TIMELINE_HIGHLIGHT_CLEAR_FILTERS_LABEL,
  TIMELINE_HIGHLIGHT_ARIA_LABEL,
} from "@/lib/timelineHighlightRules";
import {
  resolveBackToActionsHref,
  ACTIONS_RETURN_PARAM,
  BACK_TO_ACTIONS_LABEL,
  BACK_TO_ACTIONS_TESTID,
} from "@/lib/actionQueueReturnLinkRules";
import {
  buildViewInActionsLinkFromDiaryDetails,
  VIEW_IN_ACTIONS_TESTID,
} from "@/lib/actionQueueTimelineLinkRules";
import { buildCopyableTraceLinkFromDiaryDetails } from "@/lib/actionQueueTraceLinkCopyRules";
import CopyTraceLinkButton from "@/components/CopyTraceLinkButton";
import { useTimelineHighlightAutoScroll } from "@/lib/useTimelineHighlightAutoScroll";
import { useTimelineHashAnchorHandoff } from "@/hooks/useTimelineHashAnchorHandoff";
import {
  buildLinkedGrowEventTimelineAnchorId,
  buildRenderedDiaryTimelineAnchorIds,
  buildTimelineEntryAnchorId,
} from "@/lib/timelineEntryAnchorRules";
import {
  buildTimelinePageReadKey,
  buildTimelinePageReadView,
  hasTimelineRequiredReadError,
  mergeTimelinePartialSources,
  resolveTimelineFetchScope,
  type TimelineCoreReadState,
  type TimelineSupplementalReadSource,
} from "@/lib/timelinePageReadStateRules";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";
import { formatStatusTransition } from "@/lib/statusTransitionLabelRules";

// URL query params mirroring the Pro date-range filter, matching the
// ?start/?end convention of the environment summary report.
const TIMELINE_START_DATE_PARAM = "start";
const TIMELINE_END_DATE_PARAM = "end";

// The grower's own timezone, read once — used to interpret the plain
// YYYY-MM-DD date-range filter as the grower's local day rather than a
// UTC day (issue #587).
const TIMELINE_LOCAL_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface Entry {
  id: string;
  note: string;
  photo_url: string | null;
  /** Private object path kept after `photo_url` is replaced by a signed display URL. */
  photo_object_path?: string | null;
  stage: string | null;
  details: Record<string, unknown>;
  entry_at: string;
  plant_id: string | null;
  tent_id: string | null;
  /** Client-only: persisted field the displayed photo came from (not a column). */
  photoReferenceSource?: TimelineDiaryPhotoReferenceSource;
}

interface TimelineDiaryPhotoDisplayRows {
  rows: Entry[];
  privatePhotoPathById: Map<string, string>;
}

/**
 * Projects persisted diary photo references into Timeline-safe display rows.
 * Only the shared owner-aware parser may nominate a private object for
 * signing; historical `details.photo_url` remains a fallback for rows whose
 * canonical top-level reference is unusable.
 */
function buildTimelineDiaryPhotoDisplayRows(
  rows: Entry[],
  viewerUserId: string | null,
): TimelineDiaryPhotoDisplayRows {
  const privatePhotoPathById = new Map<string, string>();
  const displayRows = rows.map((row) => {
    const reference = parseDiaryPhotoDisplayReferenceFromRow(row, { viewerUserId });
    const photoReferenceSource = resolveTimelineDiaryPhotoReferenceSource(row, viewerUserId);

    if (reference.kind === "external") {
      return { ...row, photo_url: reference.url, photoReferenceSource };
    }
    if (reference.kind === "storage") {
      privatePhotoPathById.set(row.id, reference.path);
      // Keep the private path for blank-mirror dedupe after signing, and the
      // reference source the initial signer requires before it will apply a URL.
      return {
        ...row,
        photo_url: null,
        photo_object_path: reference.path,
        photoReferenceSource,
      };
    }

    return { ...row, photo_url: null, photoReferenceSource };
  });

  return { rows: displayRows, privatePhotoPathById };
}

type ActionEventType =
  "created" | "simulated" | "approved" | "rejected" | "completed" | "cancelled" | "note";

interface ActionQueueEvent {
  id: string;
  action_queue_id: string;
  event_type: ActionEventType;
  previous_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
  action?: { suggested_change: string | null; reason: string | null } | null;
}

type AlertEventType = "created" | "acknowledged" | "resolved" | "dismissed" | "reopened";

interface AlertEventRow {
  id: string;
  alert_id: string;
  event_type: AlertEventType;
  previous_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
  alert?: {
    title: string | null;
    severity: string | null;
    metric: string | null;
    status: string | null;
  } | null;
}

type EventFilter =
  "all" | "photo" | "note" | "measurement" | "followup" | "actionresponse" | "waterfeed" | "issue";

function entryKinds(e: Entry, diaryPhotoIds: ReadonlySet<string>): EventFilter[] {
  const kinds: EventFilter[] = [];
  // "Notes" means the grower wrote something: an empty note, or text Verdant
  // generated in its place (Quick Log fallbacks, outcome defaults), is not a
  // note (Pollen #1).
  if (!isTimelineSensorDerivedDiaryId(e.id) && timelineEntryHasNoteText(e.note)) {
    kinds.push("note");
  }
  if (timelineEntryCountsAsPhoto(e, diaryPhotoIds)) kinds.push("photo");
  // Diary measurement keys, QL environment envelopes, and tent
  // `sensor_readings` (source=manual) projected as receipts. Stale-drawer
  // manuals use the same LIVE window as the evidence drawer badge.
  if (diaryEntryBelongsInTimelineMeasurements(e, new Date())) kinds.push("measurement");
  const eventType =
    e.details && typeof (e.details as Record<string, unknown>).event_type === "string"
      ? ((e.details as Record<string, unknown>).event_type as string)
      : null;
  // Follow-up / outcome / next-run-decision rows all live under the
  // "Follow-ups" filter so the learning-loop trio stays together.
  if (
    eventType === "action_followup" ||
    eventType === "action_outcome" ||
    eventType === "run_learning_decision"
  ) {
    kinds.push("followup");
  }
  // Grower-recorded responses (Slice 4c evidence rows with an explicit
  // outcome) additionally surface under the "Action responses" filter.
  // The predicate is the canonical rules module's — no rule tables in JSX.
  if (isActionResponseCandidateDetails(e.details as Record<string, unknown> | null)) {
    kinds.push("actionresponse");
  }
  // Quick filter pills: Water/Feed and Issues, from the stored log type.
  const quickLogKind = timelineQuickLogKind({ details: e.details });
  if (quickLogKind) kinds.push(quickLogKind);
  return kinds;
}

/**
 * Resolve grow_event parents that loaded diary companions reference but no
 * prior fetch returned — deleted (filtered by the primary page's is_deleted
 * clause) or simply outside that page's own date/limit bound. The exact-id
 * lookup carries no is_deleted or date filter: an id fetch has no window to
 * fall outside of. Shared by the initial load and every loadOlder page so
 * collapseQuickLogSaveFanOut can always tell "known gone" apart from "never
 * fetched". `onResolved`/`onPartial` own their scope-currency guards and the
 * merge into the supplemental collapse-only state.
 */
/** Timeline-only. The shared root-zone select stays unchanged for the other readers. */
const TIMELINE_SENSOR_GROW_EVENT_SELECT =
  "id,plant_id,tent_id,event_type,source,occurred_at,created_at,environment_events(temperature_c,humidity_pct,vpd_kpa)";
const TIMELINE_LINKED_ROOT_SELECT = "id,created_at,event_type,source,plant_id,occurred_at";

function linkedEnvironmentEventIds(diaryRows: ReadonlyArray<{ details?: unknown }>): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const row of diaryRows) {
    const details = row.details;
    if (!details || typeof details !== "object" || Array.isArray(details)) continue;
    const linked = (details as Record<string, unknown>).linked_grow_event_id;
    if (typeof linked !== "string" || linked.length === 0 || seen.has(linked)) continue;
    seen.add(linked);
    ids.push(linked);
  }
  return ids;
}

async function resolveMissingLinkedGrowEventParents(input: {
  growId: string;
  diaryRows: ReadonlyArray<{ id: string; details?: unknown }>;
  knownGrowEvents: ReadonlyArray<GrowEventRowForRecent>;
  isCurrent: () => boolean;
  onResolved: (rows: GrowEventRowForRecent[]) => void;
  onPartial: () => void;
}): Promise<void> {
  const missingLinkedGrowEventIds = findMissingLinkedGrowEventIds({
    diaryEntries: input.diaryRows.map((row) => ({
      id: row.id,
      details: (row.details ?? null) as Record<string, unknown> | null,
    })),
    growEvents: input.knownGrowEvents,
  });
  if (missingLinkedGrowEventIds.length === 0) return;
  try {
    const linkedResult = await supabase
      .from("grow_events")
      .select(ROOT_ZONE_GROW_EVENT_SELECT)
      .eq("grow_id", input.growId)
      .limit(TimelineBoundedRead.idLookupLimit(missingLinkedGrowEventIds))
      .in("id", missingLinkedGrowEventIds);
    if (!input.isCurrent()) return;
    if (linkedResult.error || !Array.isArray(linkedResult.data)) {
      input.onPartial();
      return;
    }
    input.onResolved(linkedResult.data as unknown as GrowEventRowForRecent[]);
  } catch {
    input.onPartial();
  }
}

/** Roots outside the first grow-event page still need their created_at siblings. */
async function loadLinkedRootSensorSiblings(input: {
  growId: string;
  rootIds: readonly string[];
  isCurrent: () => boolean;
  onRoots: (rows: GrowEventRowForRecent[]) => void;
  onSiblings: (rows: GrowEventRowForRecent[]) => void;
  onPartial: () => void;
}): Promise<void> {
  if (input.rootIds.length === 0) return;
  try {
    const rootResult = await supabase
      .from("grow_events")
      .select(TIMELINE_LINKED_ROOT_SELECT)
      .eq("grow_id", input.growId)
      .in("id", input.rootIds)
      .limit(TimelineBoundedRead.idLookupLimit(input.rootIds));
    if (!input.isCurrent()) return;
    if (hasTimelineRequiredReadError(rootResult) || !Array.isArray(rootResult.data)) {
      input.onPartial();
      return;
    }
    const roots = rootResult.data as unknown as GrowEventRowForRecent[];
    input.onRoots(roots);
    const createdAts = [
      ...new Set(
        roots
          .map((row) => {
            const createdAt = (row as unknown as { created_at?: unknown }).created_at;
            return typeof createdAt === "string" && createdAt.length > 0 ? createdAt : null;
          })
          .filter((value): value is string => value !== null),
      ),
    ];
    if (createdAts.length === 0 || !input.isCurrent()) return;
    const sensorSiblingResult = await supabase
      .from("grow_events")
      .select(TIMELINE_SENSOR_GROW_EVENT_SELECT)
      .eq("grow_id", input.growId)
      .eq("event_type", "environment")
      .eq("source", "manual")
      .eq("is_deleted", false)
      .in("created_at", createdAts);
    if (!input.isCurrent()) return;
    if (
      hasTimelineRequiredReadError(sensorSiblingResult) ||
      !Array.isArray(sensorSiblingResult.data)
    ) {
      input.onPartial();
      return;
    }
    input.onSiblings(sensorSiblingResult.data as unknown as GrowEventRowForRecent[]);
  } catch {
    if (input.isCurrent()) input.onPartial();
  }
}

export default function Timeline() {
  const temperatureUnit = useTemperatureUnitPreference();
  const waterUnit = useWaterVolumeEntryUnit();
  const authUser = useAuth().user;
  // Keep the read callback keyed to a stable primitive. Auth providers and
  // test adapters may return an equivalent user object with a new identity on
  // render; depending on that object would retrigger the Timeline loader.
  const user = authUser?.id ?? null;
  const {
    activeGrowId: rawStoreGrowId,
    grows,
    loading: growsLoading,
    error: growsError,
    refresh: refreshGrows,
    setActiveGrowId,
  } = useGrows();
  const ownerId = user;

  const { pathname, hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // Shared URL `?growId=` resolution. urlGrowId is preserved as the source of truth
  // for filter precedence; scopedGrowName/backHref come from the same hook.
  const {
    urlGrowId: rawUrlGrowId,
    scopedGrow,
    scopedGrowName,
    isValidScopedGrow,
    backHref,
  } = useScopedGrow();
  // Treat a blank query value as absent. This keeps `/timeline?growId=` on the
  // active grow instead of creating a scope/read-key disagreement that can
  // leave the page waiting forever.
  const urlGrowId = rawUrlGrowId?.trim() || null;
  // The stored id is restored from local storage verbatim; trim it like the
  // URL id so the query and the read key always name the same grow.
  const persistedGrowId = rawStoreGrowId?.trim() || null;
  // Read on every render. A useMemo keyed only to the owner keeps the first
  // snapshot for the life of the mount, so a choice recorded after open
  // (Timeline switcher, Quick Log grow select) is invisible. Clearing the
  // URL then resolves the old visit and writes it back over the newer choice.
  const openedGrowVisits = TimelineOpenedGrow.read(
    TimelineOpenedGrow.browserSessionStorage(),
    ownerId,
  );
  const openedGrow = TimelineOpenedGrow.resolve({
    urlGrowId: null,
    visits: openedGrowVisits,
    storeGrowId: persistedGrowId,
    grows: grows.map((grow) => ({ id: grow.id, createdAt: grow.created_at ?? null })),
    growsSettled: !growsLoading && !growsError,
  });
  // A visit or confirmed log replaces the stored id before the URL check.
  // The URL still wins: `urlGrowId ?? storeGrowId`.
  const storeGrowId = openedGrow.growId ?? persistedGrowId;
  const { hasInvalidScope } = resolveTimelineFetchScope({
    urlGrowId,
    storeGrowId: persistedGrowId,
    growsLoading,
    growsError,
    isValidScopedGrow,
  });
  const activeGrowId = hasInvalidScope ? null : urlGrowId ?? storeGrowId;
  const activeGrow =
    urlGrowId && urlGrowId === activeGrowId
      ? isValidScopedGrow
        ? scopedGrow
        : null
      : (grows.find((grow) => grow.id === activeGrowId) ?? null);
  const isLogsRoute = pathname.startsWith("/logs");
  const scopeLabel = isLogsRoute ? "logs" : "timeline";
  const clearTo = isLogsRoute ? logsPath() : timelinePath();

  // Preselect grow context for new log creation when URL pins a growId.
  // Only sync when the URL growId is a valid, RLS-authorized grow for this user.
  // Edit flows are unaffected (EntryEditDialog operates on the entry's own grow_id).
  useEffect(() => {
    if (!urlGrowId) return;
    if (!grows.some((g) => g.id === urlGrowId)) return;
    if (urlGrowId !== persistedGrowId) setActiveGrowId(urlGrowId);
  }, [urlGrowId, grows, persistedGrowId, setActiveGrowId]);
  useEffect(() => {
    if (urlGrowId) return;
    if (!activeGrowId) return;
    if (!grows.some((g) => g.id === activeGrowId)) return;
    if (activeGrowId !== persistedGrowId) setActiveGrowId(activeGrowId);
  }, [urlGrowId, activeGrowId, grows, persistedGrowId, setActiveGrowId]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [diaryPhotoIds, setDiaryPhotoIds] = useState<ReadonlySet<string>>(
    () => EMPTY_TIMELINE_DIARY_PHOTO_IDS,
  );
  // Newest storage path an edit asked to sign, per entry id.
  const editPhotoSignRef = useRef(new Map<string, string>());
  // Tent Manual Snapshots live in `sensor_readings`, not diary_entries.
  // Read-side receipts only — never a second write path.
  const [manualSensorMeasurementEntries, setManualSensorMeasurementEntries] = useState<Entry[]>([]);
  const [manualSensorHistoryLimited, setManualSensorHistoryLimited] = useState(false);
  // When every hand-typed reading was taken, for the unlogged-gap line. `null`
  // until that read succeeds, so a failed read never looks like an empty one.
  const [manualSensorLogSource, setManualSensorLogSource] = useState<TimelineGapLogSource | null>(
    null,
  );
  // Keyset pagination (audit M1): the diary is unbounded but the page used
  // to silently cap at the newest 100 rows and report "Showing 100 of 100".
  // Server count minus the blank Quick Log mirrors hidden from fetched pages,
  // so `entriesTotal > entries.length` means unfetched rows remain (#2094).
  const [entriesTotal, setEntriesTotal] = useState<number | null>(null);
  // Keyset cursor: the oldest fetched diary row, even when it is a hidden mirror.
  // Carries (entry_at, id) so rows tied on entry_at at the page edge still load.
  const [oldestFetchedCursor, setOldestFetchedCursor] = useState<TimelineKeysetCursor | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [growEvents, setGrowEvents] = useState<GrowEventRowForRecent[]>([]);
  const [timelineSensorEvents, setTimelineSensorEvents] = useState<GrowEventRowForRecent[]>([]);
  const [timelineLinkedRoots, setTimelineLinkedRoots] = useState<GrowEventRowForRecent[]>([]);
  const [growEventsTotal, setGrowEventsTotal] = useState<number | null>(null);
  // Deleted or out-of-page grow_event parents that a loaded diary companion
  // references (details.linked_grow_event_id). Resolved separately from the
  // primary `growEvents` page so collapseQuickLogSaveFanOut can tell "known
  // deleted" apart from "never fetched" without deleted rows ever competing
  // for the primary page's 100-row budget or the growEvents.length UI-copy
  // gates below. Never rendered directly — feeds only the recent-lane merge.
  const [supplementalLinkedGrowEvents, setSupplementalLinkedGrowEvents] = useState<
    GrowEventRowForRecent[]
  >([]);
  const [actionEvents, setActionEvents] = useState<ActionQueueEvent[]>([]);
  const [alertEvents, setAlertEvents] = useState<AlertEventRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [directorySensorEpoch, setDirectorySensorEpoch] = useState(0);
  const [coreRead, setCoreRead] = useState<TimelineCoreReadState>({ status: "idle" });
  const [partialReadSources, setPartialReadSources] = useState<TimelineSupplementalReadSource[]>(
    [],
  );
  const [supplementalLoading, setSupplementalLoading] = useState(false);
  // The detached directory sensor read is linked context too: until it
  // settles, the page must not read as complete.
  const [directorySensorsLoading, setDirectorySensorsLoading] = useState(false);
  const [loadOlderError, setLoadOlderError] = useState(false);
  const [loadingOlderActivity, setLoadingOlderActivity] = useState(false);
  const [loadOlderActivityError, setLoadOlderActivityError] = useState(false);
  const readRequestIdRef = useRef(0);
  const entriesSnapshotRef = useRef<Entry[]>([]);
  // Activity rows on screen, for the same-scope refresh merge below.
  const growEventsSnapshotRef = useRef<GrowEventRowForRecent[]>([]);
  const growEventsTotalRef = useRef<number | null>(null);
  // What a same-scope refresh needs to keep already-loaded older pages: the
  // read key the rows on screen belong to, their keyset cursor, and the
  // fetched rows the page projection hid (the server count includes them).
  const entriesReadKeyRef = useRef<string | null>(null);
  const oldestFetchedCursorRef = useRef<TimelineKeysetCursor | null>(null);
  const hiddenFetchedRowsRef = useRef<TimelinePagedRow[]>([]);
  // Set when an existing row was corrected, retracted or removed. The next
  // committed read then replaces every loaded page: a refetch of the newest
  // page alone cannot show what changed on an older one.
  const discardLoadedPagesRef = useRef(false);
  const entriesTotalRef = useRef<number | null>(null);
  const directorySensorGenerationRef = useRef(0);
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [eventFilter, setEventFilter] = useState<EventFilter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const plantFilter = parseTimelinePlantIdParam(searchParams.get(SENSOR_PLANT_PARAM)) ?? "";
  const [tentFilter, setTentFilter] = useState("");
  // Visible grow switcher (grower bug item 16). The URL growId wins over the
  // stored active grow, so switching rewrites only the URL; the tent filter is
  // local state and belongs to the old grow.
  const growSwitcher = useMemo(
    () => buildTimelineGrowSwitcher({ grows, activeGrowId }),
    [grows, activeGrowId],
  );
  function switchTimelineGrow(growId: string) {
    if (growId === activeGrowId) return;
    setTentFilter("");
    setSearchParams(timelineGrowSwitchSearch(searchParams, growId));
  }
  // Tent follows the committed timeline URL. A one-shot seed captured the
  // previous plant's tent while navigation was still pending (#3225 left
  // that page mounted). The same URL tent does not clobber a dropdown edit.
  const appliedUrlTentIdRef = useRef<string | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  // Source filter state is mirrored to/from the `?sensorSources=` URL
  // query param so the Sensors page summary widget can link directly into
  // a pre-filtered Timeline without introducing app-wide global state.
  // Read-only diary-trace highlight from ?highlight=action-queue:<id>:<kind>.
  // Pure parse; never alters sorting or fetches.
  const highlight = useMemo(
    () => parseTimelineHighlightToken(searchParams.get(TIMELINE_HIGHLIGHT_PARAM)),
    [searchParams],
  );

  // Resolve a safe "Back to Actions" href from the optional
  // ?actionsReturn= round-trip param. Hidden when no safe value.
  const backToActions = useMemo(
    () => resolveBackToActionsHref(searchParams.get(ACTIONS_RETURN_PARAM)),
    [searchParams],
  );

  const [sensorSourceFilter, setSensorSourceFilter] = useState<TimelineSensorSourceKind[]>(() =>
    parseSensorSourcesParam(searchParams.get(SENSOR_SOURCES_PARAM)),
  );

  // Plant scope has one canonical source: the URL. Filter edits replace
  // only `plantId`, preserving source/date/grow and unrelated params.
  // The opaque id is applied only to owner/grow-scoped rows, and an
  // unknown id fails closed instead of selecting a different plant.
  function setPlantFilter(value: string) {
    const next = new URLSearchParams(searchParams);
    const encoded = parseTimelinePlantIdParam(value);
    if (encoded) next.set(SENSOR_PLANT_PARAM, encoded);
    else next.delete(SENSOR_PLANT_PARAM);
    setSearchParams(next, { replace: true });
  }

  // Pull URL → state when the param changes externally (e.g. via Link).
  useEffect(() => {
    const next = parseSensorSourcesParam(searchParams.get(SENSOR_SOURCES_PARAM));
    setSensorSourceFilter((cur) => (sensorSourcesEqual(cur, next) ? cur : next));
  }, [searchParams]);

  // Push state → URL whenever the local filter diverges from the URL.
  useEffect(() => {
    const fromUrl = parseSensorSourcesParam(searchParams.get(SENSOR_SOURCES_PARAM));
    if (sensorSourcesEqual(fromUrl, sensorSourceFilter)) return;
    const next = new URLSearchParams(searchParams);
    const encoded = encodeSensorSourcesParam(sensorSourceFilter);
    if (encoded) next.set(SENSOR_SOURCES_PARAM, encoded);
    else next.delete(SENSOR_SOURCES_PARAM);
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sensorSourceFilter]);

  // Pro date-range filter (advanced timeline filtering). Client hint via
  // canUseFeature — presentation-only convenience over the grower's own
  // already-authorized diary rows, so no server gate is involved.
  const {
    entitlement,
    loading: entitlementLoading,
    lookupFailed,
    refetch: refetchEntitlement,
  } = useMyEntitlements();
  const advancedTimelineUnlocked =
    !entitlementLoading && !lookupFailed && canUseFeature(entitlement, "advanced_timeline_filters");
  const [startDateFilter, setStartDateFilter] = useState<string>(() => {
    const v = searchParams.get(TIMELINE_START_DATE_PARAM);
    return isTimelineDateFilterValue(v) ? v : "";
  });
  const [endDateFilter, setEndDateFilter] = useState<string>(() => {
    const v = searchParams.get(TIMELINE_END_DATE_PARAM);
    return isTimelineDateFilterValue(v) ? v : "";
  });
  // The suggestion is tagged with the plant/tent scope it was computed for and
  // only shown while that scope is active, so switching the filter never
  // leaves one plant's gap above another plant's history.
  const [missingAction, setMissingAction] = useState<{
    scope: string;
    result: MissingActionResult;
  } | null>(null);
  const missingActionScope = `${plantFilter}|${tentFilter}`;
  const visibleMissingAction =
    missingAction?.scope === missingActionScope ? missingAction.result : null;

  // Push date-range state → URL whenever it diverges (mirrors the
  // sensorSources param sync above).
  useEffect(() => {
    const urlStart = searchParams.get(TIMELINE_START_DATE_PARAM) ?? "";
    const urlEnd = searchParams.get(TIMELINE_END_DATE_PARAM) ?? "";
    if (urlStart === startDateFilter && urlEnd === endDateFilter) return;
    const next = timelineDateParamsAfterSync(searchParams, startDateFilter, endDateFilter);
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDateFilter, endDateFilter]);

  // Applied bounds: any valid ISO date applies. Date-range filtering is
  // available on every plan — it is a purely client/query-level narrowing of
  // the grower's OWN already-authorized diary rows, so there is no cost or
  // trust surface to gate. An inverted range applies nothing (honest no-op).
  const appliedStartDate = isTimelineDateFilterValue(startDateFilter) ? startDateFilter : null;
  const appliedEndDate = isTimelineDateFilterValue(endDateFilter) ? endDateFilter : null;
  const dateRangeInvalid =
    appliedStartDate !== null && appliedEndDate !== null && appliedStartDate > appliedEndDate;
  const effectiveStartDate = dateRangeInvalid ? null : appliedStartDate;
  const effectiveEndDate = dateRangeInvalid ? null : appliedEndDate;
  // Computed once per effective range; both the initial reads and
  // loadOlder()'s keyset page share these exact bounds (issue #587).
  const timelineDateRangeBounds = useMemo(
    () =>
      buildTimelineLocalDateRangeBounds({
        startDate: effectiveStartDate,
        endDate: effectiveEndDate,
      }),
    [effectiveStartDate, effectiveEndDate],
  );
  const activeReadKey = buildTimelinePageReadKey({
    ownerId,
    growId: activeGrowId,
    startDate: effectiveStartDate,
    endDate: effectiveEndDate,
  });
  const activeReadKeyRef = useRef(activeReadKey);
  activeReadKeyRef.current = activeReadKey;
  entriesSnapshotRef.current = entries;
  growEventsSnapshotRef.current = growEvents;
  growEventsTotalRef.current = growEventsTotal;
  oldestFetchedCursorRef.current = oldestFetchedCursor;
  entriesTotalRef.current = entriesTotal;

  // Same fail-closed grow-list gate as the owner name directory: no
  // supplemental tents / sensor_readings while ownership proof is
  // pending or the grow list read failed. Core diary/grow_events still
  // key off activeGrowId; these receipts must not.
  const directoryGrowId =
    !growsLoading && !growsError && activeGrowId && grows.some((grow) => grow.id === activeGrowId)
      ? activeGrowId
      : null;

  // One-shot seed of tent filter from URL params written by the Quick
  // Log → Timeline continuity link. Plant is canonical URL state above.
  useEffect(() => {
    const decision = TimelineUrlTentScope.resolve({
      pathname,
      urlTentId: searchParams.get("tentId"),
      appliedUrlTentId: appliedUrlTentIdRef.current,
      tentFilter,
    });
    appliedUrlTentIdRef.current = decision.appliedUrlTentId;
    if (decision.tentFilter !== tentFilter) setTentFilter(decision.tentFilter);
  }, [pathname, searchParams, tentFilter]);

  const load = useCallback(async () => {
    const requestId = ++readRequestIdRef.current;
    if (!user || !activeGrowId) {
      setEntries([]);
      setDiaryPhotoIds(EMPTY_TIMELINE_DIARY_PHOTO_IDS);
      setManualSensorMeasurementEntries([]);
      setManualSensorHistoryLimited(false);
      setEntriesTotal(null);
      setOldestFetchedCursor(null);
      setGrowEvents([]);
      setTimelineSensorEvents([]);
      setTimelineLinkedRoots([]);
      setGrowEventsTotal(null);
      setSupplementalLinkedGrowEvents([]);
      setActionEvents([]);
      setAlertEvents([]);
      setPartialReadSources([]);
      setSupplementalLoading(false);
      setCoreRead({ status: "idle" });
      setLoadOlderError(false);
      setLoadOlderActivityError(false);
      setLoading(false);
      entriesReadKeyRef.current = null;
      hiddenFetchedRowsRef.current = [];
      return;
    }

    // Defensive fail-closed guard. The read-key builder only returns null when
    // owner/grow identity is incomplete, but keep that invariant explicit at
    // the network boundary instead of ever issuing an unscoped read.
    if (!activeReadKey) {
      setEntries([]);
      setDiaryPhotoIds(EMPTY_TIMELINE_DIARY_PHOTO_IDS);
      setManualSensorMeasurementEntries([]);
      setManualSensorHistoryLimited(false);
      setEntriesTotal(null);
      setOldestFetchedCursor(null);
      setGrowEvents([]);
      setTimelineSensorEvents([]);
      setTimelineLinkedRoots([]);
      setGrowEventsTotal(null);
      setSupplementalLinkedGrowEvents([]);
      setActionEvents([]);
      setAlertEvents([]);
      setPartialReadSources([]);
      setSupplementalLoading(false);
      setCoreRead({ status: "idle" });
      setLoadOlderError(false);
      setLoadOlderActivityError(false);
      setLoading(false);
      entriesReadKeyRef.current = null;
      hiddenFetchedRowsRef.current = [];
      return;
    }

    const requestedReadKey = activeReadKey;
    const isCurrentRequest = () =>
      requestId === readRequestIdRef.current && activeReadKeyRef.current === requestedReadKey;

    setLoading(true);
    setLoadingOlder(false);
    // A replacement core read supersedes any older-activity request in flight;
    // its own `finally` no longer runs for this scope, so clear the flag here.
    setLoadingOlderActivity(false);
    setCoreRead({ status: "loading", readKey: requestedReadKey });
    setPartialReadSources([]);
    setManualSensorHistoryLimited(false);
    setSupplementalLoading(true);
    setLoadOlderError(false);
    setLoadOlderActivityError(false);

    try {
      // `diary_entries` and `grow_events` are the two authoritative core
      // Timeline sources. Start both together and commit them atomically only
      // after both reads succeed for the same owner/grow/range key.
      // Page-critical read: falls back to unfiltered pre-migration (the
      // retracted_at column ships in 20260811090000) instead of failing.
      const entriesPromise = selectWithRetractionCompat((withRetractionFilter) => {
        let entriesQuery = orderNewestFirstStable(
          supabase
            .from("diary_entries")
            .select("id,note,photo_url,stage,details,entry_at,plant_id,tent_id", {
              count: "exact",
            })
            .eq("grow_id", activeGrowId),
          "entry_at",
        ).limit(100);
        if (withRetractionFilter) entriesQuery = entriesQuery.is("retracted_at", null);
        if (timelineDateRangeBounds.startIso)
          entriesQuery = entriesQuery.gte("entry_at", timelineDateRangeBounds.startIso);
        if (timelineDateRangeBounds.endIso)
          entriesQuery = entriesQuery.lte("entry_at", timelineDateRangeBounds.endIso);
        return entriesQuery;
      });

      // Filtered by is_deleted here so the visible-event page (its 100-row
      // budget, and growEvents.length UI-copy gates below) never shows or
      // gets displaced by tombstones. A diary companion can still reference
      // a deleted (or merely out-of-window) parent that this bounded page
      // doesn't include; that gap is closed by the small supplemental
      // by-id lookup below, not by widening this query.
      let growEventsQuery = orderNewestFirstStable(
        supabase
          .from("grow_events")
          .select(ROOT_ZONE_GROW_EVENT_SELECT, { count: "exact" })
          .eq("grow_id", activeGrowId)
          .eq("is_deleted", false),
        "occurred_at",
      ).limit(100);
      if (timelineDateRangeBounds.startIso)
        growEventsQuery = growEventsQuery.gte("occurred_at", timelineDateRangeBounds.startIso);
      if (timelineDateRangeBounds.endIso)
        growEventsQuery = growEventsQuery.lte("occurred_at", timelineDateRangeBounds.endIso);

      const [entriesResult, growEventsResult] = await withCriticalReadDeadline(
        Promise.all([entriesPromise, growEventsQuery]),
      );
      if (!isCurrentRequest()) return;
      if (hasTimelineRequiredReadError(entriesResult)) throw entriesResult.error;
      if (hasTimelineRequiredReadError(growEventsResult)) throw growEventsResult.error;

      const fetchedDiaryRows = (entriesResult.data as Entry[]).map((row) =>
        TimelineDiaryDetailsReadback.withCardDetails({ ...row }),
      );
      const entriesPage = projectTimelineDiaryPage(fetchedDiaryRows);
      const rows = entriesPage.rows;
      const nextDiaryPhotoIds = collectTimelineDiaryPhotoIds(rows, user);
      const { rows: coreRows, privatePhotoPathById } = buildTimelineDiaryPhotoDisplayRows(
        rows,
        user,
      );
      const paths = [...new Set(privatePhotoPathById.values())];
      const nextGrowEvents = growEventsResult.data as unknown as GrowEventRowForRecent[];
      let sensorEventsQuery = orderNewestFirstStable(
        supabase
          .from("grow_events")
          .select(TIMELINE_SENSOR_GROW_EVENT_SELECT)
          .eq("grow_id", activeGrowId)
          .eq("event_type", "environment")
          .eq("is_deleted", false),
        "occurred_at",
      ).limit(100);
      if (timelineDateRangeBounds.startIso)
        sensorEventsQuery = sensorEventsQuery.gte("occurred_at", timelineDateRangeBounds.startIso);
      if (timelineDateRangeBounds.endIso)
        sensorEventsQuery = sensorEventsQuery.lte("occurred_at", timelineDateRangeBounds.endIso);
      // Bounded like the core reads: this await sits before the core commit,
      // so a hang here would hold the whole page on loading. A timeout is a
      // failed sensor read, shown as partial manual sensor readings.
      const sensorEventsResult = await withCriticalReadDeadline(sensorEventsQuery).catch(
        (error: unknown) => {
          if (error instanceof CriticalReadDeadlineError) return { data: null, error };
          throw error;
        },
      );
      if (!isCurrentRequest()) return;
      const sensorReadFailed = hasTimelineRequiredReadError(sensorEventsResult);
      const nextSensorEvents = sensorReadFailed
        ? []
        : (sensorEventsResult.data as unknown as GrowEventRowForRecent[]);

      // Core plant memory is confirmed for the exact active scope. Make it
      // visible immediately; photos/action/alert context continues separately
      // and is never allowed to hold the diary or watering history hostage.
      // A same-scope refresh (a save, a new reading) refetches only the
      // newest page. Keep the older pages the grower already loaded.
      const sameScope =
        entriesReadKeyRef.current === requestedReadKey && !discardLoadedPagesRef.current;
      const refreshed = mergeTimelineRefreshedFirstPage({
        sameScope,
        previousRows: entriesSnapshotRef.current,
        previousCursor: oldestFetchedCursorRef.current,
        previousHiddenRows: hiddenFetchedRowsRef.current,
        firstPageRows: coreRows,
        firstPageCursor: entriesPage.oldestFetchedCursor,
        firstPageHiddenRows: timelineHiddenFetchedRows(fetchedDiaryRows, rows),
        // entriesTotal is the server count minus the hidden fetched rows.
        previousServerCount:
          entriesTotalRef.current === null
            ? null
            : entriesTotalRef.current + hiddenFetchedRowsRef.current.length,
        firstPageServerCount: typeof entriesResult.count === "number" ? entriesResult.count : null,
      });
      const committedRows = refreshed.rows.map((row) =>
        TimelineDiaryDetailsReadback.withCardDetails(row),
      );
      entriesReadKeyRef.current = requestedReadKey;
      discardLoadedPagesRef.current = false;
      hiddenFetchedRowsRef.current = refreshed.hiddenRows;
      setEntries(committedRows);
      setDiaryPhotoIds((current) =>
        refreshed.keptOlderPages
          ? unionTimelineDiaryPhotoIds(current, nextDiaryPhotoIds)
          : nextDiaryPhotoIds,
      );
      setManualSensorLogSource(null);
      setManualSensorMeasurementEntries([]);
      setManualSensorHistoryLimited(false);
      setEntriesTotal(
        typeof entriesResult.count === "number"
          ? entriesResult.count - refreshed.hiddenRows.length
          : null,
      );
      setOldestFetchedCursor(refreshed.cursor);
      // Same rule for activity: older pages the grower loaded stay when the
      // refreshed newest page reaches them.
      const refreshedActivity = mergeTimelineRefreshedActivity({
        sameScope,
        previousRows: growEventsSnapshotRef.current,
        firstPageRows: nextGrowEvents,
        previousServerCount: growEventsTotalRef.current,
        firstPageServerCount:
          typeof growEventsResult.count === "number" ? growEventsResult.count : null,
      });
      setGrowEvents(refreshedActivity.rows);
      setTimelineSensorEvents(nextSensorEvents);
      setTimelineLinkedRoots([]);
      setGrowEventsTotal(
        typeof growEventsResult.count === "number" ? growEventsResult.count : null,
      );
      // Cleared unconditionally with every fresh core commit: rows resolved
      // for a previous grow/date scope must never survive into this one —
      // not while the new lookup below is in flight, and not indefinitely
      // when that lookup fails (the partial-source disclosure covers the
      // gap; stale cross-scope evidence must not).
      setSupplementalLinkedGrowEvents([]);
      setActionEvents([]);
      setAlertEvents([]);
      setPartialReadSources(sensorReadFailed ? ["manual_sensor_readings"] : []);
      setCoreRead({ status: "success", readKey: requestedReadKey });
      setLoading(false);
      // Manual sensor receipts are cleared with this commit. The directory
      // loader runs from the epoch effect, including after an event refresh,
      // without putting directoryGrowId on this callback.
      if (isCurrentRequest()) setDirectorySensorEpoch((epoch) => epoch + 1);

      const markPartial = (source: TimelineSupplementalReadSource) => {
        if (!isCurrentRequest()) return;
        setPartialReadSources((current) => mergeTimelinePartialSources(current, [source]));
      };

      const supplementalTasks: Promise<void>[] = [];

      // A loaded diary companion can reference a grow_event parent this
      // exact page's `growEvents` fetch doesn't include — deleted (filtered
      // by is_deleted above) or simply outside this page's own date/limit
      // bound while the independently-bounded diary fetch still includes
      // the companion. Resolve exactly those referenced-but-missing ids so
      // collapseQuickLogSaveFanOut can tell "known gone" apart from "never
      // fetched" instead of guessing from a primary page that was never
      // meant to be exhaustive.
      supplementalTasks.push(
        (async () => {
          const diaryRows = committedRows.map((row) => ({
            id: row.id,
            details: (row.details ?? null) as Record<string, unknown> | null,
          }));
          await resolveMissingLinkedGrowEventParents({
            growId: activeGrowId,
            diaryRows: committedRows,
            knownGrowEvents: nextGrowEvents,
            isCurrent: isCurrentRequest,
            onResolved: (rows) =>
              setSupplementalLinkedGrowEvents((current) => {
                const seen = new Set(current.map((row) => row.id));
                const extra = rows.filter((row) => !seen.has(row.id));
                return extra.length === 0 ? current : [...current, ...extra];
              }),
            onPartial: () => markPartial("linked_grow_events"),
          });
          if (!isCurrentRequest()) return;
          await loadLinkedRootSensorSiblings({
            growId: activeGrowId,
            // Every linked root, including one already on this grow_events
            // page. The page's environment list is the newest 100 rows, so
            // the created_at sibling can be absent there. Roots on the page
            // also omit created_at, which the exact-sibling join requires.
            rootIds: linkedEnvironmentEventIds(diaryRows),
            isCurrent: isCurrentRequest,
            onRoots: (rows) =>
              setTimelineLinkedRoots((current) => {
                const seen = new Set(current.map((row) => row.id));
                const extra = rows.filter((row) => row.id && !seen.has(row.id));
                return extra.length === 0 ? current : [...current, ...extra];
              }),
            onSiblings: (rows) =>
              setTimelineSensorEvents((current) => {
                const seen = new Set(current.map((row) => row.id));
                const extra = rows.filter((row) => row.id && !seen.has(row.id));
                return extra.length === 0 ? current : [...current, ...extra];
              }),
            onPartial: () => markPartial("manual_sensor_readings"),
          });
        })(),
      );

      if (paths.length > 0) {
        supplementalTasks.push(
          (async () => {
            try {
              const signedResult = await supabase.storage
                .from("diary-photos")
                .createSignedUrls(paths, 3600);
              if (!isCurrentRequest()) return;
              const signedMap = new Map(
                (signedResult.data ?? [])
                  .filter((item) => typeof item.signedUrl === "string" && item.signedUrl.length > 0)
                  .map((item) => [item.path as string, item.signedUrl]),
              );
              if (signedResult.error || paths.some((path) => !signedMap.has(path))) {
                markPartial("diary_photos");
              }
              setEntries((current) =>
                current.map((row) => {
                  const privatePath = privatePhotoPathById.get(row.id);
                  // An edit saved meanwhile may have moved, removed or re-signed the photo.
                  return privatePath
                    ? applyTimelineInitialSignedPhoto(
                        row,
                        privatePath,
                        signedMap.get(privatePath),
                        user,
                      )
                    : row;
                }),
              );
            } catch {
              markPartial("diary_photos");
            }
          })(),
        );
      }

      // Action and alert audit rows enrich a valid core timeline. Their
      // failure is disclosed as partial history instead of erasing diary and
      // Quick Log evidence or pretending the auxiliary source was empty.
      supplementalTasks.push(
        (async () => {
          try {
            const actionResult = await orderNewestFirstStable(
              supabase
                .from("action_queue_events")
                .select(
                  "id,action_queue_id,event_type,previous_status,new_status,note,created_at,action:action_queue(suggested_change,reason)",
                )
                .eq("grow_id", activeGrowId),
              "created_at",
            ).limit(50);
            if (!isCurrentRequest()) return;
            if (actionResult.error || !Array.isArray(actionResult.data)) {
              markPartial("action_queue_events");
            } else {
              setActionEvents(actionResult.data as unknown as ActionQueueEvent[]);
            }
          } catch {
            markPartial("action_queue_events");
          }
        })(),
        (async () => {
          try {
            const alertResult = await orderNewestFirstStable(
              supabase
                .from("alert_events")
                .select(
                  "id,alert_id,event_type,previous_status,new_status,note,created_at,alert:alerts(title,severity,metric,status)",
                )
                .eq("grow_id", activeGrowId),
              "created_at",
            ).limit(50);
            if (!isCurrentRequest()) return;
            if (alertResult.error || !Array.isArray(alertResult.data)) {
              markPartial("alert_events");
            } else {
              setAlertEvents(alertResult.data as unknown as AlertEventRow[]);
            }
          } catch {
            markPartial("alert_events");
          }
        })(),
      );

      await Promise.all(supplementalTasks);
      if (isCurrentRequest()) setSupplementalLoading(false);
    } catch {
      if (!isCurrentRequest()) return;
      setPartialReadSources([]);
      setSupplementalLoading(false);
      setCoreRead({ status: "error", readKey: requestedReadKey });
      setLoading(false);
    }
  }, [activeGrowId, activeReadKey, timelineDateRangeBounds, user]);

  // Directory scope only unlocks tents and manual sensor receipts. It must not
  // rebuild `load`: that would cancel the early core read and start another
  // 8s deadline when the grow list settles.
  const loadDirectorySensors = useCallback(async () => {
    if (directoryGrowId) {
      if (!activeGrowId || !user) return;
      const requestId = readRequestIdRef.current;
      const sensorGeneration = ++directorySensorGenerationRef.current;
      const requestedReadKey = activeReadKey;
      const isCurrentRequest = () =>
        requestId === readRequestIdRef.current &&
        sensorGeneration === directorySensorGenerationRef.current &&
        activeReadKeyRef.current === requestedReadKey;
      const markPartial = (source: TimelineSupplementalReadSource) => {
        if (!isCurrentRequest()) return;
        setPartialReadSources((current) => mergeTimelinePartialSources(current, [source]));
      };
      setDirectorySensorsLoading(true);
      setManualSensorLogSource(null);
      try {
        // The tent lookup is bounded too: a hung lookup would otherwise never
        // reach the reading deadline below or mark the source partial.
        const tentsResult = await withCriticalReadDeadline(
          supabase.from("tents").select("id").eq("grow_id", directoryGrowId),
        );
        if (!isCurrentRequest()) return;
        if (tentsResult.error || !Array.isArray(tentsResult.data)) {
          markPartial("manual_sensor_readings");
          setManualSensorMeasurementEntries([]);
          setManualSensorHistoryLimited(false);
          return;
        }
        const tentIds = tentsResult.data
          .map((row) => (typeof row.id === "string" ? row.id : null))
          .filter((id): id is string => Boolean(id));
        if (tentIds.length === 0) {
          setManualSensorLogSource({ logs: [], hasMore: false, oldestLoadedAt: null });
          setManualSensorMeasurementEntries([]);
          setManualSensorHistoryLimited(false);
          return;
        }
        // Captured rows and legacy rows need separate bounded reads:
        // filtering or ordering everything by ts would hide a backdated
        // capture in the correct observation-date window, while sorting
        // null captured_at last can hide a newer legacy reading.
        let capturedQuery = effectiveSensorReadingsQuery()
          .select(TimelineBoundedRead.sensorListSelect)
          .in("tent_id", tentIds)
          .eq("source", "manual")
          .not("captured_at", "is", null)
          .order("captured_at", { ascending: false, nullsFirst: false })
          .order("ts", { ascending: false })
          .limit(TIMELINE_MANUAL_SENSOR_ROW_LIMIT + 1);
        let legacyQuery = effectiveSensorReadingsQuery()
          .select(TimelineBoundedRead.sensorListSelect)
          .in("tent_id", tentIds)
          .eq("source", "manual")
          .is("captured_at", null)
          .order("ts", { ascending: false })
          .limit(TIMELINE_MANUAL_SENSOR_ROW_LIMIT + 1);
        if (timelineDateRangeBounds.startIso) {
          capturedQuery = capturedQuery.gte("captured_at", timelineDateRangeBounds.startIso);
          legacyQuery = legacyQuery.gte("ts", timelineDateRangeBounds.startIso);
        }
        if (timelineDateRangeBounds.endIso) {
          capturedQuery = capturedQuery.lte("captured_at", timelineDateRangeBounds.endIso);
          legacyQuery = legacyQuery.lte("ts", timelineDateRangeBounds.endIso);
        }
        const [capturedResult, legacyResult] = await withCriticalReadDeadline(
          Promise.all([capturedQuery, legacyQuery]),
        );
        if (!isCurrentRequest()) return;
        if (
          capturedResult.error ||
          !Array.isArray(capturedResult.data) ||
          legacyResult.error ||
          !Array.isArray(legacyResult.data)
        ) {
          markPartial("manual_sensor_readings");
          setManualSensorMeasurementEntries([]);
          setManualSensorHistoryLimited(false);
          return;
        }
        TimelineBoundedRead.stampMissingRawPayload(capturedResult.data);
        TimelineBoundedRead.stampMissingRawPayload(legacyResult.data);
        const manualPage = completeManualSensorTimelineRows([
          ...requireEffectiveSensorReadings(capturedResult.data),
          ...requireEffectiveSensorReadings(legacyResult.data),
        ]);
        let receipts = manualSensorReadingsToTimelineEntries(manualPage.rows, new Date());
        if (timelineDateRangeBounds.startIso) {
          receipts = receipts.filter((row) => row.entry_at >= timelineDateRangeBounds.startIso!);
        }
        if (timelineDateRangeBounds.endIso) {
          receipts = receipts.filter((row) => row.entry_at <= timelineDateRangeBounds.endIso!);
        }
        setManualSensorMeasurementEntries(receipts as Entry[]);
        setManualSensorHistoryLimited(manualPage.hasOlderRows);
        const manualLogs = manualPage.rows.map((row) => ({
          at: resolveSensorObservationTime(row),
          tentId: row.tent_id,
        }));
        setManualSensorLogSource({
          logs: manualLogs,
          hasMore: manualPage.hasOlderRows,
          oldestLoadedAt: manualLogs[manualLogs.length - 1]?.at ?? null,
        });
      } catch {
        if (!isCurrentRequest()) return;
        markPartial("manual_sensor_readings");
        setManualSensorMeasurementEntries([]);
        setManualSensorHistoryLimited(false);
      } finally {
        // Only the newest directory read owns the pending flag. A read made
        // obsolete by a newer core request still settles under its deadline
        // and clears it if nothing newer started.
        if (sensorGeneration === directorySensorGenerationRef.current) {
          setDirectorySensorsLoading(false);
        }
      }
    }
  }, [activeGrowId, activeReadKey, directoryGrowId, timelineDateRangeBounds, user]);

  /**
   * Keyset "Load older" — fetches the next page strictly before the oldest
   * loaded entry_at. Read-only, owner-scoped by RLS, same signing pass as
   * the initial page for storage photo paths.
   */
  async function loadOlder() {
    if (
      !activeGrowId ||
      !activeReadKey ||
      coreRead.status !== "success" ||
      coreRead.readKey !== activeReadKey ||
      loadingOlder ||
      entries.length === 0
    )
      return;
    const cursor = oldestFetchedCursor;
    if (!cursor) return;
    const requestedGrowId = activeGrowId;
    const requestedReadKey = activeReadKey;
    const pageRequestId = readRequestIdRef.current;
    const isCurrentPage = () =>
      pageRequestId === readRequestIdRef.current && activeReadKeyRef.current === requestedReadKey;
    setLoadingOlder(true);
    setLoadOlderError(false);
    try {
      // Keyset page stays inside the applied date bounds so pagination
      // never walks out of the filtered range.
      const olderResult = await selectWithRetractionCompat((withRetractionFilter) => {
        let olderQuery = orderNewestFirstStable(
          filterOlderThanCursor(
            supabase
              .from("diary_entries")
              .select("id,note,photo_url,stage,details,entry_at,plant_id,tent_id")
              .eq("grow_id", requestedGrowId),
            "entry_at",
            cursor,
          ),
          "entry_at",
        ).limit(100);
        if (withRetractionFilter) olderQuery = olderQuery.is("retracted_at", null);
        if (timelineDateRangeBounds.startIso)
          olderQuery = olderQuery.gte("entry_at", timelineDateRangeBounds.startIso);
        if (timelineDateRangeBounds.endIso)
          olderQuery = olderQuery.lte("entry_at", timelineDateRangeBounds.endIso);
        return olderQuery;
      });
      if (!isCurrentPage()) return;
      if (hasTimelineRequiredReadError(olderResult)) throw olderResult.error;
      const fetchedOlderRows = ((olderResult.data as Entry[] | null) ?? []).map((row) =>
        TimelineDiaryDetailsReadback.withCardDetails({ ...row }),
      );
      const olderPage = projectTimelineDiaryPage(fetchedOlderRows);
      const rawOlder = olderPage.rows;
      const olderPhotoIds = collectTimelineDiaryPhotoIds(rawOlder, user);
      const { rows: olderDisplayRows, privatePhotoPathById } = buildTimelineDiaryPhotoDisplayRows(
        rawOlder,
        user,
      );
      const older = olderDisplayRows.map((row) =>
        TimelineDiaryDetailsReadback.withCardDetails(row),
      );
      const paths = [...new Set(privatePhotoPathById.values())];
      if (paths.length) {
        try {
          const signedResult = await supabase.storage
            .from("diary-photos")
            .createSignedUrls(paths, 3600);
          if (!isCurrentPage()) return;
          const signedMap = new Map(
            (signedResult.data ?? [])
              .filter((item) => typeof item.signedUrl === "string" && item.signedUrl.length > 0)
              .map((item) => [item.path as string, item.signedUrl]),
          );
          if (signedResult.error || paths.some((path) => !signedMap.has(path))) {
            setPartialReadSources((current) =>
              mergeTimelinePartialSources(current, ["diary_photos"]),
            );
          }
          older.forEach((row) => {
            const privatePath = privatePhotoPathById.get(row.id);
            if (privatePath) row.photo_url = signedMap.get(privatePath) ?? null;
          });
        } catch {
          if (!isCurrentPage()) return;
          setPartialReadSources((current) =>
            mergeTimelinePartialSources(current, ["diary_photos"]),
          );
        }
      }
      if (isCurrentPage() && older.length) {
        setOldestFetchedCursor(olderPage.oldestFetchedCursor);
        hiddenFetchedRowsRef.current = [
          ...hiddenFetchedRowsRef.current,
          ...timelineHiddenFetchedRows(fetchedOlderRows, rawOlder),
        ];
        if (olderPage.hiddenCount > 0) {
          setEntriesTotal((total) => (total === null ? null : total - olderPage.hiddenCount));
        }
        setDiaryPhotoIds((current) => unionTimelineDiaryPhotoIds(current, olderPhotoIds));
        setEntries((prev) => {
          const seen = new Set(prev.map((e) => e.id));
          return [...prev, ...older.filter((e) => !seen.has(e.id))];
        });
        // Older diary pages can reference parents no prior fetch returned
        // (deleted, or outside the newest-100 grow_events page). Resolve
        // them exactly like the initial load so the collapse never mistakes
        // a known-gone parent for never-fetched on paginated companions.
        await resolveMissingLinkedGrowEventParents({
          growId: requestedGrowId,
          diaryRows: older,
          knownGrowEvents: [...growEvents, ...supplementalLinkedGrowEvents],
          isCurrent: isCurrentPage,
          onResolved: (rows) =>
            setSupplementalLinkedGrowEvents((current) => {
              const seen = new Set(current.map((row) => row.id));
              const extra = rows.filter((row) => !seen.has(row.id));
              return extra.length === 0 ? current : [...current, ...extra];
            }),
          onPartial: () => {
            if (!isCurrentPage()) return;
            setPartialReadSources((current) =>
              mergeTimelinePartialSources(current, ["linked_grow_events"]),
            );
          },
        });
        const knownRootIds = new Set(timelineLinkedRoots.map((row) => row.id));
        const missingRootIds = linkedEnvironmentEventIds(older).filter(
          (id) => !knownRootIds.has(id),
        );
        if (missingRootIds.length > 0 && isCurrentPage()) {
          try {
            const rootResult = await supabase
              .from("grow_events")
              .select(TIMELINE_LINKED_ROOT_SELECT)
              .eq("grow_id", requestedGrowId)
              .in("id", missingRootIds);
            if (!isCurrentPage()) return;
            if (hasTimelineRequiredReadError(rootResult) || !Array.isArray(rootResult.data)) {
              setPartialReadSources((current) =>
                mergeTimelinePartialSources(current, ["manual_sensor_readings"]),
              );
            } else {
              const roots = rootResult.data as unknown as GrowEventRowForRecent[];
              setTimelineLinkedRoots((current) => {
                const seen = new Set(current.map((row) => row.id));
                const extra = roots.filter((row) => row.id && !seen.has(row.id));
                return extra.length === 0 ? current : [...current, ...extra];
              });
              const createdAts = [
                ...new Set(
                  roots
                    .map((row) => {
                      const createdAt = (row as unknown as { created_at?: unknown }).created_at;
                      return typeof createdAt === "string" && createdAt.length > 0
                        ? createdAt
                        : null;
                    })
                    .filter((value): value is string => value !== null),
                ),
              ];
              if (createdAts.length > 0 && isCurrentPage()) {
                const sensorSiblingResult = await supabase
                  .from("grow_events")
                  .select(TIMELINE_SENSOR_GROW_EVENT_SELECT)
                  .eq("grow_id", requestedGrowId)
                  .eq("event_type", "environment")
                  .eq("source", "manual")
                  .eq("is_deleted", false)
                  .in("created_at", createdAts);
                if (!isCurrentPage()) return;
                if (
                  hasTimelineRequiredReadError(sensorSiblingResult) ||
                  !Array.isArray(sensorSiblingResult.data)
                ) {
                  setPartialReadSources((current) =>
                    mergeTimelinePartialSources(current, ["manual_sensor_readings"]),
                  );
                } else {
                  const siblings = sensorSiblingResult.data as unknown as GrowEventRowForRecent[];
                  setTimelineSensorEvents((current) => {
                    const seen = new Set(current.map((row) => row.id));
                    const extra = siblings.filter((row) => row.id && !seen.has(row.id));
                    return extra.length === 0 ? current : [...current, ...extra];
                  });
                }
              }
            }
          } catch {
            if (!isCurrentPage()) return;
            setPartialReadSources((current) =>
              mergeTimelinePartialSources(current, ["manual_sensor_readings"]),
            );
          }
        }
      }
    } catch {
      if (isCurrentPage()) setLoadOlderError(true);
    } finally {
      if (isCurrentPage()) setLoadingOlder(false);
    }
  }

  // Older Quick Log activity, one keyset page at a time. Read-only; stays
  // inside the applied date bounds like the diary pager above.
  async function loadOlderActivity() {
    if (
      !activeGrowId ||
      !activeReadKey ||
      coreRead.status !== "success" ||
      coreRead.readKey !== activeReadKey ||
      loadingOlderActivity
    )
      return;
    const cursor = timelineActivityCursor(growEvents);
    if (!cursor) return;
    const requestedGrowId = activeGrowId;
    const requestedReadKey = activeReadKey;
    const pageRequestId = readRequestIdRef.current;
    const isCurrentPage = () =>
      pageRequestId === readRequestIdRef.current && activeReadKeyRef.current === requestedReadKey;
    setLoadingOlderActivity(true);
    setLoadOlderActivityError(false);
    try {
      let olderQuery = orderNewestFirstStable(
        filterOlderThanCursor(
          supabase
            .from("grow_events")
            .select(ROOT_ZONE_GROW_EVENT_SELECT)
            .eq("grow_id", requestedGrowId)
            .eq("is_deleted", false),
          "occurred_at",
          cursor,
        ),
        "occurred_at",
      ).limit(100);
      if (timelineDateRangeBounds.startIso)
        olderQuery = olderQuery.gte("occurred_at", timelineDateRangeBounds.startIso);
      if (timelineDateRangeBounds.endIso)
        olderQuery = olderQuery.lte("occurred_at", timelineDateRangeBounds.endIso);
      const olderResult = await olderQuery;
      if (!isCurrentPage()) return;
      if (hasTimelineRequiredReadError(olderResult)) throw olderResult.error;
      const olderPage = (olderResult.data as unknown as GrowEventRowForRecent[] | null) ?? [];
      const nextRows = appendTimelineOlderActivity(growEventsSnapshotRef.current, olderPage);
      setGrowEvents(nextRows);
      setGrowEventsTotal((total) =>
        timelineActivityTotalAfterOlderPage(total, nextRows.length, olderPage.length),
      );
    } catch {
      if (isCurrentPage()) setLoadOlderActivityError(true);
    } finally {
      if (isCurrentPage()) setLoadingOlderActivity(false);
    }
  }
  // Reload after a change to a row that already exists. Unlike a new save,
  // this must not keep older loaded pages.
  const reloadAfterRevision = useCallback(() => {
    discardLoadedPagesRef.current = true;
    void load();
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);
  // A scope change rebuilds loadDirectorySensors before its core read commits.
  // Wait for that commit's epoch bump instead of reading the directory twice.
  const coreCommittedForActiveScope =
    coreRead.status === "success" && coreRead.readKey === activeReadKey;
  useEffect(() => {
    if (directorySensorEpoch === 0 || !coreCommittedForActiveScope) return;
    void loadDirectorySensors();
  }, [coreCommittedForActiveScope, directorySensorEpoch, loadDirectorySensors]);
  useEffect(
    () =>
      subscribeManualSensorCorrections(ownerId, () => {
        reloadAfterRevision();
      }),
    [ownerId, reloadAfterRevision],
  );
  useEffect(() => {
    const h = () => load();
    window.addEventListener("verdant:entry-created", h);
    window.addEventListener("verdant:sensor-reading-created", h);
    return () => {
      window.removeEventListener("verdant:entry-created", h);
      window.removeEventListener("verdant:sensor-reading-created", h);
    };
  }, [load]);

  const enrichedEntries = useMemo(() => {
    const knownGrowEvents =
      supplementalLinkedGrowEvents.length === 0
        ? growEvents
        : [...growEvents, ...supplementalLinkedGrowEvents];
    if (knownGrowEvents.length === 0) return entries;
    const mappedGrowEvents = mapGrowEventsToRecentRawEntries(knownGrowEvents);
    const spineTypes = new Map(
      mappedGrowEvents.map((r) => [r.id.trim().toLowerCase(), r.entry_type] as const),
    );
    const growMappedById = new Map(mappedGrowEvents.map((r) => [r.id, r] as const));
    return applyLinkedEventTypes(entries, spineTypes).map((e) => {
      const details = (e.details ?? null) as Record<string, unknown> | null;
      if (!details) return e;
      const link =
        typeof details.linked_grow_event_id === "string"
          ? details.linked_grow_event_id
          : typeof details.grow_event_id === "string"
            ? details.grow_event_id
            : null;
      if (!link) return e;
      const mapped = growMappedById.get(link);
      if (!mapped) return e;
      let nextDetails = details;
      const declaredType =
        typeof (details.event_type ?? details.eventType) === "string"
          ? String(details.event_type ?? details.eventType)
              .trim()
              .toLowerCase()
          : "";
      const hasType =
        declaredType !== "" && declaredType !== "quick_log" && declaredType !== "note";
      const mappedType =
        typeof mapped.entry_type === "string" ? mapped.entry_type.trim().toLowerCase() : "";
      if (!hasType && LINKED_SPINE_EVENT_TYPES.has(mappedType)) {
        nextDetails = { ...nextDetails, event_type: mappedType };
      }
      const effectiveType =
        typeof (nextDetails.event_type ?? nextDetails.eventType) === "string"
          ? String(nextDetails.event_type ?? nextDetails.eventType)
              .trim()
              .toLowerCase()
          : "";
      nextDetails = mergeLinkedGrowEventVolume(
        nextDetails,
        effectiveType,
        mapped.details?.watering_amount_ml,
      );
      return nextDetails === details ? e : { ...e, details: nextDetails };
    });
  }, [entries, growEvents, supplementalLinkedGrowEvents]);

  const displayEntries = useMemo(
    () =>
      dropBlankQuickLogPlaceholderRows(
        mergeTimelineMeasurementDisplayEntries(
          TimelineQuickLogEnvironmentSnapshotReadback.attach(enrichedEntries, [
            ...timelineLinkedRoots,
            ...timelineSensorEvents,
            ...supplementalLinkedGrowEvents,
            ...growEvents,
          ]),
          manualSensorMeasurementEntries.map((entry) =>
            formatTimelineManualSensorReceiptForUnit(entry, temperatureUnit),
          ),
        ),
      ),
    [
      enrichedEntries,
      growEvents,
      manualSensorMeasurementEntries,
      supplementalLinkedGrowEvents,
      temperatureUnit,
      timelineLinkedRoots,
      timelineSensorEvents,
    ],
  );

  const requestedEntryId = parseTimelineEntryDetailId(
    searchParams.get(TIMELINE_ENTRY_DETAIL_PARAM),
  );
  const visibleDetailEntry =
    requestedEntryId == null
      ? null
      : (displayEntries.find((row) => row.id === requestedEntryId) ?? null);
  // Bumped after Correct / Retract so an off-page permalink row is re-read.
  const [detailRecordRefreshKey, setDetailRecordRefreshKey] = useState(0);
  const detailFetch = useTimelineEntryDetailRecord(
    requestedEntryId,
    user,
    requestedEntryId != null &&
      visibleDetailEntry == null &&
      !isTimelineSensorDerivedDiaryId(requestedEntryId),
    detailRecordRefreshKey,
  );
  const detailView = resolveTimelineEntryDetailView({
    requestedId: requestedEntryId,
    visibleEntries: displayEntries,
    fetchedEntry: detailFetch.entry,
    fetchState: detailFetch.fetchState,
    sensorListSettled: !loading && !directorySensorsLoading && directorySensorEpoch > 0,
  });
  const openTimelineEntryDetail = (id: string) => {
    const parsed = parseTimelineEntryDetailId(id);
    if (!parsed) return;
    setSearchParams((current) => timelineEntryDetailSearch(current, parsed));
  };
  const closeTimelineEntryDetail = () => {
    setSearchParams((current) => timelineEntryDetailSearch(current, null), { replace: true });
  };

  const stageCounts = useMemo(() => {
    const m: Record<string, number> = {};
    displayEntries.forEach((e) => {
      const stage = resolveTimelineDiaryEntryStage(e);
      if (stage) m[stage] = (m[stage] || 0) + 1;
    });
    return m;
  }, [displayEntries]);
  const stageTaggedEntryCount = STAGES.reduce(
    (total, stage) => total + (stageCounts[stage.value] || 0),
    0,
  );

  // Canonical Action Response Memory (read-only). One grower response renders
  // as ONE compact card inside its own evidence row — never an extra event.
  // A failed load keeps the core diary visible and joins the explicit partial
  // history warning rather than pretending there are no responses.
  const { state: actionResponseState, reload: reloadActionResponseMemory } =
    useActionResponseMemory({ growId: activeGrowId });
  const actionResponseCardByRowId = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<ReturnType<typeof buildActionResponseMemoryCardViewModel>>
    >();
    if (actionResponseState.status !== "ok") return map;
    for (const memory of actionResponseState.memories) {
      const vm = buildActionResponseMemoryCardViewModel({ memory });
      if (vm) map.set(memory.response.rowId, vm);
    }
    return map;
  }, [actionResponseState]);
  const lightingGuideByEntryId = useMemo(() => {
    const map = new Map<string, NonNullable<ReturnType<typeof resolveTimelineLightingGuide>>>();
    for (const entry of entries) {
      const view = resolveTimelineLightingGuide({
        note: entry.note,
        details: entry.details,
      });
      if (view) map.set(entry.id, view);
    }
    return map;
  }, [entries]);

  // Archived/merged plants and tents disappear from the active-entity
  // queries but their diary history remains. This read-only directory
  // (includes is_archived rows) keeps filter labels on real names.
  // Gated on directoryGrowId so a pending/failed grow list issues no
  // owner-directory reads, matching the page's fail-closed read policy.
  const { plantNamesById, plantTentIdsById, tentNamesById } = useTimelineNameDirectory(
    user,
    directoryGrowId,
  );
  // A plant picked with a quick filter pill is already in the app's shared
  // plant list, so the header takes its stage and start from there. The header
  // reads keep the scope they had before the pill, so tapping one reads nothing.
  const activePlants = useTimelineActivePlants(user);
  const [pillPlantScope, setPillPlantScope] = useState<{
    headerPlantId: string;
    plantIds: ReadonlySet<string>;
  } | null>(null);
  const pillPlant =
    plantFilter && pillPlantScope?.plantIds.has(plantFilter)
      ? (activePlants?.find((plant) => plant.id === plantFilter) ?? null)
      : null;
  const pillTentStage = useTimelineCachedTentStage(pillPlant?.tentId ?? null, activeGrowId ?? null);
  const headerPlantId = pillPlant && pillPlantScope ? pillPlantScope.headerPlantId : plantFilter;
  // The header reads the scoped plant's (or tent's) own stage so a Flower
  // plant in a grow still marked Veg is not labelled Veg.
  const headerStageTentId =
    tentFilter || (headerPlantId ? plantTentIdsById?.get(headerPlantId) : "");
  const headerStageFacts = useTimelineHeaderStageFacts(
    user,
    directoryGrowId,
    headerPlantId || null,
    headerStageTentId || null,
  );
  // With no plant picked, the header follows the plants in view when they
  // all share a stage (#3155).
  const headerPlantsInView = useTimelineInViewPlantsStage(
    user,
    directoryGrowId,
    headerPlantId || null,
    tentFilter || null,
  );
  const recentLaneTargetNames = useMemo(
    () => ({ plantNamesById, tentNamesById, plantTentIdsById }),
    [plantNamesById, tentNamesById, plantTentIdsById],
  );
  const demoSensorDataPresent = useMemo(
    () => displayEntries.some((row) => deriveTimelineRowSensorSource(row) === "demo"),
    [displayEntries],
  );
  const sensorSourceFilterKinds = useMemo(
    () =>
      timelineSensorSourceFilterKinds({
        demoDataPresent: demoSensorDataPresent,
        demoMode: false,
        selected: sensorSourceFilter,
      }),
    [demoSensorDataPresent, sensorSourceFilter],
  );
  const plantOptions = useMemo(
    () => deriveTimelinePlantOptions(displayEntries, plantNamesById),
    [displayEntries, plantNamesById],
  );
  const tentOptions = useMemo(
    () => deriveTimelineTentOptions(displayEntries, tentNamesById),
    [displayEntries, tentNamesById],
  );
  const eventTypeOptions = useMemo(
    () => deriveTimelineEventTypeOptions(displayEntries),
    [displayEntries],
  );
  const timelineSensorHandoffIds = useMemo(
    () =>
      resolveTimelineSensorHandoffIds({
        plantId: plantFilter,
        tentId: tentFilter,
        plantTentIdsById,
      }),
    [plantFilter, tentFilter, plantTentIdsById],
  );

  const evidenceFilterInput = {
    query: searchQuery,
    plantId: plantFilter,
    tentId: tentFilter,
    eventType: eventTypeFilter,
    sensorSources: sensorSourceFilter,
    startDate: effectiveStartDate,
    endDate: effectiveEndDate,
    // Rows are matched against the grower's own local day, agreeing with
    // the query-level local-day bounds above (issue #587) — otherwise a
    // row the query correctly fetched could be dropped again here by a
    // second, stale UTC-day interpretation.
    timeZone: TIMELINE_LOCAL_TIME_ZONE,
    plantNamesById,
    tentNamesById,
  };
  const evidenceActive = isTimelineEvidenceFilterActive(evidenceFilterInput);

  // Selection context handed to the empty-state fast-add buttons. The
  // timeline's own plant/tent filters ARE the grower's current selection,
  // so a filtered view can log straight into that scope. Presenter-only —
  // the Quick Log surface still owns confirmation and save.
  const fastAddContext = useMemo<FastAddSelectionContext | null>(() => {
    if (!plantFilter && !tentFilter) return null;
    return {
      plantId: plantFilter || null,
      plantName: plantFilter ? (plantNamesById?.get(plantFilter) ?? null) : null,
      tentId: tentFilter || null,
      tentName: tentFilter ? (tentNamesById?.get(tentFilter) ?? null) : null,
      growId: activeGrowId ?? null,
    };
  }, [plantFilter, tentFilter, plantNamesById, tentNamesById, activeGrowId]);

  const evidenceFilteredEntries = useMemo(
    () =>
      filterTimelineEvidenceRows(displayEntries, {
        query: searchQuery,
        plantId: plantFilter,
        tentId: tentFilter,
        eventType: eventTypeFilter,
        sensorSources: sensorSourceFilter,
        startDate: effectiveStartDate,
        endDate: effectiveEndDate,
        timeZone: TIMELINE_LOCAL_TIME_ZONE,
        plantNamesById,
        tentNamesById,
      }),
    [
      displayEntries,
      searchQuery,
      plantFilter,
      tentFilter,
      eventTypeFilter,
      sensorSourceFilter,
      effectiveStartDate,
      effectiveEndDate,
      plantNamesById,
      tentNamesById,
    ],
  );

  const diaryChipEntries = useMemo(
    () => timelineDiaryRowsForChipCounts(evidenceFilteredEntries),
    [evidenceFilteredEntries],
  );

  // Under Measurements the list carries sensor receipts, so the stage chips
  // count them too (timelineStageChipRows); otherwise diary rows only.
  const stageChipEntries = useMemo(
    () => timelineStageChipRows(eventFilter, diaryChipEntries, evidenceFilteredEntries),
    [eventFilter, diaryChipEntries, evidenceFilteredEntries],
  );

  const chipStageCounts = useMemo(() => {
    const m: Record<string, number> = {};
    stageChipEntries.forEach((e) => {
      if (eventFilter !== "all" && !entryKinds(e, diaryPhotoIds).includes(eventFilter)) return;
      const stage = resolveTimelineDiaryEntryStage(e);
      if (stage) m[stage] = (m[stage] || 0) + 1;
    });
    return m;
  }, [stageChipEntries, eventFilter, diaryPhotoIds]);

  const chipAllStagesCount = useMemo(() => {
    if (eventFilter === "all") return stageChipEntries.length;
    return stageChipEntries.filter((e) => entryKinds(e, diaryPhotoIds).includes(eventFilter))
      .length;
  }, [stageChipEntries, eventFilter, diaryPhotoIds]);

  const eventCounts = useMemo(() => {
    const stageMatchedDiary =
      stageFilter === "all"
        ? diaryChipEntries
        : diaryChipEntries.filter((e) => resolveTimelineDiaryEntryStage(e) === stageFilter);
    const stageMatchedAll =
      stageFilter === "all"
        ? evidenceFilteredEntries
        : evidenceFilteredEntries.filter((e) => resolveTimelineDiaryEntryStage(e) === stageFilter);
    const m = {
      all: stageMatchedDiary.length,
      photo: 0,
      note: 0,
      measurement: 0,
      followup: 0,
      actionresponse: 0,
      waterfeed: 0,
      issue: 0,
    };
    stageMatchedDiary.forEach((e) =>
      entryKinds(e, diaryPhotoIds).forEach((k) => {
        m[k] = (m[k] || 0) + 1;
      }),
    );
    m.measurement = timelineMeasurementChipCount(m.measurement, stageMatchedAll);
    return m;
  }, [diaryChipEntries, evidenceFilteredEntries, stageFilter, diaryPhotoIds]);

  const activityTruncationNotice = timelineActivityTruncationNotice(
    growEvents.length,
    growEventsTotal,
  );
  const filtered = useMemo(() => {
    return evidenceFilteredEntries.filter((e) => {
      if (stageFilter !== "all" && resolveTimelineDiaryEntryStage(e) !== stageFilter) return false;
      if (eventFilter !== "all" && !entryKinds(e, diaryPhotoIds).includes(eventFilter))
        return false;
      return true;
    });
  }, [evidenceFilteredEntries, stageFilter, eventFilter, diaryPhotoIds]);

  const openLabelsById = useMemo(() => {
    const rows = filtered.map((e) => {
      const effectiveCareType = resolveEffectiveQuickLogCareType({
        details: e.details,
      });
      const et = getEventType(effectiveCareType);
      const place = resolveTimelineCardPlaceLabels({
        plantId: e.plant_id,
        tentId: e.tent_id,
        details: e.details,
        plantNamesById,
        tentNamesById,
      });
      const openOccurredAt = Number.isNaN(new Date(e.entry_at).getTime())
        ? ""
        : format(new Date(e.entry_at), "PP");
      const openDifferentiator = Number.isNaN(new Date(e.entry_at).getTime())
        ? ""
        : format(new Date(e.entry_at), "p");
      const openContext = timelineEntryOpenContext({
        plantName: place.plantName ?? undefined,
        tentName: place.tentName,
        note: e.note,
      });
      return {
        id: e.id,
        note: e.note,
        label: timelineEntryOpenAccessibleName({
          title: et.label,
          occurredAtLabel: openOccurredAt,
          differentiator: openDifferentiator,
          context: openContext,
        }),
      };
    });
    return resolveCollidingOpenLabels(rows);
  }, [filtered, plantNamesById, tentNamesById]);

  const renderedDiaryAnchorIds = useMemo(
    () => buildRenderedDiaryTimelineAnchorIds(filtered),
    [filtered],
  );

  function clearEvidenceFilters() {
    setSearchQuery("");
    setPlantFilter("");
    setTentFilter("");
    setEventTypeFilter("");
    setSensorSourceFilter([]);
    setStartDateFilter("");
    setEndDateFilter("");
  }

  // Full reset for both top Clear filters and empty-state reset. Stage/event
  // chips stay independently toggleable; this callback is the one complete
  // reset. Grow scope, highlight/entry anchor, and Timeline membership stay.
  function clearAllTimelineFilters() {
    clearEvidenceFilters();
    setStageFilter("all");
    setEventFilter("all");
  }

  function clearTimelineDateFilters() {
    setStartDateFilter("");
    setEndDateFilter("");
  }

  const chipFiltersActive = stageFilter !== "all" || eventFilter !== "all";
  const anyFilterActive = timelineClearFiltersEnabled({
    evidenceActive,
    chipFiltersActive,
    enteredStartDate: startDateFilter,
    enteredEndDate: endDateFilter,
  });

  // "Next missing action": infer per-category logging rhythm from the
  // merged diary + Quick Log rows and surface the category most behind
  // its own logged rhythm. Reads the plant/tent-scoped rows so a filtered
  // view never surfaces another plant's gap. Suggestion-only — the grower
  // decides; Verdant only points at the grower's own history.
  function handleFindMissingAction() {
    const result = findNextMissingAction(scopedRecentLaneRawEntries, new Date());
    setMissingAction({ scope: missingActionScope, result });
    if (result.status === "found") {
      const targetId = findNewestEntryIdForCategory(
        scopedHistoryEntries,
        result.suggestion.category,
      );
      if (targetId && typeof document !== "undefined") {
        const node = document.getElementById(`timeline-entry-${targetId}`);
        const prefersReduced =
          typeof window !== "undefined" &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        node?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
      }
    }
  }

  function toggleSensorSource(kind: TimelineSensorSourceKind) {
    setSensorSourceFilter((cur) =>
      cur.includes(kind) ? cur.filter((k) => k !== kind) : [...cur, kind],
    );
  }

  // Lightbox navigation list derived from currently visible (filtered)
  // entries. Pure helper, no writes. The active photo is tracked by id so
  // filter changes that hide or reorder the active photo auto-close or
  // re-align navigation without pointing at the wrong item.
  const lightboxItems = useMemo(() => buildTimelinePhotoLightboxList(filtered), [filtered]);
  const lightboxIndex = useMemo(
    () => findTimelinePhotoIndexById(lightboxItems, lightboxPhotoId),
    [lightboxItems, lightboxPhotoId],
  );
  useEffect(() => {
    if (lightboxPhotoId !== null && lightboxIndex < 0) setLightboxPhotoId(null);
  }, [lightboxPhotoId, lightboxIndex]);

  // Auto-scroll/focus the highlighted diary trace entry once per
  // highlight token. The hook owns the gating ref so repeated renders
  // never steal focus.
  useTimelineHighlightAutoScroll(highlight, filtered);

  // Browser fragment scrolling can run before async diary / grow-event rows
  // mount. Complete that handoff once the load settles; the hook is one-shot
  // per entry fragment and leaves no timers or observers behind.
  useTimelineHashAnchorHandoff(hash, !loading);

  // Merge `grow_events` (Quick Log v2 manual saves) and `diary_entries`
  // through the tested helpers so the Recent Quick Logs panel receives a
  // deterministic, deduplicated, newest-first stream:
  //   - `collapseQuickLogSaveFanOut` collapses one save's write fan-out
  //     (manual spine + same-instant environment sibling + diary
  //     companion, linked or (plant, instant)-paired) to the spine row
  //   - `mergeTimelineSources` enforces exact-duplicate dedup by
  //     (source_table, source_id) and stable tie-breakers (grow_events
  //     first on equal timestamps, then source_id lexical)
  // We then re-hydrate each merged entry back into its original loose
  // shape so the existing RecentQuickLogActivityPanel normalizer
  // continues to see the same fields it always has.
  const recentLaneRawEntries = useMemo(() => {
    const diaryInputs = displayEntries
      .filter((e) => !isTimelineSensorDerivedDiaryId(e.id))
      .map((e) => {
        const details = (e.details ?? null) as Record<string, unknown> | null;
        const grow_event_id =
          details && typeof details["grow_event_id"] === "string"
            ? (details["grow_event_id"] as string)
            : null;
        const linked_grow_event_id =
          details && typeof details["linked_grow_event_id"] === "string"
            ? (details["linked_grow_event_id"] as string)
            : null;
        return {
          id: e.id,
          entry_at: e.entry_at,
          plant_id: e.plant_id,
          tent_id: e.tent_id,
          stage: resolveTimelineDiaryEntryStage(e),
          note: e.note,
          photo_url: e.photo_url,
          details,
          grow_event_id,
          linked_grow_event_id,
        };
      });
    // One confirmed Quick Log save fans out into up to three persisted rows
    // (watering/observation spine + same-instant environment sibling + diary
    // companion). Collapse that write topology before the merge so the
    // calendar, recent lane, and history panels count each save exactly once
    // (live audit #9/#10). Companion-only details are re-attached below.
    //
    // Fold in supplementalLinkedGrowEvents (deleted/out-of-page parents a
    // loaded companion references) so the collapse can tell "known gone"
    // apart from "never fetched" — see the CALLER CONTRACT on
    // collapseQuickLogSaveFanOut. `growEvents` itself stays untouched for
    // every other reader (the UI-copy gates and evidence-window checks
    // below must reflect only the real, visible page).
    const growEventsForCollapse =
      supplementalLinkedGrowEvents.length === 0
        ? growEvents
        : (() => {
            const seen = new Set(growEvents.map((row) => row.id));
            const extra = supplementalLinkedGrowEvents.filter((row) => !seen.has(row.id));
            return extra.length > 0 ? [...growEvents, ...extra] : growEvents;
          })();
    const collapsed = collapseQuickLogSaveFanOut({
      diaryEntries: diaryInputs,
      growEvents: growEventsForCollapse,
    });
    const merged = mergeTimelineSources({
      diaryEntries: collapsed.diaryEntries,
      growEvents: collapsed.growEvents,
    });
    const diaryById = new Map(displayEntries.map((e) => [e.id, e] as const));
    const growMappedById = new Map(
      mapGrowEventsToRecentRawEntries(collapsed.growEvents).map((r) => [r.id, r] as const),
    );
    // A dropped companion can carry structure the bare spine row lacks
    // (sensor snapshots, environment_check envelopes, plant_name). Merge it
    // into the surviving spine's details so it keeps rendering exactly once.
    // The spine's own keys (event_type, source, root-zone fields) win.
    for (const [spineId, companions] of collapsed.droppedCompanionsBySpineId) {
      const mapped = growMappedById.get(spineId);
      if (!mapped) continue;
      const companionDetails: Record<string, unknown> = {};
      let companionStage: string | null = null;
      for (const companion of companions) {
        const det = (companion.details ?? null) as Record<string, unknown> | null;
        if (det && typeof det === "object") Object.assign(companionDetails, det);
        // The grow_events spine has no stage column. The diary companion
        // carries the stage the grower saved, and the stage chip filters on it.
        if (!companionStage && typeof companion.stage === "string" && companion.stage.trim()) {
          companionStage = companion.stage;
        }
      }
      delete companionDetails.linked_grow_event_id;
      delete companionDetails.grow_event_id;
      const hasCompanionDetails = Object.keys(companionDetails).length > 0;
      if (!hasCompanionDetails && !companionStage) continue;
      growMappedById.set(spineId, {
        ...mapped,
        ...(companionStage ? { stage: companionStage } : {}),
        details: hasCompanionDetails ? { ...companionDetails, ...mapped.details } : mapped.details,
      });
    }
    const out: Array<Entry | ReturnType<typeof mapGrowEventsToRecentRawEntries>[number]> = [];
    for (const m of merged) {
      if (m.source_table === "diary_entries") {
        const e = diaryById.get(m.source_id);
        if (e) out.push(e);
      } else {
        const g = growMappedById.get(m.source_id);
        if (g) out.push(g);
      }
    }
    return out;
  }, [displayEntries, growEvents, supplementalLinkedGrowEvents]);
  // The Quick Log history lanes follow the same plant/tent filter as the main
  // list (filming bug #3), as does "Next missing action"; unscoped
  // `recentLaneRawEntries` still feeds the grow-wide evidence counts.
  const scopedRecentLaneRawEntries = useMemo(
    () =>
      scopeTimelineQuickLogLaneRows(recentLaneRawEntries, {
        plantId: plantFilter,
        tentId: tentFilter,
      }),
    [recentLaneRawEntries, plantFilter, tentFilter],
  );
  const scopedHistoryEntries = useMemo(
    () => scopeTimelineQuickLogLaneRows(entries, { plantId: plantFilter, tentId: tentFilter }),
    [entries, plantFilter, tentFilter],
  );
  const scopedMeasurementEntries = useMemo(
    () =>
      scopeTimelineQuickLogLaneRows(displayEntries, { plantId: plantFilter, tentId: tentFilter }),
    [displayEntries, plantFilter, tentFilter],
  );

  // Quick filter pills. They set the same event and plant filters as the
  // controls further down, and search only rows this page already loaded.
  const quickCategory = timelineQuickFilterCategory(eventFilter);
  const quickFilterActive =
    quickCategory !== null && (quickCategory !== "all" || plantFilter !== "");
  const quickPlantPills = useMemo(
    () =>
      buildTimelinePlantPills({
        activePlants,
        growId: activeGrowId ?? null,
        tentId: tentFilter || null,
        selectedPlantId: plantFilter || null,
        plantNamesById,
        plantTentIdsById,
        tentNamesById,
      }),
    [
      activePlants,
      activeGrowId,
      tentFilter,
      plantFilter,
      plantNamesById,
      plantTentIdsById,
      tentNamesById,
    ],
  );
  const quickFilterResult = useMemo(() => {
    if (!quickFilterActive || quickCategory === null) return null;
    // A Quick Log photo is saved on the diary row, which the merged activity
    // stream can fold into its watering or feeding. Photos reads diary rows;
    // every other pill reads the merged stream, where each save counts once.
    const source =
      quickCategory === "photo"
        ? displayEntries.filter((e) => !isTimelineSensorDerivedDiaryId(e.id))
        : recentLaneRawEntries;
    const photoIds = new Set(
      quickCategory === "photo"
        ? displayEntries
            .filter((e) => timelineEntryCountsAsPhoto(e, diaryPhotoIds))
            .map((e) => e.id)
        : [],
    );
    const rows = filterTimelineEvidenceRows(source.map(toTimelineQuickFilterRow), {
      query: searchQuery,
      tentId: tentFilter,
      eventType: eventTypeFilter,
      sensorSources: sensorSourceFilter,
      startDate: effectiveStartDate,
      endDate: effectiveEndDate,
      timeZone: TIMELINE_LOCAL_TIME_ZONE,
      plantNamesById,
      tentNamesById,
    }).filter((row) => stageFilter === "all" || row.stage === stageFilter);
    const { matches, latestWholeTent } = matchTimelineQuickFilter({
      rows,
      category: quickCategory,
      plantId: plantFilter || null,
      plantTentId:
        activePlants?.find((plant) => plant.id === plantFilter)?.tentId ??
        plantTentIdsById?.get(plantFilter) ??
        null,
      isPhoto: (row) => photoIds.has(row.id),
    });
    const names = { plantNamesById, tentNamesById };
    const toItem = (row: (typeof matches)[number]) =>
      buildTimelineQuickFilterItem({ ...row, note: stripBackPointerTokens(row.note) }, names);
    return {
      items: matches.map(toItem),
      wholeTentItem: latestWholeTent ? toItem(latestWholeTent) : null,
    };
  }, [
    quickFilterActive,
    quickCategory,
    displayEntries,
    recentLaneRawEntries,
    diaryPhotoIds,
    searchQuery,
    tentFilter,
    eventTypeFilter,
    sensorSourceFilter,
    effectiveStartDate,
    effectiveEndDate,
    stageFilter,
    plantFilter,
    activePlants,
    plantNamesById,
    plantTentIdsById,
    tentNamesById,
  ]);
  const quickDiaryLane = { loaded: entries.length, total: entriesTotal };
  const quickActivityLane = { loaded: growEvents.length, total: growEventsTotal };

  function selectQuickPlant(plantId: string | null) {
    if (plantId) {
      setPillPlantScope((current) => ({
        headerPlantId:
          current?.plantIds.has(plantFilter) && pillPlant ? current.headerPlantId : plantFilter,
        plantIds: new Set([...(current?.plantIds ?? []), plantId]),
      }));
    }
    setPlantFilter(plantId ?? "");
  }

  // One tap loads the next page of each list the active pill searches.
  function loadOlderQuickFilterLogs() {
    if (entriesTotal !== null && entriesTotal > entries.length) void loadOlder();
    if (
      quickCategory !== "photo" &&
      growEventsTotal !== null &&
      growEventsTotal > growEvents.length
    ) {
      void loadOlderActivity();
    }
  }

  const symptomEvidenceByEntryId = useMemo(() => {
    const result = new Map<string, NonNullable<ReturnType<typeof buildSymptomEvidenceChecklist>>>();
    if (!activeReadKey || coreRead.status !== "success" || coreRead.readKey !== activeReadKey)
      return result;

    const canAssessWindowCoverage = !effectiveStartDate && !effectiveEndDate;
    const diaryHasMore = entriesTotal === null ? null : entriesTotal > entries.length;
    const growEventsHasMore = growEventsTotal === null ? null : growEventsTotal > growEvents.length;
    const diaryEvidenceTimestamps = entries.map((row) => row.entry_at);
    const growEventEvidenceTimestamps = growEvents.map((row) => row.occurred_at);
    const evidenceSourceLanes = [
      {
        timestamps: diaryEvidenceTimestamps,
        hasMore: diaryHasMore,
        coverageMode: "exhaustion_only",
      },
      {
        timestamps: growEventEvidenceTimestamps,
        hasMore: growEventsHasMore,
        coverageMode: "contiguous_newest_page",
      },
    ] as const;
    const evidenceRows = buildSymptomEvidenceTimelineRows({
      growId: activeGrowId,
      recentLaneEntries: recentLaneRawEntries,
      diaryEntries: entries,
      growEvents,
      renderedDiaryEntryIds: new Set(filtered.map((entry) => entry.id)),
    });
    for (const entry of entries) {
      const historyComplete =
        canAssessWindowCoverage &&
        isTimelineSymptomEvidenceWindowComplete({
          observationAt: entry.entry_at,
          lookbackDays: SYMPTOM_EVIDENCE_LOOKBACK_DAYS,
          sourceLanes: evidenceSourceLanes,
        });
      const view = buildSymptomEvidenceChecklist({
        symptomEntry: {
          ...entry,
          grow_id: activeGrowId,
          event_type: entry.details?.event_type,
          source: entry.details?.source,
        },
        entries: evidenceRows,
        historyComplete,
      });
      if (view) result.set(entry.id, view);
    }
    return result;
  }, [
    activeGrowId,
    activeReadKey,
    coreRead.readKey,
    coreRead.status,
    effectiveEndDate,
    effectiveStartDate,
    entries,
    entriesTotal,
    filtered,
    growEvents,
    growEventsTotal,
    recentLaneRawEntries,
  ]);

  // Pure normalized timeline view-model. Drives per-entry tags/warnings and a
  // future-proof empty/limited disclosure. Includes invalid entries so
  // malformed diary rows still surface as "Limited data" instead of vanishing.
  const normalizedById = useMemo(() => {
    // Built from enrichedEntries so a linked feeding companion's recovered
    // type reaches DiaryEntryBadges and the FAQ model, not just the card.
    const items = buildGrowDiaryTimeline({
      rawEntries: enrichedEntries.map((e) => ({
        id: e.id,
        grow_id: activeGrowId ?? null,
        plant_id: e.plant_id,
        tent_id: e.tent_id,
        stage: resolveTimelineDiaryEntryStage(e),
        entry_at: e.entry_at,
        entry_type: (e.details && (e.details.event_type as string | undefined)) ?? "note",
        note: e.note,
        photo_url: e.photo_url,
        details: e.details,
      })),
      filter: { includeInvalid: true },
    });
    const map = new Map<string, (typeof items)[number]>();
    items.forEach((it) => map.set(it.id, it));
    return map;
  }, [enrichedEntries, activeGrowId]);

  const groupedByStage = useMemo(() => {
    const groups: { stage: string; items: Entry[] }[] = [];
    filtered.forEach((e) => {
      const key = resolveTimelineDiaryEntryStage(e) ?? "";
      const last = groups[groups.length - 1];
      if (last && last.stage === key) last.items.push(e);
      else groups.push({ stage: key, items: [e] });
    });
    return groups;
  }, [filtered]);
  // Only on the whole diary, or all of one plant's: any other filter hides
  // entries, it does not mean they are missing.
  const everyLogShown =
    coreCommittedForActiveScope &&
    !isTimelineEvidenceFilterActive({ ...evidenceFilterInput, plantId: "" }) &&
    stageFilter === "all" &&
    eventFilter === "all";
  const unloggedGapByEntryId = useMemo(
    () =>
      buildTimelineUnloggedGaps({
        enabled: everyLogShown,
        rows: filtered,
        lanes: timelineGapLanes(
          [
            {
              logs: entries.map((row) => ({
                at: row.entry_at,
                plantId: row.plant_id,
                tentId: row.tent_id,
                details: row.details,
              })),
              hasMore: entriesTotal === null ? null : entriesTotal > entries.length,
              oldestLoadedAt: oldestFetchedCursor?.entryAt ?? null,
            },
            {
              logs: growEvents.map((row) => ({
                at: row.occurred_at,
                plantId: row.plant_id,
                tentId: row.tent_id,
              })),
              hasMore: TimelineActivityLaneReachRules.hasMore(growEvents.length, growEventsTotal),
              oldestLoadedAt: growEvents[growEvents.length - 1]?.occurred_at ?? null,
            },
            manualSensorLogSource,
          ],
          plantFilter
            ? { plantId: plantFilter, tentId: plantTentIdsById?.get(plantFilter) ?? null }
            : null,
        ),
        timeZone: TIMELINE_LOCAL_TIME_ZONE,
        now: new Date(),
      }),
    [
      everyLogShown,
      filtered,
      entries,
      entriesTotal,
      oldestFetchedCursor,
      growEvents,
      growEventsTotal,
      manualSensorLogSource,
      plantFilter,
      plantTentIdsById,
    ],
  );
  // Item 10 (#2785): only the newest photos load on their own; older ones on tap.
  const [revealedPhotoIds, setRevealedPhotoIds] = useState<ReadonlySet<string>>(() => new Set());
  const eagerPhotoIds = useMemo(
    () => selectTimelineEagerPhotoIds(filtered, revealedPhotoIds),
    [filtered, revealedPhotoIds],
  );

  const currentStage = normalizeQuickLogStage(activeGrow?.stage);
  const currentStageIdx = STAGES.findIndex((s) => s.value === currentStage);
  const pageReadView = buildTimelinePageReadView({
    growsLoading,
    growsError,
    growCount: grows.length,
    hasInvalidScope,
    activeReadKey,
    coreRead,
    evidenceCount: recentLaneRawEntries.length + manualSensorMeasurementEntries.length,
    hasAppliedDateBounds: Boolean(effectiveStartDate || effectiveEndDate),
    supplementalLoading: supplementalLoading || directorySensorsLoading,
    partialSources: partialReadSources,
  });
  const isDateWindowEmpty = pageReadView.kind === "ready_empty_date_window";
  const isConfirmedEmptyGrow = pageReadView.kind === "ready_empty";
  const emptyStateView =
    resolveTimelineEmptyState({
      totalEntryCount: isDateWindowEmpty || isConfirmedEmptyGrow ? 0 : displayEntries.length,
      filteredEntryCount: filtered.length,
      evidenceFilterActive: evidenceActive,
      otherFiltersActive: stageFilter !== "all" || eventFilter !== "all" || evidenceActive,
      dateBoundsActive: isDateWindowEmpty,
      context: fastAddContext,
    }) ?? TIMELINE_EMPTY_STATE_FALLBACK;

  if (pageReadView.kind === "loading")
    return (
      <div>
        <GrowBreadcrumbs
          growId={urlGrowId}
          growName={scopedGrowName}
          current={isLogsRoute ? "Logs" : "Timeline"}
          section={isLogsRoute ? "logs" : "timeline"}
        />
        <GrowDataLoadingState resource="Timeline" testId="timeline-read-loading" />
      </div>
    );

  if (pageReadView.kind === "grows_error") {
    return (
      <div>
        <GrowBreadcrumbs
          growId={urlGrowId}
          growName={scopedGrowName}
          current={isLogsRoute ? "Logs" : "Timeline"}
          section={isLogsRoute ? "logs" : "timeline"}
        />
        <GrowDataLoadError
          resource="Grow list"
          testId="timeline-grow-data-error"
          message="We couldn't verify your grows. This is not a confirmed first-grow state. Try the read again."
          onRetry={() => void refreshGrows()}
        />
      </div>
    );
  }

  if (pageReadView.kind === "no_grows") {
    return (
      <Empty
        title="Start your first grow"
        desc="Create a grow to begin tracking your plants."
        cta={
          <Button asChild className="gradient-leaf text-primary-foreground">
            <Link to="/grows">Create grow</Link>
          </Button>
        }
      />
    );
  }

  if (pageReadView.kind === "scope_error") {
    return (
      <div data-testid="timeline-scope-error">
        <GrowBreadcrumbs
          growId={null}
          growName={null}
          current={isLogsRoute ? "Logs" : "Timeline"}
          section={isLogsRoute ? "logs" : "timeline"}
        />
        <Empty
          title="Grow not available"
          desc="This link does not match a grow available to your account. Choose a current grow before reviewing its history."
          cta={
            <Button asChild variant="outline">
              <Link to={clearTo}>View your {scopeLabel}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (pageReadView.kind === "timeline_error") {
    return (
      <div>
        <GrowBreadcrumbs
          growId={urlGrowId}
          growName={scopedGrowName}
          current={isLogsRoute ? "Logs" : "Timeline"}
          section={isLogsRoute ? "logs" : "timeline"}
        />
        <GrowDataLoadError
          resource="Timeline"
          testId="timeline-read-error"
          message="We couldn't load the complete timeline. This is not a confirmed empty history. Try the read again."
          onRetry={() => void load()}
        />
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full overflow-x-clip">
      <GrowBreadcrumbs
        growId={urlGrowId}
        growName={scopedGrowName}
        current={isLogsRoute ? "Logs" : "Timeline"}
        section={isLogsRoute ? "logs" : "timeline"}
      />

      {pageReadView.showSensorsNextStep && (
        <OneTentLoopNextStepCard
          current="timeline"
          ids={{
            growId: activeGrowId ?? null,
            tentId: timelineSensorHandoffIds.tentId,
            plantId: timelineSensorHandoffIds.plantId,
          }}
          testId="timeline-one-tent-loop-next-step-card"
          className="mb-3"
        />
      )}

      {pageReadView.showSupplementalLoading && (
        <div
          className="glass mb-4 rounded-2xl border border-border/50 p-4"
          role="status"
          data-testid="timeline-linked-context-loading"
        >
          <p className="font-medium">Loading linked timeline context</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your diary and Quick Log history are ready. Available linked context is still loading.
          </p>
        </div>
      )}

      {(pageReadView.partialSources.length > 0 || actionResponseState.status === "unavailable") && (
        <div
          className="glass mb-4 rounded-2xl border border-amber-500/30 p-4"
          role="alert"
          data-testid="timeline-partial-read-warning"
        >
          <p className="font-medium">Some linked timeline context is unavailable</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The diary and Quick Log history shown below loaded successfully, but this view is
            incomplete. No missing source is being treated as empty.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3 min-h-11 sm:min-h-9"
            data-testid="timeline-partial-read-retry"
            onClick={() => {
              void load();
              if (actionResponseState.status === "unavailable") reloadActionResponseMemory();
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {manualSensorHistoryLimited && (
        <div
          className="glass mb-4 rounded-2xl border border-amber-500/30 p-4"
          role="status"
          data-testid="timeline-manual-history-limit"
        >
          <p className="font-medium">Manual reading history is limited</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This Timeline view shows only the newest complete manual captures. Older manual readings
            are not shown here.
          </p>
        </div>
      )}

      {activeGrow && (
        <PageHeader
          eyebrow={isLogsRoute ? "Grow log" : "Grow timeline"}
          title={activeGrow.name}
          description="Trace observations, evidence, and decisions across this grow."
          icon={<Sprout className="size-5" aria-hidden="true" />}
          meta={
            <TimelineGrowDayLabel
              startedAt={activeGrow.started_at}
              stage={activeGrow.stage}
              plant={
                pillPlant
                  ? { stage: pillPlant.stage, started_at: pillPlant.startedAt }
                  : headerStageFacts.plant
              }
              plantsInView={pillPlant ? null : headerPlantsInView}
              tent={
                pillPlant && !tentFilter
                  ? (pillTentStage ??
                    (pillPlant.tentId && pillPlant.tentId === headerStageTentId
                      ? headerStageFacts.tent
                      : null))
                  : headerStageFacts.tent
              }
            />
          }
          actions={
            growSwitcher ? (
              <TimelineGrowSwitcher switcher={growSwitcher} onChange={switchTimelineGrow} />
            ) : undefined
          }
        />
      )}

      {activeGrow && (recentLaneRawEntries.length > 0 || anyFilterActive) && (
        <TimelineQuickFilterBar
          category={quickCategory}
          selectedPlantId={plantFilter || null}
          plants={quickPlantPills}
          allActive={!anyFilterActive}
          onSelectAll={clearAllTimelineFilters}
          onSelectCategory={setEventFilter}
          onSelectPlant={selectQuickPlant}
        />
      )}
      {activeGrow && quickFilterResult && (
        <TimelineQuickFilterResults
          // A new filter starts from its newest logs, not a list opened before.
          key={`${eventFilter}|${plantFilter}`}
          items={quickFilterResult.items}
          wholeTentItem={quickFilterResult.wholeTentItem}
          olderLogs={timelineOlderLogsState(
            quickCategory === "photo" ? [quickDiaryLane] : [quickDiaryLane, quickActivityLane],
          )}
          otherFiltersActive={
            stageFilter !== "all" ||
            isTimelineEvidenceFilterActive({ ...evidenceFilterInput, plantId: "" })
          }
          loadingOlder={loadingOlder || loadingOlderActivity}
          loadOlderFailed={loadOlderError || (quickCategory !== "photo" && loadOlderActivityError)}
          canOpenPhoto={(id) => findTimelinePhotoIndexById(lightboxItems, id) >= 0}
          onOpenPhoto={setLightboxPhotoId}
          onClear={clearAllTimelineFilters}
          onLoadOlder={loadOlderQuickFilterLogs}
        />
      )}

      {/* Stage progression */}
      {activeGrow && (
        <div className="glass rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Stage progression
            </h2>
            <span
              className="text-[11px] text-muted-foreground"
              data-testid="timeline-stage-tagged-count"
            >
              {stageTaggedEntryCount} stage-tagged {stageTaggedEntryCount === 1 ? "log" : "logs"}
            </span>
          </div>
          <div
            aria-label="Grow stage progression"
            className="-mx-1 min-w-0 max-w-full overflow-x-auto px-1 pb-1 scrollbar-thin"
            data-testid="timeline-stage-progression-scroll"
            tabIndex={0}
          >
            <ol className="grid grid-cols-3 gap-2 sm:min-w-[34rem] sm:grid-cols-6">
              {STAGES.map((s, i) => {
                const count = stageCounts[s.value] || 0;
                const isCurrent = i === currentStageIdx;
                const isPast = currentStageIdx >= 0 && i < currentStageIdx;
                return (
                  <li
                    key={s.value}
                    aria-current={isCurrent ? "step" : undefined}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <div
                      className={cn(
                        "h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-semibold border transition",
                        isCurrent &&
                          "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/30",
                        isPast && "bg-primary/20 text-primary border-primary/40",
                        !isCurrent &&
                          !isPast &&
                          "bg-secondary/50 text-muted-foreground border-border/50",
                      )}
                    >
                      {isPast ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </div>
                    <span
                      className={cn(
                        "text-[10px] leading-tight text-center",
                        isCurrent ? "text-foreground font-medium" : "text-muted-foreground",
                      )}
                    >
                      {s.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{count}</span>
                  </li>
                );
              })}
            </ol>
          </div>
          {growEvents.length > 0 && (
            <p
              className="mt-3 text-[11px] text-muted-foreground"
              data-testid="timeline-unstaged-quick-log-note"
            >
              Quick Log events without a stored stage stay visible in the history panels below.
            </p>
          )}
        </div>
      )}

      {urlGrowId && <PhenoHuntTimelineSection growId={urlGrowId} />}

      {urlGrowId && (
        <ScopedGrowBanner
          growId={urlGrowId}
          growName={scopedGrowName}
          label={scopeLabel}
          clearHref={clearTo}
          backHref={backHref}
        />
      )}

      {/* Search + evidence filters (read-only, client-side) */}
      <div
        className="mb-3 space-y-2 rounded-2xl border border-border/40 bg-secondary/20 p-3"
        data-testid="timeline-evidence-filters"
        aria-label="Search and filter timeline entries"
      >
        <div
          className={`flex flex-wrap items-center gap-2 ${QUICK_LOG_FAB_TIMELINE_FILTER_CLEARANCE_CLASS}`}
          data-testid="timeline-plant-filter-row"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={TIMELINE_EVIDENCE_SEARCH_PLACEHOLDER}
            aria-label={TIMELINE_EVIDENCE_SEARCH_PLACEHOLDER}
            data-testid="timeline-search-input"
            className="flex-1 min-w-[12rem] rounded-md border border-border/50 bg-background/60 px-3 py-1.5 text-sm placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/40"
          />
          {plantOptions.length > 0 && (
            <select
              value={plantFilter}
              onChange={(e) => setPlantFilter(e.target.value)}
              aria-label="Filter by plant"
              data-testid="timeline-plant-filter"
              className="min-w-0 max-w-full rounded-md border border-border/50 bg-background/60 px-2 py-1.5 text-sm"
            >
              <option value="">All plants</option>
              {plantOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({o.count})
                </option>
              ))}
            </select>
          )}
          {tentOptions.length > 0 && (
            <select
              value={tentFilter}
              onChange={(e) => setTentFilter(e.target.value)}
              aria-label="Filter by tent"
              data-testid="timeline-tent-filter"
              className="min-w-0 max-w-full rounded-md border border-border/50 bg-background/60 px-2 py-1.5 text-sm"
            >
              <option value="">All tents</option>
              {tentOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({o.count})
                </option>
              ))}
            </select>
          )}
          {eventTypeOptions.length > 0 && (
            <select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              aria-label="Filter by log type"
              data-testid="timeline-event-type-filter"
              className="min-w-0 max-w-full rounded-md border border-border/50 bg-background/60 px-2 py-1.5 text-sm"
            >
              <option value="">All log types</option>
              {eventTypeOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({o.count})
                </option>
              ))}
            </select>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 sm:min-h-9"
            onClick={clearAllTimelineFilters}
            disabled={!anyFilterActive}
            data-testid="timeline-clear-filters"
            aria-label="Clear timeline filters"
          >
            Clear filters
          </Button>
        </div>
        {/* Date range (all plans) + Pro next-missing-action jump. */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Date range
          </span>
          <input
            type="date"
            value={startDateFilter}
            onChange={(e) => setStartDateFilter(e.target.value)}
            aria-label="Filter from date"
            data-testid="timeline-start-date"
            className="rounded-md border border-border/50 bg-background/60 px-2 py-1 text-sm disabled:opacity-50"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <input
            type="date"
            value={endDateFilter}
            onChange={(e) => setEndDateFilter(e.target.value)}
            aria-label="Filter to date"
            data-testid="timeline-end-date"
            className="rounded-md border border-border/50 bg-background/60 px-2 py-1 text-sm disabled:opacity-50"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 sm:min-h-9"
            onClick={handleFindMissingAction}
            disabled={!advancedTimelineUnlocked}
            data-testid="timeline-next-missing-action"
            aria-label="Jump to next missing action"
          >
            Next missing action
          </Button>
        </div>
        {dateRangeInvalid && (
          <p className="text-xs text-destructive" data-testid="timeline-date-range-error">
            Start date must be on or before end date. The range is not applied until it is.
          </p>
        )}
        {entitlementLoading && (
          <p className="text-[11px] text-muted-foreground" role="status">
            Checking Advanced timeline filtering access…
          </p>
        )}
        {lookupFailed && !entitlementLoading && (
          <div
            className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground"
            data-testid="timeline-advanced-filters-verification-failed"
            role="status"
          >
            <span>We couldn't verify Advanced timeline filtering access right now.</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 sm:min-h-9"
              onClick={() => void refetchEntitlement()}
              data-testid="timeline-advanced-filters-retry"
            >
              Retry plan check
            </Button>
          </div>
        )}
        {!advancedTimelineUnlocked && !entitlementLoading && !lookupFailed && (
          <p
            className="text-[11px] text-muted-foreground"
            data-testid="timeline-advanced-filters-locked"
          >
            The next-missing-action jump is part of Advanced timeline filtering, a Pro feature.
            Date-range filtering is available on every plan.{" "}
            <Link to="/pricing" className="text-primary hover:underline">
              See plans
            </Link>
          </p>
        )}
        {visibleMissingAction && (
          <div
            role="status"
            data-testid="timeline-missing-action-banner"
            className="rounded-xl border border-border/50 bg-secondary/30 p-3 space-y-1"
          >
            <p className="text-sm">
              {visibleMissingAction.status === "found"
                ? buildMissingActionCopy(visibleMissingAction.suggestion)
                : visibleMissingAction.status === "nothing_missing"
                  ? MISSING_ACTION_NOTHING_MISSING_COPY
                  : MISSING_ACTION_NOT_ENOUGH_HISTORY_COPY}
            </p>
            <p className="text-[11px] text-muted-foreground">{MISSING_ACTION_DISCLAIMER_COPY}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 sm:min-h-9"
              onClick={() => setMissingAction(null)}
              data-testid="timeline-missing-action-dismiss"
            >
              Dismiss
            </Button>
          </div>
        )}
        <div
          className="flex flex-wrap items-center gap-1.5"
          data-testid="timeline-sensor-source-filter"
          aria-label="Filter timeline by sensor source"
        >
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground mr-1">
            Sensor source
          </span>
          {sensorSourceFilterKinds.map((kind) => {
            const active = sensorSourceFilter.includes(kind);
            return (
              <button
                key={kind}
                type="button"
                onClick={() => toggleSensorSource(kind)}
                aria-pressed={active}
                data-testid={`timeline-sensor-source-toggle-${kind}`}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] transition sm:min-h-0",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary/50 text-foreground border-border/50 hover:bg-secondary",
                )}
              >
                {SENSOR_SOURCE_SHORT_LABEL[kind]}
              </button>
            );
          })}
          <SensorSourceLegendTooltip testIdSuffix="timeline-filter" className="ml-1" />
        </div>
        <p
          className="text-xs text-muted-foreground"
          data-testid="timeline-results-count"
          aria-live="polite"
        >
          Detailed diary: showing{" "}
          {filtered.filter((e) => !isTimelineSensorDerivedDiaryId(e.id)).length} of{" "}
          {entriesTotal ?? entries.length}{" "}
          {(entriesTotal ?? entries.length) === 1 ? "entry" : "entries"}
          {entriesTotal !== null && entriesTotal > entries.length
            ? ` (${entries.length} loaded)`
            : ""}
          {timelineResultsCountReceiptSuffix(filtered)}
          {growEvents.length > 0
            ? " · Quick Log activity appears in the history panels below."
            : ""}
        </p>
        {!loading && activityTruncationNotice && (
          <p
            className="text-xs text-muted-foreground"
            data-testid="timeline-activity-truncation-notice"
          >
            {activityTruncationNotice}
          </p>
        )}
        {!loading &&
          growEvents.length > 0 &&
          growEventsTotal !== null &&
          growEventsTotal > growEvents.length && (
            <button
              type="button"
              data-testid="timeline-load-older-activity"
              className="text-xs underline text-muted-foreground hover:text-foreground disabled:opacity-50"
              onClick={() => void loadOlderActivity()}
              disabled={loadingOlderActivity}
            >
              {timelineLoadOlderActivityLabel(
                growEvents.length,
                growEventsTotal,
                loadingOlderActivity,
              )}
            </button>
          )}
        {loadOlderActivityError && (
          <div
            className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm"
            role="alert"
            data-testid="timeline-load-older-activity-error"
          >
            <p>{TIMELINE_LOAD_OLDER_ACTIVITY_ERROR_COPY}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 min-h-11 sm:min-h-9"
              data-testid="timeline-load-older-activity-retry"
              onClick={() => void loadOlderActivity()}
            >
              Try again
            </Button>
          </div>
        )}
        {/* Guard against the scope-switch race: while a grow reload is in
            flight the previous grow's entries (and cursor) are still in
            state, so pagination must stay hidden until the new page lands. */}
        {!loading &&
          entries.length > 0 &&
          entriesTotal !== null &&
          entriesTotal > entries.length && (
            <button
              type="button"
              data-testid="timeline-load-older"
              className="min-h-11 text-xs underline text-muted-foreground hover:text-foreground disabled:opacity-50 sm:min-h-0"
              onClick={() => void loadOlder()}
              disabled={loadingOlder}
            >
              {loadingOlder
                ? "Loading older entries…"
                : `Load older entries (${entriesTotal - entries.length} more)`}
            </button>
          )}
        {loadOlderError && (
          <div
            className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm"
            role="alert"
            data-testid="timeline-load-older-error"
          >
            <p>
              Older timeline history could not be loaded. The entries already shown are unchanged.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 min-h-11 sm:min-h-9"
              data-testid="timeline-load-older-retry"
              onClick={() => void loadOlder()}
            >
              Try again
            </Button>
          </div>
        )}
        {highlight &&
          highlightIsMissingFromList(filtered, highlight) &&
          (() => {
            const blockers = detectTimelineHighlightBlockers({
              searchQuery,
              stageFilter,
              eventFilter,
              eventTypeFilter,
              plantFilter,
              tentFilter,
              sensorSourceCount: sensorSourceFilter.length,
            });
            const blockersLine = formatTimelineHighlightBlockersLine(blockers);
            const handleClear = () => {
              clearAllTimelineFilters();
              // Preserve highlight (and any other) query params untouched.
            };
            return (
              <div
                className="mt-1 space-y-1"
                role="status"
                aria-label={TIMELINE_HIGHLIGHT_ARIA_LABEL}
                data-testid={TIMELINE_HIGHLIGHT_NOT_VISIBLE_TESTID}
              >
                <p className="text-xs text-muted-foreground">
                  {TIMELINE_HIGHLIGHT_NOT_VISIBLE_COPY}
                </p>
                <p
                  className="text-[11px] text-muted-foreground"
                  data-testid={TIMELINE_HIGHLIGHT_BLOCKERS_TESTID}
                >
                  {blockersLine ?? TIMELINE_HIGHLIGHT_NO_BLOCKERS_COPY}
                </p>
                {blockers.length > 0 && (
                  <Button
                    size="sm"
                    className="min-h-11 sm:min-h-9"
                    variant="outline"
                    onClick={handleClear}
                    data-testid={TIMELINE_HIGHLIGHT_CLEAR_FILTERS_TESTID}
                  >
                    {TIMELINE_HIGHLIGHT_CLEAR_FILTERS_LABEL}
                  </Button>
                )}
                {highlight && backToActions.wasProvided && (
                  <div>
                    <Link
                      to={backToActions.href}
                      className="text-xs text-primary hover:underline"
                      data-testid={BACK_TO_ACTIONS_TESTID}
                    >
                      {BACK_TO_ACTIONS_LABEL}
                    </Link>
                  </div>
                )}
              </div>
            );
          })()}
        {/* Always-on Back to Actions affordance when a safe return path
            and highlight token are present, even if the entry is found
            and visible. Keeps the round-trip discoverable. */}
        {highlight &&
          !highlightIsMissingFromList(filtered, highlight) &&
          backToActions.wasProvided && (
            <div className="mt-1">
              <Link
                to={backToActions.href}
                className="text-xs text-primary hover:underline"
                data-testid={`${BACK_TO_ACTIONS_TESTID}-visible`}
              >
                {BACK_TO_ACTIONS_LABEL}
              </Link>
            </div>
          )}
      </div>

      {/* Filters */}
      <div className="space-y-2 mb-4">
        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={stageFilter === "all"}
            onClick={() => setStageFilter("all")}
            label="All stages"
            count={chipAllStagesCount}
          />
          {STAGES.map((s) => (
            <FilterChip
              key={s.value}
              active={stageFilter === s.value}
              onClick={() => setStageFilter(s.value)}
              label={s.label}
              count={chipStageCounts[s.value] || 0}
              disabled={!chipStageCounts[s.value]}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={eventFilter === "all"}
            onClick={() => setEventFilter("all")}
            label="All"
            count={eventCounts.all}
          />
          <FilterChip
            active={eventFilter === "photo"}
            onClick={() => setEventFilter("photo")}
            label="Photos"
            icon={<Camera className="h-3 w-3" />}
            count={eventCounts.photo}
          />
          <FilterChip
            active={eventFilter === "note"}
            onClick={() => setEventFilter("note")}
            label="Notes"
            icon={<FileText className="h-3 w-3" />}
            count={eventCounts.note}
          />
          <FilterChip
            active={eventFilter === "measurement"}
            onClick={() => setEventFilter("measurement")}
            label="Measurements"
            icon={<FlaskConical className="h-3 w-3" />}
            count={eventCounts.measurement}
          />
          <FilterChip
            active={eventFilter === "followup"}
            onClick={() => setEventFilter("followup")}
            label="Follow-ups"
            icon={<Check className="h-3 w-3" />}
            count={eventCounts.followup}
          />
          <FilterChip
            active={eventFilter === "actionresponse"}
            onClick={() => setEventFilter("actionresponse")}
            label="Action responses"
            icon={<ClipboardCheck className="h-3 w-3" />}
            count={eventCounts.actionresponse}
          />
        </div>
      </div>

      <div className="mb-4 flex items-center justify-end gap-2 flex-wrap">
        <Link
          to={(() => {
            // One-tap report entry: carry the active grow and, when the
            // Pro date-range filter is applied, the exact filtered range.
            const range =
              effectiveStartDate && effectiveEndDate
                ? { startDate: effectiveStartDate, endDate: effectiveEndDate }
                : defaultDiaryRangeReportRange();
            return buildDiaryRangeReportUrl({ growId: activeGrowId, ...range });
          })()}
          className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-secondary/40 px-3 py-1.5 text-xs font-medium hover:bg-secondary/60"
          data-testid="timeline-range-report-link"
          aria-label="Open date-range diary report"
        >
          Range report (PDF)
        </Link>
        <Link
          to={buildEnvironmentSummaryReportUrl(defaultEnvironmentSummaryRange())}
          className="hidden sm:inline-flex items-center gap-1 rounded-md border border-border/50 bg-secondary/40 px-3 py-1.5 text-xs font-medium hover:bg-secondary/60"
          data-testid="timeline-env-summary-link"
          aria-label="Open environment summary report"
        >
          Environment Summary
        </Link>
        <Link
          to={buildEnvironmentSummaryReportUrl(defaultEnvironmentSummaryRange())}
          className="sm:hidden inline-flex min-h-11 items-center gap-1 rounded-full border border-border/50 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:bg-secondary/60"
          data-testid="timeline-env-summary-shortcut"
          aria-label="Open environment summary report"
        >
          Summary
        </Link>
      </div>

      <TimelineCsvContextGate
        growId={activeGrowId}
        entries={entries.map((e) => ({ id: e.id, tent_id: e.tent_id, entry_at: e.entry_at }))}
      />

      {/* Quick Log history lanes (read-only). Order: recent activity first
          so growers always see what they just saved, then per-event-type
          lanes. Action Queue / Alert event logs are surfaced at the
          bottom so Quick Log entries are not buried. */}
      <div className="mt-4">
        <RecentQuickLogActivityPanel
          rawEntries={scopedRecentLaneRawEntries}
          limit={10}
          growId={activeGrowId ?? null}
          dateFiltered={Boolean(effectiveStartDate || effectiveEndDate)}
          targetNames={recentLaneTargetNames}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <DiaryCalendarSection
          // Remount on a scope change so the month snaps to the new scope's activity.
          key={`${plantFilter ?? ""}|${tentFilter ?? ""}`}
          rawEntries={scopedRecentLaneRawEntries}
          activeStage={activeGrow?.stage ?? null}
          plantStartedAt={activeGrow?.started_at ?? null}
          plantNamesById={plantNamesById}
        />
      </div>

      <div className="mt-4">
        <WateringHistoryPanel
          rawEntries={scopedRecentLaneRawEntries}
          reservedTimelineAnchorIds={renderedDiaryAnchorIds}
          limit={20}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <FeedingHistoryPanel
          rawEntries={scopedRecentLaneRawEntries}
          reservedTimelineAnchorIds={renderedDiaryAnchorIds}
          limit={20}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <PestDiseaseHistoryPanel
          rawEntries={scopedHistoryEntries}
          limit={20}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <TrainingHistoryPanel
          rawEntries={scopedHistoryEntries}
          limit={20}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <MeasurementHistoryPanel
          rawEntries={scopedMeasurementEntries}
          limit={20}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <PhotoHistoryPanel
          rawEntries={scopedHistoryEntries}
          limit={24}
          onOpenPhoto={(id) => {
            if (findTimelinePhotoIndexById(lightboxItems, id) >= 0) setLightboxPhotoId(id);
          }}
          onEntryChanged={() => {
            reloadAfterRevision();
          }}
        />
      </div>

      <div className="mt-4">
        <ActionQueueEventsSection events={actionEvents} />
        <AlertEventsSection events={alertEvents} />
      </div>

      {quickFilterActive && filtered.length === 0 && (quickFilterResult?.items.length ?? 0) > 0 ? (
        // Some Quick Log saves have no detailed diary card. The pills already
        // list them, so this must not claim that nothing matches.
        <p
          className="rounded-2xl border border-border/40 p-4 text-sm text-muted-foreground"
          data-testid="timeline-quick-filter-listed-above"
        >
          {TIMELINE_QUICK_FILTER_LISTED_ABOVE}
        </p>
      ) : isConfirmedEmptyGrow ||
        isDateWindowEmpty ||
        (displayEntries.length > 0 && filtered.length === 0) ? (
        <TimelineEmptyState
          view={emptyStateView}
          context={fastAddContext}
          onClearFilters={
            emptyStateView.kind === "date_window"
              ? clearTimelineDateFilters
              : clearAllTimelineFilters
          }
        />
      ) : displayEntries.length === 0 ? null : (
        <div className="space-y-5">
          {groupedByStage.map((group, gi) => (
            <section key={`${group.stage}-${gi}`}>
              <div className="flex items-center gap-2 mb-2 sticky top-0 z-10 py-1 bg-background/80 backdrop-blur-sm">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Sprout className="h-3.5 w-3.5" />
                  {timelineStagePresentationLabel(group.stage)}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {group.items.length} {group.items.length === 1 ? "entry" : "entries"}
                </span>
                <div className="h-px flex-1 bg-border/50" />
              </div>
              <ul className="space-y-3">
                {group.items.flatMap((e) => {
                  const isHighlighted = diaryEntryMatchesHighlight(e, highlight);
                  const primaryAnchorId =
                    buildTimelineEntryAnchorId(e.id) ?? `timeline-entry-${e.id}`;
                  const linkedGrowEventAnchorId = buildLinkedGrowEventTimelineAnchorId(e.details);
                  const card = (
                    <li
                      key={e.id}
                      id={primaryAnchorId}
                      data-testid={isHighlighted ? TIMELINE_HIGHLIGHT_TESTID : "timeline-entry"}
                      data-highlight={isHighlighted ? "action-queue-trace" : undefined}
                      aria-label={isHighlighted ? TIMELINE_HIGHLIGHT_ARIA_LABEL : undefined}
                      tabIndex={isHighlighted ? -1 : undefined}
                      className={cn(
                        "glass rounded-2xl overflow-hidden animate-fade-in",
                        isHighlighted &&
                          "ring-2 ring-primary ring-offset-2 ring-offset-background focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary",
                      )}
                    >
                      {linkedGrowEventAnchorId && linkedGrowEventAnchorId !== primaryAnchorId ? (
                        <span
                          id={linkedGrowEventAnchorId}
                          data-timeline-entry-alias-for={primaryAnchorId}
                          hidden
                        />
                      ) : null}
                      {e.photo_url && !eagerPhotoIds.has(e.id) ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPhotoIds((current) => new Set(current).add(e.id))
                          }
                          data-testid={TIMELINE_DEFERRED_PHOTO_TESTID}
                          aria-label={buildTimelineDeferredPhotoAriaLabel(
                            formatTimelineEntryTimestamp(e.entry_at),
                          )}
                          title={TIMELINE_DEFERRED_PHOTO_COPY.hint}
                          className="flex w-full items-center justify-center gap-2 border-b border-border/30 bg-secondary/30 px-3 py-3 text-sm text-muted-foreground hover:text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/60"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          {TIMELINE_DEFERRED_PHOTO_COPY.button}
                        </button>
                      ) : e.photo_url ? (
                        (() => {
                          const idx = findTimelinePhotoIndexById(lightboxItems, e.id);
                          const item = idx >= 0 ? lightboxItems[idx] : null;
                          const alt = buildTimelinePhotoAltText(item);
                          const showNonDiagnostic = shouldShowPhotoNonDiagnosticLabel({
                            hasPhoto: true,
                            details: e.details,
                          });
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (idx >= 0) setLightboxPhotoId(e.id);
                                }}
                                aria-label={`Open photo: ${alt}`}
                                data-testid="timeline-photo-open"
                                className="block w-full focus:outline-hidden focus:ring-2 focus:ring-primary/60"
                              >
                                <img
                                  src={e.photo_url}
                                  className="w-full aspect-[4/3] object-cover"
                                  alt={alt}
                                  loading="lazy"
                                />
                              </button>
                              {showNonDiagnostic && (
                                <div
                                  data-testid={PHOTO_NON_DIAGNOSTIC_TESTID}
                                  className="px-3 py-1.5 text-[11px] text-muted-foreground bg-secondary/30 border-t border-border/30"
                                >
                                  {PHOTO_NON_DIAGNOSTIC_LABEL}
                                </div>
                              )}
                            </>
                          );
                        })()
                      ) : null}
                      <div
                        className="p-4"
                        onClick={() => openTimelineEntryDetail(e.id)}
                        onKeyDown={(ev) => {
                          if (ev.target !== ev.currentTarget) return;
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault();
                            openTimelineEntryDetail(e.id);
                          }
                        }}
                      >
                        {(() => {
                          const effectiveCareType = resolveEffectiveQuickLogCareType({
                            details: e.details,
                          });
                          const et = getEventType(effectiveCareType);
                          const Icon = et.icon;
                          const place = resolveTimelineCardPlaceLabels({
                            plantId: e.plant_id,
                            tentId: e.tent_id,
                            details: e.details,
                            plantNamesById,
                            tentNamesById,
                          });
                          const plantName = place.plantName ?? undefined;
                          const entryTimestampLabel = formatTimelineEntryTimestamp(e.entry_at);
                          const openOccurredAt = Number.isNaN(new Date(e.entry_at).getTime())
                            ? ""
                            : format(new Date(e.entry_at), "PP");
                          const openDifferentiator = Number.isNaN(new Date(e.entry_at).getTime())
                            ? ""
                            : format(new Date(e.entry_at), "p");
                          const openContext = timelineEntryOpenContext({
                            plantName,
                            tentName: place.tentName,
                            note: e.note,
                          });
                          const openLabel =
                            openLabelsById.get(e.id) ??
                            timelineEntryOpenAccessibleName({
                              title: et.label,
                              occurredAtLabel: openOccurredAt,
                              differentiator: openDifferentiator,
                              context: openContext,
                            });
                          // Canonical snapshots win, followed by the legacy
                          // `sensor` shape and Plant Quick Log's compatibility
                          // envelope. No persisted row is rewritten.
                          const { sensor, useManualValidation } =
                            resolveTimelineCardSensorResolution(
                              (e.details as Record<string, unknown> | null | undefined) ?? null,
                            );
                          // A reading saved with the note keeps its metrics
                          // nested under `metrics`; lift them for the chips only.
                          const chipSensor = projectSavedSensorEnvelope(sensor);
                          const { sensorViewModel, reviewMessage, warningMessage } =
                            buildTimelineCardSensorSnapshotViewModel(
                              { sensor: chipSensor, useManualValidation },
                              { validateManualCompatibility: true, temperatureUnit },
                            );
                          const rawSource =
                            typeof sensor?.source === "string" && sensor.source.trim().length > 0
                              ? sensor.source
                              : typeof e.details?.source === "string"
                                ? e.details.source
                                : null;
                          // Resolve freshness from the same provenance as the badge,
                          // including manual aliases and its missing-source fallback.
                          // Persisted live claims and unknown sources stay invalid.
                          const snapshotStaleMs = resolveCurrentStateStaleWindowMs(
                            classifyTimelineSensorSource({
                              rawSource,
                              fallback: "manual",
                              context: "persisted_snapshot",
                            }).kind,
                          );
                          // Diary event time does not establish snapshot observation time.
                          // Missing capture time must remain unverified in both views.
                          const rawCapturedAt = sensor?.ts ?? sensor?.captured_at;
                          const snapshotCapturedAt =
                            typeof rawCapturedAt === "string" ? rawCapturedAt.trim() : "";
                          const remindAt = e.details?.remind_at as string | undefined;
                          const eventTypeValue = effectiveCareType;
                          // Learning-loop rows (follow-up / outcome / decision) carry join
                          // ids (action_queue_id, *_entry_id, source_alert_id) that must
                          // never render as raw chips. Skip the denylist chip loop for them
                          // entirely and surface only friendly, id-free rows + back-links.
                          const isLearningLoopEvent =
                            eventTypeValue === "action_followup" ||
                            eventTypeValue === "action_outcome" ||
                            eventTypeValue === RUN_LEARNING_DECISION_EVENT_TYPE;
                          // Readiness-check rows carry machine fields
                          // (kind, readiness, allowed, snapshot_*,
                          // blocking_codes, checked_at) that must never
                          // render as raw chips — the dedicated badge
                          // below presents them instead.
                          const isReadinessCheckEvent = isAiDoctorReadinessCheckEvent(e);
                          // What's safe to present from this entry's details
                          // blob (structured lines vs. last-resort raw chips
                          // vs. fully suppressed) is centralized in one
                          // tested module so a future diary writer's new
                          // internal field can't silently leak here again —
                          // see timelineDiaryEntryDetailPresentationRules.ts.
                          const { detailLines, extra } = presentTimelineDiaryEntryDetails(
                            e.details,
                            temperatureUnit,
                            {
                              suppress: isLearningLoopEvent || isReadinessCheckEvent,
                              waterUnit,
                              entryType: effectiveCareType,
                            },
                          );
                          const loopActionId =
                            isLearningLoopEvent && typeof e.details?.action_queue_id === "string"
                              ? (e.details.action_queue_id as string)
                              : null;
                          const loopOutcomeStatus =
                            eventTypeValue === "action_outcome" &&
                            typeof e.details?.outcome_status === "string"
                              ? (e.details.outcome_status as string)
                              : null;
                          const loopDecisionRaw =
                            eventTypeValue === RUN_LEARNING_DECISION_EVENT_TYPE
                              ? e.details?.decision
                              : null;
                          const loopDecisionLabel = isNextRunDecision(loopDecisionRaw)
                            ? DECISION_LABELS[loopDecisionRaw]
                            : null;
                          const loopEntryGrowId = (e as { grow_id?: unknown }).grow_id;
                          const loopGrowId =
                            (typeof loopEntryGrowId === "string" && loopEntryGrowId) ||
                            activeGrowId ||
                            null;
                          return (
                            <>
                              <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground flex-wrap">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium",
                                    et.tone,
                                  )}
                                >
                                  <Icon className="h-3 w-3" />
                                  {et.label}
                                </span>
                                <span className="inline-flex items-center gap-1 text-primary">
                                  <Sprout className="h-3 w-3" />
                                  {timelineStagePresentationLabel(
                                    resolveTimelineDiaryEntryStage(e),
                                  )}
                                </span>
                                {plantName && (
                                  <span
                                    data-testid="timeline-entry-plant-name"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary/60 border border-border/40 text-[11px]"
                                  >
                                    <Leaf className="h-3 w-3" />
                                    {plantName}
                                  </span>
                                )}
                                {place.tentName && (
                                  <span
                                    data-testid="timeline-entry-tent-name"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary/60 border border-border/40 text-[11px]"
                                  >
                                    {place.tentName}
                                  </span>
                                )}
                                <TimelineEntryOpenButton
                                  label={openLabel}
                                  onOpen={() => openTimelineEntryDetail(e.id)}
                                />
                                <span
                                  data-testid="timeline-entry-timestamp"
                                  title={entryTimestampLabel}
                                >
                                  {entryTimestampLabel}
                                </span>
                                {!isTimelineSensorDerivedDiaryId(e.id) &&
                                isLinkedQuickLogDiaryDetails(e.details) ? (
                                  <QuickLogEntryIntegrityControls
                                    handle={{ diaryEntryId: e.id }}
                                    currentNote={e.note}
                                    currentOccurredAt={e.entry_at}
                                    currentPlantId={e.plant_id ?? null}
                                    plantId={e.plant_id ?? null}
                                    tentId={e.tent_id ?? null}
                                    growId={loopGrowId}
                                    correctionValues={correctionValuesForTimelineDiaryEntry(e, [
                                      ...timelineLinkedRoots,
                                      ...growEvents,
                                      ...supplementalLinkedGrowEvents,
                                      ...timelineSensorEvents,
                                    ])}
                                    environmentCheckDetails={e.details}
                                    onChanged={() => reloadAfterRevision()}
                                  />
                                ) : !isTimelineSensorDerivedDiaryId(e.id) ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(ev) => {
                                        ev.stopPropagation();
                                        setEditingId(e.id);
                                      }}
                                      aria-label="Edit entry"
                                      className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition"
                                    >
                                      <Pencil className="h-3 w-3" />
                                      Edit
                                    </button>
                                    <DiaryEntryRemoveButton
                                      entry={{
                                        id: e.id,
                                        photoUrl: e.photo_url,
                                        kind: "diary",
                                        details: e.details,
                                      }}
                                      viewer={{ currentUserId: user }}
                                      plantName={plantName}
                                      plantId={e.plant_id ?? null}
                                      tentId={e.tent_id ?? null}
                                      showFollowUp
                                      onRemoved={(
                                        (origin: { requestId: number; readKey: string | null }) =>
                                        (removedId: string) => {
                                          if (
                                            !diaryRemovalCompletionStillCurrent(origin, {
                                              requestId: readRequestIdRef.current,
                                              readKey: activeReadKeyRef.current,
                                            })
                                          ) {
                                            if (
                                              origin.readKey !== null &&
                                              origin.readKey === activeReadKeyRef.current
                                            ) {
                                              // A same-scope refresh may still include this deletion
                                              // or already count it. Reload after confirmation instead
                                              // of guessing, superseding any older in-flight read.
                                              reloadAfterRevision();
                                            }
                                            return;
                                          }
                                          const rows = entriesSnapshotRef.current;
                                          if (!rows.some((row) => row.id === removedId)) return;
                                          const next = rows.filter((row) => row.id !== removedId);
                                          // Snapshot of the rows this completion already counted, so a
                                          // second completion of the same read sees the id as gone.
                                          // It is not the list React renders.
                                          entriesSnapshotRef.current = next;
                                          setEntries((current) =>
                                            current.filter((row) => row.id !== removedId),
                                          );
                                          setEntriesTotal(diaryEntriesTotalAfterRemoval);
                                        }
                                      )({
                                        requestId: readRequestIdRef.current,
                                        readKey: activeReadKey,
                                      })}
                                    />
                                  </>
                                ) : null}
                              </div>
                              <p
                                className="min-w-0 max-w-full text-sm text-foreground whitespace-pre-wrap [overflow-wrap:anywhere] cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-primary/40"
                                role="button"
                                tabIndex={0}
                                data-testid="timeline-entry-body"
                                aria-label="Open entry details"
                                onKeyDown={(ev) => {
                                  if (ev.key === "Enter" || ev.key === " ") {
                                    ev.preventDefault();
                                    openTimelineEntryDetail(e.id);
                                  }
                                }}
                              >
                                {localizeReadingAtTimestamps(e.note)}
                              </p>
                              {lightingGuideByEntryId.has(e.id) ? (
                                <div
                                  onClick={(event) => event.stopPropagation()}
                                  onKeyDown={(event) => event.stopPropagation()}
                                >
                                  <TimelineLightingGuideCard
                                    view={lightingGuideByEntryId.get(e.id)!}
                                  />
                                </div>
                              ) : null}
                              {symptomEvidenceByEntryId.has(e.id) ? (
                                <div
                                  onClick={(event) => event.stopPropagation()}
                                  onKeyDown={(event) => event.stopPropagation()}
                                >
                                  <SymptomEvidenceChecklistCard
                                    view={symptomEvidenceByEntryId.get(e.id)!}
                                  />
                                </div>
                              ) : null}
                              {(() => {
                                // Compact canonical "Action response" card for
                                // grower-recorded evidence rows. Rendered inside
                                // the row itself — the raw row never duplicates
                                // into a second event. The existing pinned
                                // "View original action" link below serves as
                                // the card's action link on this surface.
                                const responseVm = actionResponseCardByRowId.get(e.id);
                                return responseVm ? (
                                  <div className="mt-2">
                                    <ActionResponseMemoryCard
                                      viewModel={responseVm}
                                      variant="compact"
                                      showActionLink={false}
                                    />
                                  </div>
                                ) : null;
                              })()}
                              {isLearningLoopEvent && (loopOutcomeStatus || loopDecisionLabel) && (
                                <div className="mt-1 flex flex-wrap gap-1.5">
                                  {loopOutcomeStatus && (
                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-info/10 border border-info/30 text-info">
                                      Grower response: {loopOutcomeStatus.replace(/_/g, " ")}
                                    </span>
                                  )}
                                  {loopDecisionLabel && (
                                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 border border-primary/30 text-primary">
                                      {loopDecisionLabel}
                                    </span>
                                  )}
                                </div>
                              )}
                              {isLearningLoopEvent && (loopActionId || loopGrowId) && (
                                <div className="mt-2 flex flex-wrap items-center gap-3">
                                  {loopActionId && (
                                    <Link
                                      to={actionDetailPath(loopActionId)}
                                      data-testid="timeline-view-original-action"
                                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                                      onClick={(ev) => ev.stopPropagation()}
                                    >
                                      <ListChecks className="h-3 w-3" aria-hidden />
                                      View original action
                                    </Link>
                                  )}
                                  {loopGrowId && (
                                    <Link
                                      to={growLearningPath(loopGrowId)}
                                      data-testid="timeline-view-learning-episode"
                                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                                      onClick={(ev) => ev.stopPropagation()}
                                    >
                                      View full learning episode
                                    </Link>
                                  )}
                                </div>
                              )}
                              {(() => {
                                const actionsReturn = backToActions.wasProvided
                                  ? backToActions.href
                                  : null;
                                const viewLink = buildViewInActionsLinkFromDiaryDetails(
                                  e.details as { kind?: unknown; idempotency_key?: unknown } | null,
                                  { actionsReturn },
                                );
                                const copyLink = buildCopyableTraceLinkFromDiaryDetails(
                                  e.details as { kind?: unknown; idempotency_key?: unknown } | null,
                                  { actionsReturn },
                                );
                                if (!viewLink && !copyLink) return null;
                                return (
                                  <div className="mt-2 flex flex-wrap items-center gap-3">
                                    {viewLink && (
                                      <Link
                                        to={viewLink.href}
                                        data-testid={VIEW_IN_ACTIONS_TESTID}
                                        data-view-in-actions-highlight={viewLink.highlight}
                                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                                        onClick={(ev) => ev.stopPropagation()}
                                      >
                                        <ListChecks className="h-3 w-3" aria-hidden />
                                        {viewLink.label}
                                      </Link>
                                    )}
                                    {copyLink && (
                                      <CopyTraceLinkButton
                                        url={copyLink.url}
                                        testIdSuffix={`timeline-${e.id}`}
                                      />
                                    )}
                                  </div>
                                );
                              })()}
                              {remindAt && (
                                <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/30 text-yellow-300">
                                  <Bell className="h-3 w-3" />
                                  Remind {format(new Date(remindAt), "PPp")}
                                </div>
                              )}
                              {sensor && (
                                <TimelineSnapshotClock
                                  recheckAt={
                                    new Date(snapshotCapturedAt).getTime() -
                                    SENSOR_TRUTH_FUTURE_SKEW_MS
                                  }
                                  changesAt={
                                    new Date(snapshotCapturedAt).getTime() + snapshotStaleMs
                                  }
                                >
                                  {(nowMs) => {
                                    const snapTs = snapshotCapturedAt;
                                    const hasFutureTimestamp =
                                      classifySnapshotTimestamp(snapTs, nowMs) === "future";
                                    const snapAgeMs = snapTs
                                      ? nowMs - new Date(snapTs).getTime()
                                      : Number.POSITIVE_INFINITY;
                                    const snapStale =
                                      !Number.isFinite(snapAgeMs) || snapAgeMs > snapshotStaleMs;
                                    const sourceBadge = classifyTimelineSensorSource({
                                      rawSource,
                                      capturedAt: snapTs ?? null,
                                      now: nowMs,
                                      staleMs: snapshotStaleMs,
                                      // Persisted Quick Log snapshots are
                                      // intrinsically grower-entered.
                                      fallback: "manual",
                                      context: "persisted_snapshot",
                                    });
                                    const readingAtSave = resolveTimelineReadingAtSave({
                                      sensor,
                                      sourceKind: sourceBadge.kind,
                                    });
                                    const readingAtSaveCaption = readingAtSave
                                      ? formatReadingAtSaveCaption(
                                          describeReadingAtSave({
                                            sensor,
                                            noteAt: e.entry_at ?? null,
                                          }),
                                        )
                                      : null;
                                    // A source-less save envelope keeps its nested VPD
                                    // out of the stage hint, as in the drawer and export.
                                    const stageVpd = resolveTimelineCardVpdStageValue({
                                      sensor: resolveStageHintSensor(sensor),
                                      useManualValidation,
                                      sensorViewModel,
                                      canAssessStage: sourceBadge.canAssessStage,
                                      hasFutureTimestamp,
                                    });
                                    const vpdClassification = classifyVpdAgainstStage({
                                      value: stageVpd,
                                      stage: resolveTimelineDiaryEntryStage(e),
                                      stale: snapStale,
                                    });
                                    const manualHistoryNotice = timelineManualSnapshotHistoryNotice(
                                      {
                                        sourceKind: sourceBadge.kind,
                                        capturedAt: snapTs || null,
                                        nowMs,
                                        staleMs: snapshotStaleMs,
                                      },
                                    );
                                    return (
                                      <div
                                        className="mt-2 flex flex-wrap items-center gap-1.5"
                                        data-testid="timeline-manual-snapshot"
                                      >
                                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                                          <Gauge className="h-3 w-3" />
                                          {/* A reading saved with the note reads "Sensor reading".
                                              Manual stays "Manual snapshot"; an import or another
                                              sensor reading is not labelled manual. The source
                                              badge beside it carries the trust verdict. */}
                                          {readingAtSave
                                            ? "Sensor reading"
                                            : sourceBadge.kind === "manual"
                                              ? "Manual snapshot"
                                              : sourceBadge.kind === "csv"
                                                ? "Imported snapshot"
                                                : "Sensor snapshot"}
                                        </span>
                                        {readingAtSave ? (
                                          <span
                                            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border font-medium bg-muted/40 border-border text-muted-foreground"
                                            data-testid="timeline-reading-at-save-badge"
                                            title={readingAtSave.description}
                                          >
                                            {readingAtSave.label}
                                          </span>
                                        ) : (
                                          <TimelineSensorSourceBadge badge={sourceBadge} />
                                        )}
                                        {readingAtSaveCaption && (
                                          <span
                                            className="text-[11px] text-muted-foreground"
                                            data-testid="timeline-reading-at-save-caption"
                                          >
                                            {readingAtSaveCaption}
                                          </span>
                                        )}
                                        {manualHistoryNotice && (
                                          <span
                                            className="text-[11px] text-muted-foreground"
                                            data-testid="timeline-manual-history-notice"
                                          >
                                            {manualHistoryNotice}
                                          </span>
                                        )}
                                        {sensorViewModel?.kind === "invalid" && (
                                          <span
                                            className="text-[11px] text-destructive"
                                            data-testid="timeline-manual-snapshot-invalid"
                                          >
                                            {reviewMessage}
                                          </span>
                                        )}
                                        {sensorViewModel?.kind === "chips" &&
                                          sensorViewModel.errors.length > 0 && (
                                            <span
                                              className="text-[11px] text-destructive"
                                              data-testid="timeline-manual-snapshot-invalid"
                                            >
                                              {reviewMessage}
                                            </span>
                                          )}
                                        {sensorViewModel?.kind === "chips" &&
                                          sensorViewModel.errors.length === 0 &&
                                          sensorViewModel.warnings.length > 0 && (
                                            <span
                                              className="text-[11px] text-warning-foreground"
                                              data-testid="timeline-manual-snapshot-warning"
                                            >
                                              {warningMessage}
                                            </span>
                                          )}
                                        {sensorViewModel?.kind === "chips" &&
                                          sensorViewModel.chips.map((chip) => (
                                            <SnapChip key={chip.metric}>
                                              {chip.metric === "rh"
                                                ? `${chip.value}% RH`
                                                : chip.metric === "ph"
                                                  ? `pH ${chip.value}`
                                                  : chip.metric === "ec"
                                                    ? `EC ${chip.value} mS/cm`
                                                    : chip.metric === "vpd"
                                                      ? `VPD ${chip.value}`
                                                      : chip.metric === "co2"
                                                        ? `CO₂ ${chip.value}`
                                                        : chip.metric === "soil_moisture"
                                                          ? `Soil ${chip.value}%`
                                                          : chip.display}
                                            </SnapChip>
                                          ))}
                                        {hasFutureTimestamp && (
                                          <span className="text-[11px] text-muted-foreground">
                                            Future timestamp — freshness cannot be verified.
                                          </span>
                                        )}
                                        {stageVpd != null && (
                                          <span
                                            className="text-[11px] text-muted-foreground"
                                            data-testid="timeline-vpd-stage-hint"
                                          >
                                            {vpdClassification.label}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  }}
                                </TimelineSnapshotClock>
                              )}
                              {(() => {
                                // A Quick Log saved with no reading says so, with
                                // the reason recorded at save time. Older rows
                                // have no marker and show nothing.
                                const noSensorBadge = resolveTimelineNoSensorBadge({
                                  details:
                                    (e.details as Record<string, unknown> | null | undefined) ??
                                    null,
                                  hasResolvedSensor: Boolean(sensor),
                                });
                                if (!noSensorBadge) return null;
                                return (
                                  <div
                                    className="mt-2 flex flex-wrap items-center gap-1.5"
                                    data-testid="timeline-no-sensor-data"
                                  >
                                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
                                      <Gauge className="h-3 w-3" aria-hidden="true" />
                                      {noSensorBadge.label}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                      {noSensorBadge.detail}
                                    </span>
                                  </div>
                                );
                              })()}
                              {detailLines.length > 0 && (
                                <div
                                  className="mt-2 flex flex-wrap gap-1.5"
                                  data-testid="timeline-entry-detail-lines"
                                >
                                  {/* No `capitalize`: spec labels/values are
                                      already grower-facing copy. */}
                                  {detailLines.map((line) => (
                                    <span
                                      key={line.key}
                                      data-testid={`timeline-entry-detail-${line.key}`}
                                      className="text-[11px] px-2 py-0.5 rounded-full bg-secondary/60 border border-border/40"
                                    >
                                      {line.label}: {line.value}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {extra.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {extra.map(([k, v]) => (
                                    <span
                                      key={k}
                                      className="text-[11px] px-2 py-0.5 rounded-full bg-secondary/60 border border-border/40 capitalize"
                                    >
                                      {k}: {String(v)}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {(() => {
                                const ni = normalizedById.get(e.id);
                                return ni ? <DiaryEntryBadges item={ni} /> : null;
                              })()}
                              <AiDoctorCheckInTimelineBadge event={e} />
                              <AiDoctorReadinessTimelineBadge event={e} />
                              {(() => {
                                const details =
                                  (e as { details?: Record<string, unknown> }).details ?? {};
                                const diaryInput = buildEnvironmentCheckDiaryEntryInput({
                                  id: e.id,
                                  entry_at: e.entry_at,
                                  note: e.note,
                                  details,
                                });
                                if (!diaryInput) return null;
                                const vm = buildEnvironmentCheckDiaryViewModel(
                                  diaryInput,
                                  temperatureUnit,
                                );
                                const snapshotSource = diaryInput.snapshot?.source;
                                return (
                                  <>
                                    <EnvironmentCheckTimelineBadge viewModel={vm} />
                                    <EnvironmentCheckSnapshotLinkButton
                                      entry={{
                                        id: e.id,
                                        tentId: e.tent_id ?? null,
                                        plantId: e.plant_id ?? null,
                                        capturedAt: diaryInput.occurredAt,
                                        sensorSnapshotId:
                                          typeof (details as { sensor_snapshot_id?: unknown })
                                            .sensor_snapshot_id === "string"
                                            ? ((details as { sensor_snapshot_id?: string })
                                                .sensor_snapshot_id ?? null)
                                            : null,
                                        source:
                                          typeof snapshotSource === "string"
                                            ? snapshotSource
                                            : null,
                                      }}
                                      snapshots={[]}
                                    />
                                  </>
                                );
                              })()}
                            </>
                          );
                        })()}
                      </div>
                    </li>
                  );
                  const gap = unloggedGapByEntryId.get(e.id);
                  return gap
                    ? [
                        card,
                        <TimelineUnloggedGap
                          key={`${e.id}-unlogged-gap`}
                          gap={gap}
                          plantId={plantFilter || null}
                        />,
                      ]
                    : [card];
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <EntryEditDialog
        entry={entries.find((e) => e.id === editingId) || null}
        open={!!editingId}
        onOpenChange={(o) => {
          if (!o) setEditingId(null);
        }}
        onSaved={(patch) => {
          const before = entries.find((r) => r.id === patch.id);
          const photo =
            before && patch.details !== undefined
              ? applyTimelineDiaryPhotoEdit(diaryPhotoIds, before, patch.details, user)
              : null;
          if (photo) setDiaryPhotoIds(photo.photoIds);
          const signPath = photo?.signStoragePath ?? null;
          if (signPath) {
            // The edit moved the photo to a new private path, so the old
            // signed URL was cleared; sign the new one. A later edit of the
            // same entry wins over this result.
            editPhotoSignRef.current.set(patch.id, signPath);
            void supabase.storage
              .from("diary-photos")
              .createSignedUrl(signPath, 3600)
              .then(({ data }) => {
                if (editPhotoSignRef.current.get(patch.id) !== signPath) return;
                const url = data?.signedUrl;
                if (!url) return;
                setEntries((rows) =>
                  rows.map((r) => (r.id === patch.id ? ({ ...r, photo_url: url } as Entry) : r)),
                );
              })
              // An unsigned photo stays blank, as it would after a failed load.
              .catch(() => undefined);
          } else {
            // Supersede any signing still in flight for this entry.
            editPhotoSignRef.current.set(patch.id, "");
          }
          setEntries((rows) =>
            rows.map((r) =>
              r.id === patch.id
                ? ({
                    ...r,
                    ...patch,
                    ...(photo
                      ? {
                          photo_url: photo.photo_url,
                          photoReferenceSource: photo.photoReferenceSource,
                        }
                      : {}),
                  } as Entry)
                : r,
            ),
          );
        }}
        onDeleted={(id) => {
          // Count each loaded row once, as the remove button does.
          const rows = entriesSnapshotRef.current;
          if (!rows.some((row) => row.id === id)) return;
          entriesSnapshotRef.current = rows.filter((row) => row.id !== id);
          setEntries((current) => current.filter((r) => r.id !== id));
          setEntriesTotal(diaryEntriesTotalAfterRemoval);
        }}
      />
      {lightboxIndex >= 0 && lightboxItems.length > 0 && (
        <TimelinePhotoLightbox
          items={lightboxItems}
          activeIndex={lightboxIndex}
          onClose={() => setLightboxPhotoId(null)}
          onNavigate={(i) => setLightboxPhotoId(lightboxItems[i]?.id ?? null)}
        />
      )}
      {detailView.kind === "ready" ? (
        <TimelineEvidenceDetailPreview
          open
          entry={timelineEntryDetailPreviewInput(detailView.entry, {
            plantNamesById,
            tentNamesById,
          })}
          actions={
            !isTimelineSensorDerivedDiaryId(detailView.entry.id) &&
            isLinkedQuickLogDiaryDetails(detailView.entry.details) ? (
              <QuickLogEntryIntegrityControls
                handle={{ diaryEntryId: detailView.entry.id }}
                currentNote={detailView.entry.note}
                currentOccurredAt={detailView.entry.entry_at}
                currentPlantId={detailView.entry.plant_id}
                plantId={detailView.entry.plant_id}
                tentId={detailView.entry.tent_id}
                growId={timelineEntryDetailGrowId(detailView.entry, activeGrowId)}
                correctionValues={correctionValuesForTimelineDiaryEntry(detailView.entry, [
                  ...timelineLinkedRoots,
                  ...growEvents,
                  ...supplementalLinkedGrowEvents,
                  ...timelineSensorEvents,
                ])}
                environmentCheckDetails={detailView.entry.details}
                onChanged={() => {
                  setDetailRecordRefreshKey((key) => key + 1);
                  reloadAfterRevision();
                }}
              />
            ) : null
          }
          onClose={closeTimelineEntryDetail}
        />
      ) : null}
      {detailView.kind === "loading" ||
      detailView.kind === "not_found" ||
      detailView.kind === "unavailable" ? (
        <TimelineEntryDetailUnavailable
          {...timelineEntryDetailStatusCopy(detailView.kind)}
          onClose={closeTimelineEntryDetail}
        />
      ) : null}
    </div>
  );
}

function timelineEntryDetailPreviewInput(
  row: TimelineEntryDetailRecord & { eventType?: string | null },
  names: {
    plantNamesById: ReadonlyMap<string, string> | null;
    tentNamesById: ReadonlyMap<string, string> | null;
  },
) {
  const labels = resolveTimelineCardPlaceLabels({
    plantId: row.plant_id,
    tentId: row.tent_id,
    details: row.details,
    plantNamesById: names.plantNamesById,
    tentNamesById: names.tentNamesById,
  });
  return {
    id: row.id,
    note: localizeReadingAtTimestamps(row.note),
    photo_url: row.photo_url,
    stage: resolveTimelineDiaryEntryStage(row),
    entry_at: row.entry_at,
    plant_id: row.plant_id,
    tent_id: row.tent_id,
    details: withResolvedTimelinePlaceDetails(row.details, labels),
  };
}

function FilterChip({
  active,
  onClick,
  label,
  count,
  icon,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition sm:min-h-0",
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-secondary/50 text-foreground border-border/50 hover:bg-secondary",
        disabled && "opacity-40 cursor-not-allowed hover:bg-secondary/50",
      )}
    >
      {icon}
      <span>{label}</span>
      {typeof count === "number" && (
        <span
          className={cn(
            "text-[10px] px-1.5 py-0 rounded-full",
            active ? "bg-primary-foreground/20" : "bg-background/60",
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function Empty({ title, desc, cta }: { title: string; desc: string; cta?: React.ReactNode }) {
  return (
    <div className="py-16 text-center">
      <div className="mx-auto h-16 w-16 rounded-2xl glass flex items-center justify-center mb-4">
        <Sprout className="h-7 w-7 text-primary" />
      </div>
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground mt-1 mb-4 max-w-xs mx-auto">{desc}</p>
      {cta}
    </div>
  );
}

function SnapChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] px-2 py-0.5 rounded-full bg-secondary/60 border border-border/40">
      {children}
    </span>
  );
}

const ACTION_EVENT_TONE: Record<ActionEventType, string> = {
  created: "bg-secondary/60 border-border/50 text-foreground",
  simulated: "bg-blue-500/10 border-blue-500/30 text-blue-300",
  approved: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  rejected: "bg-red-500/10 border-red-500/30 text-red-300",
  completed: "bg-primary/10 border-primary/30 text-primary",
  cancelled: "bg-muted/40 border-border/50 text-muted-foreground",
  note: "bg-amber-500/10 border-amber-500/30 text-amber-300",
};

function ActionQueueEventsSection({ events }: { events: ActionQueueEvent[] }) {
  if (!events?.length) return null;
  // Defensive: sort newest-first regardless of fetch order.
  const sorted = [...events].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  return (
    <section className="glass rounded-2xl p-4 mb-4" aria-label="Action Queue events">
      <div className="flex items-center gap-2 mb-3">
        <ListChecks className="h-3.5 w-3.5 text-primary" />
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Action Queue events
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {sorted.length} {sorted.length === 1 ? "event" : "events"} · read-only
        </span>
      </div>
      <ul className="space-y-2">
        {sorted.map((e) => (
          <li key={e.id} className="rounded-xl border border-border/50 bg-secondary/30 p-3">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium uppercase",
                  ACTION_EVENT_TONE[e.event_type] ?? ACTION_EVENT_TONE.created,
                )}
              >
                {e.event_type}
              </span>
              <span className="text-muted-foreground">
                {formatStatusTransition(e.previous_status, e.new_status)}
              </span>
              <span
                className="ml-auto text-muted-foreground"
                title={format(new Date(e.created_at), "PPpp")}
              >
                {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
              </span>
              {e.action_queue_id && (
                <Link
                  to={actionDetailPath(e.action_queue_id)}
                  className="text-[11px] text-primary hover:underline"
                >
                  View Details
                </Link>
              )}
            </div>
            {e.action?.suggested_change && (
              <p className="text-sm mt-2">{e.action.suggested_change}</p>
            )}
            {e.action?.reason && (
              <p className="text-xs text-muted-foreground mt-1">
                {localizeReadingAtTimestamps(stripBackPointerTokens(e.action.reason))}
              </p>
            )}
            {e.note && <p className="text-xs italic text-muted-foreground mt-2">· {e.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const ALERT_SEVERITY_TONE: Record<string, string> = {
  critical: "bg-destructive/10 border-destructive/40 text-destructive",
  warning: "bg-amber-500/10 border-amber-500/30 text-amber-300",
  watch: "bg-amber-400/10 border-amber-400/30 text-amber-300",
  info: "bg-muted/40 border-border/50 text-muted-foreground",
};

const ALERT_EVENT_TONE: Record<AlertEventType, string> = {
  created: "bg-secondary/60 border-border/50 text-foreground",
  acknowledged: "bg-amber-500/10 border-amber-500/30 text-amber-300",
  resolved: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  dismissed: "bg-muted/40 border-border/50 text-muted-foreground",
  reopened: "bg-primary/10 border-primary/30 text-primary",
};

function AlertEventsSection({ events }: { events: AlertEventRow[] }) {
  if (!events?.length) return null;
  // Defensive: sort newest-first regardless of fetch order, and keep at most
  // one CREATED event per alert_id.
  const sorted = dedupeAlertEventsForTimeline(events);
  return (
    <section className="glass rounded-2xl p-4 mb-4" aria-label="Alert events">
      <div className="flex items-center gap-2 mb-3">
        <Bell className="h-3.5 w-3.5 text-primary" />
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Alert events
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {sorted.length} {sorted.length === 1 ? "event" : "events"} · read-only
        </span>
      </div>
      <ul className="space-y-2">
        {sorted.map((e) => (
          <li key={e.id} className="rounded-xl border border-border/50 bg-secondary/30 p-3">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium uppercase",
                  ALERT_EVENT_TONE[e.event_type] ?? ALERT_EVENT_TONE.created,
                )}
              >
                {e.event_type}
              </span>
              {e.alert?.severity && (
                <span
                  className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-medium uppercase",
                    ALERT_SEVERITY_TONE[e.alert.severity] ?? ALERT_SEVERITY_TONE.info,
                  )}
                >
                  {e.alert.severity}
                </span>
              )}
              <span className="text-muted-foreground">
                {formatStatusTransition(e.previous_status, e.new_status)}
              </span>
              <span
                className="ml-auto text-muted-foreground"
                title={format(new Date(e.created_at), "PPpp")}
              >
                {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
              </span>
              {e.alert_id && (
                <Link
                  to={alertDetailPath(e.alert_id)}
                  className="text-[11px] text-primary hover:underline"
                >
                  View Details
                </Link>
              )}
            </div>
            {e.alert?.title && <p className="text-sm mt-2">{e.alert.title}</p>}
            {e.alert?.metric && (
              <p className="text-xs text-muted-foreground mt-1">metric: {e.alert.metric}</p>
            )}
            {e.note && <p className="text-xs italic text-muted-foreground mt-2">· {e.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
