import { useState, useEffect, useMemo, useRef, type ChangeEvent } from "react";
import { fileClaimsPng, validateQuickLogPngClaim } from "@/lib/quickLogPhotoContentRules";
import { newQuickLogSaveKey } from "@/lib/quickLogIdempotencyKey";
import {
  beginQuickLogSubmit,
  buildQuickLogSheetSubmissionSnapshot,
  createQuickLogSubmitGuardState,
  decideQuickLogSubmit,
  finishQuickLogSubmit,
  isQuickLogSaveBusy,
  type QuickLogSubmitGuardState,
} from "@/lib/quickLogDuplicateSubmitGuard";
import {
  isQuickLogObservationDraftEmpty,
  parseQuickLogObservationDraft,
  QUICK_LOG_OBSERVATION_DRAFT_FORM_ID,
  quickLogDraftSlotHeldByOtherTarget,
  quickLogFeedingDraftFields,
  quickLogObservationDraftRestoredCopy,
  quickLogWateringDraftFields,
  QUICK_LOG_OBSERVATION_SAVE_ERROR,
  restorableQuickLogObservationDraft,
} from "@/lib/quickLogObservationDraftRules";
import {
  clearBrowserSessionFormDraft,
  readBrowserSessionFormDraft,
  writeBrowserSessionFormDraft,
} from "@/lib/sessionFormDraftStore";
import { shouldClearPublicStarterDraftAfterWaterSave } from "@/lib/publicQuickLogHandoffRules";
import {
  clearPublicQuickLogStarterDraft,
  readPublicQuickLogStarterDraft,
} from "@/lib/publicQuickLogStarterDraftStore";
import {
  readPendingQuickLogNote,
  claimPendingQuickLogNote,
  clearPendingQuickLogNote,
  markPendingQuickLogNoteHistoryCheck,
  updatePendingQuickLogNotePayload,
  NOTE_RECOVERY_UNAVAILABLE,
  NOTE_RECOVERY_PENDING,
  NOTE_RECOVERY_CLEAR_FAILED,
  type PendingQuickLogNote,
  type PendingQuickLogNoteReviewTarget,
} from "@/lib/quickLogPendingNoteStore";
import {
  readPendingQuickLogWatering,
  claimPendingQuickLogWatering,
  reconcilePendingQuickLogWateringClear,
  reconcilePendingQuickLogWateringHistoryDiscard,
  clearUnreadablePendingQuickLogWatering,
  markPendingQuickLogWateringHistoryCheck,
  WATERING_RECOVERY_UNAVAILABLE,
  WATERING_RECOVERY_PENDING,
  WATERING_RECOVERY_CLEAR_FAILED,
  type PendingQuickLogWatering,
} from "@/lib/quickLogPendingWateringStore";
import {
  readPendingStarterWater,
  STARTER_WATER_RECOVERY_PENDING,
  STARTER_WATER_RECOVERY_UNAVAILABLE,
} from "@/lib/quickLogPendingStarterWaterStore";
import { buildWateringRecoveryForm } from "@/lib/quickLogWateringRecoveryViewModel";
import {
  mayClearUnreadableWaterRecovery,
  unreadableWaterRecoveryOutcome,
} from "@/lib/quickLogUnreadableWaterRecoveryRules";
import {
  QUICK_LOG_WATER_RECOVERY_TIMELINE_HREF,
  QUICK_LOG_WATER_RECOVERY_UNREADABLE_CLEAR_FAILED,
  QUICK_LOG_WATER_RECOVERY_UNREADABLE_CLEAR_LABEL,
  QUICK_LOG_WATER_RECOVERY_UNREADABLE_HELPER,
} from "@/constants/quickLogWaterRecoveryCopy";
import { mayCorrectRejectedWatering } from "@/lib/quickLogWateringRejectionRules";
import {
  feedingHistoryCheckMessage,
  feedingRejectionNeedsHistoryCheck,
  mayCorrectRejectedFeeding,
} from "@/lib/quickLogFeedingRejectionRules";
import {
  readPendingQuickLogFeeding,
  claimPendingQuickLogFeeding,
  clearPendingQuickLogFeeding,
  markPendingQuickLogFeedingHistoryCheck,
  FEEDING_RECOVERY_UNAVAILABLE,
  FEEDING_RECOVERY_PENDING,
  FEEDING_RECOVERY_CLEAR_FAILED,
  type PendingQuickLogFeeding,
} from "@/lib/quickLogPendingFeedingStore";
import { buildFeedingRecoveryForm } from "@/lib/quickLogFeedingRecoveryViewModel";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDialogOpenerRestore } from "@/hooks/useDialogOpenerRestore";
import { useKeepAnalyticsConsentBannerReachable } from "@/hooks/useAnalyticsConsentBannerReachable";
import {
  ANALYTICS_CONSENT_BANNER_SPACER_CLASS,
  isInsideAnalyticsConsentBanner,
} from "@/lib/analyticsConsentBannerLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  deriveQuickLogV2SaveState,
  quickLogV2SaveStateLabel,
  quickLogV2SaveFailedError,
  shouldFocusQuickLogV2NoteOnOpen,
} from "@/lib/quickLogV2NoteFirstRules";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  QUICK_LOG_RETRY_READING_TIME_REFUSAL,
  QuickLogReadingTime,
} from "@/lib/quickLogReadingTime";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useOptionalDiaryEntries } from "@/hooks/useOptionalDiaryEntries";
import {
  QUICK_LOG_NOTE_ALREADY_SAVED_COPY,
  QuickLogNoteRepeatSaveRules,
} from "@/lib/quickLogNoteSaveRules";
import { QuickLogPlainNoteHistoryLookup } from "@/lib/quickLogPlainNoteHistoryLookup";
import { QuickLogPlainNoteRepeatGuard } from "@/lib/quickLogPlainNoteRepeatGuard";
import { QuickLogPlainNoteSessionCache } from "@/lib/quickLogPlainNoteSessionCache";
import { QuickLogCommittedPlainNoteRules } from "@/lib/quickLogCommittedPlainNoteRules";
import { useInRouterContext, useNavigate } from "@/lib/react-router-compat";
import {
  buildQuickLogTimelineNavTarget,
  QUICK_LOG_TIMELINE_CTA_LABEL,
} from "@/lib/quickLogTimelineNavigationTarget";
import { resolveQuickLogConfirmedScope } from "@/lib/quickLogConfirmedScopeRules";
import { buildQuickLogNoteSavedToast } from "@/lib/quickLogNoteSaveRules";
import { navigateToTimelineAnchor } from "@/lib/timelineAnchorNavigation";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/store/auth";
import { usePlants } from "@/hooks/use-plants";
import { useTents } from "@/hooks/use-tents";
import { useQuickLogV2Save } from "@/hooks/useQuickLogV2Save";

import { useRegisteredTentQuickLogTentId } from "@/context/TentQuickLogTargetContext";
import { quickLogArchivedGrowActionBlock } from "@/lib/archivedGrowQuickLogRules";
import {
  buildQuickLogV2TargetOptions,
  filterQuickLogV2TargetOptions,
  formatQuickLogV2TargetOptionLabel,
  isStaleQuickLogV2TargetSelection,
  partitionQuickLogV2TargetOptionsForGrow,
  partitionQuickLogV2TargetOptionsForTent,
  resolveQuickLogV2Target,
  resolveQuickLogV2TentContextId,
  resolveSelectableTentId,
  resolveTentScopedQuickLogPlantSelection,
  EMPTY_QUICKLOG_V2_FORM,
  QUICK_LOG_V2_TARGET_FILTER_THRESHOLD,
  QUICK_LOG_V2_EMPTY_CONTENT_HELPER,
  QuickLogLaunchTarget,
  seededQuickLogV2Note,
  isQuickLogV2CriticalContentMissing,
  type QuickLogV2FormState,
  type QuickLogV2Action,
  type QuickLogV2TargetOption,
  type ResolvedQuickLogV2Target,
} from "@/lib/quickLogV2Rules";
import {
  RESPONSE_CHECK_STATUSES,
  applyResponseCheck,
  readResponseCheckStatus,
  removeChipAuthoredResponseLine,
  type ResponseCheckStatus,
} from "@/lib/tenSecondQuickCheckRules";
import {
  buildQuickLogV2SavePayload,
  type QuickLogV2SavePayload,
} from "@/lib/quickLogV2SavePayload";
import { applyQuickLogV2Refresh } from "@/lib/quickLogV2RefreshRules";
import { createQuickLogPhotoDiaryEntry } from "@/lib/quickLogPhotoDiaryEntry";
import { createQuickLogVideoDiaryEntry } from "@/lib/quickLogVideoDiaryEntry";
import {
  ALLOWED_VIDEO_MIME_TYPES,
  createBrowserVideoDurationProber,
  validateVideoAttachment,
} from "@/lib/videoAttachmentRules";
import { buildQuickLogTargetPanel } from "@/lib/quickLogTargetPanelViewModel";
import QuickLogTargetPanel from "@/components/QuickLogTargetPanel";
import { QuickLogTargetButtons } from "@/components/QuickLogTargetButtons";
import { buildQuickLogTargetButtonRow } from "@/lib/quickLogTargetButtonRules";
import { useGrows } from "@/store/grows";
import { dispatchQuickLogV2EntryCreated } from "@/lib/quickLogV2EntryCreatedEvent";
import { buildQuickLogPhotoGateState } from "@/lib/quickLogPhotoGateRules";
import {
  EMPTY_QUICKLOG_FEEDING_FORM,
  FEEDING_SAVE_SUCCESS_MESSAGE,
  assessFeedingEcFields,
  buildFeedingFormPayload,
  feedingFormReasonToHelper,
  findFeedingPayloadRangeViolation,
  isFeedingFormPristine,
  type QuickLogFeedingFormState,
} from "@/lib/quickLogFeedingFormViewModel";
import { writeFeedingTypedEvent, type FeedingTypedEventInput } from "@/lib/writeFeedingTypedEvent";
import QuickLogFeedingForm from "@/components/QuickLogFeedingForm";
import { feedingFormReasonToUnitHelper } from "@/constants/quickLogFeedingVolumeUnitCopy";
import { DEFAULT_FEEDING_ENTRY_UNIT } from "@/lib/quickLogFeedingVolumeUnitRules";
import { loadPickedWaterVolumeEntryUnit } from "@/lib/waterVolumeEntryUnitPreference";
import QuickLogWateringForm from "@/components/QuickLogWateringForm";
import { assessQuickLogWaterSaveGate } from "@/lib/quickLogWaterSaveGateRules";
import { assessQuickLogWaterTemperatureInput } from "@/lib/quickLogWaterTemperatureGateRules";
import { assessQuickLogSensorSnapshotGate } from "@/lib/quickLogSensorSnapshotGateRules";
import { useLatestTentSensorSnapshot } from "@/lib/sensor";
import { resolveQuickLogV2SnapshotAttach } from "@/lib/quickLogV2SensorContextRules";
import {
  assessLargeWaterAmount,
  confirmLargeWaterAmount,
} from "@/lib/quickLogWaterVolumeWarningRules";
import {
  EMPTY_QUICKLOG_WATERING_FORM,
  WATERING_SAVE_FAILURE_MESSAGE,
  WATERING_SAVE_SUCCESS_MESSAGE,
  buildWateringFormPayload,
  wateringFormReasonToHelper,
  type QuickLogWateringFormState,
} from "@/lib/quickLogWateringFormViewModel";
import {
  writeQuickLogWateringTypedEvent,
  type WateringTypedEventInput,
} from "@/lib/writeQuickLogWateringTypedEvent";
import { buildQuickLogWateringContext } from "@/lib/quickLogWateringContextViewModel";
import QuickLogMaturityEvidenceFields from "@/components/QuickLogMaturityEvidenceFields";
import {
  buildFeedingDefaults,
  applyFeedingDefaultsToForm,
  feedingDefaultsPrefillSettled,
  feedingRecipeMatches,
  FEEDING_DEFAULTS_LABEL,
} from "@/lib/feedingDefaultsViewModel";
import {
  feedingDefaultsSaveCutoffQueryKey,
  readFeedingDefaultsSaveCutoff,
  recordFeedingDefaultsSaveCutoff,
} from "@/lib/feedingDefaultsSaveCutoff";
import { useRecentFeedingsForDefaults } from "@/hooks/useRecentFeedingsForDefaults";
import {
  applyWateringVolumeDefaultsToForm,
  buildWateringVolumeDefaults,
  WATERING_VOLUME_DEFAULTS_LABEL,
} from "@/lib/wateringVolumeDefaultsViewModel";
import {
  clearQuickLogWaterAmount,
  decideQuickLogWaterPrefillForTarget,
  isQuickLogWaterPrefillUntouched,
  markQuickLogWaterPrefill,
  type QuickLogWaterPrefill,
} from "@/lib/quickLogWaterPrefillTargetRules";
import { QuickLogRepeatLastWateringRules } from "@/lib/quickLogRepeatLastWateringRules";
import { QuickLogSheetSaveFooterRules } from "@/lib/quickLogSheetSaveFooterRules";
import { loadWaterVolumeEntryUnit } from "@/lib/waterVolumeEntryUnitPreference";
import { isWaterEntryUnit } from "@/lib/quickLogWaterVolumeUnitRules";
import { useRecentWateringsForVolumeDefaults } from "@/hooks/useRecentWateringsForVolumeDefaults";
import { useRecentWholeTentWaterings } from "@/hooks/useRecentWholeTentWaterings";
import {
  EMPTY_QUICK_LOG_MATURITY_EVIDENCE_FORM,
  buildQuickLogMaturityEvidenceDetails,
  hasQuickLogMaturityEvidence,
  quickLogMaturityEvidenceReasonToMessage,
  type QuickLogMaturityEvidenceFormState,
} from "@/lib/quickLogMaturityEvidenceRules";
import {
  buildReceiptTargetMovedMessage,
  canDiscardQuickLogHistoryDraft,
  QUICK_LOG_HISTORY_DISCARD_FAILED,
  QUICK_LOG_HISTORY_DISCARD_HELPER,
  QUICK_LOG_HISTORY_DISCARD_LABEL,
  QUICK_LOG_HISTORY_REVIEW_CLOSE_COPY,
  QUICK_LOG_HISTORY_REVIEW_HELPER,
  QUICK_LOG_HISTORY_REVIEW_LINK_LABEL,
  QUICK_LOG_HISTORY_REVIEW_LOCK_COPY,
  quickLogReasonToOperatorMessage,
  quickLogSaveRequiresHistoryCheck,
} from "@/lib/quickLogSaveErrorMessage";
import {
  QUICK_LOG_POST_SAVE_ANOTHER_LABEL,
  QUICK_LOG_POST_SAVE_CLOSE_LABEL,
  QUICK_LOG_POST_SAVE_TITLE,
  QUICK_LOG_SAVE_FAILED_MESSAGE,
  QUICK_LOG_CLOSE_BLOCKED_HINT,
  buildQuickLogPostSaveMessage,
  buildQuickLogPostSaveDescription,
  resolveQuickLogPostSaveTargetLabel,
  rotateQuickLogIdempotencyKey,
  shouldAllowQuickLogSave,
  shouldBlockQuickLogClose,
  type QuickLogPostSaveSuccess,
} from "@/lib/quickLogSaveGuardRules";
import { trackQuickLogSuccess } from "@/lib/quickLogSuccessTelemetry";
import { rememberRecentQuickLogTarget } from "@/lib/quickLogRecentTargetStore";
import {
  buildRecentTargetStorageKey,
  getRecentTargetSuggestionWakeDelayMs,
  parseRecentTargetRecord,
  resolveRecentTargetSuggestion,
} from "@/lib/quickLogRecentTargetSuggestion";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import GuidedGrowWalkPanel from "@/components/GuidedGrowWalkPanel";
import { type GrowWalkVisitMode } from "@/lib/growWalkContracts";
import {
  getTemperatureUnitSymbol,
  type TemperatureUnitPreference,
} from "@/lib/temperatureUnitPreference";
import {
  buildStructuredReadings,
  EMPTY_STRUCTURED_READING_INPUT,
  STRUCTURED_READING_COPY,
  STRUCTURED_READING_FIELDS,
  type StructuredReadingTextInput,
} from "@/lib/quickLogStructuredReadingRules";
import { typedTemperatureToCelsiusInput } from "@/lib/quickLogTypedTemperatureRules";

/**
 * Convert a grower-typed temperature string (entered in the active
 * preference unit) into a canonical-°C string. Called EXACTLY ONCE per
 * save attempt, at the payload-build seam, on the raw typed value — the
 * built payload (including the locked watering retry submission) already
 * holds °C and is never re-converted. The conversion itself is the shared
 * pure helper the sensor snapshot gate also uses, so they cannot drift.
 */
function typedTempToCelsiusInput(raw: string, unit: TemperatureUnitPreference): string {
  return typedTemperatureToCelsiusInput(raw, unit);
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultTargetKey?: string | null;
  defaultAction?: QuickLogV2Action;
  /** Grow carried by the current route; orders targets only, never selects one. */
  growContextId?: string | null;
  /**
   * Note text from a one-shot open (guide prompt or route prefill). Used only
   * when this open has no restored draft.
   */
  seedNote?: string | null;
  /**
   * Starter watering amount. Applied only when this open is Water and neither
   * a restored draft nor the grower has a volume yet.
   */
  seedWaterVolumeMl?: number | null;
  /** Opaque public-starter draft id. Cleared only after a confirmed water save of this revision. */
  starterDraftId?: string | null;
  starterDraftUpdatedAt?: string | null;
}

interface QuickLogVideoMeta {
  mime: string;
  sizeBytes: number;
  durationS: number;
}

type QuickLogAttachmentWriteResult =
  { ok: true } | { ok: false; message: string; ambiguous?: boolean };

interface LockedManualSubmission {
  recovery: PendingQuickLogNote;
  payload: QuickLogV2SavePayload;
  resolved: ResolvedQuickLogV2Target;
  photoFile: File | null;
  videoFile: File | null;
  videoMeta: QuickLogVideoMeta | null;
  note: string;
  action: "note";
  /** Storage path of the photo already uploaded for this exact submission. */
  uploadedPath?: string | null;
}

interface LockedFeedingSubmission {
  recovery: PendingQuickLogFeeding;
  payload: FeedingTypedEventInput;
  resolved: ResolvedQuickLogV2Target;
}

interface LockedWateringSubmission {
  recovery: PendingQuickLogWatering;
  payload: WateringTypedEventInput;
  resolved: ResolvedQuickLogV2Target;
  photoFile: File | null;
  videoFile: File | null;
  videoMeta: QuickLogVideoMeta | null;
  note: string;
  action: "water";
}

const NOTE_LIMIT = 500;

function rememberConfirmedPlantTarget(
  resolved: ResolvedQuickLogV2Target,
  userId: string | null | undefined,
): void {
  if (!resolved.ok) return;
  // The mark is the draft target the sheet submitted (`resolved.growId`),
  // including a retry. The saved receipt can name a different grow after a
  // plant move; that receipt is not what this mark records.
  TimelineOpenedGrow.record({
    storage: TimelineOpenedGrow.browserSessionStorage(),
    ownerId: userId ?? null,
    growId: resolved.growId,
    reason: "log",
    atMs: Date.now(),
  });
  if (!resolved.plantId) return;
  rememberRecentQuickLogTarget(
    {
      plantId: resolved.plantId,
      growId: resolved.growId ?? null,
      tentId: resolved.tentId ?? null,
      savedAt: new Date().toISOString(),
    },
    userId,
  );
}

/** Read the account-scoped recent target. Never throws and never falls back. */
function loadRecentTargetRecord(userId: string | null | undefined) {
  if (typeof window === "undefined") return null;
  const scopedKey = buildRecentTargetStorageKey(userId ?? null);
  if (!scopedKey) return null;
  try {
    return parseRecentTargetRecord(window.localStorage.getItem(scopedKey));
  } catch {
    return null;
  }
}

function restoredNoteSubmission(record: PendingQuickLogNote): LockedManualSubmission {
  // A journal written after the upload already names the photo path; the
  // restored retry replays that same payload and never uploads again.
  const journaledPhotoPath = record.payload.p_details?.photo_url;
  return {
    recovery: record,
    payload: record.payload,
    resolved: record.resolved,
    photoFile: null,
    videoFile: null,
    videoMeta: null,
    note: record.payload.p_note ?? "",
    action: "note",
    uploadedPath: typeof journaledPhotoPath === "string" ? journaledPhotoPath : null,
  };
}

function restoredNoteForm(record: PendingQuickLogNote): QuickLogV2FormState {
  return {
    ...EMPTY_QUICKLOG_V2_FORM,
    selectedKey: `${record.payload.p_target_type}:${record.payload.p_target_id}`,
    action: "note",
    note: record.payload.p_note ?? "",
    temperatureC:
      record.payload.p_temperature_c === null ? "" : String(record.payload.p_temperature_c),
    humidityPct:
      record.payload.p_humidity_pct === null ? "" : String(record.payload.p_humidity_pct),
    vpdKpa: record.payload.p_vpd_kpa === null ? "" : String(record.payload.p_vpd_kpa),
  };
}

function restoredWateringSubmission(record: PendingQuickLogWatering): LockedWateringSubmission {
  return {
    recovery: record,
    payload: record.payload,
    resolved: record.resolved,
    photoFile: null,
    videoFile: null,
    videoMeta: null,
    note: record.payload.note ?? "",
    action: "water",
  };
}

export default function QuickLogV2Sheet(props: Props) {
  const { user } = useAuth();
  // Account changes destroy the old sheet's private draft and async lifetime.
  // Returning to that account restores only its own pending Note, Water or Feed.
  return <QuickLogV2SheetForOwner key={user?.id ?? "signed-out"} {...props} />;
}

function QuickLogV2SheetForOwner({
  open,
  onOpenChange,
  defaultTargetKey,
  defaultAction = "note",
  growContextId = null,
  seedNote = null,
  seedWaterVolumeMl = null,
  starterDraftId = null,
  starterDraftUpdatedAt = null,
}: Props) {
  const starterDraftIdRef = useRef(starterDraftId);
  const starterDraftUpdatedAtRef = useRef(starterDraftUpdatedAt);
  starterDraftIdRef.current = starterDraftId;
  starterDraftUpdatedAtRef.current = starterDraftUpdatedAt;
  const restoreOpenerFocus = useDialogOpenerRestore(open);
  // VER-543: the consent banner stays answerable while this sheet is open
  // and is the topmost modal layer.
  const [sheetContentNode, setSheetContentNode] = useState<HTMLDivElement | null>(null);
  useKeepAnalyticsConsentBannerReachable(open, sheetContentNode);
  const { user } = useAuth();
  const [initialRecovery] = useState(() => readPendingQuickLogNote(user?.id ?? null));
  const initialNote = initialRecovery.status === "pending" ? initialRecovery.record : null;
  const [initialWateringRecovery] = useState(() => readPendingQuickLogWatering(user?.id ?? null));
  const initialWatering =
    !initialNote && initialWateringRecovery.status === "pending"
      ? initialWateringRecovery.record
      : null;
  const initialWateringForm = initialWatering ? buildWateringRecoveryForm(initialWatering) : null;
  const [initialFeedingRecovery] = useState(() => readPendingQuickLogFeeding(user?.id ?? null));
  const initialFeeding =
    !initialNote && !initialWatering && initialFeedingRecovery.status === "pending"
      ? initialFeedingRecovery.record
      : null;
  const initialFeedingForm = initialFeeding ? buildFeedingRecoveryForm(initialFeeding) : null;
  const initialMediaSubmission = initialNote ?? initialWatering;
  const initialSubmission = initialMediaSubmission ?? initialFeeding;
  const noteLifetimeRef = useRef({ active: true });
  useEffect(() => {
    const lifetime = { active: true };
    noteLifetimeRef.current = lifetime;
    return () => {
      lifetime.active = false;
    };
  }, []);
  const [noteStorageFence, setNoteStorageFence] = useState(false);
  const confirmedNoteRecoveryRef = useRef<PendingQuickLogNote | null>(null);
  const [wateringStorageFence, setWateringStorageFence] = useState(false);
  // The typed Water journal for this owner exists but cannot be read. Only the
  // grower’s "Check Timeline, then clear" action resolves it; nothing replays.
  const [wateringRecoveryUnreadable, setWateringRecoveryUnreadable] = useState(
    () => Boolean(user?.id) && initialWateringRecovery.status === "blocked",
  );
  const confirmedWateringRecoveryRef = useRef<PendingQuickLogWatering | null>(null);
  const [feedingStorageFence, setFeedingStorageFence] = useState(false);
  const confirmedFeedingRecoveryRef = useRef<PendingQuickLogFeeding | null>(null);
  const recoveryStorageFence = noteStorageFence || wateringStorageFence || feedingStorageFence;
  const [restoredMediaPending, setRestoredMediaPending] = useState(
    Boolean(
      initialMediaSubmission &&
      (initialMediaSubmission.attachments.photo || initialMediaSubmission.attachments.video),
    ),
  );
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const videoDiaryInFlightRef = useRef(false);
  const plantsQ = usePlants() as {
    data?: unknown[];
    isLoading?: boolean;
    isError?: boolean;
    refetch?: () => void;
  };
  const tentsQ = useTents() as {
    data?: unknown[];
    isLoading?: boolean;
    isError?: boolean;
    refetch?: () => void;
  };
  const plants = useMemo(
    () => (plantsQ.data as Parameters<typeof buildQuickLogV2TargetOptions>[1]) ?? [],
    [plantsQ.data],
  );
  const activePlantIds = useMemo(() => {
    const ids = new Set<string>();
    for (const plant of plants ?? []) {
      if (plant && typeof plant.id === "string") ids.add(plant.id);
    }
    return ids;
  }, [plants]);
  useEffect(() => {
    if (!plantsQ.data || submissionLockedRef.current) return;
    setForm((prev) => {
      if (!prev.selectedKey?.startsWith("plant:")) return prev;
      if (QuickLogLaunchTarget.retainActivePlant(prev.selectedKey, activePlantIds)) return prev;
      return { ...prev, selectedKey: null };
    });
  }, [plantsQ.data, activePlantIds]);
  const tents = useMemo(
    () => (tentsQ.data as Parameters<typeof buildQuickLogV2TargetOptions>[0]) ?? [],
    [tentsQ.data],
  );
  const queryClient = useQueryClient();
  // Saved diary rows, read while the sheet is open, so a note saved on
  // another device or before a reload still blocks its repeat.
  const diaryEntries = useOptionalDiaryEntries();
  const recentDiaryRef = diaryEntries.rowsRef;
  const sessionNotesRef = useRef<
    Array<{ plantId: string; note: string; eventType: string; savedAt: string }>
  >([]);
  const plainNoteLookupRef = useRef<{
    plantId: string | null;
    settled: boolean;
    queryable: boolean;
    failed: boolean;
    rows: unknown[];
  }>({ plantId: null, settled: false, queryable: false, failed: false, rows: [] });
  const videoAttachmentFailureRef = useRef<string | null>(null);
  const temperatureUnit = useTemperatureUnitPreference();
  const inRouter = useInRouterContext();
  // `useNavigate` throws when called outside a Router. The sheet is
  // always mounted inside the app's Router in production, but some
  // tests mount it bare — fall back to a no-op navigator in that case.
  // Hook order is preserved because `inRouter` is stable across renders.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const { save, saving } = useQuickLogV2Save();

  function navigateToTimeline(href: string, hash: string, path: string) {
    navigateToTimelineAnchor(
      { path, hash, href },
      {
        navigate: navigate ?? null,
        currentPath: typeof window !== "undefined" ? (window.location?.pathname ?? null) : null,
      },
    );
  }

  function showTimelineConfirmation(
    message: string,
    scope: {
      growId: string | null;
      targetType: "plant" | "tent" | null;
      targetId: string | null;
      tentId: string | null;
      plantId?: string | null;
      growEventId?: string | null;
    },
    description: string | null = null,
    keepOpen = false,
  ) {
    const nav = buildQuickLogTimelineNavTarget({
      growId: scope.growId,
      targetType: scope.targetType,
      targetId: scope.targetId,
      tentId: scope.tentId,
      plantId: scope.plantId ?? null,
      growEventId: scope.growEventId ?? null,
    });
    if (!nav) {
      if (description) toast.success(message, { description });
      else toast.success(message);
      if (!keepOpen) onOpenChange(false);
      return;
    }
    const matched = options.find(
      (option) => option.type === scope.targetType && option.id === scope.targetId,
    );
    const targetLabel =
      scope.targetType && scope.targetId
        ? formatQuickLogV2TargetOptionLabel(
            {
              type: scope.targetType,
              id: scope.targetId,
              label: matched?.label ?? (scope.targetType === "tent" ? "Tent" : "Plant"),
              tentId: scope.tentId,
              growId: scope.growId,
            },
            tentNameById,
          )
        : "the selected target";
    toast.success(`${message} · ${targetLabel}`, {
      ...(description ? { description } : {}),
      action: {
        label: QUICK_LOG_TIMELINE_CTA_LABEL,
        onClick: () => navigateToTimeline(nav.href, nav.hash, nav.path),
      },
    });
    if (!keepOpen) onOpenChange(false);
  }

  // Seed from open props on first paint so tent:/plant: defaultTargetKey is
  // not briefly empty — that vacancy previously let sole-plant auto-select
  // rewrite an explicit tent: open target before the open-reset effect ran.
  const [form, setForm] = useState<QuickLogV2FormState>(() =>
    initialNote
      ? restoredNoteForm(initialNote)
      : initialWateringForm
        ? initialWateringForm.form
        : initialFeedingForm
          ? initialFeedingForm.form
          : open
            ? {
                ...EMPTY_QUICKLOG_V2_FORM,
                selectedKey: defaultTargetKey ?? null,
                action: defaultAction,
                note: seededQuickLogV2Note(null, seedNote),
              }
            : EMPTY_QUICKLOG_V2_FORM,
  );
  // Type-to-filter for long Target lists. Reset on close/reopen so a prior
  // query cannot hide options on the next open.
  const [targetFilterQuery, setTargetFilterQuery] = useState("");
  const [readingTimeLocal, setReadingTimeLocal] = useState("");
  // An untouched reading time still means "now at save" (the empty state is
  // kept, so retry locking is unchanged). The field shows the current local
  // time instead of a blank box, and never offers a future time (#2976).
  const readingTimeNowLocal = QuickLogReadingTime.toLocalInputValue(
    Date.now(),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  // Structured soil/light readings for Note saves (grower bug item 14).
  const [structuredInput, setStructuredInput] = useState<StructuredReadingTextInput>(
    EMPTY_STRUCTURED_READING_INPUT,
  );
  // Soil temperature keeps the unit it was first typed in, like the other
  // temperature fields, so a preference change cannot reinterpret its digits.
  const soilTempEntryUnitRef = useRef<TemperatureUnitPreference | null>(null);
  const soilTempEntryUnit = soilTempEntryUnitRef.current ?? temperatureUnit;
  const structuredReadings = useMemo(
    () =>
      buildStructuredReadings({
        ...structuredInput,
        soilTempUnit: soilTempEntryUnit === "fahrenheit" ? "F" : "C",
      }),
    [structuredInput, soilTempEntryUnit],
  );
  // A structured reading alone is content for a Note (both content checks use this).
  const structuredHasContent =
    form.action === "note" && Object.keys(structuredReadings.values).length > 0;
  // One-shot tent-scoped plant auto-select per open (sole plant / recent-in-tent).
  const [tentPlantAutoApplied, setTentPlantAutoApplied] = useState(false);
  const [feedingForm, setFeedingForm] = useState<QuickLogFeedingFormState>(
    initialFeedingForm?.feedingForm ?? EMPTY_QUICKLOG_FEEDING_FORM,
  );
  const [wateringForm, setWateringForm] = useState<QuickLogWateringFormState>(
    initialWateringForm?.wateringForm ?? EMPTY_QUICKLOG_WATERING_FORM,
  );
  const largeWaterSessionRef = useRef<{ inFlight: boolean; confirmedKey: string | null }>({
    inFlight: false,
    confirmedKey: null,
  });
  const [largeWaterConfirmedKey, setLargeWaterConfirmedKey] = useState<string | null>(null);
  const clearLargeWaterConfirmation = () => {
    largeWaterSessionRef.current = { inFlight: false, confirmedKey: null };
    setLargeWaterConfirmedKey(null);
  };
  const [maturityEvidenceForm, setMaturityEvidenceForm] =
    useState<QuickLogMaturityEvidenceFormState>(EMPTY_QUICK_LOG_MATURITY_EVIDENCE_FORM);
  const [feedingSaving, setFeedingSaving] = useState(false);
  const [wateringSaving, setWateringSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(
    initialNote
      ? initialNote.historyCheckReason
        ? quickLogReasonToOperatorMessage(initialNote.historyCheckReason)
        : NOTE_RECOVERY_PENDING
      : initialWatering
        ? initialWatering.historyCheckReason
          ? quickLogReasonToOperatorMessage(initialWatering.historyCheckReason)
          : WATERING_RECOVERY_PENDING
        : initialFeeding
          ? initialFeeding.historyCheckReason
            ? feedingHistoryCheckMessage(initialFeeding.historyCheckReason)
            : FEEDING_RECOVERY_PENDING
          : null,
  );
  const [saveStatus, setSaveStatus] = useState<string>("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoMeta, setVideoMeta] = useState<QuickLogVideoMeta | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [videoChecking, setVideoChecking] = useState(false);
  const [photoChecking, setPhotoChecking] = useState(false);
  const [feedingDefaultsApplied, setFeedingDefaultsApplied] = useState(false);
  // The recipe the one-shot prefill wrote, so a target change can tell an
  // untouched prefill (re-derive for the new plant) from grower edits (keep).
  const appliedFeedingDefaultsRef = useRef<QuickLogFeedingFormState | null>(null);
  const [feedingDefaultsRefetchAfterByPlant, setFeedingDefaultsRefetchAfterByPlant] = useState<
    Record<string, number>
  >({});
  const [wateringVolumeDefaultsApplied, setWateringVolumeDefaultsApplied] = useState(false);
  // The amount copied from a target's last watering, and whose it was, so a
  // target change can tell an untouched copy (clear) from grower edits (keep).
  const [waterPrefill, setWaterPrefill] = useState<QuickLogWaterPrefill | null>(null);
  const [postSave, setPostSave] = useState<QuickLogPostSaveSuccess | null>(null);
  const [visitMode, setVisitMode] = useState<GrowWalkVisitMode>("fast_check");
  // A Watering refused for history review is not retryable; it uses the
  // shared exact-entry lock with its Timeline review and explicit discard.
  const [wateringRetryPending, setWateringRetryPending] = useState(
    Boolean(initialWatering && !initialWatering.historyCheckReason),
  );
  const [failedWaterPhotoUpload, setFailedWaterPhotoUpload] = useState(false);
  const [waterPhotoOmitted, setWaterPhotoOmitted] = useState(false);
  const [exactRetryPending, setExactRetryPending] = useState(
    Boolean(initialNote || initialFeeding || initialWatering?.historyCheckReason),
  );
  const historyCheckRequiredRef = useRef(
    Boolean(
      initialNote?.historyCheckReason ||
      initialFeeding?.historyCheckReason ||
      initialWatering?.historyCheckReason,
    ),
  );
  const [historyCheckRequired, setHistoryCheckRequired] = useState(historyCheckRequiredRef.current);
  const [persistedNote, setPersistedNote] = useState<string | null | undefined>(undefined);
  const [mismatchedReceipt, setMismatchedReceipt] = useState<{
    note: string | null;
    navigation: NonNullable<ReturnType<typeof buildQuickLogTimelineNavTarget>>;
  } | null>(null);
  // Where a target-moved original entry lives now, from the verified readback.
  // Persisted on the pending Note so a reload still links to the right Timeline.
  const [historyReviewScope, setHistoryReviewScope] =
    useState<PendingQuickLogNoteReviewTarget | null>(
      initialNote?.historyReviewTarget ??
        initialWatering?.historyReviewTarget ??
        initialFeeding?.historyReviewTarget ??
        null,
    );
  const retryPending = wateringRetryPending || exactRetryPending;
  const [submissionLocked, setSubmissionLocked] = useState(Boolean(initialSubmission));
  // Note-first: a fresh Note sheet puts the cursor in the note box. Focus
  // happens in the sheet's onOpenAutoFocus (inside the open gesture) so iOS
  // raises the keyboard. If a pending recovery clears while the sheet is
  // already open, the note box is NOT refocused: focus is only decided once,
  // when the sheet opens.
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);
  const handleSheetOpenAutoFocus = (event: Event) => {
    if (
      !shouldFocusQuickLogV2NoteOnOpen({
        open,
        action: form.action,
        recoveryPending: retryPending,
        submissionLocked,
      })
    ) {
      return;
    }
    const note = noteInputRef.current;
    if (!note) return;
    event.preventDefault();
    note.focus();
  };
  // The exact error message of a Note/Water save that was actually attempted
  // and failed. Input checks and recovery/Timeline messages never set it, and
  // any later different error (e.g. an unreadable photo) hides the line.
  const [noteFirstSaveFailedMessage, setNoteFirstSaveFailedMessage] = useState<string | null>(null);
  const [saveAttemptLocked, setSaveAttemptLocked] = useState(false);
  const saveBusy = isQuickLogSaveBusy({
    saving,
    feedingSaving,
    wateringSaving,
    attemptLocked: saveAttemptLocked,
  });
  const noteFirstSaveState = deriveQuickLogV2SaveState({
    saving: saveBusy,
    saved: postSave !== null,
    error: quickLogV2SaveFailedError({
      saveFailed: noteFirstSaveFailedMessage !== null && noteFirstSaveFailedMessage === localError,
      action: form.action,
      error: localError,
    }),
  });
  const noteFirstSaveLabel = quickLogV2SaveStateLabel(noteFirstSaveState, { retryPending });
  // Synchronous in-flight guard. The save-state flags are React
  // state and don't flip until the next paint, so rapid double-clicks
  // can slip a second save through. This ref locks the entry point
  // during the same tick.
  const saveInFlightRef = useRef(false);
  const repeatWateringFormRef = useRef<QuickLogWateringFormState | null>(null);
  const [keyboardOcclusionPx, setKeyboardOcclusionPx] = useState(0);
  const [visualViewportHeight, setVisualViewportHeight] = useState<number | null>(null);
  const submitGuardRef = useRef<QuickLogSubmitGuardState>(createQuickLogSubmitGuardState());
  const observationDraftSuppressedRef = useRef(false);
  // True once this open restored or wrote the stored draft, so emptying the
  // form may forget it. Opening for another target never clears its draft.
  const observationDraftOwnedRef = useRef(false);
  // Set when an open resets the form. The sheet stays mounted across opens, so
  // the draft write effect in that same commit still sees the previous open's
  // form; it must skip that one run or it rewrites (then clears) a draft that
  // belongs to another target.
  const observationDraftResetPendingRef = useRef(false);
  // An open re-baselines the response target. "armed" in the open's own commit
  // (the form is still the previous open's), "ready" in the next, which holds
  // the reset form; retarget checks wait until then.
  const responseBaselineResetRef = useRef<"armed" | "ready" | null>(null);
  const observationUnconfirmedRef = useRef(false);
  const [observationDraftRestored, setObservationDraftRestored] = useState<string | null>(null);
  // Rotates on "Log another" so a fresh save cycle can't reuse the
  // previous saved-summary state. Bumped whenever the grower starts
  // a new logical submission from the same open sheet.
  const idempotencyKeyRef = useRef(1);
  // Server-side idempotency key for quicklog_save_manual. One key per
  // LOGICAL submission: it stays stable across retries (so the RPC
  // dedupes instead of double-writing the diary) and rotates only when
  // a new submission starts ("Log another" / full success).
  const saveIdempotencyKeyRef = useRef<string>(newQuickLogSaveKey());
  // A server/transport failure can be ambiguous: the first call may have
  // committed even if its response never reached the browser. Keep the exact
  // submitted payload immutable across Retry so the reused idempotency key can
  // never confirm a different target, timestamp, or set of measurements.
  const wateringRetrySubmissionRef = useRef<LockedWateringSubmission | null>(
    initialWatering ? restoredWateringSubmission(initialWatering) : null,
  );
  // The public starter revision the locked watering was minted against in
  // this mount. Its retry is still that starter's own watering, so a success
  // may consume exactly this revision. A submission restored from storage or
  // another tab was minted against none and never clears a starter draft.
  const wateringStarterRevisionRef = useRef<{
    id: string | null;
    updatedAt: string | null;
  } | null>(null);
  const manualRetrySubmissionRef = useRef<LockedManualSubmission | null>(
    initialNote ? restoredNoteSubmission(initialNote) : null,
  );
  const feedingRetrySubmissionRef = useRef<LockedFeedingSubmission | null>(
    initialFeeding
      ? {
          recovery: initialFeeding,
          payload: initialFeeding.payload,
          resolved: initialFeeding.resolved,
        }
      : null,
  );
  // Synchronous companion to the presenter state. It closes the same-tick
  // race where a grower taps Save and then changes target/action/media before
  // React has painted the disabled controls.
  const submissionLockedRef = useRef(Boolean(initialSubmission));
  // Set only when a server/transport result is ambiguous. Local validation or
  // upload failures release the draft; an uncertain RPC keeps it immutable so
  // Retry can only confirm the original logical record.
  const keepSubmissionLockedRef = useRef(Boolean(initialSubmission));
  // Async video metadata probes must finish before a save can capture media.
  // The generation token prevents an old close/reopen or target/action draft
  // from installing a stale file when its probe resolves late.
  const videoValidationGenerationRef = useRef(0);
  const videoValidationInFlightRef = useRef(false);
  const photoValidationGenerationRef = useRef(0);
  const photoValidationInFlightRef = useRef(false);
  // Dedicated synchronous guard for the photo-diary insert path so
  // rapid re-taps during photo capture/upload cannot enqueue a second
  // insert before the first resolves. Reset in try/finally.
  const photoDiaryInFlightRef = useRef(false);
  const pendingAttachmentRef = useRef<{
    entryId: string;
    growId: string;
    tentId: string | null;
    plantId: string | null;
    photoPath: string;
    noteRaw: string;
    action: QuickLogV2Action;
  } | null>(null);
  const [attachmentRetryPending, setAttachmentRetryPending] = useState(false);
  // Pattern-A draft-input race guards (temperature unit reactivity): each
  // pins the ACTIVE temperatureUnit at the moment its paired raw draft
  // transitions from empty to non-empty, so a live preference flip (e.g.
  // from another tab) between typing and Save can never silently
  // reinterpret already-typed digits under the new unit. Cleared back to
  // null whenever the draft returns to empty, so a fresh field always
  // tracks the live preference again. One ref per independently-editable
  // temperature draft — the manual sensor-snapshot Temp field and the
  // Water/Feed water-temperature fields can each be pinned at different
  // times, or not at all.
  const manualTempEntryUnitRef = useRef<TemperatureUnitPreference | null>(
    initialSubmission ? "celsius" : null,
  );
  const wateringTempEntryUnitRef = useRef<TemperatureUnitPreference | null>(
    initialWatering ? "celsius" : null,
  );
  const feedingTempEntryUnitRef = useRef<TemperatureUnitPreference | null>(
    initialFeeding ? "celsius" : null,
  );

  // Visible grow roster gates Target Select: dangling grow_id rows (UUID
  // present but grow not in useGrows()) must not appear — live FAIL tip
  // 87b3b322 offered Tent · Flower with Grow "No grow linked".
  const { grows, archivedGrows } = useGrows();
  const visibleGrowIds = useMemo(() => {
    const ids = new Set<string>();
    for (const g of grows ?? []) {
      if (typeof g?.id === "string" && g.id.trim().length > 0) ids.add(g.id.trim());
    }
    return ids;
  }, [grows]);
  const archivedGrowIds = useMemo(() => {
    const ids = new Set<string>();
    for (const g of archivedGrows ?? []) {
      if (typeof g?.id === "string" && g.id.trim().length > 0) ids.add(g.id.trim());
    }
    return ids;
  }, [archivedGrows]);
  const baseOptions = useMemo(
    () => buildQuickLogV2TargetOptions(tents, plants, visibleGrowIds, archivedGrowIds),
    [tents, plants, visibleGrowIds, archivedGrowIds],
  );

  // Tent context from open intent / selected tent key (route registration
  // already arrives as defaultTargetKey `tent:<id>`).
  const tentContextId = useMemo(() => {
    return (
      resolveQuickLogV2TentContextId(defaultTargetKey) ??
      resolveQuickLogV2TentContextId(form.selectedKey)
    );
  }, [defaultTargetKey, form.selectedKey]);
  const registeredTentId = useRegisteredTentQuickLogTentId();
  const openTentId = tentContextId ?? resolveSelectableTentId(registeredTentId, baseOptions);

  const tentScopedPartitions = useMemo(
    () => partitionQuickLogV2TargetOptionsForTent(baseOptions, tentContextId),
    [baseOptions, tentContextId],
  );

  const options = tentScopedPartitions.ordered;
  const tentNameById = useMemo(() => {
    const names = new Map<string, string>();
    for (const option of baseOptions) {
      if (option.type === "tent" && option.label) names.set(option.id, option.label);
    }
    return names;
  }, [baseOptions]);

  const filteredTargetOptions = useMemo(
    () => filterQuickLogV2TargetOptions(options, targetFilterQuery),
    [options, targetFilterQuery],
  );

  const filteredInTentPlants = useMemo(() => {
    if (!tentContextId) return [] as QuickLogV2TargetOption[];
    return filterQuickLogV2TargetOptions(tentScopedPartitions.inTentPlants, targetFilterQuery);
  }, [tentContextId, tentScopedPartitions.inTentPlants, targetFilterQuery]);

  const filteredOtherTargets = useMemo(() => {
    if (!tentContextId) return filteredTargetOptions;
    return filterQuickLogV2TargetOptions(tentScopedPartitions.other, targetFilterQuery);
  }, [tentContextId, tentScopedPartitions.other, targetFilterQuery, filteredTargetOptions]);

  // Grow context from the route (for example /timeline?growId=…) only groups
  // that grow's targets first when no tent context applies. It never selects.
  const growScopedPartitions = useMemo(
    () => partitionQuickLogV2TargetOptionsForGrow(tentContextId ? [] : options, growContextId),
    [options, tentContextId, growContextId],
  );
  const filteredInGrowTargets = useMemo(
    () => filterQuickLogV2TargetOptions(growScopedPartitions.inGrow, targetFilterQuery),
    [growScopedPartitions.inGrow, targetFilterQuery],
  );
  const filteredOtherGrowTargets = useMemo(
    () => filterQuickLogV2TargetOptions(growScopedPartitions.other, targetFilterQuery),
    [growScopedPartitions.other, targetFilterQuery],
  );

  const showTargetFilter = options.length > QUICK_LOG_V2_TARGET_FILTER_THRESHOLD;

  const resolvedTarget = useMemo(
    () => resolveQuickLogV2Target(options, form.selectedKey),
    [options, form.selectedKey],
  );
  const plainNoteLookupPlantId =
    resolvedTarget.ok && typeof resolvedTarget.plantId === "string" ? resolvedTarget.plantId : null;
  useEffect(() => {
    if (!open || !plainNoteLookupPlantId) {
      plainNoteLookupRef.current = {
        plantId: null,
        settled: false,
        queryable: false,
        failed: false,
        rows: [],
      };
      return;
    }
    let cancelled = false;
    plainNoteLookupRef.current = {
      plantId: plainNoteLookupPlantId,
      settled: false,
      queryable: false,
      failed: false,
      rows: [],
    };
    void QuickLogPlainNoteHistoryLookup.lookupRecentSamePlant({
      plantId: plainNoteLookupPlantId,
      now: new Date(),
    }).then((lookup) => {
      if (cancelled) return;
      plainNoteLookupRef.current = {
        plantId: plainNoteLookupPlantId,
        settled: true,
        queryable: lookup.queryable,
        failed: lookup.failed,
        rows: lookup.rows,
      };
    });
    return () => {
      cancelled = true;
    };
  }, [open, plainNoteLookupPlantId]);
  // A remembered plant is an offer on a genuinely global/null-target open,
  // never an implicit default. Pair the record with the account key that
  // produced it so an account switch fails closed during the effect boundary.
  const launcherNamesTarget =
    typeof defaultTargetKey === "string" && defaultTargetKey.trim().length > 0;
  const recentTargetStorageKey = buildRecentTargetStorageKey(user?.id ?? null);
  const [recentTargetSnapshot, setRecentTargetSnapshot] = useState(() => ({
    storageKey: recentTargetStorageKey,
    record: open && !launcherNamesTarget ? loadRecentTargetRecord(user?.id ?? null) : null,
  }));
  const [recentSuggestionDismissed, setRecentSuggestionDismissed] = useState(false);
  // Advanced at eligibility boundaries. This is not a polling clock and
  // cannot select, save, or mutate storage.
  const [recentSuggestionClockMs, setRecentSuggestionClockMs] = useState(() => Date.now());
  const recentTargetRecord =
    open && !launcherNamesTarget && recentTargetSnapshot.storageKey === recentTargetStorageKey
      ? recentTargetSnapshot.record
      : null;

  useEffect(() => {
    if (!open || launcherNamesTarget || !recentTargetStorageKey) {
      setRecentTargetSnapshot({ storageKey: recentTargetStorageKey, record: null });
      return;
    }

    setRecentTargetSnapshot({
      storageKey: recentTargetStorageKey,
      record: loadRecentTargetRecord(user?.id ?? null),
    });

    // Storage events arrive in other documents. Re-read the current value
    // instead of trusting event.newValue, because an older event can arrive
    // after storage already contains a newer target.
    const handleRecentTargetStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== recentTargetStorageKey) return;
      setRecentTargetSnapshot({
        storageKey: recentTargetStorageKey,
        record: loadRecentTargetRecord(user?.id ?? null),
      });
    };
    window.addEventListener("storage", handleRecentTargetStorage);
    return () => window.removeEventListener("storage", handleRecentTargetStorage);
  }, [open, launcherNamesTarget, recentTargetStorageKey, user?.id]);

  // Dismissal belongs to one account/session. A fresh open or account starts
  // with an empty target and may render that account's independently scoped
  // offer again; neither transition applies it.
  useEffect(() => {
    if (open) setRecentSuggestionDismissed(false);
  }, [open, recentTargetStorageKey]);

  const recentTargetSuggestion = useMemo(
    () =>
      resolveRecentTargetSuggestion({
        record: recentTargetRecord,
        now: Math.max(Date.now(), recentSuggestionClockMs),
        visiblePlants: plants,
        visibleGrows: grows,
        visibleTents: tents,
      }),
    [recentTargetRecord, plants, grows, tents, recentSuggestionClockMs],
  );

  useEffect(() => {
    if (!open || !recentTargetRecord) return;
    const wakeDelayMs = getRecentTargetSuggestionWakeDelayMs(
      recentTargetRecord,
      Math.max(Date.now(), recentSuggestionClockMs),
    );
    if (wakeDelayMs === null) return;

    // Future records use safe checkpoints until savedAt. That boundary tick
    // re-runs this effect and arms the later strict-expiry wake. Close/record
    // changes clear the active timer.
    const boundaryTimer = window.setTimeout(
      () => setRecentSuggestionClockMs(Date.now()),
      wakeDelayMs,
    );
    return () => window.clearTimeout(boundaryTimer);
  }, [open, recentTargetRecord, recentSuggestionClockMs]);
  const targetPanel = useMemo(
    () =>
      buildQuickLogTargetPanel({
        resolved: resolvedTarget,
        plants: plants as Parameters<typeof buildQuickLogTargetPanel>[0]["plants"],
        tents: tents as Parameters<typeof buildQuickLogTargetPanel>[0]["tents"],
        grows,
      }),
    [resolvedTarget, plants, tents, grows],
  );
  const targetStage =
    resolvedTarget.ok && resolvedTarget.targetType === "plant"
      ? ((plants as Array<{ id?: string; stage?: string | null }>).find(
          (plant) => plant.id === resolvedTarget.plantId,
        )?.stage ?? null)
      : resolvedTarget.ok && resolvedTarget.targetType === "tent"
        ? ((tents as Array<{ id?: string; stage?: string | null }>).find(
            (tent) => tent.id === resolvedTarget.tentId,
          )?.stage ?? null)
        : null;
  const wateringContext = useMemo(
    () =>
      buildQuickLogWateringContext({
        resolved: resolvedTarget,
        plants: plants as Parameters<typeof buildQuickLogWateringContext>[0]["plants"],
        tents: tents as Parameters<typeof buildQuickLogWateringContext>[0]["tents"],
        grows: grows as Parameters<typeof buildQuickLogWateringContext>[0]["grows"],
      }),
    [resolvedTarget, plants, tents, grows],
  );
  const resolvedContext = resolvedTarget.ok
    ? {
        plantId: resolvedTarget.plantId ?? null,
        tentId: resolvedTarget.tentId ?? null,
        growId: resolvedTarget.growId ?? null,
      }
    : { plantId: null, tentId: null, growId: null };
  // Latest tent reading for the automatic sensor attach on a new Note save.
  // Read only while the sheet is open so a closed sheet holds no Realtime
  // channel. The save path decides what may be attached; this only reads.
  const tentSensorState = useLatestTentSensorSnapshot(open ? resolvedContext.tentId : null);

  const feedingDefaultsSaveCutoffQ = useQuery({
    queryKey: feedingDefaultsSaveCutoffQueryKey(resolvedContext.plantId ?? ""),
    enabled: false,
    staleTime: Infinity,
    queryFn: () => 0,
  });
  const recordedFeedingDefaultsSaveCutoff =
    typeof feedingDefaultsSaveCutoffQ.data === "number" ? feedingDefaultsSaveCutoffQ.data : 0;

  const recentFeedingsQ = useRecentFeedingsForDefaults({
    plantId: resolvedContext.plantId,
  }) as {
    data?: unknown[];
    isFetching?: boolean;
    isPending?: boolean;
    isError?: boolean;
    dataUpdatedAt?: number;
  };
  const feedingDefaults = useMemo(
    () =>
      buildFeedingDefaults({
        rawEntries: recentFeedingsQ.data ?? [],
        plantId: resolvedContext.plantId,
      }),
    [recentFeedingsQ.data, resolvedContext.plantId],
  );

  // #2172 / VER-195: a target change must not carry plant A's prefilled recipe
  // into plant B. An untouched prefill is cleared so B's own defaults (or none)
  // apply; a recipe the grower edited is theirs and stays.
  const feedingDefaultsPlantRef = useRef(resolvedContext.plantId);
  // After a retarget reset only the recipe must be pristine for B's defaults.
  const feedingRecipeRetargetedRef = useRef(false);
  useEffect(() => {
    if (feedingDefaultsPlantRef.current === resolvedContext.plantId) return;
    feedingDefaultsPlantRef.current = resolvedContext.plantId;
    const applied = appliedFeedingDefaultsRef.current;
    if (!feedingDefaultsApplied || !applied) return;
    if (!feedingRecipeMatches(feedingForm, applied)) return;
    appliedFeedingDefaultsRef.current = null;
    feedingRecipeRetargetedRef.current = true;
    setFeedingForm((previous) => ({
      ...previous,
      lineId: EMPTY_QUICKLOG_FEEDING_FORM.lineId,
      products: EMPTY_QUICKLOG_FEEDING_FORM.products.map((row) => ({ ...row })),
    }));
    setFeedingDefaultsApplied(false);
  }, [resolvedContext.plantId, feedingDefaultsApplied, feedingForm]);

  const repeatTargetType =
    resolvedTarget.ok &&
    (resolvedTarget.targetType === "plant" || resolvedTarget.targetType === "tent")
      ? resolvedTarget.targetType
      : null;
  const repeatTargetId =
    repeatTargetType === "plant"
      ? (resolvedTarget.ok ? (resolvedTarget.plantId ?? null) : null)
      : repeatTargetType === "tent"
        ? (resolvedTarget.ok ? (resolvedTarget.tentId ?? null) : null)
        : null;
  const recentWateringsQ = useRecentWateringsForVolumeDefaults({
    plantId: resolvedContext.plantId,
  }) as { data?: unknown[] };
  const tentWateringsQ = useRecentWholeTentWaterings(
    repeatTargetType === "tent" ? repeatTargetId : null,
  );
  const repeatRows =
    repeatTargetType === "tent" ? (tentWateringsQ.data ?? []) : (recentWateringsQ.data ?? []);
  const repeatLastWatering = useMemo(
    () =>
      QuickLogRepeatLastWateringRules.offer({
        rawEntries: repeatRows,
        targetType: repeatTargetType,
        targetId: repeatTargetId,
      }),
    [repeatRows, repeatTargetType, repeatTargetId],
  );
  const wateringVolumeDefaults = useMemo(
    () =>
      buildWateringVolumeDefaults({
        rawEntries: recentWateringsQ.data ?? [],
        plantId: resolvedContext.plantId,
      }),
    [recentWateringsQ.data, resolvedContext.plantId],
  );

  // A target change must not carry one target's last amount into another. The
  // untouched copy is cleared so the new target's own prefill (or none)
  // applies; an amount the grower changed is theirs and stays. Runs for every
  // way the target can change, and never while a submission is frozen.
  useEffect(() => {
    if (submissionLockedRef.current) return;
    const decision = decideQuickLogWaterPrefillForTarget({
      prefill: waterPrefill,
      targetKey: form.selectedKey,
      form: wateringForm,
    });
    if (decision === "none") return;
    setWaterPrefill(null);
    if (decision === "keep") return;
    setWateringForm(clearQuickLogWaterAmount);
    largeWaterSessionRef.current = { inFlight: false, confirmedKey: null };
    setLargeWaterConfirmedKey(null);
    setWateringVolumeDefaultsApplied(false);
  }, [form.selectedKey, waterPrefill, wateringForm, submissionLocked]);

  const isLoadingContext = Boolean(plantsQ.isLoading || tentsQ.isLoading);
  const hasFetchError = Boolean(plantsQ.isError || tentsQ.isError);
  const hasNoTargets = !isLoadingContext && !hasFetchError && options.length === 0;
  const contextBlocked = isLoadingContext || hasFetchError || hasNoTargets;
  const showRecentTargetSuggestion =
    !launcherNamesTarget &&
    !contextBlocked &&
    !recentSuggestionDismissed &&
    !form.selectedKey &&
    recentTargetSuggestion !== null;

  const selectedTargetMissing = !contextBlocked && !form.selectedKey;
  const selectedTargetStale = isStaleQuickLogV2TargetSelection(resolvedTarget);
  const noteLength = form.note.length;
  const archivedGrowActionBlock = quickLogArchivedGrowActionBlock({
    growId: resolvedTarget.ok ? resolvedTarget.growId : null,
    action: form.action,
    archivedGrowIds,
  });
  const volumeMissing = form.action === "water" && wateringForm.volumeMl.trim() === "";
  const manualEntryUnit = manualTempEntryUnitRef.current ?? temperatureUnit;
  const waterEntryUnit = wateringTempEntryUnitRef.current ?? temperatureUnit;
  const waterSaveGate = useMemo(
    () =>
      form.action === "water"
        ? assessQuickLogWaterSaveGate({
            form: {
              ...wateringForm,
              waterTempC: typedTempToCelsiusInput(wateringForm.waterTempC, waterEntryUnit),
            },
            temperatureC: typedTempToCelsiusInput(form.temperatureC, manualEntryUnit),
            humidityPct: form.humidityPct,
            vpdKpa: form.vpdKpa,
            temperatureUnit: manualEntryUnit,
          })
        : null,
    [
      form.action,
      form.temperatureC,
      form.humidityPct,
      form.vpdKpa,
      manualEntryUnit,
      waterEntryUnit,
      wateringForm,
    ],
  );
  // Every other snapshot-bearing action (Feed has no snapshot fields) gets the
  // same render-time band check; Save still goes through the one payload
  // builder and quicklog_save_manual, which stay authoritative.
  const snapshotGate = useMemo(
    () =>
      form.action !== "water" && form.action !== "feed"
        ? assessQuickLogSensorSnapshotGate({
            temperatureInput: form.temperatureC,
            humidityInput: form.humidityPct,
            vpdInput: form.vpdKpa,
            temperatureUnit: manualEntryUnit,
          })
        : null,
    [form.action, form.temperatureC, form.humidityPct, form.vpdKpa, manualEntryUnit],
  );
  const sensorFieldErrors = waterSaveGate?.fields ?? snapshotGate?.fields ?? {};
  const wateringWaterTemperatureGate =
    form.action === "water"
      ? assessQuickLogWaterTemperatureInput({
          waterTemperatureInput: wateringForm.waterTempC,
          temperatureUnit: waterEntryUnit,
        })
      : null;
  const feedingEntryUnit = feedingTempEntryUnitRef.current ?? temperatureUnit;
  const feedingWaterTemperatureGate =
    form.action === "feed"
      ? assessQuickLogWaterTemperatureInput({
          waterTemperatureInput: feedingForm.waterTempC,
          temperatureUnit: feedingEntryUnit,
        })
      : null;
  const waterTemperatureMessage = retryPending
    ? null
    : (wateringWaterTemperatureGate?.message ?? null);
  const feedWaterTemperatureMessage = retryPending
    ? null
    : (feedingWaterTemperatureGate?.message ?? null);
  // Structured soil/light readings (item 14): a non-number blocks Save while typed.
  const structuredFieldMessage =
    form.action === "note" && structuredReadings.errors.length > 0
      ? STRUCTURED_READING_COPY.fixBeforeSave
      : null;
  const waterFieldMessage = retryPending
    ? null
    : (waterSaveGate?.footerMessage ??
      waterTemperatureMessage ??
      snapshotGate?.footerMessage ??
      structuredFieldMessage ??
      null);
  // #2159: a negative feeding EC is named under its field and blocks Save
  // while typed, not only when the save is attempted.
  const feedingEcGate =
    form.action === "feed" && !retryPending ? assessFeedingEcFields(feedingForm) : null;
  const feedingFieldMessage = feedingEcGate?.footerMessage ?? feedWaterTemperatureMessage;
  const largeWaterAssessment =
    form.action === "water" && !retryPending
      ? assessLargeWaterAmount({
          amount: wateringForm.volumeMl,
          unit: "ml",
          confirmedKey: largeWaterConfirmedKey,
        })
      : null;
  const criticalContentMissing = isQuickLogV2CriticalContentMissing({
    action: form.action,
    note: form.note,
    temperatureC: form.temperatureC,
    humidityPct: form.humidityPct,
    vpdKpa: form.vpdKpa,
    hasPhoto: photoFile !== null,
    hasVideo: videoFile !== null,
    hasMaturityEvidence: hasQuickLogMaturityEvidence(maturityEvidenceForm) || structuredHasContent,
  });
  const showMaturityEvidence =
    form.action !== "feed" && resolvedTarget.ok && resolvedTarget.targetType === "plant";
  // Better/Same/Worse records the PLANT's response, so it is offered only
  // when the resolved target is a plant. Tent-scoped logs keep today's shape.
  const showResponseCheck =
    form.action !== "feed" && resolvedTarget.ok && resolvedTarget.targetType === "plant";
  const selectedResponseStatus = readResponseCheckStatus(form.note);
  /** The status a CHIP last wrote, or null. Provenance for the cleanup below. */
  const chipAuthoredStatusRef = useRef<ResponseCheckStatus | null>(null);
  // `maxLength` constrains TYPING only — it does not bound a programmatic
  // setState. Prepending the response line to an already-long note could push
  // the note past NOTE_LIMIT, and the watering write rejects >500, after which
  // the sheet locks the retry record and the grower loses the draft. So the
  // chip is refused BEFORE it mutates state rather than failing at save.
  //
  // PER STATUS, not across all of them: the three lines are different lengths
  // ("Better." 7, "Same." 5, "Worse." 6), so near the limit one status can
  // overflow while the others still fit. An aggregate `some(...)` disabled
  // every chip as soon as the longest one failed, taking two valid choices
  // away from the grower.
  const responseCheckOverflowByStatus = new Map<ResponseCheckStatus, boolean>(
    RESPONSE_CHECK_STATUSES.map((status) => [
      status,
      applyResponseCheck(form.note, status).length > NOTE_LIMIT,
    ]),
  );
  const everyResponseCheckOverflows = RESPONSE_CHECK_STATUSES.every((status) =>
    responseCheckOverflowByStatus.get(status),
  );
  const historyReviewResolved =
    manualRetrySubmissionRef.current?.resolved ??
    feedingRetrySubmissionRef.current?.resolved ??
    wateringRetrySubmissionRef.current?.resolved ??
    resolvedTarget;
  const historyReviewNavigation = !historyCheckRequired
    ? null
    : historyReviewScope
      ? buildQuickLogTimelineNavTarget(historyReviewScope)
      : historyReviewResolved.ok
        ? buildQuickLogTimelineNavTarget({
            growId: historyReviewResolved.growId ?? null,
            targetType: historyReviewResolved.targetType ?? null,
            targetId: historyReviewResolved.targetId ?? null,
            tentId: historyReviewResolved.tentId ?? null,
          })
        : null;
  const saveHelper = historyCheckRequired
    ? QUICK_LOG_HISTORY_REVIEW_HELPER
    : wateringRetryPending
      ? "Retry checks the original watering record. Closing or reloading keeps it available in this tab; confirm it before logging another."
      : getSaveHelperMessage({
          contextBlocked,
          isLoadingContext,
          hasFetchError,
          hasNoTargets,
          selectedTargetMissing,
          volumeMissing,
          waterFieldMessage,
          feedingFieldMessage,
          largeWaterMessage: largeWaterAssessment?.needsConfirmation
            ? largeWaterAssessment.message
            : null,
          criticalContentMissing,
          saving: saving || feedingSaving || wateringSaving,
        });

  function resetPhotoSelection() {
    photoValidationGenerationRef.current += 1;
    photoValidationInFlightRef.current = false;
    setPhotoChecking(false);
    setPhotoFile(null);
    setPhotoPreview(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (libraryInputRef.current) libraryInputRef.current.value = "";
  }

  function resetVideoSelection() {
    videoValidationGenerationRef.current += 1;
    videoValidationInFlightRef.current = false;
    setVideoChecking(false);
    setVideoFile(null);
    setVideoMeta(null);
    if (videoPreview) {
      try {
        URL.revokeObjectURL(videoPreview);
      } catch {
        /* noop */
      }
    }
    setVideoPreview(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
  }

  useEffect(() => {
    // A parent target/action update must not replace an unresolved logical
    // submission or discard its key. Resolve it before starting another draft.
    if (
      recoveryStorageFence ||
      wateringRetrySubmissionRef.current ||
      manualRetrySubmissionRef.current ||
      feedingRetrySubmissionRef.current ||
      (saveInFlightRef.current && submissionLockedRef.current)
    )
      return;
    // Closing or reopening invalidates any metadata probe still resolving for
    // the previous draft. A stale completion can never repopulate the sheet.
    resetVideoSelection();
    if (open) {
      setRestoredMediaPending(false);
      setVisitMode("fast_check");
      const storedDraft = observationDraftSuppressedRef.current
        ? null
        : readBrowserSessionFormDraft(
            user?.id ?? "",
            QUICK_LOG_OBSERVATION_DRAFT_FORM_ID,
            parseQuickLogObservationDraft,
          );
      // A draft returns for its own target, or as text only when the sheet has
      // none; never into another plant's target.
      const restorable = restorableQuickLogObservationDraft(storedDraft, defaultTargetKey);
      const restoredDraft = restorable ? restorable.form : null;
      setObservationDraftRestored(
        restorable ? quickLogObservationDraftRestoredCopy(restorable) : null,
      );
      observationDraftOwnedRef.current = Boolean(restorable);
      observationDraftResetPendingRef.current = true;
      // A new open starts the response-target baseline over, so restoring a
      // draft is never read as a retarget from whatever the sheet showed last.
      responseBaselineResetRef.current = "armed";
      setForm({
        ...(restoredDraft ?? EMPTY_QUICKLOG_V2_FORM),
        selectedKey: restoredDraft?.selectedKey ?? defaultTargetKey ?? null,
        action: restoredDraft?.action ?? defaultAction,
        note: seededQuickLogV2Note(restoredDraft?.note, seedNote),
      });
      manualTempEntryUnitRef.current = null;
      // A new draft has no chip-authored marker, so the provenance record must
      // not survive from the previous one. A stale status would let the
      // cleanup strip prose this draft's grower typed.
      chipAuthoredStatusRef.current = null;
      // A restored draft keeps the unit its temperature was typed in and the
      // chip that owns its response line, so neither can be relabelled.
      if (restorable) {
        manualTempEntryUnitRef.current = restorable.tempEntryUnit;
        chipAuthoredStatusRef.current = restorable.chipStatus;
      }
      // A draft saved while Feed was active carries its words in form.note, but
      // Feed shows and submits feedingForm.note; hand them over as switching does.
      // The Feed recipe and readings, and the Water details, come back too.
      setFeedingForm(
        restoredDraft?.action === "feed"
          ? { ...(restorable?.feeding ?? EMPTY_QUICKLOG_FEEDING_FORM), note: restoredDraft.note }
          : EMPTY_QUICKLOG_FEEDING_FORM,
      );
      feedingTempEntryUnitRef.current = restorable?.feedingTempEntryUnit ?? null;
      // A restored recipe that was a prefill stays a prefill, so a target
      // change still clears it for the new plant.
      const restoredPrefill =
        restoredDraft?.action === "feed" ? restorable?.feedingPrefilledRecipe : undefined;
      appliedFeedingDefaultsRef.current = restoredPrefill
        ? { ...EMPTY_QUICKLOG_FEEDING_FORM, ...restoredPrefill }
        : null;
      const restoredWatering = restorable?.watering ?? EMPTY_QUICKLOG_WATERING_FORM;
      const seededVolume =
        !restorable &&
        defaultAction === "water" &&
        typeof seedWaterVolumeMl === "number" &&
        Number.isFinite(seedWaterVolumeMl) &&
        seedWaterVolumeMl > 0
          ? String(seedWaterVolumeMl)
          : restoredWatering.volumeMl;
      setWateringForm({ ...restoredWatering, volumeMl: seededVolume });
      wateringTempEntryUnitRef.current = restorable?.wateringTempEntryUnit ?? null;
      clearLargeWaterConfirmation();
      setMaturityEvidenceForm(EMPTY_QUICK_LOG_MATURITY_EVIDENCE_FORM);
      setFeedingDefaultsApplied(Boolean(restoredPrefill));
      // Same for a restored water amount that was filled in, not typed.
      const restoredWaterPrefill = restorable?.wateringPrefill
        ? markQuickLogWaterPrefill(restorable.form.selectedKey, restorable.wateringPrefill)
        : null;
      setWaterPrefill(restoredWaterPrefill);
      setWateringVolumeDefaultsApplied(Boolean(restoredWaterPrefill));
      setLocalError(restorable?.saveFailed ? QUICK_LOG_OBSERVATION_SAVE_ERROR : null);
      setNoteFirstSaveFailedMessage(
        restorable?.saveFailed ? QUICK_LOG_OBSERVATION_SAVE_ERROR : null,
      );
      setSaveStatus("");
      setPostSave(null);
      setWateringRetryPending(false);
      setFailedWaterPhotoUpload(false);
      setWaterPhotoOmitted(false);
      setExactRetryPending(false);
      pendingAttachmentRef.current = null;
      setAttachmentRetryPending(false);
      setHistoryCheckRequired(false);
      setPersistedNote(undefined);
      setMismatchedReceipt(null);
      manualRetrySubmissionRef.current = null;
      feedingRetrySubmissionRef.current = null;
      setSubmissionLocked(false);
      wateringRetrySubmissionRef.current = null;
      submissionLockedRef.current = false;
      keepSubmissionLockedRef.current = false;
      // A save already in flight keeps its key. Clearing the lock here let a
      // second tap, about a minute later, mint a new key and write a duplicate.
      if (!saveInFlightRef.current) {
        idempotencyKeyRef.current = 1;
        saveIdempotencyKeyRef.current = newQuickLogSaveKey();
        observationUnconfirmedRef.current = Boolean(restorable?.saveFailed);
        if (restorable?.saveFailed && restorable.idempotencyKey) {
          saveIdempotencyKeyRef.current = restorable.idempotencyKey;
        }
      }
      setRecentSuggestionDismissed(false);
      setTargetFilterQuery("");
      setReadingTimeLocal("");
      // A restored draft brings back its structured readings and soil unit.
      setStructuredInput(restorable?.structured ?? EMPTY_STRUCTURED_READING_INPUT);
      soilTempEntryUnitRef.current = restorable?.soilTempEntryUnit ?? null;
      setTentPlantAutoApplied(false);
      resetPhotoSelection();
    } else {
      pendingAttachmentRef.current = null;
      setAttachmentRetryPending(false);
      setTargetFilterQuery("");
      setTentPlantAutoApplied(false);
    }
  }, [open, defaultTargetKey, defaultAction, seedNote, seedWaterVolumeMl, user?.id]);

  // The draft reset above returns early while a recovery fence is set, so a
  // close in that state would otherwise keep the prior photo retry.
  useEffect(() => {
    if (open) return;
    pendingAttachmentRef.current = null;
    setAttachmentRetryPending(false);
    videoAttachmentFailureRef.current = null;
  }, [open]);

  useEffect(() => {
    if (!user?.id) return;
    if (observationDraftResetPendingRef.current) {
      observationDraftResetPendingRef.current = false;
      return;
    }
    // Feed shows and submits feedingForm.note, so while Feed is active that is
    // the note the grower sees; persist it, not the hidden form.note.
    const draftForm = form.action === "feed" ? { ...form, note: feedingForm.note } : form;
    // Water and Feed details the grower entered. A prefilled last-used volume
    // or recipe on its own is not an entry and never creates a draft.
    const draftDetails = {
      watering:
        form.action === "water"
          ? quickLogWateringDraftFields(
              wateringForm,
              wateringVolumeDefaultsApplied ? (waterPrefill?.volumeMl ?? null) : null,
            )
          : null,
      feeding:
        form.action === "feed"
          ? quickLogFeedingDraftFields(
              feedingForm,
              feedingDefaultsApplied ? appliedFeedingDefaultsRef.current : null,
            )
          : null,
    };
    if (observationDraftSuppressedRef.current) {
      if (open && isQuickLogObservationDraftEmpty(draftForm, structuredInput, draftDetails)) {
        observationDraftSuppressedRef.current = false;
      }
      return;
    }
    if (!open || postSave) return;
    if (isQuickLogObservationDraftEmpty(draftForm, structuredInput, draftDetails)) {
      if (observationDraftOwnedRef.current) {
        clearBrowserSessionFormDraft(user.id, QUICK_LOG_OBSERVATION_DRAFT_FORM_ID);
        observationDraftOwnedRef.current = false;
      }
      return;
    }
    // Details alone do not take the slot from another target's unsaved entry.
    if (
      !observationDraftOwnedRef.current &&
      isQuickLogObservationDraftEmpty(draftForm, structuredInput) &&
      quickLogDraftSlotHeldByOtherTarget(
        readBrowserSessionFormDraft(
          user.id,
          QUICK_LOG_OBSERVATION_DRAFT_FORM_ID,
          parseQuickLogObservationDraft,
        ),
        draftForm.selectedKey,
      )
    )
      return;
    observationDraftOwnedRef.current = true;
    writeBrowserSessionFormDraft(user.id, QUICK_LOG_OBSERVATION_DRAFT_FORM_ID, {
      form: draftForm,
      saveFailed: observationUnconfirmedRef.current,
      idempotencyKey: observationUnconfirmedRef.current ? saveIdempotencyKeyRef.current : null,
      tempEntryUnit: manualTempEntryUnitRef.current,
      chipStatus: chipAuthoredStatusRef.current,
      structured: structuredInput,
      soilTempEntryUnit: soilTempEntryUnitRef.current,
      ...(draftDetails.watering
        ? {
            watering: draftDetails.watering,
            wateringTempEntryUnit: wateringTempEntryUnitRef.current,
          }
        : {}),
      ...(draftDetails.watering &&
      waterPrefill?.targetKey === form.selectedKey &&
      isQuickLogWaterPrefillUntouched(wateringForm, waterPrefill)
        ? {
            wateringPrefill: {
              volumeMl: waterPrefill.volumeMl,
              volumeEntryText: waterPrefill.volumeEntryText,
            },
          }
        : {}),
      ...(draftDetails.feeding
        ? { feeding: draftDetails.feeding, feedingTempEntryUnit: feedingTempEntryUnitRef.current }
        : {}),
      ...(draftDetails.feeding && feedingDefaultsApplied && appliedFeedingDefaultsRef.current
        ? {
            feedingPrefilledRecipe: {
              lineId: appliedFeedingDefaultsRef.current.lineId,
              products: appliedFeedingDefaultsRef.current.products,
            },
          }
        : {}),
    });
    // localError is a trigger, not an input: when only the error flips, this
    // re-persists the ref-held saveFailed flag even though the form is unchanged.
  }, [
    user?.id,
    open,
    form,
    feedingForm,
    wateringForm,
    feedingDefaultsApplied,
    wateringVolumeDefaultsApplied,
    waterPrefill,
    postSave,
    localError,
    structuredInput,
  ]);

  // Tent-scoped pick: recent plant in the tent, else the sole plant, else the
  // selected tent. Only when selectedKey is still empty — never rewrite an
  // explicit tent:<id> or plant: target. One-shot per open.
  useEffect(() => {
    if (submissionLockedRef.current || !open || contextBlocked || tentPlantAutoApplied) return;
    const recentPlantId = recentTargetSuggestion?.plantId ?? recentTargetRecord?.plantId ?? null;
    // During the open-reset tick, form.selectedKey can still be the previous
    // render's empty value while defaultTargetKey already carries an explicit
    // tent:/plant: open target. Prefer that pending key so sole auto-select
    // cannot race-rewrite tent:<id> → plant:<id>.
    const draftKey =
      typeof form.selectedKey === "string" && form.selectedKey.trim().length > 0
        ? form.selectedKey
        : (defaultTargetKey ?? null);
    const nextKey = resolveTentScopedQuickLogPlantSelection({
      tentId: openTentId,
      options,
      selectedKey: draftKey,
      recentPlantId,
    });
    setTentPlantAutoApplied(true);
    if (!nextKey || nextKey === draftKey) return;
    if (videoValidationInFlightRef.current) resetVideoSelection();
    setForm((prev) => ({ ...prev, selectedKey: nextKey }));
    setLocalError(null);
    setSaveStatus("");
  }, [
    open,
    contextBlocked,
    tentPlantAutoApplied,
    openTentId,
    options,
    form.selectedKey,
    defaultTargetKey,
    recentTargetSuggestion,
    recentTargetRecord,
  ]);

  // One-shot prefill of the feeding form with last-used defaults. Runs only
  // when the Feed action is active, the form is still pristine, defaults
  // exist, and we have not yet applied them for this open session.
  useEffect(() => {
    if (!open || submissionLockedRef.current) return;
    if (form.action !== "feed") return;
    if (feedingDefaultsApplied) return;
    if (
      !feedingDefaultsPrefillSettled({
        isFetching: Boolean(recentFeedingsQ.isFetching),
        isPending: Boolean(recentFeedingsQ.isPending),
        isError: Boolean(recentFeedingsQ.isError),
        dataUpdatedAt: recentFeedingsQ.dataUpdatedAt ?? 0,
        refetchRequiredAfter: 0,
        plantId: resolvedContext.plantId,
        refetchRequiredAfterByPlant: feedingDefaultsRefetchAfterByPlant,
        recordedSaveCutoff: recordedFeedingDefaultsSaveCutoff,
      })
    )
      return;
    if (!feedingDefaults.defaults) return;
    // Defaults affect only the recipe. A note handed off from Note/Water (for
    // example a selected Better/Same/Worse response) must neither block those
    // defaults nor be overwritten by them.
    const retargeted = feedingRecipeRetargetedRef.current;
    if (
      retargeted
        ? !feedingRecipeMatches(feedingForm, EMPTY_QUICKLOG_FEEDING_FORM)
        : !isFeedingFormPristine({ ...feedingForm, note: "" })
    )
      return;
    const applied = applyFeedingDefaultsToForm(feedingDefaults);
    appliedFeedingDefaultsRef.current = applied;
    feedingRecipeRetargetedRef.current = false;
    setFeedingForm((previous) =>
      retargeted
        ? { ...previous, lineId: applied.lineId, products: applied.products }
        : { ...applied, note: previous.note },
    );
    setFeedingDefaultsApplied(true);
  }, [
    open,
    form.action,
    feedingDefaults,
    feedingDefaultsApplied,
    feedingDefaultsRefetchAfterByPlant,
    recordedFeedingDefaultsSaveCutoff,
    resolvedContext.plantId,
    feedingForm,
    recentFeedingsQ.isFetching,
    recentFeedingsQ.isPending,
    recentFeedingsQ.isError,
    recentFeedingsQ.dataUpdatedAt,
  ]);

  // One-shot prefill of Water volume from the plant's most recent watering
  // that recorded a positive volume. Fail closed: never invent 200/500/pot
  // size. Never overwrite a grower-typed volume. Never touch Feed.
  useEffect(() => {
    if (!open || submissionLockedRef.current) return;
    if (form.action !== "water") return;
    if (wateringVolumeDefaultsApplied) return;
    if (!wateringVolumeDefaults.defaults) return;
    if (wateringForm.volumeMl.trim() !== "") return;
    const { volumeMl } = applyWateringVolumeDefaultsToForm(wateringVolumeDefaults);
    setWateringForm((previous) => ({
      ...previous,
      volumeMl,
      // The field shows this stored ml in the entry unit; never a stale typed text.
      volumeEntryText: undefined,
    }));
    setWaterPrefill(markQuickLogWaterPrefill(form.selectedKey, { volumeMl }));
    setWateringVolumeDefaultsApplied(true);
  }, [
    open,
    form.action,
    form.selectedKey,
    wateringVolumeDefaults,
    wateringVolumeDefaultsApplied,
    wateringForm.volumeMl,
  ]);

  // Idempotent: the note field receives value updates from multiple event
  // paths (onChange + onInput + onCompositionEnd + onBlur), which often
  // fire for the same user action. Returning the SAME object when the
  // value is unchanged lets React bail out of the re-render, so duplicate
  // event paths cost nothing and IME composition stays smooth.
  const setField = <K extends keyof QuickLogV2FormState>(k: K, v: QuickLogV2FormState[K]) => {
    if (submissionLockedRef.current) return;
    setForm((prev) => (prev[k] === v ? prev : { ...prev, [k]: v }));
  };

  // Shared by the target dropdown and the one-tap target buttons.
  const selectTarget = (key: string) => {
    if (videoValidationInFlightRef.current) resetVideoSelection();
    setField("selectedKey", key);
    setLocalError(null);
    setSaveStatus("");
  };
  // The dropdown never reports the option already chosen; a button can be
  // tapped again. That tap changes nothing and clears nothing.
  const selectTargetButton = (key: string) => {
    if (contextBlocked || submissionLockedRef.current || key === form.selectedKey) return;
    selectTarget(key);
  };
  const targetButtonRow = contextBlocked
    ? null
    : buildQuickLogTargetButtonRow({ options, selectedKey: form.selectedKey, openTentId });

  // A response marker describes a PLANT. If the grower switches the target to
  // a tent after picking Better/Same/Worse, the chips disappear but the line
  // stays in the note and would persist a plant-response marker against a tent
  // entry — mislabeling the row for every downstream response parser. Strip it
  // when the target stops being a plant, preserving any action prose.
  // The plant the resolved target names, independent of whether the chips are
  // currently offered. Switching the ACTION to Feed hides the chips without
  // changing which plant the entry is about, and must not be treated as a
  // retarget — the grower would lose a status they deliberately chose.
  const responseTargetPlantId =
    resolvedTarget.ok && resolvedTarget.targetType === "plant"
      ? (resolvedTarget.plantId ?? null)
      : null;
  const responseTargetPlantIdRef = useRef(responseTargetPlantId);
  useEffect(() => {
    if (submissionLockedRef.current || responseBaselineResetRef.current) return;
    const previousPlantId = responseTargetPlantIdRef.current;
    responseTargetPlantIdRef.current = responseTargetPlantId;
    // Fire when the plant the marker DESCRIBES changes — to a different plant,
    // or to no plant at all. Both leak: retargeting plant A -> tent leaves a
    // plant marker on a tent row, and plant A -> plant B silently reattributes
    // A's response to B.
    if (previousPlantId === null || previousPlantId === responseTargetPlantId) return;

    // PROVENANCE. `readResponseCheckStatus` matches anywhere in the note, so a
    // grower who writes "Previous response check: better after watering" reads
    // as having a marker. Only ever undo what a CHIP wrote: remember that a
    // chip owns the head slot, then strip any canonical response marker still
    // occupying that slot. The grower may re-word Better/Same/Worse without
    // transferring that plant response to a new target. Noncanonical prose is
    // never touched.
    const authored = chipAuthoredStatusRef.current;
    // provenance does not follow a new plant
    chipAuthoredStatusRef.current = null;
    if (!authored) return;
    // Remove the chip's own line and nothing else. A whole-note strip would
    // also delete a grower's later sentence that merely reads like a marker.
    const next = removeChipAuthoredResponseLine(form.note, authored);
    if (next !== form.note) setField("note", next);
    // Feed has its own visible note field. If the selected response was handed
    // into it before this retarget, remove the same exact chip-owned line so a
    // plant response cannot persist on a different plant or a tent entry.
    setFeedingForm((previous) => {
      const nextFeedingNote = removeChipAuthoredResponseLine(previous.note, authored);
      return nextFeedingNote === previous.note ? previous : { ...previous, note: nextFeedingNote };
    });
  }, [responseTargetPlantId, form.note, setField]);
  // Runs every commit, after the retarget check: take the reset form's plant as
  // the baseline once that form has committed.
  useEffect(() => {
    if (responseBaselineResetRef.current === "armed") {
      responseBaselineResetRef.current = "ready";
    } else if (responseBaselineResetRef.current === "ready") {
      responseBaselineResetRef.current = null;
      responseTargetPlantIdRef.current = responseTargetPlantId;
    }
  });

  const handleAction = (a: QuickLogV2Action) => {
    if (submissionLockedRef.current) return;
    const prev = form.action;
    if (prev !== a && videoValidationInFlightRef.current) resetVideoSelection();
    setField("action", a);
    setLocalError(null);
    setSaveStatus("");
    if (prev === a) return;
    // Leaving feed → clear feeding-only draft + defaults-applied flag so
    // a stale line/products list can't ride along into a note/water save.
    if (prev === "feed") {
      setFeedingForm(EMPTY_QUICKLOG_FEEDING_FORM);
      feedingTempEntryUnitRef.current = null;
      setFeedingDefaultsApplied(false);
    }
    // Water-only measurements and manual observations never ride along when
    // the grower changes actions. Returning to Water starts a fresh record.
    if (prev === "water") {
      setWateringForm(EMPTY_QUICKLOG_WATERING_FORM);
      wateringTempEntryUnitRef.current = null;
      clearLargeWaterConfirmation();
      setWaterPrefill(null);
      setWateringVolumeDefaultsApplied(false);
    }
    // Entering feed → maturity evidence surface hides; clear its draft
    // so stale plant-maturity notes don't get retained under the hood. Feed
    // writes through its own visible note field, so hand the current note into
    // that field instead of retaining an unsavable hidden response/status.
    if (a === "feed") {
      setMaturityEvidenceForm(EMPTY_QUICK_LOG_MATURITY_EVIDENCE_FORM);
      setFeedingForm((previous) =>
        previous.note === form.note ? previous : { ...previous, note: form.note },
      );
    }
  };

  const photoGate = useMemo(() => buildQuickLogPhotoGateState(), []);

  function handlePhotoSelected(file: File | null) {
    if (submissionLockedRef.current) return;
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
    setLocalError(null);
    setSaveStatus(file ? "Photo selected. Add a note if helpful, then save." : "");
  }

  function handlePhotoInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0] ?? null;
    e.currentTarget.value = "";
    if (!file || submissionLockedRef.current) return;
    if (!fileClaimsPng(file)) {
      photoValidationGenerationRef.current += 1;
      photoValidationInFlightRef.current = false;
      setPhotoChecking(false);
      handlePhotoSelected(file);
      return;
    }
    const validationGeneration = photoValidationGenerationRef.current + 1;
    photoValidationGenerationRef.current = validationGeneration;
    photoValidationInFlightRef.current = true;
    setPhotoChecking(true);
    setPhotoFile(null);
    setPhotoPreview(null);
    setLocalError(null);
    setSaveStatus("Checking photo…");
    void (async () => {
      try {
        const pngClaim = await validateQuickLogPngClaim(file);
        if (validationGeneration !== photoValidationGenerationRef.current) return;
        if (!pngClaim.ok) {
          setLocalError(pngClaim.message);
          setSaveStatus("");
          return;
        }
        if (submissionLockedRef.current) return;
        handlePhotoSelected(file);
      } catch {
        if (validationGeneration !== photoValidationGenerationRef.current) return;
        setLocalError("That photo could not be read. Try a different file.");
        setSaveStatus("");
      } finally {
        if (validationGeneration === photoValidationGenerationRef.current) {
          photoValidationInFlightRef.current = false;
          setPhotoChecking(false);
        }
      }
    })();
  }

  async function handleVideoInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (submissionLockedRef.current) return;
    const file = e.currentTarget.files?.[0] ?? null;
    e.currentTarget.value = "";
    if (!file) return;
    const validationGeneration = videoValidationGenerationRef.current + 1;
    videoValidationGenerationRef.current = validationGeneration;
    videoValidationInFlightRef.current = true;
    setVideoChecking(true);
    setSaveStatus("Checking video…");
    try {
      const meta = await validateVideoAttachment(file, createBrowserVideoDurationProber());
      if (validationGeneration !== videoValidationGenerationRef.current) return;
      if (meta.ok !== true) {
        setLocalError(meta.message);
        setSaveStatus("");
        return;
      }
      if (submissionLockedRef.current) return;
      if (videoPreview) {
        try {
          URL.revokeObjectURL(videoPreview);
        } catch {
          /* noop */
        }
      }
      setVideoFile(file);
      setVideoMeta({ mime: meta.mime, sizeBytes: meta.sizeBytes, durationS: meta.durationS });
      setVideoPreview(URL.createObjectURL(file));
      setLocalError(null);
      setSaveStatus("Video selected. Add a note if helpful, then save.");
    } catch {
      if (validationGeneration !== videoValidationGenerationRef.current) return;
      setLocalError("That video could not be read. Try a different file.");
      setSaveStatus("");
    } finally {
      if (validationGeneration === videoValidationGenerationRef.current) {
        videoValidationInFlightRef.current = false;
        setVideoChecking(false);
      }
    }
  }

  async function uploadQuickLogVideo(
    growId: string,
    file: File | null,
  ): Promise<{ ok: true; path: string } | { ok: false; message: string }> {
    if (!file) return { ok: false, message: "No video selected." };
    if (!user) return { ok: false, message: "Sign in to attach videos." };
    const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
    const path = `${user.id}/${growId}/${Date.now()}.${ext}`;
    try {
      const { error } = await supabase.storage.from("diary-videos").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) return { ok: false, message: `Video upload failed: ${error.message}` };
      return { ok: true, path };
    } catch {
      return { ok: false, message: "Video upload failed. Try again." };
    }
  }

  async function createVideoDiaryEntry(input: {
    growId: string;
    tentId: string | null;
    plantId: string | null;
    videoPath: string;
    mime: string;
    sizeBytes: number;
    durationS: number;
    noteRaw: string;
    action: QuickLogV2Action;
  }): Promise<QuickLogAttachmentWriteResult> {
    if (videoDiaryInFlightRef.current) {
      return { ok: false, message: "Video diary entry already in progress." };
    }
    videoDiaryInFlightRef.current = true;
    try {
      return await createQuickLogVideoDiaryEntry({
        growId: input.growId,
        tentId: input.tentId,
        plantId: input.plantId,
        videoPath: input.videoPath,
        mime: input.mime,
        sizeBytes: input.sizeBytes,
        durationS: input.durationS,
        noteRaw: input.noteRaw,
        action: input.action,
      });
    } catch {
      return {
        ok: false,
        message: "Could not confirm the video attachment; it may still appear in history.",
        ambiguous: true,
      };
    } finally {
      videoDiaryInFlightRef.current = false;
    }
  }

  async function uploadQuickLogPhoto(
    growId: string,
    file: File | null,
  ): Promise<{ ok: true; path: string } | { ok: false; message: string }> {
    if (!file) return { ok: false, message: "No photo selected." };
    if (!user) return { ok: false, message: "Sign in to attach photos." };
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${user.id}/${growId}/${Date.now()}.${ext}`;
    try {
      const { error } = await supabase.storage.from("diary-photos").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) return { ok: false, message: `Photo upload failed: ${error.message}` };
      return { ok: true, path };
    } catch {
      return { ok: false, message: "Photo upload failed. Try again." };
    }
  }

  async function createPhotoDiaryEntry(input: {
    growId: string;
    tentId: string | null;
    plantId: string | null;
    photoPath: string;
    noteRaw: string;
    action: QuickLogV2Action;
    entryId?: string;
  }): Promise<QuickLogAttachmentWriteResult> {
    // Sync re-entry guard: if a photo-diary insert is already in
    // flight, drop the second call rather than creating a duplicate
    // entry. The outer handleSave guard covers the main save path,
    // but this local ref protects the smallest surface so any future
    // caller inherits the same guarantee without broadening the write
    // helper. The actual insert lives in `createQuickLogPhotoDiaryEntry`
    // so this presenter stays free of direct `supabase.from(...)` writes.
    if (photoDiaryInFlightRef.current) {
      return { ok: false, message: "Photo diary entry already in progress." };
    }
    if (!user) return { ok: false, message: "Sign in to attach photos." };
    photoDiaryInFlightRef.current = true;
    try {
      return await createQuickLogPhotoDiaryEntry({
        ownerId: user.id,
        growId: input.growId,
        tentId: input.tentId,
        plantId: input.plantId,
        photoPath: input.photoPath,
        noteRaw: input.noteRaw,
        action: input.action,
        entryId: input.entryId,
      });
    } catch {
      return {
        ok: false,
        message: "Could not confirm the photo attachment; it may still appear in history.",
        ambiguous: true,
      };
    } finally {
      photoDiaryInFlightRef.current = false;
    }
  }

  function restorePendingNote(record: PendingQuickLogNote) {
    manualRetrySubmissionRef.current = restoredNoteSubmission(record);
    setForm(restoredNoteForm(record));
    manualTempEntryUnitRef.current = "celsius";
    setExactRetryPending(true);
    historyCheckRequiredRef.current = Boolean(record.historyCheckReason);
    setHistoryCheckRequired(Boolean(record.historyCheckReason));
    setHistoryReviewScope(record.historyReviewTarget ?? null);
    keepSubmissionLockedRef.current = true;
    submissionLockedRef.current = true;
    setSubmissionLocked(true);
    setRestoredMediaPending(record.attachments.photo || record.attachments.video);
    setLocalError(
      record.historyCheckReason
        ? quickLogReasonToOperatorMessage(record.historyCheckReason)
        : NOTE_RECOVERY_PENDING,
    );
    resetPhotoSelection();
    resetVideoSelection();
  }

  function restorePendingWatering(record: PendingQuickLogWatering) {
    const restored = buildWateringRecoveryForm(record);
    wateringRetrySubmissionRef.current = restoredWateringSubmission(record);
    wateringStarterRevisionRef.current = null;
    setForm(restored.form);
    setWateringForm(restored.wateringForm);
    // The frozen entry is what the grower submitted, never a prefill.
    setWaterPrefill(null);
    manualTempEntryUnitRef.current = "celsius";
    wateringTempEntryUnitRef.current = "celsius";
    const historyCheck = Boolean(record.historyCheckReason);
    setWateringRetryPending(!historyCheck);
    if (historyCheck) setExactRetryPending(true);
    historyCheckRequiredRef.current = historyCheck;
    setHistoryCheckRequired(historyCheck);
    setHistoryReviewScope(record.historyReviewTarget ?? null);
    setFailedWaterPhotoUpload(false);
    setWaterPhotoOmitted(false);
    keepSubmissionLockedRef.current = true;
    submissionLockedRef.current = true;
    setSubmissionLocked(true);
    setRestoredMediaPending(record.attachments.photo || record.attachments.video);
    setLocalError(
      record.historyCheckReason
        ? quickLogReasonToOperatorMessage(record.historyCheckReason)
        : WATERING_RECOVERY_PENDING,
    );
    resetPhotoSelection();
    resetVideoSelection();
  }

  function handleOmitFailedWaterPhoto() {
    // Keep this tab's payload and idempotency key; only omit the local file
    // that could not be uploaded. Retry then confirms or writes that exact
    // Watering without trapping the grower on a permanently failing file.
    if (saveInFlightRef.current || !failedWaterPhotoUpload) return;
    const pending = wateringRetrySubmissionRef.current;
    if (!pending?.photoFile) return;
    wateringRetrySubmissionRef.current = { ...pending, photoFile: null };
    resetPhotoSelection();
    setFailedWaterPhotoUpload(false);
    setWaterPhotoOmitted(true);
    setLocalError(
      "The photo was omitted from this tab’s retry. Retry will check or save the same Watering. Check Timeline before adding the photo separately.",
    );
  }

  function restorePendingFeeding(record: PendingQuickLogFeeding) {
    const restored = buildFeedingRecoveryForm(record);
    feedingRetrySubmissionRef.current = {
      recovery: record,
      payload: record.payload,
      resolved: record.resolved,
    };
    setForm(restored.form);
    setFeedingForm(restored.feedingForm);
    feedingTempEntryUnitRef.current = "celsius";
    setExactRetryPending(true);
    historyCheckRequiredRef.current = Boolean(record.historyCheckReason);
    setHistoryCheckRequired(historyCheckRequiredRef.current);
    setHistoryReviewScope(record.historyReviewTarget ?? null);
    keepSubmissionLockedRef.current = true;
    submissionLockedRef.current = true;
    setSubmissionLocked(true);
    setLocalError(
      record.historyCheckReason
        ? feedingHistoryCheckMessage(record.historyCheckReason)
        : FEEDING_RECOVERY_PENDING,
    );
  }

  const releaseUnstartedLargeWaterConfirm = () => {
    if (saveInFlightRef.current) return;
    if (
      !largeWaterSessionRef.current.inFlight &&
      largeWaterSessionRef.current.confirmedKey === null
    ) {
      return;
    }
    largeWaterSessionRef.current = { inFlight: false, confirmedKey: null };
    setLargeWaterConfirmedKey(null);
  };

  useEffect(() => {
    if (!open || typeof window === "undefined" || !window.visualViewport) {
      setKeyboardOcclusionPx(0);
      setVisualViewportHeight(null);
      return;
    }
    const update = () => {
      const viewport = window.visualViewport;
      if (!viewport) return;
      setKeyboardOcclusionPx(
        QuickLogSheetSaveFooterRules.keyboardOcclusionPx(
          window.innerHeight,
          viewport.height,
          viewport.offsetTop,
        ),
      );
      const height = Number.isFinite(viewport.height) ? viewport.height : null;
      setVisualViewportHeight((current) => (current === height ? current : height));
    };
    update();
    window.visualViewport.addEventListener("resize", update);
    window.visualViewport.addEventListener("scroll", update);
    return () => {
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open]);

  const releaseQueuedRepeat = () => {
    repeatWateringFormRef.current = null;
  };

  const handleRepeatLastWatering = () => {
    if (!repeatLastWatering || saveInFlightRef.current || saving || wateringSaving) return;
    repeatWateringFormRef.current =
      QuickLogRepeatLastWateringRules.applyToWateringForm(repeatLastWatering);
    void handleSave();
  };

  const handleSave = async () => {
    const queuedRepeat = repeatWateringFormRef.current;
    if (recoveryStorageFence || historyCheckRequiredRef.current) {
      releaseQueuedRepeat();
      releaseUnstartedLargeWaterConfirm();
      return;
    }
    const lifetime = noteLifetimeRef.current;
    if (videoValidationInFlightRef.current) {
      releaseQueuedRepeat();
      setLocalError("Wait for the video check to finish before saving.");
      releaseUnstartedLargeWaterConfirm();
      return;
    }
    if (photoValidationInFlightRef.current) {
      releaseQueuedRepeat();
      setLocalError("Wait for the photo check to finish before saving.");
      releaseUnstartedLargeWaterConfirm();
      return;
    }
    // Synchronous re-entry guard: prevents a rapid double-click from
    // scheduling two RPC saves before React flips `saving` state.
    if (
      !shouldAllowQuickLogSave({
        saving,
        inFlight: saveInFlightRef.current,
        postSaveShown: postSave !== null,
      })
    ) {
      releaseQueuedRepeat();
      releaseUnstartedLargeWaterConfirm();
      return;
    }
    const saveAction = queuedRepeat ? "water" : form.action;
    const saveWatering = queuedRepeat ?? wateringForm;
    if (saveAction === "water" && !wateringRetrySubmissionRef.current) {
      const largeWater = assessLargeWaterAmount({
        amount: saveWatering.volumeMl,
        unit: "ml",
        confirmedKey: largeWaterSessionRef.current.confirmedKey,
      });
      if (largeWater.needsConfirmation) {
        releaseQueuedRepeat();
        if (queuedRepeat) {
          setField("action", "water");
          setWateringForm(queuedRepeat);
          setWaterPrefill(markQuickLogWaterPrefill(form.selectedKey, queuedRepeat));
        }
        releaseUnstartedLargeWaterConfirm();
        return;
      }
    }
    const decision = decideQuickLogSubmit(
      submitGuardRef.current,
      buildQuickLogSheetSubmissionSnapshot({
        action: saveAction,
        selectedKey: form.selectedKey,
        note: form.note,
        volumeMl: form.volumeMl,
        temperatureC: form.temperatureC,
        humidityPct: form.humidityPct,
        vpdKpa: form.vpdKpa,
        watering: saveWatering,
        feeding: feedingForm,
        maturity: maturityEvidenceForm,
        photo: photoFile,
        video: videoFile,
      }),
    );
    // In-flight only: an identical or different tap while a save is running
    // writes nothing. Once it settles, a later deliberate save always writes.
    if (decision.kind !== "begin") {
      releaseQueuedRepeat();
      releaseUnstartedLargeWaterConfirm();
      return;
    }
    submitGuardRef.current = beginQuickLogSubmit(submitGuardRef.current, decision.fingerprint);
    // Freeze every supported submission before the first await, using the
    // same synchronous guard as Water. Local validation releases this lock.
    const lockSubmission =
      saveAction === "water" || saveAction === "note" || saveAction === "feed" || retryPending;
    if (lockSubmission) {
      submissionLockedRef.current = true;
      keepSubmissionLockedRef.current = false;
      setSubmissionLocked(true);
      if (saveAction === "water") setWateringSaving(true);
    }
    saveInFlightRef.current = true;
    setSaveAttemptLocked(true);
    try {
      await runHandleSave();
    } finally {
      submitGuardRef.current = finishQuickLogSubmit(submitGuardRef.current, decision.fingerprint);
      largeWaterSessionRef.current = {
        ...largeWaterSessionRef.current,
        inFlight: false,
      };
      if (lifetime.active) {
        setSaveAttemptLocked(false);
        saveInFlightRef.current = false;
        if (lockSubmission) {
          setWateringSaving(false);
          if (!keepSubmissionLockedRef.current) {
            submissionLockedRef.current = false;
            setSubmissionLocked(false);
          }
        }
      }
    }
  };

  const runHandleSave = async () => {
    const queuedRepeat = repeatWateringFormRef.current;
    repeatWateringFormRef.current = null;
    const saveAction = queuedRepeat ? "water" : form.action;
    const saveWatering = queuedRepeat ?? wateringForm;
    const lifetime = noteLifetimeRef.current;
    const canContinueNote = () => lifetime.active && noteLifetimeRef.current === lifetime;
    setMismatchedReceipt(null);
    setLocalError(null);
    setNoteFirstSaveFailedMessage(null);
    setSaveStatus("");
    const pendingWateringSubmission = wateringRetrySubmissionRef.current;
    const pendingManualSubmission = manualRetrySubmissionRef.current;
    const pendingFeedingSubmission = feedingRetrySubmissionRef.current;
    const pendingSubmission =
      pendingWateringSubmission ?? pendingManualSubmission ?? pendingFeedingSubmission;
    const resolved =
      pendingSubmission?.resolved ?? resolveQuickLogV2Target(options, form.selectedKey);
    if (!resolved.ok) {
      setLocalError("Choose a plant or tent before saving.");
      return;
    }
    const readingTime = QuickLogReadingTime.resolve(
      readingTimeLocal,
      Date.now(),
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    if (!readingTime.ok) {
      setLocalError(readingTime.message);
      return;
    }
    const lockedOccurred = pendingManualSubmission
      ? pendingManualSubmission.payload.p_occurred_at
      : pendingFeedingSubmission
        ? pendingFeedingSubmission.payload.occurred_at
        : pendingWateringSubmission
          ? pendingWateringSubmission.payload.occurred_at
          : null;
    const lockedIso =
      typeof lockedOccurred === "string"
        ? lockedOccurred
        : lockedOccurred instanceof Date
          ? lockedOccurred.toISOString()
          : null;
    const readingTimeEdited = readingTimeLocal.trim().length > 0;
    if (pendingSubmission && lockedIso && readingTimeEdited && lockedIso !== readingTime.iso) {
      setLocalError(QUICK_LOG_RETRY_READING_TIME_REFUSAL);
      return;
    }
    if (pendingSubmission && lockedIso && !readingTimeEdited) {
      readingTime.iso = lockedIso;
    }
    const archivedSaveBlock = quickLogArchivedGrowActionBlock({
      growId: resolved.growId,
      action: pendingWateringSubmission
        ? "water"
        : pendingFeedingSubmission
          ? "feed"
          : pendingManualSubmission
            ? "note"
            : saveAction,
      archivedGrowIds,
    });
    if (archivedSaveBlock) {
      setLocalError(archivedSaveBlock);
      return;
    }

    // Only a plain note can repeat: typed readings, a photo, or a video make a new entry.
    const plainNoteForm =
      !photoFile &&
      !videoFile &&
      !structuredHasContent &&
      !hasQuickLogMaturityEvidence(maturityEvidenceForm) &&
      [form.temperatureC, form.humidityPct, form.vpdKpa].every(
        (value) => String(value ?? "").trim().length === 0,
      );
    const lookupSnapshot = QuickLogPlainNoteRepeatGuard.settledSnapshot(
      plainNoteLookupRef.current,
      resolved.plantId,
    );
    // The locked same-tick save contract requires the first RPC before any
    // await. A settled prefetch decides the repeat here. Until that prefetch
    // lands, diary rows and the session cache still decide, and the cache
    // stays on so a confirmed note in this session cannot slip through.
    const repeatNote =
      !pendingManualSubmission &&
      (form.action === "note" || Boolean(queuedRepeat)) &&
      plainNoteForm &&
      QuickLogNoteRepeatSaveRules.isRepeatOfRecentSavedNote({
        note: form.note,
        plantId: resolved.plantId,
        eventType: "note",
        recentEntries: [
          ...sessionNotesRef.current,
          ...QuickLogPlainNoteRepeatGuard.recentEntriesFromKnown({
            plantId: resolved.plantId,
            diaryRows: recentDiaryRef.current,
            ownerId: user?.id ?? null,
            lookupRows: lookupSnapshot?.rows ?? [],
            lookupQueryable: lookupSnapshot?.queryable === true,
            lookupFailed: lookupSnapshot?.failed === true,
            useCache: lookupSnapshot ? undefined : true,
            now: new Date(),
          }),
        ],
        now: new Date(),
      });
    if (repeatNote) {
      setLocalError(QUICK_LOG_NOTE_ALREADY_SAVED_COPY);
      setSaveStatus("");
      return;
    }

    if (
      !pendingSubmission &&
      isQuickLogV2CriticalContentMissing({
        action: saveAction,
        note: form.note,
        temperatureC: form.temperatureC,
        humidityPct: form.humidityPct,
        vpdKpa: form.vpdKpa,
        hasPhoto: photoFile !== null,
        hasVideo: videoFile !== null,
        hasMaturityEvidence:
          hasQuickLogMaturityEvidence(maturityEvidenceForm) || structuredHasContent,
      })
    ) {
      setLocalError(QUICK_LOG_V2_EMPTY_CONTENT_HELPER);
      return;
    }

    if (pendingFeedingSubmission || (!pendingSubmission && saveAction === "feed")) {
      if (!resolved.growId) {
        setLocalError(feedingFormReasonToHelper("grow_id:missing"));
        return;
      }
      if (!pendingFeedingSubmission) {
        const waterTemperatureGate = assessQuickLogWaterTemperatureInput({
          waterTemperatureInput: feedingForm.waterTempC,
          temperatureUnit: feedingTempEntryUnitRef.current ?? temperatureUnit,
        });
        if (waterTemperatureGate.message) {
          setLocalError(waterTemperatureGate.message);
          return;
        }
      }
      const mapped = pendingFeedingSubmission
        ? { ok: true as const, payload: pendingFeedingSubmission.payload }
        : buildFeedingFormPayload({
            growId: resolved.growId,
            tentId: resolved.tentId ?? null,
            plantId: resolved.plantId ?? null,
            idempotencyKey: saveIdempotencyKeyRef.current,
            // Unit seam: the grower typed water temperature in the preference
            // unit; canonical °C is produced exactly once, right here.
            form: {
              ...feedingForm,
              waterTempC: typedTempToCelsiusInput(
                feedingForm.waterTempC,
                feedingTempEntryUnitRef.current ?? temperatureUnit,
              ),
            },
          });
      if (mapped.ok !== true) {
        setLocalError(
          feedingFormReasonToUnitHelper(
            mapped.reason,
            feedingForm.volumeEntryUnit ??
              loadPickedWaterVolumeEntryUnit() ??
              DEFAULT_FEEDING_ENTRY_UNIT,
          ),
        );
        return;
      }
      if (!user?.id || !canContinueNote()) {
        setLocalError(FEEDING_RECOVERY_UNAVAILABLE);
        return;
      }
      const createdAt = readingTime.iso;
      const newPayload = { ...mapped.payload, occurred_at: createdAt };
      const exactFeedingSubmission = pendingFeedingSubmission ?? {
        recovery: {
          version: 1 as const,
          ownerId: user.id,
          createdAt,
          payload: newPayload,
          resolved,
        },
        payload: newPayload,
        resolved,
      };
      if (exactFeedingSubmission.recovery.ownerId !== user.id) return;
      const claim = claimPendingQuickLogFeeding(exactFeedingSubmission.recovery);
      if (claim.status !== "claimed") {
        if (claim.status === "pending") restorePendingFeeding(claim.record);
        else {
          if (pendingFeedingSubmission) keepSubmissionLockedRef.current = true;
          setLocalError(FEEDING_RECOVERY_UNAVAILABLE);
        }
        return;
      }
      exactFeedingSubmission.recovery = claim.record;
      feedingRetrySubmissionRef.current = exactFeedingSubmission;
      keepSubmissionLockedRef.current = true;
      setFeedingSaving(true);
      setSaveStatus("Saving feeding…");
      const result = await writeFeedingTypedEvent(exactFeedingSubmission.payload);
      if (!canContinueNote()) return;
      setFeedingSaving(false);
      if (result.ok !== true) {
        // A validation rejection after an earlier ambiguous attempt repeats on
        // every same-key Retry; keep the key and route to Timeline review.
        if (
          quickLogSaveRequiresHistoryCheck(result.reason) ||
          feedingRejectionNeedsHistoryCheck({
            reason: result.reason,
            priorClaim: pendingFeedingSubmission !== null,
          })
        ) {
          const marked = markPendingQuickLogFeedingHistoryCheck(
            exactFeedingSubmission.recovery,
            result.reason,
            result.reviewTarget ?? null,
          );
          if (marked.status === "marked") {
            feedingRetrySubmissionRef.current = {
              ...exactFeedingSubmission,
              recovery: marked.record,
            };
          }
          // Storage failure cannot reopen same-key Retry on this mounted sheet.
          // Explicit discard still requires clearing the unchanged exact journal.
          historyCheckRequiredRef.current = true;
          setHistoryCheckRequired(true);
          // A moved receipt links Timeline to where the entry lives now.
          setHistoryReviewScope(result.reviewTarget ?? null);
          setExactRetryPending(true);
          const message = feedingHistoryCheckMessage(result.reason);
          setLocalError(message);
          toast.error(message);
          setSaveStatus("");
          return;
        }
        const definitiveServerRejection = result.reason === "rpc:invalid_typed_payload";
        const released =
          mayCorrectRejectedFeeding({
            reason: result.reason,
            priorClaim: pendingFeedingSubmission !== null,
          }) && clearPendingQuickLogFeeding(exactFeedingSubmission.recovery);
        const unresolved = !released;
        setExactRetryPending(unresolved);
        keepSubmissionLockedRef.current = unresolved;
        if (!unresolved) feedingRetrySubmissionRef.current = null;
        // Only a fresh claim can be cleared. An older ambiguous attempt may
        // have committed before a later validation rejection arrived.
        if (released && definitiveServerRejection) {
          saveIdempotencyKeyRef.current = newQuickLogSaveKey();
        }
        const message = unresolved
          ? FEEDING_RECOVERY_PENDING
          : feedingFormReasonToHelper(
              definitiveServerRejection
                ? (findFeedingPayloadRangeViolation(exactFeedingSubmission.payload) ??
                    result.reason)
                : result.reason,
            );
        setLocalError(message);
        toast.error(message);
        setSaveStatus("");
        return;
      }
      feedingRetrySubmissionRef.current = null;
      setExactRetryPending(false);
      keepSubmissionLockedRef.current = false;
      const recoveryClearFailed = !clearPendingQuickLogFeeding(exactFeedingSubmission.recovery);
      setFeedingStorageFence(recoveryClearFailed);
      confirmedFeedingRecoveryRef.current = recoveryClearFailed
        ? exactFeedingSubmission.recovery
        : null;
      setLocalError(recoveryClearFailed ? FEEDING_RECOVERY_CLEAR_FAILED : null);
      const growEventId = result.eventId;
      rememberConfirmedPlantTarget(resolved, user?.id ?? null);
      trackQuickLogSuccess("feed", { reused: result.reused });
      // The logical feeding save is complete. Rotate only now so a retry
      // after a failed/unknown response reuses the original server key.
      saveIdempotencyKeyRef.current = newQuickLogSaveKey();
      // A Feed's fields live in feedingForm, so the stored observation draft
      // may still be another plant's unsaved note; only clear one this sheet owns.
      if (observationDraftOwnedRef.current) {
        observationDraftSuppressedRef.current = true;
        if (user?.id) {
          clearBrowserSessionFormDraft(user.id, QUICK_LOG_OBSERVATION_DRAFT_FORM_ID);
        }
      }
      const savedPlantId = resolved.plantId ?? null;
      if (savedPlantId) {
        const refetchAfter = Date.now();
        recordFeedingDefaultsSaveCutoff(queryClient, savedPlantId, refetchAfter);
        setFeedingDefaultsRefetchAfterByPlant((previous) => ({
          ...previous,
          [savedPlantId]: refetchAfter,
        }));
        void queryClient.invalidateQueries({
          queryKey: ["quicklog_v2_feed_defaults", savedPlantId],
        });
      }
      setSaveStatus(FEEDING_SAVE_SUCCESS_MESSAGE);
      showTimelineConfirmation(FEEDING_SAVE_SUCCESS_MESSAGE, {
        // Feed uses the same canonical grow-scoped Timeline as note/water.
        // Never drop the verified setup — bare `/timeline` is forbidden.
        growId: resolved.growId ?? null,
        targetType: (resolved.targetType as "plant" | "tent") ?? null,
        targetId: (resolved.targetId as string) ?? null,
        tentId: resolved.tentId ?? null,
        plantId: resolved.plantId ?? null,
        growEventId,
      });
      applyQuickLogV2Refresh(queryClient, {
        targetType: resolved.targetType as "plant" | "tent",
        targetId: resolved.targetId as string,
        tentId: resolved.tentId ?? null,
      });
      // Notify Timeline-style listeners that a new entry exists so the
      // local-state Timeline page can refetch. Fires only after the save
      // succeeded (no early/duplicate dispatch on the failure paths above).
      dispatchQuickLogV2EntryCreated({
        createdAt: new Date().toISOString(),
        growEventId,
        source: "quick_log_v2_feed",
      });
      setPostSave({
        growEventId,
        growId: resolved.growId ?? null,
        targetType: resolved.targetType as "plant" | "tent",
        targetId: resolved.targetId as string,
        tentId: resolved.tentId ?? null,
        action: form.action,
        message: FEEDING_SAVE_SUCCESS_MESSAGE,
        savedAt: new Date().toISOString(),
      });
      return;
    }

    const occurredAt = readingTime.iso;
    let maturityDetails: Record<string, unknown> | null = null;
    if (!pendingSubmission) {
      const maturityEvidence = buildQuickLogMaturityEvidenceDetails({
        form: maturityEvidenceForm,
        targetType: resolved.targetType ?? null,
        observedAt: occurredAt,
      });
      if (maturityEvidence.ok !== true) {
        setLocalError(quickLogMaturityEvidenceReasonToMessage(maturityEvidence.reason));
        setSaveStatus("");
        return;
      }
      maturityDetails = maturityEvidence.details;
    }

    let wateringPayload: WateringTypedEventInput | null = null;
    if (pendingWateringSubmission) {
      wateringPayload = pendingWateringSubmission.payload;
    } else if (saveAction === "water") {
      const waterTemperatureGate = assessQuickLogWaterTemperatureInput({
        waterTemperatureInput: wateringForm.waterTempC,
        temperatureUnit: wateringTempEntryUnitRef.current ?? temperatureUnit,
      });
      if (waterTemperatureGate.message) {
        setLocalError(waterTemperatureGate.message);
        setSaveStatus("");
        return;
      }
      const mapped = buildWateringFormPayload({
        growId: resolved.growId,
        tentId: resolved.tentId ?? null,
        plantId: resolved.plantId ?? null,
        idempotencyKey: saveIdempotencyKeyRef.current,
        occurredAt,
        // Unit seam: water temp + manual snapshot temp were typed in the
        // preference unit; canonical °C is produced exactly once, right
        // here. The locked retry submission reuses the built payload and
        // is never re-converted.
        form: {
          ...saveWatering,
          waterTempC: typedTempToCelsiusInput(
            saveWatering.waterTempC,
            wateringTempEntryUnitRef.current ?? temperatureUnit,
          ),
        },
        note: form.note,
        temperatureC: typedTempToCelsiusInput(
          form.temperatureC,
          manualTempEntryUnitRef.current ?? temperatureUnit,
        ),
        humidityPct: form.humidityPct,
        vpdKpa: form.vpdKpa,
        baseDetails: maturityDetails,
        // Same target stage a Note save stamps (D8). The locked retry
        // submission replays the built payload, so a later stage change
        // does not rewrite it.
        stage: targetStage,
      });
      if (mapped.ok !== true) {
        setLocalError(wateringFormReasonToHelper(mapped.reason));
        setSaveStatus("");
        return;
      }
      wateringPayload = mapped.payload;
    }

    let exactWateringSubmission: LockedWateringSubmission | null = pendingWateringSubmission;
    if (wateringPayload && !exactWateringSubmission) {
      if (!user?.id) {
        setLocalError(WATERING_RECOVERY_UNAVAILABLE);
        return;
      }
      exactWateringSubmission = {
        recovery: {
          version: 1,
          ownerId: user.id,
          createdAt: occurredAt,
          payload: wateringPayload,
          resolved,
          attachments: { photo: photoFile !== null, video: videoFile !== null },
        },
        payload: wateringPayload,
        resolved,
        photoFile,
        videoFile,
        videoMeta,
        note: form.note,
        action: "water",
      };
      // Claim the immutable logical record before the first asynchronous
      // upload. The same target, payload, and attachments are then reused even
      // if a transport result is ambiguous.
      wateringRetrySubmissionRef.current = exactWateringSubmission;
      wateringStarterRevisionRef.current = {
        id: starterDraftIdRef.current,
        updatedAt: starterDraftUpdatedAtRef.current,
      };
    }
    if (exactWateringSubmission) {
      if (!canContinueNote() || exactWateringSubmission.recovery.ownerId !== user?.id) return;
      const claim = await claimPendingQuickLogWatering(exactWateringSubmission.recovery);
      // The claim waits on a cross-tab lock; a closed or remounted sheet must
      // not upload media or continue this submission from its old lifetime.
      if (!canContinueNote()) return;
      if (claim.status !== "claimed") {
        if (claim.status === "pending") restorePendingWatering(claim.record);
        else {
          if (claim.status === "blocked") setWateringRecoveryUnreadable(true);
          if (!pendingWateringSubmission) wateringRetrySubmissionRef.current = null;
          else keepSubmissionLockedRef.current = true;
          setLocalError(
            claim.status === "other_pending"
              ? STARTER_WATER_RECOVERY_PENDING
              : WATERING_RECOVERY_UNAVAILABLE,
          );
        }
        return;
      }
      exactWateringSubmission.recovery = claim.record;
      keepSubmissionLockedRef.current = true;
      setWateringRecoveryUnreadable(false);
    }
    const releaseUnsentWatering = async () => {
      if (!exactWateringSubmission) return;
      // Keep the exact key and target while this attachment upload is
      // unresolved. A retry must not quietly replace the claimed Watering.
      keepSubmissionLockedRef.current = true;
      setWateringRetryPending(true);
    };

    let exactManualSubmission = pendingManualSubmission;
    if (!wateringPayload && !exactManualSubmission) {
      if (form.action === "note" && structuredReadings.errors.length > 0) {
        setLocalError(STRUCTURED_READING_COPY.fixBeforeSave);
        return;
      }
      const built = buildQuickLogV2SavePayload({
        resolved,
        action: form.action,
        // New manual Note saves only. Feed returns above this call. Water
        // builds its own payload and skips this builder. A retry replays the
        // stored payload, so a later stage change does not rewrite it.
        // Pass the stage stored on the resolved target: the plant's stage for
        // a plant, the tent's stage for a tent. Neither target borrows the
        // other's stage. The builder keeps a canonical stage and omits a
        // missing or unknown one.
        stage: targetStage,
        volumeMl: form.volumeMl,
        note: form.note,
        temperatureC: typedTempToCelsiusInput(
          form.temperatureC,
          manualTempEntryUnitRef.current ?? temperatureUnit,
        ),
        humidityPct: form.humidityPct,
        vpdKpa: form.vpdKpa,
        occurredAt,
        details: maturityDetails,
        maturityEvidenceForm,
        hasCompanionMedia: Boolean(photoFile || videoFile),
        idempotencyKey: saveIdempotencyKeyRef.current,
        structuredReadings: form.action === "note" ? structuredReadings.values : null,
        // #3233's attach decision against the log's own time: the tent's
        // reading, #3233's no-recent marker, or neither.
        snapshotAttach:
          form.action === "note"
            ? resolveQuickLogV2SnapshotAttach({
                tentId: resolved.tentId ?? null,
                loaderStatus: tentSensorState.status,
                snapshot: tentSensorState.snapshot,
                growerTypedReading:
                  [form.temperatureC, form.humidityPct, form.vpdKpa].some(
                    (value) => (value ?? "").trim() !== "",
                  ) || Object.keys(structuredReadings.values).length > 0,
                logTime: occurredAt,
                saveNow: new Date(),
              })
            : null,
      });
      if (built.ok !== true) {
        setLocalError(reasonToMessage(built.reason));
        return;
      }
      if (!user?.id) {
        setLocalError(NOTE_RECOVERY_UNAVAILABLE);
        return;
      }
      exactManualSubmission = {
        recovery: {
          version: 1,
          ownerId: user.id,
          createdAt: occurredAt,
          payload: built.payload,
          resolved,
          attachments: { photo: photoFile !== null, video: videoFile !== null },
        },
        payload: built.payload,
        resolved,
        photoFile,
        videoFile,
        videoMeta,
        note: form.note,
        action: "note",
      };
      manualRetrySubmissionRef.current = exactManualSubmission;
    }
    if (exactManualSubmission) {
      if (!canContinueNote() || exactManualSubmission.recovery.ownerId !== user?.id) return;
      const claim = claimPendingQuickLogNote(exactManualSubmission.recovery);
      if (claim.status !== "claimed") {
        if (claim.status === "pending") restorePendingNote(claim.record);
        else {
          // No RPC was sent. Keep a new draft editable; never replace unreadable storage.
          if (!pendingManualSubmission) manualRetrySubmissionRef.current = null;
          else keepSubmissionLockedRef.current = true;
          setLocalError(NOTE_RECOVERY_UNAVAILABLE);
        }
        return;
      }
      exactManualSubmission.recovery = claim.record;
    }
    const releaseUnsentNote = () => {
      if (!exactManualSubmission) return;
      if (!pendingManualSubmission && clearPendingQuickLogNote(exactManualSubmission.recovery)) {
        manualRetrySubmissionRef.current = null;
      } else {
        keepSubmissionLockedRef.current = true;
        setExactRetryPending(true);
      }
    };
    const exactSubmission = exactWateringSubmission ?? exactManualSubmission;
    const submissionPhotoFile = exactSubmission ? exactSubmission.photoFile : photoFile;
    const submissionVideoFile = exactSubmission ? exactSubmission.videoFile : videoFile;
    const submissionVideoMeta = exactSubmission ? exactSubmission.videoMeta : videoMeta;
    const submissionNote = exactSubmission?.note ?? form.note;
    const submissionAction: QuickLogV2Action = exactSubmission?.action ?? saveAction;

    // An exact retry reuses its first upload: the replayed key returns the
    // original event, whose details.photo_url names that path.
    let uploadedPath: string | null = exactManualSubmission?.uploadedPath ?? null;
    if (submissionPhotoFile && !uploadedPath) {
      if (!resolved.growId) {
        await releaseUnsentWatering();
        releaseUnsentNote();
        setLocalError("Choose a target with grow context before attaching a photo.");
        return;
      }
      setSaveStatus("Uploading photo…");
      const upload = await uploadQuickLogPhoto(resolved.growId, submissionPhotoFile);
      if (exactSubmission && !canContinueNote()) {
        if (upload.ok) {
          try {
            await supabase.storage.from("diary-photos").remove([upload.path]);
          } catch {
            // Best effort only; the current session may no longer own this path.
          }
        }
        return;
      }
      if (!upload.ok) {
        await releaseUnsentWatering();
        releaseUnsentNote();
        if (exactWateringSubmission) setFailedWaterPhotoUpload(true);
        setLocalError((upload as { message: string }).message);
        setSaveStatus("");
        return;
      }
      if (exactWateringSubmission) setFailedWaterPhotoUpload(false);
      uploadedPath = upload.path;
    }
    if (uploadedPath && exactManualSubmission) {
      // The photo travels inside the single quicklog_save_manual write, so
      // its diary mirror is the only row (production QA 2026-10-14 saw the
      // mirror plus a second "Photo attached" companion insert).
      // Keep the upload on the in-memory lock first: an exact retry reuses it
      // whether or not the journal write below lands.
      exactManualSubmission.uploadedPath = uploadedPath;
      if (exactManualSubmission.payload.p_details?.photo_url !== uploadedPath) {
        const payloadWithPhoto: QuickLogV2SavePayload = {
          ...exactManualSubmission.payload,
          p_details: {
            ...(exactManualSubmission.payload.p_details ?? {}),
            photo_url: uploadedPath,
          },
        };
        // The RPC hashes p_details into its replay lock, so the journal a
        // reload restores must carry this exact payload before dispatch.
        const journaled = updatePendingQuickLogNotePayload(
          exactManualSubmission.recovery,
          payloadWithPhoto,
        );
        if (journaled.status !== "updated") {
          keepSubmissionLockedRef.current = true;
          setExactRetryPending(true);
          setLocalError(NOTE_RECOVERY_UNAVAILABLE);
          setSaveStatus("");
          return;
        }
        exactManualSubmission.payload = journaled.record.payload;
        exactManualSubmission.recovery = journaled.record;
      }
    }

    let res: Awaited<ReturnType<typeof save>>;
    if (wateringPayload) {
      if (!exactWateringSubmission) {
        throw new Error("Structured Water submission lock was not created.");
      }
      if (!canContinueNote() || exactWateringSubmission.recovery.ownerId !== user?.id) return;
      const claim = await claimPendingQuickLogWatering(exactWateringSubmission.recovery);
      // The claim waits on a cross-tab lock; an unmount or account change
      // (which remounts this sheet) must not dispatch from the old lifetime.
      if (!canContinueNote()) return;
      if (claim.status !== "claimed") {
        keepSubmissionLockedRef.current = true;
        setWateringRetryPending(true);
        if (claim.status === "blocked") setWateringRecoveryUnreadable(true);
        setLocalError(
          claim.status === "other_pending"
            ? STARTER_WATER_RECOVERY_PENDING
            : WATERING_RECOVERY_UNAVAILABLE,
        );
        return;
      }
      // The public-starter form in this tab can claim Water after this sheet
      // opens or while its photo uploads. Recheck before dispatch.
      const starterWater = readPendingStarterWater(exactWateringSubmission.recovery.ownerId);
      if (starterWater.status !== "empty") {
        if (uploadedPath) {
          await supabase.storage
            .from("diary-photos")
            .remove([uploadedPath])
            .catch(() => {});
        }
        await releaseUnsentWatering();
        setLocalError(
          starterWater.status === "pending"
            ? STARTER_WATER_RECOVERY_PENDING
            : STARTER_WATER_RECOVERY_UNAVAILABLE,
        );
        setSaveStatus("");
        return;
      }
      setSaveStatus("Saving watering…");
      const wateringResult = await writeQuickLogWateringTypedEvent(exactWateringSubmission.payload);
      if (!canContinueNote()) return;
      if (wateringResult.ok !== true) {
        if (uploadedPath) {
          await supabase.storage
            .from("diary-photos")
            .remove([uploadedPath])
            .catch(() => {});
        }
        if (!canContinueNote()) return;
        if (quickLogSaveRequiresHistoryCheck(wateringResult.reason)) {
          const marked = await markPendingQuickLogWateringHistoryCheck(
            exactWateringSubmission.recovery,
            wateringResult.reason,
            wateringResult.reviewTarget ?? null,
          );
          if (!canContinueNote()) return;
          if (marked.status === "marked") {
            wateringRetrySubmissionRef.current = {
              ...exactWateringSubmission,
              recovery: marked.record,
            };
          }
          // Every retry of this key gets the same refusal. Keep the claim and
          // the draft locked for Timeline review; an unmarked claim (storage
          // refused) still needs the unchanged journal cleared by discard.
          historyCheckRequiredRef.current = true;
          setHistoryCheckRequired(true);
          // A moved receipt links Timeline to where the entry lives now.
          setHistoryReviewScope(wateringResult.reviewTarget ?? null);
          setWateringRetryPending(false);
          setExactRetryPending(true);
          keepSubmissionLockedRef.current = true;
          const message = quickLogReasonToOperatorMessage(wateringResult.reason);
          setLocalError(message);
          toast.error(message);
          setSaveStatus("");
          return;
        }
        const correctable = mayCorrectRejectedWatering({
          reason: wateringResult.reason,
          priorClaim: pendingWateringSubmission !== null,
        });
        const clearance = correctable
          ? await reconcilePendingQuickLogWateringClear(exactWateringSubmission.recovery)
          : null;
        if (!canContinueNote()) return;
        // A previous unresolved claim can have committed before its reply was
        // lost. Even a later validation rejection cannot clear that claim.
        const released = clearance?.status === "cleared";
        if (released) {
          wateringRetrySubmissionRef.current = null;
          saveIdempotencyKeyRef.current = newQuickLogSaveKey();
        }
        setWateringRetryPending(!released);
        keepSubmissionLockedRef.current = !released;
        const message = released
          ? wateringFormReasonToHelper(wateringResult.reason)
          : WATERING_SAVE_FAILURE_MESSAGE;
        setLocalError(message);
        // A released rejection is a form correction, not a failed save.
        setNoteFirstSaveFailedMessage(released ? null : message);
        toast.error(message);
        setSaveStatus("");
        return;
      }
      setWateringRetryPending(false);
      // Decide from the revision this submission was minted against, not from
      // whether a submission was pending when Save was pressed: a failed first
      // attempt leaves this open's own submission pending for its retry.
      const mintedAgainst = wateringStarterRevisionRef.current;
      if (
        shouldClearPublicStarterDraftAfterWaterSave({
          priorWateringSubmission: mintedAgainst === null,
          storedDraft: readPublicQuickLogStarterDraft(),
          reviewedDraftId: mintedAgainst?.id,
          reviewedUpdatedAt: mintedAgainst?.updatedAt,
        })
      ) {
        clearPublicQuickLogStarterDraft();
      }
      trackQuickLogSuccess("water", { reused: wateringResult.reused });
      res = {
        ok: true,
        growEventId: wateringResult.eventId,
        environmentEventId: null,
        reused: wateringResult.reused,
      };
    } else {
      if (!exactManualSubmission) throw new Error("Note submission lock was not created.");
      // Re-read the same-tab claim after upload, and fence account/lifetime changes.
      if (!canContinueNote() || exactManualSubmission.recovery.ownerId !== user?.id) return;
      const claim = claimPendingQuickLogNote(exactManualSubmission.recovery);
      if (claim.status !== "claimed") {
        keepSubmissionLockedRef.current = true;
        setExactRetryPending(true);
        setLocalError(NOTE_RECOVERY_UNAVAILABLE);
        return;
      }
      setSaveStatus("Saving log…");
      res = await save(exactManualSubmission.payload, {
        telemetryIntent: submissionAction,
        verifyPersistedNote: pendingManualSubmission !== null,
        canContinueNote,
      });
      if (!canContinueNote()) return;
    }
    if (!res.ok) {
      // A known first-call validation rejection is safe to correct. Once an
      // earlier result was uncertain, a later rejection (e.g. access changed)
      // cannot prove that earlier submission did not commit.
      let unresolved = pendingManualSubmission !== null || res.definitiveRejected !== true;
      if (
        !unresolved &&
        exactManualSubmission &&
        !clearPendingQuickLogNote(exactManualSubmission.recovery)
      )
        unresolved = true;
      setExactRetryPending(unresolved);
      keepSubmissionLockedRef.current = unresolved;
      if (!unresolved) manualRetrySubmissionRef.current = null;
      // An unresolved note keeps its upload: the exact retry replays the same
      // payload, whose details.photo_url names this path.
      if (uploadedPath && !(unresolved && exactManualSubmission)) {
        await supabase.storage
          .from("diary-photos")
          .remove([uploadedPath])
          .catch(() => {});
      }
      if (exactSubmission && !canContinueNote()) return;
      const reason = res.reason || "save_failed";
      // Ambiguous outcomes stay with the durable Note/Watering recovery, which
      // keeps the original key until history is checked. Persisting that key in
      // this draft would resurrect it for a deliberate new entry afterwards
      // (quick-log-v2-exact-recovery "verified but subsequently edited").
      observationUnconfirmedRef.current =
        !quickLogSaveRequiresHistoryCheck(reason) &&
        reason !== "receipt_mismatch" &&
        reason !== "receipt_unverified" &&
        reason !== "receipt_target_moved";
      if (quickLogSaveRequiresHistoryCheck(reason) && exactManualSubmission) {
        const movedScope =
          reason === "receipt_target_moved" ? resolveQuickLogConfirmedScope(resolved, res) : null;
        const reviewTarget = movedScope
          ? { growId: movedScope.growId, tentId: movedScope.tentId, plantId: movedScope.plantId }
          : null;
        const marked = markPendingQuickLogNoteHistoryCheck(
          exactManualSubmission.recovery,
          reason,
          reviewTarget,
        );
        if (marked.status === "marked") {
          manualRetrySubmissionRef.current = {
            ...exactManualSubmission,
            recovery: marked.record,
          };
        }
        // Even when storage fails, keep this mounted sheet fail-closed.
        historyCheckRequiredRef.current = true;
        setHistoryCheckRequired(true);
        setHistoryReviewScope(reviewTarget);
      } else {
        historyCheckRequiredRef.current = false;
        setHistoryCheckRequired(false);
      }
      if (reason === "receipt_mismatch" && res.growEventId && res.persistedNote !== undefined) {
        const confirmedScope = resolveQuickLogConfirmedScope(resolved, res);
        const navigation = buildQuickLogTimelineNavTarget({
          growId: confirmedScope.growId,
          targetType: confirmedScope.targetType,
          targetId: confirmedScope.targetId,
          tentId: confirmedScope.tentId,
          plantId: confirmedScope.plantId,
          growEventId: res.growEventId,
        });
        if (navigation) setMismatchedReceipt({ note: res.persistedNote, navigation });
      }
      setLocalError(
        reason === "receipt_unverified"
          ? "The saved note could not be confirmed. Retry to check the original submission."
          : reason === "receipt_mismatch"
            ? "The saved note differs from this submission. It has not been confirmed; check its Timeline before making another entry."
            : reason === "receipt_target_moved"
              ? buildReceiptTargetMovedMessage(res, {
                  grows: Array.isArray(grows) ? grows : [],
                  tents,
                  plants,
                })
              : reason === "save_failed"
                ? QUICK_LOG_SAVE_FAILED_MESSAGE
                : reasonToMessage(reason),
      );
      // Only a plain failed save is retried from this sheet; history/receipt
      // outcomes point to Timeline instead.
      setNoteFirstSaveFailedMessage(
        reason === "save_failed" ? QUICK_LOG_SAVE_FAILED_MESSAGE : null,
      );
      setSaveStatus("");
      return;
    }

    const committedPlainNote =
      submissionAction === "note" &&
      exactManualSubmission != null &&
      QuickLogCommittedPlainNoteRules.isCommittedPlainNote({
        payload: exactManualSubmission.payload,
        attachments: exactManualSubmission.recovery.attachments,
        uploadedPath: exactManualSubmission.uploadedPath,
      });
    if (committedPlainNote && resolved.plantId && submissionNote.trim()) {
      const savedAt = new Date().toISOString();
      sessionNotesRef.current = [
        {
          plantId: resolved.plantId,
          note: submissionNote,
          eventType: "note",
          savedAt,
        },
        ...sessionNotesRef.current,
      ];
      if (user?.id) {
        QuickLogPlainNoteSessionCache.remember({
          ownerId: user.id,
          plantId: resolved.plantId,
          note: submissionNote,
          eventType: "note",
          savedAt,
        });
      }
    }

    setExactRetryPending(false);
    setHistoryCheckRequired(false);
    setPersistedNote(res.persistedNote);
    rememberConfirmedPlantTarget(resolved, user?.id ?? null);
    const confirmedScope = resolveQuickLogConfirmedScope(resolved, res);

    // The core grow event is committed. Rotate immediately, before any
    // best-effort attachment work, so a rejected media promise can never
    // leave the committed server key attached to a new editable draft.
    saveIdempotencyKeyRef.current = newQuickLogSaveKey();
    // A Watering keeps its measurements in wateringForm, so the stored draft
    // may still be another plant's unsaved note; only retire one this sheet owns.
    if (observationDraftOwnedRef.current) observationDraftSuppressedRef.current = true;
    observationUnconfirmedRef.current = false;
    setObservationDraftRestored(null);

    // The log row is committed from here on. Companion-media failures are
    // PARTIAL SUCCESS: the grower's entry is saved and must be presented as
    // saved (returning early here used to show a failure and invite a Retry
    // that re-ran the whole save — the duplication the idempotency key now
    // also guards against server-side).
    let mediaFailure: string | null = null;
    let mediaFailureAmbiguous = false;
    let photoAttached = false;
    let videoAttached = false;

    if (uploadedPath && confirmedScope.growId && exactManualSubmission) {
      // quicklog_save_manual already mirrored details.photo_url. This only
      // fills the legacy top-level column through the client write fence;
      // Timeline falls back to details.photo_url if the patch does not apply.
      photoAttached = true;
      if (res.growEventId) {
        try {
          const { data: patched, error: photoErr } = await supabase
            .from("diary_entries")
            .update({ photo_url: uploadedPath })
            .filter("details->>linked_grow_event_id", "eq", res.growEventId)
            .select("id");
          if (photoErr || !Array.isArray(patched) || patched.length !== 1) {
            console.warn("Quick Log companion photo_url normalization did not complete");
          }
        } catch (photoErr) {
          console.warn("Quick Log companion photo_url normalization did not complete", photoErr);
        }
        if (exactSubmission && !canContinueNote()) return;
      }
    } else if (uploadedPath && confirmedScope.growId) {
      const minted = globalThis.crypto?.randomUUID?.();
      const photoEntryId = typeof minted === "string" && minted.trim() !== "" ? minted : undefined;
      const photoEntry = await createPhotoDiaryEntry({
        growId: confirmedScope.growId,
        tentId: confirmedScope.tentId,
        plantId: confirmedScope.plantId,
        photoPath: uploadedPath,
        noteRaw: submissionNote,
        action: submissionAction,
        entryId: photoEntryId,
      });
      if (exactSubmission && !canContinueNote()) return;
      if (photoEntry.ok) {
        photoAttached = true;
        pendingAttachmentRef.current = null;
        setAttachmentRetryPending(false);
      } else {
        const failure = photoEntry as { message: string; ambiguous?: boolean };
        mediaFailure = failure.message;
        mediaFailureAmbiguous = failure.ambiguous === true;
        // A thrown insert is ambiguous: it may have committed before the
        // response was lost. Keep storage in that case so a persisted diary
        // row can never point at an object we deleted.
        if (!failure.ambiguous) {
          await supabase.storage
            .from("diary-photos")
            .remove([uploadedPath])
            .catch(() => {});
        } else if (photoEntryId) {
          pendingAttachmentRef.current = {
            entryId: photoEntryId,
            growId: confirmedScope.growId,
            tentId: confirmedScope.tentId,
            plantId: confirmedScope.plantId,
            photoPath: uploadedPath,
            noteRaw: submissionNote,
            action: submissionAction,
          };
          setAttachmentRetryPending(true);
        }
      }
    }

    // Photo cleanup above can await storage after a failed companion write.
    // Recheck before starting the next write, not only after it resolves.
    if (exactSubmission && !canContinueNote()) return;
    if (submissionVideoFile && submissionVideoMeta && confirmedScope.growId) {
      setSaveStatus("Uploading video…");
      const upload = await uploadQuickLogVideo(confirmedScope.growId, submissionVideoFile);
      if (exactSubmission && !canContinueNote()) {
        if (upload.ok) {
          try {
            await supabase.storage.from("diary-videos").remove([upload.path]);
          } catch {
            // Best effort only; the current session may no longer own this path.
          }
        }
        return;
      }
      if (!upload.ok) {
        mediaFailure = (upload as { message: string }).message;
        videoAttachmentFailureRef.current = mediaFailure;
      } else {
        const videoEntry = await createVideoDiaryEntry({
          growId: confirmedScope.growId,
          tentId: confirmedScope.tentId,
          plantId: confirmedScope.plantId,
          videoPath: upload.path,
          mime: submissionVideoMeta.mime,
          sizeBytes: submissionVideoMeta.sizeBytes,
          durationS: submissionVideoMeta.durationS,
          noteRaw: submissionNote,
          action: submissionAction,
        });
        if (exactSubmission && !canContinueNote()) return;
        if (videoEntry.ok) {
          videoAttached = true;
          videoAttachmentFailureRef.current = null;
        } else {
          const failure = videoEntry as { message: string; ambiguous?: boolean };
          if (!failure.ambiguous) {
            await supabase.storage
              .from("diary-videos")
              .remove([upload.path])
              .catch(() => {});
          }
          mediaFailure = failure.message;
          mediaFailureAmbiguous = failure.ambiguous === true;
          videoAttachmentFailureRef.current = failure.message;
        }
      }
    }

    if (exactSubmission && !canContinueNote()) return;
    let recoveryClearFailed = false;
    if (exactWateringSubmission) {
      const clearance = await reconcilePendingQuickLogWateringClear(
        exactWateringSubmission.recovery,
      );
      // Same fence as above: a sheet closed during the locked clear must not
      // confirm, refresh, or announce the save from its old lifetime.
      if (!canContinueNote()) return;
      recoveryClearFailed =
        clearance.status !== "cleared" && clearance.status !== "already_cleared";
      setWateringStorageFence(recoveryClearFailed);
      confirmedWateringRecoveryRef.current = recoveryClearFailed
        ? exactWateringSubmission.recovery
        : null;
      if (recoveryClearFailed) setLocalError(WATERING_RECOVERY_CLEAR_FAILED);
      wateringRetrySubmissionRef.current = null;
      keepSubmissionLockedRef.current = recoveryClearFailed;
    }
    if (exactManualSubmission) {
      recoveryClearFailed = !clearPendingQuickLogNote(exactManualSubmission.recovery);
      setNoteStorageFence(recoveryClearFailed);
      confirmedNoteRecoveryRef.current = recoveryClearFailed
        ? exactManualSubmission.recovery
        : null;
      if (recoveryClearFailed) setLocalError(NOTE_RECOVERY_CLEAR_FAILED);
      manualRetrySubmissionRef.current = null;
    }
    if (user?.id && observationDraftOwnedRef.current) {
      clearBrowserSessionFormDraft(user.id, QUICK_LOG_OBSERVATION_DRAFT_FORM_ID);
    }
    const successMessage =
      submissionAction === "water"
        ? photoAttached
          ? videoAttached
            ? "Watering, photo, and video saved"
            : "Watering and photo saved"
          : videoAttached
            ? "Watering and video saved"
            : WATERING_SAVE_SUCCESS_MESSAGE
        : photoAttached
          ? videoAttached
            ? "Log, photo, and video saved"
            : "Log and photo saved"
          : videoAttached
            ? "Log and video saved"
            : "Log saved";
    setSaveStatus(successMessage);
    if (mediaFailure && !recoveryClearFailed) {
      // Non-blocking notice: the entry is saved; only the attachment failed.
      setLocalError(
        mediaFailureAmbiguous
          ? `Log saved — attachment status uncertain: ${mediaFailure}`
          : `Log saved — attachment failed: ${mediaFailure}`,
      );
    } else if (exactWateringSubmission && waterPhotoOmitted && !recoveryClearFailed) {
      setLocalError(
        "Watering saved. This tab did not attach the photo. Check Timeline before adding it separately.",
      );
    }
    showTimelineConfirmation(
      successMessage,
      {
        growId: confirmedScope.growId,
        targetType: confirmedScope.targetType,
        targetId: confirmedScope.targetId,
        tentId: confirmedScope.tentId,
        plantId: confirmedScope.plantId,
        growEventId: (res as { growEventId?: string | null }).growEventId ?? null,
      },
      // Only a confirmed note save carries persistedNote; Water keeps its fixed message.
      buildQuickLogNoteSavedToast(res.persistedNote).description,
      Boolean(mediaFailure),
    );
    applyQuickLogV2Refresh(queryClient, {
      targetType: resolved.targetType as "plant" | "tent",
      targetId: resolved.targetId as string,
      tentId: resolved.tentId ?? null,
    });
    // Notify Timeline-style listeners that a new entry exists so the
    // local-state Timeline page can refetch. Dispatched once per
    // successful save, after every required write (log + optional photo)
    // has resolved.
    dispatchQuickLogV2EntryCreated({
      createdAt: new Date().toISOString(),
      growEventId: (res as { growEventId?: string | null }).growEventId ?? null,
      source: submissionAction === "water" ? "quick_log_v2_water" : "quick_log_v2",
    });
    resetPhotoSelection();
    resetVideoSelection();
    setPostSave({
      growEventId: (res as { growEventId?: string | null }).growEventId ?? null,
      growId: confirmedScope.growId,
      targetType: confirmedScope.targetType,
      targetId: confirmedScope.targetId,
      tentId: confirmedScope.tentId,
      action: submissionAction,
      message: buildQuickLogPostSaveMessage(submissionAction, photoAttached),
      savedAt: new Date().toISOString(),
    });
  };

  async function handleAttachmentRetry() {
    const pending = pendingAttachmentRef.current;
    if (!pending || photoDiaryInFlightRef.current) return;
    const photoEntry = await createPhotoDiaryEntry(pending);
    if (pendingAttachmentRef.current !== pending) return;
    if (!photoEntry.ok) {
      const failure = photoEntry as { message: string; ambiguous?: boolean };
      setLocalError(
        failure.ambiguous
          ? `Log saved — attachment status uncertain: ${failure.message}`
          : `Log saved — attachment failed: ${failure.message}`,
      );
      return;
    }
    pendingAttachmentRef.current = null;
    setAttachmentRetryPending(false);
    if (recoveryStorageFence) {
      setLocalError(
        wateringStorageFence
          ? WATERING_RECOVERY_CLEAR_FAILED
          : feedingStorageFence
            ? FEEDING_RECOVERY_CLEAR_FAILED
            : NOTE_RECOVERY_CLEAR_FAILED,
      );
    } else if (videoAttachmentFailureRef.current) {
      setLocalError(`Log saved — attachment failed: ${videoAttachmentFailureRef.current}`);
    } else {
      setLocalError(null);
    }
    applyQuickLogV2Refresh(queryClient, {
      targetType: pending.plantId ? "plant" : "tent",
      targetId: pending.plantId ?? pending.tentId ?? pending.growId,
      tentId: pending.tentId,
    });
    dispatchQuickLogV2EntryCreated({
      createdAt: new Date().toISOString(),
      growEventId: null,
      source: pending.action === "water" ? "quick_log_v2_water" : "quick_log_v2",
    });
  }

  /**
   * Post-save "Log another" — rotates the client idempotency key and
   * clears the just-saved summary + event-specific draft so a fresh
   * save cycle can proceed. Preserves the selected target so the
   * grower doesn't lose their place.
   */
  async function handleRecheckNoteStorage() {
    if (!postSave || !recoveryStorageFence || saveInFlightRef.current) return;
    const lifetime = noteLifetimeRef.current;
    const confirmedFeeding = confirmedFeedingRecoveryRef.current;
    if (confirmedFeeding) {
      const current = readPendingQuickLogFeeding(confirmedFeeding.ownerId);
      const cleared =
        current.status === "empty" ||
        (current.status === "pending" && clearPendingQuickLogFeeding(confirmedFeeding));
      if (!cleared) {
        setLocalError(FEEDING_RECOVERY_CLEAR_FAILED);
        return;
      }
      confirmedFeedingRecoveryRef.current = null;
      setFeedingStorageFence(false);
      setLocalError(null);
      return;
    }
    const confirmedWatering = confirmedWateringRecoveryRef.current;
    if (confirmedWatering) {
      // Hold the same-tick guard across the locked clear so a second click
      // cannot race it, and treat a concurrent clear as success.
      saveInFlightRef.current = true;
      let clearance: Awaited<ReturnType<typeof reconcilePendingQuickLogWateringClear>>;
      try {
        clearance = await reconcilePendingQuickLogWateringClear(confirmedWatering);
      } finally {
        if (lifetime.active) saveInFlightRef.current = false;
      }
      if (!lifetime.active || noteLifetimeRef.current !== lifetime) return;
      const cleared = clearance.status === "cleared" || clearance.status === "already_cleared";
      if (!cleared) {
        setLocalError(WATERING_RECOVERY_CLEAR_FAILED);
        return;
      }
      confirmedWateringRecoveryRef.current = null;
      setWateringStorageFence(false);
      setLocalError(null);
      return;
    }
    const confirmed = confirmedNoteRecoveryRef.current;
    if (!confirmed) return;
    const current = readPendingQuickLogNote(confirmed.ownerId);
    // Another sheet may already have cleared the same confirmed operation,
    // or removal may have succeeded before its read-back became unavailable.
    const cleared =
      current.status === "empty" ||
      (current.status === "pending" && clearPendingQuickLogNote(confirmed));
    if (!cleared) {
      setLocalError(NOTE_RECOVERY_CLEAR_FAILED);
      return;
    }
    // The server receipt is already confirmed. This action only clears that
    // exact recovery identity; it must never submit the Note again.
    confirmedNoteRecoveryRef.current = null;
    setNoteStorageFence(false);
    setLocalError(null);
  }

  const historyDrafts = [
    manualRetrySubmissionRef.current,
    feedingRetrySubmissionRef.current,
    wateringRetrySubmissionRef.current,
  ].filter((draft) => draft !== null);
  const historyDraftOwnerId =
    historyDrafts.length === 1 ? historyDrafts[0]?.recovery.ownerId : null;
  // A ref update does not repaint the button after a synchronous restoration.
  // The handler retains the authoritative same-tick in-flight ref guard.
  const historyDiscardAllowed = canDiscardQuickLogHistoryDraft({
    historyCheckRequired,
    inFlight: recoveryStorageFence || saving || feedingSaving || wateringSaving,
    currentOwnerId: user?.id,
    draftOwnerId: historyDraftOwnerId,
  });
  async function handleDiscardHistoryDraft() {
    const pending = manualRetrySubmissionRef.current;
    const pendingFeed = feedingRetrySubmissionRef.current;
    const pendingWater = wateringRetrySubmissionRef.current;
    if (
      !historyDiscardAllowed ||
      saveInFlightRef.current ||
      [pending, pendingFeed, pendingWater].filter((draft) => draft !== null).length !== 1
    )
      return;
    if (pending && !clearPendingQuickLogNote(pending.recovery)) {
      setLocalError(QUICK_LOG_HISTORY_DISCARD_FAILED);
      return;
    }
    if (pendingFeed && !clearPendingQuickLogFeeding(pendingFeed.recovery)) {
      setLocalError(QUICK_LOG_HISTORY_DISCARD_FAILED);
      return;
    }
    if (pendingWater) {
      const lifetime = noteLifetimeRef.current;
      saveInFlightRef.current = true;
      let clearance: Awaited<ReturnType<typeof reconcilePendingQuickLogWateringHistoryDiscard>>;
      try {
        clearance = await reconcilePendingQuickLogWateringHistoryDiscard(pendingWater.recovery);
      } finally {
        saveInFlightRef.current = false;
      }
      if (
        !lifetime.active ||
        noteLifetimeRef.current !== lifetime ||
        wateringRetrySubmissionRef.current !== pendingWater
      )
        return;
      if (clearance.status !== "cleared" && clearance.status !== "already_cleared") {
        setLocalError(QUICK_LOG_HISTORY_DISCARD_FAILED);
        return;
      }
    }
    // Explicit abandonment after history review, never a confirmed server receipt.
    saveIdempotencyKeyRef.current = newQuickLogSaveKey();
    handleLogAnother();
  }

  const unreadableWaterClearAllowed = mayClearUnreadableWaterRecovery({
    blocked: wateringRecoveryUnreadable,
    hasReadableRecord: false,
    ownerId: user?.id,
    inFlight: recoveryStorageFence || saving || feedingSaving || wateringSaving,
  });
  // The grower checked Timeline and clears an unreadable typed Water key. The
  // stored record is never replayed, and an in-memory locked Water is dropped
  // (new key) rather than resent; a readable record found instead goes to Retry.
  async function handleClearUnreadableWatering() {
    const ownerId = user?.id;
    if (!ownerId || !unreadableWaterClearAllowed || saveInFlightRef.current) return;
    const lifetime = noteLifetimeRef.current;
    saveInFlightRef.current = true;
    let outcome: ReturnType<typeof unreadableWaterRecoveryOutcome>;
    try {
      outcome = unreadableWaterRecoveryOutcome(
        await clearUnreadablePendingQuickLogWatering(ownerId),
      );
    } finally {
      saveInFlightRef.current = false;
    }
    if (!lifetime.active || noteLifetimeRef.current !== lifetime) return;
    if (outcome === "still_blocked") {
      setLocalError(QUICK_LOG_WATER_RECOVERY_UNREADABLE_CLEAR_FAILED);
      return;
    }
    setWateringRecoveryUnreadable(false);
    const current = readPendingQuickLogWatering(ownerId);
    if (current.status === "pending") {
      restorePendingWatering(current.record);
      return;
    }
    if (current.status === "blocked") {
      setWateringRecoveryUnreadable(true);
      setLocalError(WATERING_RECOVERY_UNAVAILABLE);
      return;
    }
    if (wateringRetrySubmissionRef.current) {
      saveIdempotencyKeyRef.current = newQuickLogSaveKey();
      handleLogAnother();
      return;
    }
    setLocalError(null);
  }

  function handleLogAnother() {
    if (recoveryStorageFence) return;
    pendingAttachmentRef.current = null;
    setAttachmentRetryPending(false);
    videoAttachmentFailureRef.current = null;
    setRestoredMediaPending(false);
    idempotencyKeyRef.current = rotateQuickLogIdempotencyKey(idempotencyKeyRef.current);
    setPostSave(null);
    setLocalError(null);
    setSaveStatus("");
    // Keep the activity as well as the target (#2172): a grower logging a
    // second Feed should land on the Feed form. The cleared feeding form and
    // defaults flag below let the post-save recipe prefill apply again.
    setForm((prev) => ({
      ...EMPTY_QUICKLOG_V2_FORM,
      selectedKey: defaultTargetKey ?? prev.selectedKey,
      action: prev.action,
    }));
    setReadingTimeLocal("");
    setStructuredInput(EMPTY_STRUCTURED_READING_INPUT);
    soilTempEntryUnitRef.current = null;
    setVisitMode("fast_check");
    manualTempEntryUnitRef.current = null;
    // Same reason as the open reset: "Log another" begins a new draft, and its
    // note is empty, so no chip has authored anything in it yet.
    chipAuthoredStatusRef.current = null;
    setFeedingForm(EMPTY_QUICKLOG_FEEDING_FORM);
    feedingTempEntryUnitRef.current = null;
    setWateringForm(EMPTY_QUICKLOG_WATERING_FORM);
    wateringTempEntryUnitRef.current = null;
    clearLargeWaterConfirmation();
    setWateringRetryPending(false);
    setFailedWaterPhotoUpload(false);
    setWaterPhotoOmitted(false);
    setExactRetryPending(false);
    historyCheckRequiredRef.current = false;
    setHistoryCheckRequired(false);
    setHistoryReviewScope(null);
    setPersistedNote(undefined);
    setMismatchedReceipt(null);
    manualRetrySubmissionRef.current = null;
    feedingRetrySubmissionRef.current = null;
    setSubmissionLocked(false);
    wateringRetrySubmissionRef.current = null;
    submissionLockedRef.current = false;
    keepSubmissionLockedRef.current = false;
    setMaturityEvidenceForm(EMPTY_QUICK_LOG_MATURITY_EVIDENCE_FORM);
    setFeedingDefaultsApplied(false);
    setWaterPrefill(null);
    setWateringVolumeDefaultsApplied(false);
    resetPhotoSelection();
    resetVideoSelection();
  }

  function handleReviewMismatchedReceipt() {
    if (!mismatchedReceipt || saveInFlightRef.current) return;
    const pending = manualRetrySubmissionRef.current;
    if (pending && !clearPendingQuickLogNote(pending.recovery)) {
      setLocalError(NOTE_RECOVERY_UNAVAILABLE);
      return;
    }
    // The grower deliberately opens the verified existing record for review.
    // This is a resolution action, never a successful receipt for this draft.
    manualRetrySubmissionRef.current = null;
    // The words are already saved; a restored draft would save them again
    // under a new key. Another plant's unsaved draft is not this record's.
    if (observationDraftOwnedRef.current) {
      observationDraftSuppressedRef.current = true;
      if (user?.id) {
        clearBrowserSessionFormDraft(user.id, QUICK_LOG_OBSERVATION_DRAFT_FORM_ID);
      }
    }
    keepSubmissionLockedRef.current = false;
    submissionLockedRef.current = false;
    setSubmissionLocked(false);
    setExactRetryPending(false);
    onOpenChange(false);
    const { navigation } = mismatchedReceipt;
    navigateToTimeline(navigation.href, navigation.hash, navigation.path);
  }

  /**
   * Intercept Sheet open-state changes so backdrop / escape / swipe
   * dismissals cannot close the sheet mid-save. Opening is always
   * allowed. Closing is blocked while a save flag or
   * either sync in-flight ref is claimed; in that case we surface a
   * short, non-blocking toast so the grower knows why the dismissal
   * was refused.
   */
  function handleSheetOpenChange(next: boolean) {
    if (!next) {
      if (manualRetrySubmissionRef.current || feedingRetrySubmissionRef.current) {
        toast.message(
          historyCheckRequired
            ? QUICK_LOG_HISTORY_REVIEW_CLOSE_COPY
            : "Resolve the original save with Retry before closing or making changes.",
        );
        return;
      }
      const blocked = shouldBlockQuickLogClose({
        saving: saving || feedingSaving || wateringSaving,
        inFlight: saveInFlightRef.current || photoDiaryInFlightRef.current,
      });
      if (blocked) {
        toast.message(QUICK_LOG_CLOSE_BLOCKED_HINT);
        return;
      }
      resetVideoSelection();
    }
    onOpenChange(next);
  }

  /**
   * The consent banner sits outside this sheet. Answering it is not a
   * dismissal: the sheet and the typed note stay (VER-543). A backdrop tap
   * still closes the sheet as before.
   */
  function keepOpenOnConsentBannerTap(event: {
    target: EventTarget | null;
    preventDefault(): void;
  }) {
    if (isInsideAnalyticsConsentBanner(event.target)) event.preventDefault();
  }

  return (
    <Sheet open={open} onOpenChange={handleSheetOpenChange}>
      <SheetContent
        ref={setSheetContentNode}
        side="bottom"
        className={QuickLogSheetSaveFooterRules.sheetClassName()}
        style={QuickLogSheetSaveFooterRules.sheetFrameStyle(
          keyboardOcclusionPx,
          visualViewportHeight,
        )}
        aria-describedby="qlv2-sheet-description"
        onCloseAutoFocus={restoreOpenerFocus}
        onOpenAutoFocus={handleSheetOpenAutoFocus}
        onInteractOutside={keepOpenOnConsentBannerTap}
      >
        {diaryEntries.source}
        <div
          data-testid="qlv2-sheet-scroll"
          className={QuickLogSheetSaveFooterRules.scrollClassName()}
        >
        <SheetHeader>
          <SheetTitle>Quick Log</SheetTitle>
          <p id="qlv2-sheet-description" className="text-sm text-muted-foreground">
            Capture what changed. Add detail only if it helps.
          </p>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {isLoadingContext && (
            <div
              role="status"
              data-testid="qlv2-context-loading"
              className="rounded-md border border-border bg-muted/30 p-3 text-sm text-muted-foreground"
            >
              Loading your plants and tents…
            </div>
          )}
          {hasFetchError && (
            <div
              role="alert"
              aria-live="assertive"
              data-testid="qlv2-context-error"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive flex items-center justify-between gap-2"
            >
              <span>Could not load your plants and tents.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="qlv2-context-retry"
                aria-label="Retry loading plants and tents"
                onClick={() => {
                  plantsQ.refetch?.();
                  tentsQ.refetch?.();
                }}
              >
                Retry
              </Button>
            </div>
          )}
          {hasNoTargets && (
            <div
              role="status"
              data-testid="qlv2-context-empty"
              className="rounded-md border border-border bg-muted/30 p-3 text-sm space-y-2"
            >
              <p className="text-foreground">No plants or tents are available for this log.</p>
              <p className="text-muted-foreground">
                Add a plant or tent first, then come back to Quick Log.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="/plants"
                  data-testid="qlv2-context-empty-add-plant"
                  className="text-sm px-3 min-h-11 inline-flex items-center rounded-md border border-border/60 hover:bg-secondary/60 touch-manipulation"
                >
                  Add a plant
                </a>
                <a
                  href="/tents"
                  data-testid="qlv2-context-empty-add-tent"
                  className="text-sm px-3 min-h-11 inline-flex items-center rounded-md border border-border/60 hover:bg-secondary/60 touch-manipulation"
                >
                  Add a tent
                </a>
              </div>
            </div>
          )}

          {targetButtonRow && (
            <QuickLogTargetButtons
              row={targetButtonRow}
              disabled={submissionLocked}
              onSelect={selectTargetButton}
            />
          )}

          <div>
            <Label htmlFor="qlv2-target">Target</Label>
            <Select
              value={form.selectedKey ?? ""}
              onValueChange={selectTarget}
              disabled={contextBlocked || submissionLocked}
            >
              <SelectTrigger
                id="qlv2-target"
                aria-label="Choose plant or tent for this Quick Log"
                aria-describedby="qlv2-target-help"
              >
                <SelectValue
                  placeholder={
                    isLoadingContext
                      ? "Loading…"
                      : hasFetchError
                        ? "Could not load targets"
                        : hasNoTargets
                          ? "No plants or tents yet"
                          : "Choose a tent or plant"
                  }
                />
              </SelectTrigger>
              <SelectContent
                data-testid="qlv2-target-content"
                // Keep filter focus from collapsing the list (Radix Select).
                onCloseAutoFocus={(event) => {
                  if (showTargetFilter && targetFilterQuery.trim()) {
                    event.preventDefault();
                  }
                }}
              >
                {showTargetFilter && (
                  <div
                    className="sticky top-0 z-10 bg-popover p-2 border-b border-border/60"
                    // Pointer/keyboard must not dismiss or steal Select typeahead.
                    onPointerDown={(event) => event.preventDefault()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <Input
                      value={targetFilterQuery}
                      onChange={(event) => setTargetFilterQuery(event.target.value)}
                      placeholder="Filter plants or tents…"
                      aria-label="Filter Quick Log targets"
                      data-testid="qlv2-target-filter"
                      className="h-9"
                      autoComplete="off"
                    />
                  </div>
                )}
                {tentContextId ? (
                  <>
                    {filteredInTentPlants.length > 0 && (
                      <SelectGroup data-testid="qlv2-target-group-in-tent">
                        <SelectLabel>In this tent</SelectLabel>
                        {filteredInTentPlants.map((o) => (
                          <SelectItem key={`${o.type}:${o.id}`} value={`${o.type}:${o.id}`}>
                            {formatQuickLogV2TargetOptionLabel(o, tentNameById)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                    {filteredOtherTargets.length > 0 && (
                      <SelectGroup data-testid="qlv2-target-group-other">
                        <SelectLabel>Other</SelectLabel>
                        {filteredOtherTargets.map((o) => (
                          <SelectItem key={`${o.type}:${o.id}`} value={`${o.type}:${o.id}`}>
                            {formatQuickLogV2TargetOptionLabel(o, tentNameById)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                  </>
                ) : growScopedPartitions.growId ? (
                  <>
                    {filteredInGrowTargets.length > 0 && (
                      <SelectGroup data-testid="qlv2-target-group-in-grow">
                        <SelectLabel>In this grow</SelectLabel>
                        {filteredInGrowTargets.map((o) => (
                          <SelectItem key={`${o.type}:${o.id}`} value={`${o.type}:${o.id}`}>
                            {formatQuickLogV2TargetOptionLabel(o, tentNameById)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                    {filteredOtherGrowTargets.length > 0 && (
                      <SelectGroup data-testid="qlv2-target-group-other-grows">
                        <SelectLabel>Other grows</SelectLabel>
                        {filteredOtherGrowTargets.map((o) => (
                          <SelectItem key={`${o.type}:${o.id}`} value={`${o.type}:${o.id}`}>
                            {formatQuickLogV2TargetOptionLabel(o, tentNameById)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                  </>
                ) : (
                  filteredTargetOptions.map((o) => (
                    <SelectItem key={`${o.type}:${o.id}`} value={`${o.type}:${o.id}`}>
                      {formatQuickLogV2TargetOptionLabel(o, tentNameById)}
                    </SelectItem>
                  ))
                )}
                {showTargetFilter &&
                  filteredTargetOptions.length === 0 &&
                  targetFilterQuery.trim() !== "" && (
                    <div
                      className="px-2 py-3 text-sm text-muted-foreground"
                      data-testid="qlv2-target-filter-empty"
                    >
                      No matching targets.
                    </div>
                  )}
              </SelectContent>
            </Select>
            <p id="qlv2-target-help" className="mt-1 text-sm text-muted-foreground">
              Choose where this log belongs.
            </p>
            <label className="mt-3 block text-sm text-muted-foreground" htmlFor="qlv2-reading-time">
              Reading time
              <input
                id="qlv2-reading-time"
                type="datetime-local"
                value={readingTimeLocal || readingTimeNowLocal}
                max={readingTimeNowLocal || undefined}
                onChange={(event) => setReadingTimeLocal(event.target.value)}
                aria-describedby="qlv2-reading-time-help"
                data-testid="qlv2-reading-time"
                className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm text-foreground"
              />
            </label>
            <p id="qlv2-reading-time-help" className="mt-1 text-xs text-muted-foreground">
              {readingTimeLocal ? "Saved at the time shown." : "Now, unless you change it."}
            </p>
            {selectedTargetMissing && (
              <p
                className="mt-2 rounded-md border border-border/60 bg-secondary/20 p-2 text-sm text-muted-foreground"
                data-testid="qlv2-missing-target-help"
              >
                Start by choosing a plant or tent above.
              </p>
            )}
            {showRecentTargetSuggestion && recentTargetSuggestion && (
              <div
                data-testid="qlv2-recent-target-suggestion"
                className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-secondary/20 p-2.5 text-sm"
              >
                <span className="text-muted-foreground">
                  Continue with {recentTargetSuggestion.plantName}?
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  data-testid="qlv2-recent-target-accept"
                  onClick={() => {
                    if (contextBlocked || submissionLockedRef.current) return;
                    // Revalidate storage and all live relationships at click
                    // time. Opening the sheet is not consent, and consent for
                    // rendered plant A must never be reinterpreted for B.
                    const latestRecord = loadRecentTargetRecord(user?.id ?? null);
                    const current = resolveRecentTargetSuggestion({
                      record: latestRecord,
                      now: Date.now(),
                      visiblePlants: plants,
                      visibleGrows: grows,
                      visibleTents: tents,
                    });
                    if (!current) {
                      setRecentTargetSnapshot({
                        storageKey: recentTargetStorageKey,
                        record: latestRecord,
                      });
                      setRecentSuggestionDismissed(true);
                      return;
                    }
                    if (current.plantId !== recentTargetSuggestion.plantId) {
                      setRecentTargetSnapshot({
                        storageKey: recentTargetStorageKey,
                        record: latestRecord,
                      });
                      return;
                    }
                    const selectedKey = `plant:${current.plantId}`;
                    if (!options.some((option) => `${option.type}:${option.id}` === selectedKey)) {
                      setRecentSuggestionDismissed(true);
                      return;
                    }
                    setField("selectedKey", selectedKey);
                    setLocalError(null);
                    setSaveStatus("");
                    setRecentSuggestionDismissed(true);
                  }}
                >
                  Continue
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  data-testid="qlv2-recent-target-dismiss"
                  onClick={() => setRecentSuggestionDismissed(true)}
                >
                  Choose another
                </Button>
              </div>
            )}
            <QuickLogTargetPanel panel={targetPanel} />
          </div>

          <fieldset disabled={submissionLocked}>
            <GuidedGrowWalkPanel
              visitMode={visitMode}
              onVisitModeChange={(next) => {
                if (!submissionLockedRef.current) setVisitMode(next);
              }}
              targetOk={resolvedTarget.ok}
              tentId={resolvedTarget.ok ? (resolvedTarget.tentId ?? null) : null}
              targetType={resolvedTarget.ok ? (resolvedTarget.targetType ?? null) : null}
              stage={targetStage}
              testIdPrefix="qlv2"
              onApplyCloseoutToNote={(composed) => {
                if (submissionLockedRef.current) return;
                setForm((previous) => {
                  const existing = previous.note.trimEnd();
                  const nextNote = existing ? `${existing}\n\n${composed}` : composed;
                  return previous.note === nextNote ? previous : { ...previous, note: nextNote };
                });
              }}
            />
          </fieldset>

          {/* Hoisted above Action and the media pickers: on a plant-scoped
              draft the 3-tap status (open, tap a chip, Save) is the first
              control the grower reaches. Gating and the save path are unchanged. */}
          {showResponseCheck && (
            <div
              role="group"
              aria-label="Plant response check"
              data-testid="qlv2-response-chips"
              className="grid gap-2"
            >
              <p className="text-sm font-medium">How did the plant respond?</p>
              <div className="flex flex-wrap gap-2">
                {RESPONSE_CHECK_STATUSES.map((status) => (
                  <Button
                    key={status}
                    type="button"
                    variant={selectedResponseStatus === status ? "default" : "outline"}
                    size="sm"
                    disabled={
                      submissionLocked ||
                      (responseCheckOverflowByStatus.get(status) === true &&
                        selectedResponseStatus !== status)
                    }
                    aria-pressed={selectedResponseStatus === status}
                    data-testid={`qlv2-response-chip-${status.toLowerCase()}`}
                    onClick={() => {
                      const next = applyResponseCheck(form.note, status);
                      // Belt and braces: the chip is already disabled in this
                      // case, but never let a programmatic write exceed the
                      // limit the save path enforces.
                      if (next.length > NOTE_LIMIT) return;
                      chipAuthoredStatusRef.current = status;
                      setField("note", next);
                    }}
                  >
                    {status}
                  </Button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                {everyResponseCheckOverflows
                  ? "Your note is too long to add a response line. Shorten it first."
                  : "Better/Same/Worse records the plant response, not the grow action."}
              </p>
            </div>
          )}

          <div>
            <Label>Action</Label>
            <div
              className="mt-1 grid grid-cols-3 gap-2"
              role="group"
              aria-label="Quick Log action type"
            >
              <Button
                type="button"
                variant={form.action === "water" ? "default" : "outline"}
                disabled={submissionLocked}
                onClick={() => handleAction("water")}
              >
                Water
              </Button>
              <Button
                type="button"
                variant={form.action === "feed" ? "default" : "outline"}
                disabled={submissionLocked}
                onClick={() => handleAction("feed")}
              >
                Feed
              </Button>
              <Button
                type="button"
                variant={form.action === "note" ? "default" : "outline"}
                disabled={submissionLocked}
                onClick={() => handleAction("note")}
              >
                Note
              </Button>
            </div>
          </div>

          {observationDraftRestored ? (
            <p className="text-xs text-muted-foreground" data-testid="qlv2-draft-restored">
              {observationDraftRestored}
            </p>
          ) : null}

          {form.action === "feed" && (
            <div className="space-y-2">
              {feedingDefaultsApplied && feedingDefaults.label && (
                <div
                  data-testid="qlv2-feeding-defaults-label"
                  className="rounded-md border border-border/60 bg-secondary/30 px-3 py-2 text-sm text-muted-foreground"
                  role="note"
                >
                  {FEEDING_DEFAULTS_LABEL}
                </div>
              )}
              <QuickLogFeedingForm
                value={feedingForm}
                onChange={(next) => {
                  if (submissionLockedRef.current) return;
                  const prevWaterTempC = feedingForm.waterTempC.trim();
                  const nextWaterTempC = next.waterTempC.trim();
                  if (prevWaterTempC === "" && nextWaterTempC !== "") {
                    feedingTempEntryUnitRef.current = temperatureUnit;
                  } else if (nextWaterTempC === "") {
                    feedingTempEntryUnitRef.current = null;
                  }
                  setFeedingForm(next);
                  setLocalError(null);
                }}
                disabled={feedingSaving || wateringSaving || saving || submissionLocked}
                defaultsApplied={feedingDefaultsApplied}
                entryTemperatureUnit={feedingTempEntryUnitRef.current ?? temperatureUnit}
                ecFieldErrors={feedingEcGate?.fields}
                waterTemperatureError={feedWaterTemperatureMessage}
              />
            </div>
          )}

          {form.action === "water" && (
            <div className="space-y-2">
              {wateringVolumeDefaultsApplied && waterPrefill && wateringVolumeDefaults.label && (
                <div
                  data-testid="qlv2-watering-volume-defaults-label"
                  className="rounded-md border border-border/60 bg-secondary/30 px-3 py-2 text-sm text-muted-foreground"
                  role="note"
                >
                  {WATERING_VOLUME_DEFAULTS_LABEL}
                </div>
              )}
              <QuickLogWateringForm
                value={wateringForm}
                context={wateringContext}
                disabled={wateringSaving || feedingSaving || saving || submissionLocked}
                onChange={(next) => {
                  if (submissionLockedRef.current) return;
                  const prevWaterTempC = wateringForm.waterTempC.trim();
                  const nextWaterTempC = next.waterTempC.trim();
                  if (prevWaterTempC === "" && nextWaterTempC !== "") {
                    wateringTempEntryUnitRef.current = temperatureUnit;
                  } else if (nextWaterTempC === "") {
                    wateringTempEntryUnitRef.current = null;
                  }
                  if (next.volumeMl !== wateringForm.volumeMl) {
                    largeWaterSessionRef.current = { inFlight: false, confirmedKey: null };
                    setLargeWaterConfirmedKey(null);
                  }
                  setWateringForm(next);
                  setLocalError(null);
                }}
                entryTemperatureUnit={wateringTempEntryUnitRef.current ?? temperatureUnit}
                volumeError={retryPending ? null : (waterSaveGate?.fields.volume ?? null)}
                waterTemperatureError={waterTemperatureMessage}
                confirmedLargeWaterKey={largeWaterConfirmedKey}
                onConfirmLargeWater={(confirmationKey) => {
                  const next = confirmLargeWaterAmount(
                    largeWaterSessionRef.current,
                    confirmationKey,
                  );
                  largeWaterSessionRef.current = {
                    inFlight: next.inFlight,
                    confirmedKey: next.confirmedKey,
                  };
                  setLargeWaterConfirmedKey(next.confirmedKey);
                  if (next.save) void handleSave();
                }}
              />
              {wateringRetryPending && (
                <div
                  role="status"
                  className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm text-foreground"
                  data-testid="qlv2-watering-retry-lock"
                >
                  The first result is unresolved. Retry sends the exact same target, timestamp,
                  measurements and note. Closing or reloading keeps this record available in this
                  tab. Confirm it before choosing Log another.
                  {failedWaterPhotoUpload && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-2"
                      data-testid="qlv2-water-omit-failed-photo"
                      onClick={handleOmitFailedWaterPhoto}
                    >
                      Continue without failed photo
                    </Button>
                  )}
                </div>
              )}
              {volumeMissing && (
                <p
                  className="rounded-md border border-border/60 bg-secondary/20 p-2 text-sm text-muted-foreground"
                  data-testid="qlv2-missing-volume-help"
                >
                  Enter the amount watered before saving.
                </p>
              )}
            </div>
          )}

          {form.action !== "feed" && (
            <div>
              <Label htmlFor="qlv2-note">Note (optional)</Label>
              <Textarea
                ref={noteInputRef}
                id="qlv2-note"
                inputMode="text"
                enterKeyHint="enter"
                data-testid="qlv2-note"
                value={form.note}
                disabled={submissionLocked}
                maxLength={NOTE_LIMIT}
                aria-describedby="qlv2-note-helper qlv2-note-count"
                onChange={(e) => setField("note", e.target.value)}
                onInput={(e) => {
                  // Native input events (paste, dictation, programmatic
                  // dispatchEvent) can bypass React's synthetic onChange in
                  // some environments. Mirror the DOM value into state so the
                  // save payload always receives exactly what the grower
                  // visibly typed. Same A1 sync pattern as the legacy QuickLog
                  // note. Synchronization only — the note stays optional.
                  setField("note", (e.currentTarget as HTMLTextAreaElement).value);
                }}
                onCompositionEnd={(e) => {
                  // IME / dictation finalization: commit the composed value.
                  setField("note", (e.currentTarget as HTMLTextAreaElement).value);
                }}
                onBlur={(e) => {
                  // Last-chance sync before the grower taps Save.
                  setField("note", e.currentTarget.value);
                }}
                placeholder="What did you observe?"
              />
              <div className="mt-1 flex items-center justify-between gap-2 text-sm text-muted-foreground">
                <p id="qlv2-note-helper">Keep it short. Add more detail later from the timeline.</p>
                <p id="qlv2-note-count" aria-live="polite">
                  {noteLength}/{NOTE_LIMIT}
                </p>
              </div>
            </div>
          )}

          {form.action !== "feed" && (
            <div
              className="rounded-md border border-border p-3"
              data-testid="qlv2-photo-attachment"
            >
              <Label>Photo attachment</Label>
              {photoPreview ? (
                <div className="mt-2 space-y-2">
                  <img
                    src={photoPreview}
                    alt="Selected Quick Log photo preview"
                    className="aspect-[4/3] w-full rounded-md object-cover"
                    data-testid="qlv2-photo-preview"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submissionLocked || videoChecking}
                    onClick={resetPhotoSelection}
                    data-testid="qlv2-photo-remove"
                    aria-label="Remove selected Quick Log photo"
                  >
                    Remove photo
                  </Button>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submissionLocked || videoChecking}
                      aria-controls="qlv2-photo-camera-input"
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      {photoGate.takePhotoLabel}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={submissionLocked || videoChecking}
                      aria-controls="qlv2-photo-library-input"
                      onClick={() => libraryInputRef.current?.click()}
                    >
                      {photoGate.chooseLibraryLabel}
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">{photoGate.pickerHelperText}</p>
                </div>
              )}
              <input
                ref={cameraInputRef}
                id="qlv2-photo-camera-input"
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                aria-label={photoGate.cameraInputAriaLabel}
                tabIndex={-1}
                disabled={submissionLocked || videoChecking}
                onChange={handlePhotoInputChange}
                data-testid="qlv2-photo-camera-input"
              />
              <input
                ref={libraryInputRef}
                id="qlv2-photo-library-input"
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label={photoGate.libraryInputAriaLabel}
                tabIndex={-1}
                disabled={submissionLocked || videoChecking}
                onChange={handlePhotoInputChange}
                data-testid="qlv2-photo-library-input"
              />
            </div>
          )}

          {form.action !== "feed" && (
            <div
              className="rounded-md border border-border p-3"
              data-testid="qlv2-video-attachment"
            >
              <Label>Video attachment</Label>
              {videoPreview ? (
                <div className="mt-2 space-y-2">
                  <video
                    src={videoPreview}
                    controls
                    playsInline
                    preload="metadata"
                    className="aspect-video w-full rounded-md bg-black"
                    data-testid="qlv2-video-preview"
                    aria-label="Selected Quick Log video preview"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submissionLocked || videoChecking}
                    onClick={resetVideoSelection}
                    data-testid="qlv2-video-remove"
                    aria-label="Remove selected Quick Log video"
                  >
                    Remove video
                  </Button>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submissionLocked || videoChecking}
                    aria-controls="qlv2-video-input"
                    onClick={() => videoInputRef.current?.click()}
                  >
                    Choose video
                  </Button>
                  <p className="text-sm text-muted-foreground">
                    MP4, MOV, or WebM. Max 60 seconds and 100 MB. Optional.
                  </p>
                </div>
              )}
              <input
                ref={videoInputRef}
                id="qlv2-video-input"
                type="file"
                accept={ALLOWED_VIDEO_MIME_TYPES.join(",")}
                className="sr-only"
                aria-label="Choose a video from your library"
                tabIndex={-1}
                disabled={submissionLocked || videoChecking}
                onChange={handleVideoInputChange}
                data-testid="qlv2-video-input"
              />
              {videoChecking && (
                <p
                  role="status"
                  className="mt-2 text-sm text-muted-foreground"
                  data-testid="qlv2-video-checking"
                >
                  Checking video before save…
                </p>
              )}
            </div>
          )}

          <QuickLogMaturityEvidenceFields
            value={maturityEvidenceForm}
            onChange={(next) => {
              if (submissionLockedRef.current) return;
              setMaturityEvidenceForm(next);
              setLocalError(null);
            }}
            visible={showMaturityEvidence}
            disabled={saving || feedingSaving || wateringSaving || submissionLocked}
          />

          {form.action !== "feed" && (
            <details className="rounded-md border border-border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Manual sensor snapshot (optional)
              </summary>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor="qlv2-temp">
                    Temp (
                    {getTemperatureUnitSymbol(manualTempEntryUnitRef.current ?? temperatureUnit)})
                  </Label>
                  <Input
                    id="qlv2-temp"
                    inputMode="decimal"
                    value={form.temperatureC}
                    disabled={submissionLocked}
                    aria-invalid={Boolean(sensorFieldErrors.temperature) || undefined}
                    aria-describedby={sensorFieldErrors.temperature ? "qlv2-temp-error" : undefined}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (form.temperatureC.trim() === "" && next.trim() !== "") {
                        manualTempEntryUnitRef.current = temperatureUnit;
                      } else if (next.trim() === "") {
                        manualTempEntryUnitRef.current = null;
                      }
                      setField("temperatureC", next);
                    }}
                  />
                  {sensorFieldErrors.temperature && !retryPending && (
                    <p
                      id="qlv2-temp-error"
                      data-testid="qlv2-temp-error"
                      className="mt-1 text-sm text-destructive"
                      role="alert"
                    >
                      {sensorFieldErrors.temperature}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="qlv2-rh">RH (%)</Label>
                  <Input
                    id="qlv2-rh"
                    inputMode="decimal"
                    value={form.humidityPct}
                    disabled={submissionLocked}
                    aria-invalid={Boolean(sensorFieldErrors.humidity) || undefined}
                    aria-describedby={sensorFieldErrors.humidity ? "qlv2-rh-error" : undefined}
                    onChange={(e) => setField("humidityPct", e.target.value)}
                  />
                  {sensorFieldErrors.humidity && !retryPending && (
                    <p
                      id="qlv2-rh-error"
                      data-testid="qlv2-rh-error"
                      className="mt-1 text-sm text-destructive"
                      role="alert"
                    >
                      {sensorFieldErrors.humidity}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="qlv2-vpd">VPD (kPa)</Label>
                  <Input
                    id="qlv2-vpd"
                    inputMode="decimal"
                    value={form.vpdKpa}
                    disabled={submissionLocked}
                    aria-invalid={Boolean(sensorFieldErrors.vpd) || undefined}
                    aria-describedby={sensorFieldErrors.vpd ? "qlv2-vpd-error" : undefined}
                    onChange={(e) => setField("vpdKpa", e.target.value)}
                  />
                  {sensorFieldErrors.vpd && !retryPending && (
                    <p
                      id="qlv2-vpd-error"
                      data-testid="qlv2-vpd-error"
                      className="mt-1 text-sm text-destructive"
                      role="alert"
                    >
                      {sensorFieldErrors.vpd}
                    </p>
                  )}
                </div>
              </div>
              {form.action === "note" && (
                <div
                  className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"
                  data-testid="qlv2-structured-readings"
                >
                  {STRUCTURED_READING_FIELDS.map((field) => {
                    const id = `qlv2-${field.input}`;
                    const error = structuredReadings.errors.find((e) => e.key === field.key);
                    const flag = structuredReadings.flags.find((f) => f.key === field.key);
                    const unit = field.unit ?? getTemperatureUnitSymbol(soilTempEntryUnit);
                    return (
                      <div key={field.key}>
                        <Label htmlFor={id}>
                          {field.label} ({unit})
                        </Label>
                        <Input
                          id={id}
                          data-testid={id}
                          inputMode="decimal"
                          value={structuredInput[field.input]}
                          disabled={submissionLocked}
                          aria-invalid={Boolean(error) || undefined}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (field.input === "soilTemp") {
                              // Pin on the first typed character; release when cleared.
                              if (!value.trim()) soilTempEntryUnitRef.current = null;
                              else soilTempEntryUnitRef.current ??= temperatureUnit;
                            }
                            setStructuredInput((prev) => ({ ...prev, [field.input]: value }));
                          }}
                        />
                        {error ? (
                          <p
                            className="mt-1 text-sm text-destructive"
                            role="alert"
                            data-testid={`${id}-error`}
                          >
                            {error.message}
                          </p>
                        ) : flag ? (
                          <p className="mt-1 text-sm text-amber-500" data-testid={`${id}-flag`}>
                            {flag.chip}. {STRUCTURED_READING_COPY.checkValue}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="mt-2 text-sm text-muted-foreground">
                Source: manual. Leave blank to skip.
              </p>
            </details>
          )}

          {exactRetryPending && (
            <p
              role="status"
              data-testid="qlv2-exact-retry-lock"
              className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm"
            >
              {historyCheckRequired ? (
                <>
                  {QUICK_LOG_HISTORY_REVIEW_LOCK_COPY}
                  {historyReviewNavigation && (
                    <a
                      className="block underline"
                      data-testid="qlv2-history-review-link"
                      href={historyReviewNavigation.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {QUICK_LOG_HISTORY_REVIEW_LINK_LABEL}
                    </a>
                  )}
                  <span className="block mt-2">{QUICK_LOG_HISTORY_DISCARD_HELPER}</span>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2"
                    disabled={!historyDiscardAllowed}
                    onClick={() => void handleDiscardHistoryDraft()}
                  >
                    {QUICK_LOG_HISTORY_DISCARD_LABEL}
                  </Button>
                </>
              ) : (
                <>
                  The first result is unresolved. Retry sends the exact original entry. Resolve it
                  before changing the draft or closing; then choose Log another for a new entry.
                </>
              )}
            </p>
          )}

          {mismatchedReceipt && (
            <div className="rounded-md border border-amber-500/40 p-3 space-y-2">
              <p
                data-testid="qlv2-mismatched-note"
                className="text-sm whitespace-pre-wrap break-words"
              >
                {mismatchedReceipt.note === null
                  ? "The saved entry has no note text."
                  : `Currently saved note: ${mismatchedReceipt.note}`}
              </p>
              <Button
                type="button"
                variant="outline"
                data-testid="qlv2-review-saved-entry"
                disabled={saving || feedingSaving || wateringSaving}
                onClick={handleReviewMismatchedReceipt}
              >
                View saved entry
              </Button>
            </div>
          )}

          {archivedGrowActionBlock && (
            <p
              role="alert"
              data-testid="qlv2-archived-grow-block"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive"
            >
              {archivedGrowActionBlock}
            </p>
          )}

          {wateringRecoveryUnreadable && !postSave && (
            <div
              data-testid="qlv2-watering-unreadable-recovery"
              className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 space-y-2 text-sm text-foreground"
            >
              <p>{QUICK_LOG_WATER_RECOVERY_UNREADABLE_HELPER}</p>
              <a
                href={QUICK_LOG_WATER_RECOVERY_TIMELINE_HREF}
                target="_blank"
                rel="noopener noreferrer"
                className="block underline"
              >
                {QUICK_LOG_HISTORY_REVIEW_LINK_LABEL}
              </a>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="qlv2-watering-clear-unreadable"
                disabled={!unreadableWaterClearAllowed}
                onClick={() => void handleClearUnreadableWatering()}
              >
                {QUICK_LOG_WATER_RECOVERY_UNREADABLE_CLEAR_LABEL}
              </Button>
            </div>
          )}
          {localError && (
            <div
              role="alert"
              aria-live="assertive"
              data-testid="qlv2-error"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive flex items-center justify-between gap-2"
            >
              <span>{localError}</span>
              {postSave && recoveryStorageFence && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="qlv2-note-storage-recheck"
                  onClick={handleRecheckNoteStorage}
                >
                  Try again
                </Button>
              )}
              {attachmentRetryPending && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="qlv2-attachment-retry"
                  disabled={saveBusy || photoDiaryInFlightRef.current}
                  onClick={() => void handleAttachmentRetry()}
                >
                  Retry attachment
                </Button>
              )}
              {!postSave && !historyCheckRequired && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="qlv2-save-retry"
                  aria-label={
                    wateringRetryPending
                      ? "Retry the exact same watering record"
                      : exactRetryPending
                        ? "Retry the exact same entry"
                        : "Retry saving Quick Log"
                  }
                  disabled={
                    saveBusy || videoChecking || photoChecking || (contextBlocked && !retryPending)
                  }
                  onClick={handleSave}
                >
                  Retry
                </Button>
              )}
            </div>
          )}

          {restoredMediaPending && (
            <p
              data-testid="qlv2-pending-note-media"
              role="status"
              className="text-sm text-muted-foreground"
            >
              Original attachments are unavailable after reopening. Their status is unresolved;
              retry checks only the original {form.action === "water" ? "watering record" : "Note"}.
              Check its Timeline before adding the files separately.
            </p>
          )}

          {noteFirstSaveLabel && (
            <p
              role="status"
              className="text-sm text-muted-foreground"
              data-testid="qlv2-note-first-save-state"
              data-state={noteFirstSaveState}
            >
              {noteFirstSaveLabel}
            </p>
          )}

          <div className="sr-only" aria-live="polite" data-testid="qlv2-save-status">
            {saveStatus}
          </div>

        </div>
        </div>
          <div
            className={QuickLogSheetSaveFooterRules.footerClassName()}
            data-testid="qlv2-save-footer"
            data-save-clears-fab={String(QuickLogSheetSaveFooterRules.saveClearsFloatingAction())}
          >
            {repeatLastWatering && !postSave && (
              <Button
                type="button"
                variant="secondary"
                className="mb-2 w-full"
                data-testid="qlv2-repeat-last-watering"
                disabled={
                  saveBusy ||
                  retryPending ||
                  videoChecking ||
                  photoChecking ||
                  historyCheckRequired ||
                  Boolean(archivedGrowActionBlock)
                }
                onClick={handleRepeatLastWatering}
              >
                {QuickLogRepeatLastWateringRules.buttonLabel(
                  repeatLastWatering,
                  isWaterEntryUnit(wateringForm.volumeEntryUnit)
                    ? wateringForm.volumeEntryUnit
                    : loadWaterVolumeEntryUnit(),
                )}
              </Button>
            )}
          <div className="space-y-2 pt-2">
            {postSave ? (
              <div
                role="status"
                aria-live="polite"
                data-testid="qlv2-post-save"
                className="rounded-md border border-primary/40 bg-primary/5 p-3 space-y-2"
              >
                <p
                  className="text-sm font-semibold text-foreground"
                  data-testid="quick-log-post-save-title"
                >
                  {QUICK_LOG_POST_SAVE_TITLE}
                </p>
                <p
                  className="text-xs text-muted-foreground"
                  data-testid="quick-log-post-save-description"
                >
                  {buildQuickLogPostSaveDescription({
                    targetName: resolveQuickLogPostSaveTargetLabel(postSave, options),
                    tentName: null,
                    growName:
                      postSave.growId && Array.isArray(grows)
                        ? ((grows as Array<{ id?: string; name?: string }>).find(
                            (g) => g?.id === postSave.growId,
                          )?.name ?? null)
                        : null,
                    action: postSave.action,
                    photoAttached: /photo/i.test(postSave.message),
                  })}
                </p>
                {postSave.action === "note" && persistedNote !== undefined && (
                  <p
                    data-testid="qlv2-persisted-note"
                    className="text-sm whitespace-pre-wrap break-words"
                  >
                    {persistedNote === null
                      ? "Saved without note text."
                      : `Saved note: ${persistedNote}`}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={handleLogAnother}
                    disabled={recoveryStorageFence}
                    data-testid="quick-log-post-save-another"
                  >
                    {QUICK_LOG_POST_SAVE_ANOTHER_LABEL}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="flex-1"
                    onClick={() => handleSheetOpenChange(false)}
                    data-testid="quick-log-post-save-close"
                  >
                    {QUICK_LOG_POST_SAVE_CLOSE_LABEL}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p
                  id="qlv2-save-helper"
                  className="text-sm text-muted-foreground"
                  data-testid="qlv2-save-helper"
                >
                  {saveHelper}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleSheetOpenChange(false)}
                    disabled={saveBusy || exactRetryPending}
                  >
                    Cancel
                  </Button>
                  <span
                    className="max-w-[40%] truncate text-sm text-foreground"
                    data-testid="qlv2-save-target"
                  >
                    {(() => {
                      const chosen = options.find(
                        (option) => `${option.type}:${option.id}` === form.selectedKey,
                      );
                      return chosen
                        ? formatQuickLogV2TargetOptionLabel(chosen, tentNameById)
                        : "Choose a tent or plant";
                    })()}
                  </span>
                  <Button
                    type="button"
                    className="flex-1"
                    onClick={handleSave}
                    disabled={
                      saveBusy ||
                      videoChecking ||
                      photoChecking ||
                      historyCheckRequired ||
                      (contextBlocked && !retryPending) ||
                      (selectedTargetMissing && !retryPending) ||
                      (selectedTargetStale && !retryPending) ||
                      (criticalContentMissing && !retryPending) ||
                      (Boolean(waterFieldMessage) && !retryPending) ||
                      Boolean(feedingFieldMessage) ||
                      Boolean(largeWaterAssessment?.needsConfirmation) ||
                      Boolean(archivedGrowActionBlock)
                    }
                    aria-describedby="qlv2-save-helper"
                    data-testid="qlv2-save"
                  >
                    {saveBusy ? "Saving…" : retryPending ? "Retry exact record" : "Save"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
        {/* The consent banner (z-[100]) covers the sheet's bottom edge until it
            is answered; this strip lets Save scroll above it. */}
        <div
          aria-hidden="true"
          data-testid="qlv2-consent-banner-spacer"
          className={ANALYTICS_CONSENT_BANNER_SPACER_CLASS}
        />
      </SheetContent>
    </Sheet>
  );
}

function getSaveHelperMessage(input: {
  contextBlocked: boolean;
  isLoadingContext: boolean;
  hasFetchError: boolean;
  hasNoTargets: boolean;
  selectedTargetMissing: boolean;
  volumeMissing: boolean;
  waterFieldMessage: string | null;
  feedingFieldMessage?: string | null;
  largeWaterMessage?: string | null;
  criticalContentMissing: boolean;
  saving: boolean;
}): string {
  if (input.saving) return "Saving your Quick Log…";
  if (input.isLoadingContext) return "Loading plants and tents before saving.";
  if (input.hasFetchError) return "Retry loading plants and tents before saving.";
  if (input.hasNoTargets) return "Add a plant or tent before saving a Quick Log.";
  if (input.selectedTargetMissing) return "Choose a plant or tent before saving.";
  if (input.waterFieldMessage) return input.waterFieldMessage;
  if (input.feedingFieldMessage) return input.feedingFieldMessage;
  if (input.largeWaterMessage) return input.largeWaterMessage;
  if (input.volumeMissing) return "Watering logs need a volume before they can save.";
  if (input.criticalContentMissing) return QUICK_LOG_V2_EMPTY_CONTENT_HELPER;
  return "Ready to save when this log matches what happened.";
}

function reasonToMessage(reason: string): string {
  return quickLogReasonToOperatorMessage(reason);
}
