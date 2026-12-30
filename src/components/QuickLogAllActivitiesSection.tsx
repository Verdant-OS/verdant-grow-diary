/**
 * QuickLogAllActivitiesSection — shared, mountable Quick Log activity
 * surface for Verdant V0 (One-Tent Loop).
 *
 * Wires:
 *   QuickLogActivityPicker  (shared UI, shared taxonomy)
 *   useQuickLogActivitySave (shared safe RPC routing)
 *   buildDailyCheckSavedItems (shared "What was saved" labels)
 *
 * Presenter-focused. No duplicate activity taxonomy. No local
 * activity/label arrays. Business rules stay in src/lib/* and
 * src/constants/*.
 *
 * Safety fences:
 *   - Harvest is stage-gated in the picker and re-checked immediately
 *     before save. Missing, stale, or ineligible context never reaches RPC.
 *   - Manual sensor snapshot is intentionally deferred to the existing
 *     ManualSensorReadingCard path — this section shows the shared
 *     safety copy and links out; it does NOT persist a reading itself.
 *   - Unsaved draft selections never appear in "What was saved".
 *   - Failed saves never dispatch a timeline refresh and never render a
 *     confirmation card.
 *   - No recommendation, no health inference, no "safe to feed / train
 *     / defoliate", no harvest readiness, no diagnosis language.
 */
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { Link } from "@/lib/react-router-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import QuickLogActivityPicker from "@/components/QuickLogActivityPicker";
import QuickLogSymptomCheckFields from "@/components/QuickLogSymptomCheckFields";
import { useQuickLogActivitySave } from "@/hooks/useQuickLogActivitySave";
import { useAuth } from "@/store/auth";
import { isArchivedGrowNoteActivity } from "@/lib/archivedGrowQuickLogRules";
import { supabase } from "@/integrations/supabase/client";
import {
  createQuickLogPhotoDiaryEntry,
  hasConfirmedQuickLogPhotoDiaryEntryForOwner,
} from "@/lib/quickLogPhotoDiaryEntry";
import {
  buildQuickLogPhotoAttachmentRecoveryKey,
  clearQuickLogPhotoAttachmentRecoveryLock,
  getQuickLogPhotoAttachmentRecoveryRecord,
  hasQuickLogPhotoAttachmentRecoveryLock,
  recordQuickLogPhotoAttachmentRecoveryLock,
} from "@/lib/quickLogPhotoAttachmentRecovery";
import { validatePlantProfilePhotoFile } from "@/lib/plantProfilePhotoFileRules";
import { fileClaimsPng, validateQuickLogPngClaim } from "@/lib/quickLogPhotoContentRules";
import { dispatchQuickLogV2EntryCreated } from "@/lib/quickLogV2EntryCreatedEvent";
import {
  applyQuickLogV2Refresh,
  resolveQuickLogV2RefreshScope,
} from "@/lib/quickLogV2RefreshRules";
import { trackQuickLogSuccess } from "@/lib/quickLogSuccessTelemetry";
import {
  buildQuickLogSaveSignature,
  resolveQuickLogSaveKey,
  type QuickLogSaveKeyState,
} from "@/lib/quickLogSaveKeyPolicy";
import {
  ACTIVITY_RECOVERY_CLEAR_FAILED,
  ACTIVITY_RECOVERY_PENDING,
  ACTIVITY_RECOVERY_REJECTED_CLEAR_FAILED,
  ACTIVITY_RECOVERY_RETRY_REJECTED,
  ACTIVITY_RECOVERY_UNAVAILABLE,
  claimPendingQuickLogActivity,
  clearPendingQuickLogActivity,
  readConfirmedPendingQuickLogActivity,
  readPendingQuickLogActivity,
  readRejectedPendingQuickLogActivity,
  rememberConfirmedPendingQuickLogActivity,
  rememberRejectedPendingQuickLogActivity,
  samePendingQuickLogActivity,
  type PendingQuickLogActivity,
} from "@/lib/quickLogPendingActivityStore";
import {
  MOVED_ACTIVITY_RECEIPT_CONFIRMED,
  MOVED_ACTIVITY_RECEIPT_NOT_FOUND,
  MOVED_ACTIVITY_RECEIPT_UNAVAILABLE,
  MOVED_ACTIVITY_RECOVERY_GUIDANCE,
  readQuickLogPendingActivityReceipt,
} from "@/lib/quickLogPendingActivityReceipt";
import { restoreRejectedQuickLogActivityDraft } from "@/lib/quickLogRejectedActivityDraftRules";
import {
  QUICK_LOG_ACTIVITY_DEFINITIONS,
  QUICK_LOG_WEIGHT_UNITS,
  type QuickLogActivityDefinition,
  type QuickLogActivityId,
  type QuickLogWeightUnit,
} from "@/constants/quickLogActivityTypes";
import { buildHarvestDetailsPayload, validateHarvestWeightInput } from "@/lib/harvestDetailsRules";
import {
  getQuickLogActivityDetailFields,
  sanitizeQuickLogActivityDetails,
  validateQuickLogDetailNumberInput,
  QUICK_LOG_DETAIL_TEXT_MAX,
} from "@/lib/quickLogActivityDetailFields";
import {
  buildDailyCheckSavedItems,
  type DailyCheckSavedItem,
  type DailyCheckSavedSource,
} from "@/lib/dailyCheckPostSubmitRules";
import {
  bindQuickLogActivityDraft,
  buildQuickLogTargetIdentity,
  buildQuickLogTargetKey,
  buildQuickLogRecoveryScopeKey,
  evaluateQuickLogActivityAvailability,
  evaluateQuickLogPrePersistenceGate,
  quickLogActivityNoteCharacterCount,
  quickLogActivityNoteLimitLabel,
  validateQuickLogActivityNote,
  QUICK_LOG_ACTIVITY_NOTE_MAX_LENGTH,
  QUICK_LOG_HARVEST_STAGE_DISABLED_REASON,
  type QuickLogActivityDraftBinding,
} from "@/lib/quickLogActivityRules";
import { QUICK_LOG_V2_OPEN_EVENT, buildQuickLogV2OpenIntent } from "@/lib/quickLogV2OpenIntent";
import {
  QUICK_LOG_V2_FEED_OPEN_EVENT,
  buildQuickLogV2FeedOpenIntent,
} from "@/lib/quickLogV2FeedOpenIntent";
import { quickLogActivityRequiresTent } from "@/lib/quickLogTentRequirementRules";
import { QUICK_LOG_TARGET_BLOCKED_COPY } from "@/lib/quickLogTargetIntegrityRules";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import type { TemperatureUnitPreference } from "@/lib/temperatureUnitPreference";
import { findCannabisSymptomByObservedSign } from "@/constants/cannabisSymptomTypes";
import type { CanonicalQuickLogStage } from "@/lib/grow";
import {
  QUICK_LOG_NOTE_ALREADY_SAVED_COPY,
  QuickLogNoteRepeatSaveRules,
  buildQuickLogSavedNoteExcerpt,
} from "@/lib/quickLogNoteSaveRules";
import { QuickLogPlainNoteHistoryLookup } from "@/lib/quickLogPlainNoteHistoryLookup";
import {
  QuickLogPlainNoteRepeatGuard,
  type QuickLogPlainNoteLookupSnapshot,
} from "@/lib/quickLogPlainNoteRepeatGuard";
import { QuickLogPlainNoteSessionCache } from "@/lib/quickLogPlainNoteSessionCache";
import { useOptionalDiaryEntries } from "@/hooks/useOptionalDiaryEntries";
import {
  buildSymptomTimelineHref,
  hasGuidedSymptomPlant,
  resolveGuidedSymptomStage,
  validateGuidedSymptomCheck,
} from "@/lib/symptomCheckRules";

export interface QuickLogAllActivitiesSectionProps {
  growId: string | null | undefined;
  tentId?: string | null;
  plantId?: string | null;
  /** Current selected-plant stage. Harvest fails closed when this is missing. */
  plantStage?: unknown;
  /** Optional heading override for the section. */
  heading?: string;
  /** Optional testid prefix. Defaults to "quick-log-all-activities". */
  testIdPrefix?: string;
  /** Parent-owned synchronous guard shared with the canonical Quick Log form. */
  onSaveStart?: (target: QuickLogAllActivitiesSaveTarget) => boolean;
  /** Releases the parent-owned guard after either success or failure. */
  onSaveEnd?: () => void;
  /** Reports whether this exact target has an unresolved activity claim. */
  onRecoveryLockChange?: (target: QuickLogAllActivitiesSaveTarget, locked: boolean) => void;
  /** Presenter lock while either the parent or this section owns the guard. */
  saveBlocked?: boolean;
  /** Reads the same parent-owned synchronous guard used to acquire a save. */
  isSaveBlocked?: () => boolean;
  /** Parent may veto with a nonempty reason; other return values preserve legacy callbacks. */
  onBeforeStructuredWaterOpen?: () => unknown;
  /**
   * Daily Check opens the structured Feed sheet instead of the note-only
   * inline editor. Other mounts keep the existing inline Feeding form.
   */
  openStructuredFeeding?: boolean;
  /**
   * Daily Check hands Manual sensor snapshot to the page's manual step.
   * This section never writes a reading and never controls a device.
   */
  onOpenManualSensorReading?: () => void;
  /** Caller-owned fail-closed reason that must prevent every persistence path. */
  externalPersistenceBlockReason?: string | null;
  /** Activity-specific tent requirement block shown only for tent-scoped saves. */
  tentRequiredBlockReason?: string | null;
  /**
   * Shown for watering, feeding, and other non-note activities when the
   * named plant's grow is archived. Notes, photos, and issue observations
   * stay available.
   */
  nonNoteArchivedGrowBlockReason?: string | null;
  /**
   * Optional grower-visible activity handoff. The editor is selected only;
   * it never writes or bypasses availability checks.
   */
  requestedActivityId?: QuickLogActivityId | null;
  /** Optional handoff note seeded only when a requested editor is applied. */
  requestedNote?: string | null;
  /** Names the plant beside the Note editor when the page shows no picker. */
  noteTargetName?: string | null;
  /**
   * Bring a requested Note editor into view and focus it, once per request.
   * Never applies to an editor the grower opens from the chooser.
   */
  revealRequestedNote?: boolean;
  /** Exact reviewed starter identity to retain with a new uncertain save. */
  reviewedStarterHandoffKey?: string | null;
  /** Fires only after persistence confirms success. */
  onSaveSuccess?: (result: QuickLogAllActivitiesSaveSuccess) => void;
  /** Reports whether a selected photo is waiting for this section's own Save. */
  onPendingPhotoChange?: (pending: boolean) => void;
}

export interface QuickLogAllActivitiesSaveTarget {
  readonly growId: string;
  readonly tentId: string | null;
  readonly plantId: string | null;
}

export interface QuickLogAllActivitiesSaveSuccess {
  readonly activityId: QuickLogActivityId;
  readonly target: QuickLogAllActivitiesSaveTarget;
  readonly growEventId: string | null;
  /** Existing uncertain write confirmed later; compare its handoff before consuming a draft. */
  readonly recovered?: true;
  readonly reviewedStarterHandoffKey?: string | null;
  /** Trimmed text of a saved Note activity; omitted for other activities and empty notes. */
  readonly noteText?: string;
}

/** Map a QuickLogActivityId to the "What was saved" DailyCheck source. */
function toSavedSource(id: QuickLogActivityId): DailyCheckSavedSource | null {
  switch (id) {
    case "note":
      return "note";
    case "photo":
      return "photo";
    case "watering":
      return "watering";
    case "feeding":
      return "feeding";
    case "environment_check":
      return "environment_check";
    case "training":
      return "training";
    case "defoliation":
      return "defoliation";
    case "issue_observation":
      return "issue_observation";
    case "manual_sensor_snapshot":
      return "sensor";
    case "harvest":
      return "harvest";
    default:
      return null;
  }
}

function newIdempotencyKey(activityId: QuickLogActivityId): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `qla-${activityId}-${Date.now()}-${rand}`;
}

function newPhotoDiaryEntryId(): string | null {
  const id = globalThis.crypto?.randomUUID?.();
  return typeof id === "string" && id.trim() !== "" ? id : null;
}

interface SavedRecord {
  id: string;
  activityId: QuickLogActivityId;
  item: DailyCheckSavedItem;
  target: QuickLogAllActivitiesSaveTarget;
  growEventId: string | null;
  symptomCheck: boolean;
  /** Excerpt of the saved note text, shown in "What was saved". */
  noteExcerpt: string | null;
}

function ActivityNoteLimit({
  activityId,
  note,
  testIdPrefix,
}: {
  activityId: QuickLogActivityId;
  note: string;
  testIdPrefix: string;
}) {
  const label = quickLogActivityNoteLimitLabel(activityId);
  if (!label) return null;
  const count = quickLogActivityNoteCharacterCount(note);
  const over = count > QUICK_LOG_ACTIVITY_NOTE_MAX_LENGTH;
  return (
    <p
      data-testid={`${testIdPrefix}-note-limit`}
      className={`text-[11px] ${over ? "text-destructive" : "text-muted-foreground"}`}
      aria-live="polite"
    >
      {count}
      {label}
    </p>
  );
}

export default function QuickLogAllActivitiesSection({
  growId,
  tentId = null,
  plantId = null,
  plantStage = null,
  heading = "All quick actions",
  testIdPrefix = "quick-log-all-activities",
  onSaveStart,
  onSaveEnd,
  onRecoveryLockChange,
  saveBlocked = false,
  isSaveBlocked,
  onBeforeStructuredWaterOpen,
  openStructuredFeeding = false,
  onOpenManualSensorReading,
  externalPersistenceBlockReason = null,
  tentRequiredBlockReason = null,
  nonNoteArchivedGrowBlockReason = null,
  requestedActivityId = null,
  requestedNote = null,
  noteTargetName = null,
  revealRequestedNote = false,
  reviewedStarterHandoffKey = null,
  onSaveSuccess,
  onPendingPhotoChange,
}: QuickLogAllActivitiesSectionProps) {
  const diaryEntries = useOptionalDiaryEntries();
  const recentDiaryRef = diaryEntries.rowsRef;
  const plainNoteLookupRef = useRef<QuickLogPlainNoteLookupSnapshot>({
    plantId: null,
    settled: false,
    queryable: false,
    failed: false,
    rows: [],
  });
  const currentTarget = useMemo(
    () => buildQuickLogTargetIdentity({ growId, tentId, plantId }),
    [growId, plantId, tentId],
  );
  const hasStructuredWaterTarget = Boolean(currentTarget.plantId || currentTarget.tentId);
  const hasSymptomPlant = hasGuidedSymptomPlant(plantId);
  const currentTargetKey = useMemo(() => buildQuickLogTargetKey(currentTarget), [currentTarget]);
  const previousTargetKeyRef = useRef(currentTargetKey);
  const [selectedDraft, setSelectedDraft] = useState<QuickLogActivityDraftBinding | null>(null);
  const selected = selectedDraft ? QUICK_LOG_ACTIVITY_DEFINITIONS[selectedDraft.activityId] : null;
  const [note, setNote] = useState("");
  const [harvestWet, setHarvestWet] = useState("");
  const [harvestDry, setHarvestDry] = useState("");
  const [harvestUnit, setHarvestUnit] = useState<QuickLogWeightUnit>("g");
  // Generic per-activity structured detail values (e.g. training technique),
  // keyed by field spec key. Sanitized before persistence.
  const [detailValues, setDetailValues] = useState<Record<string, string>>({});
  const [guidedSymptomCheck, setGuidedSymptomCheck] = useState(false);
  const [guidedSymptomStage, setGuidedSymptomStage] = useState<CanonicalQuickLogStage | null>(null);
  const [guidedSymptomStageConfirmed, setGuidedSymptomStageConfirmed] = useState(false);
  const [guidedSymptomNoneObserved, setGuidedSymptomNoneObserved] = useState(false);
  const { user } = useAuth();
  // Photo activity: a real image is REQUIRED before Save — a photo entry with
  // no image must never be confirmable. Uploaded to the private diary-photos
  // bucket; the diary row's photo_url column carries the bare storage path.
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const photoContentGenerationRef = useRef(0);
  // A chosen PNG is still pending while its signature is read; photoFile stays
  // null until that check passes, so track the read separately.
  const [photoValidating, setPhotoValidating] = useState(false);
  // Only the Photo activity can save a chosen photo. Switching to another
  // activity hides the Photo editor without clearing it, so a photo left there
  // must not hold the dialog's Save log behind a section the grower can't see.
  const hasPendingPhoto = selected?.id === "photo" && (photoFile !== null || photoValidating);
  useEffect(() => {
    if (!onPendingPhotoChange) return;
    onPendingPhotoChange(hasPendingPhoto);
    return () => onPendingPhotoChange(false);
  }, [hasPendingPhoto, onPendingPhotoChange]);
  // A lost diary-insert response cannot prove the uploaded object is orphaned.
  // Keep the object and lock only the exact grow/tent/plant target that owns
  // the uncertain write. A target switch must not disable a different plant's
  // editor, while returning to the original target must still prevent a blind
  // duplicate retry.
  const currentPhotoAttachmentRecoveryScope = useMemo(
    () => ({
      ownerId: user?.id ?? null,
      growId: currentTarget.growId,
      tentId: currentTarget.tentId,
      plantId: currentTarget.plantId,
    }),
    [currentTarget, user?.id],
  );
  const currentPhotoAttachmentRecoveryKey = useMemo(
    () => buildQuickLogPhotoAttachmentRecoveryKey(currentPhotoAttachmentRecoveryScope),
    [currentPhotoAttachmentRecoveryScope],
  );
  const [photoAttachmentUncertainRecoveryKeys, setPhotoAttachmentUncertainRecoveryKeys] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const photoAttachmentUncertain =
    currentPhotoAttachmentRecoveryKey !== null &&
    (photoAttachmentUncertainRecoveryKeys.has(currentPhotoAttachmentRecoveryKey) ||
      hasQuickLogPhotoAttachmentRecoveryLock(currentPhotoAttachmentRecoveryScope));
  const markPhotoAttachmentUncertain = useCallback(
    (ownerId: string, target: QuickLogAllActivitiesSaveTarget, diaryEntryId: string) => {
      const recoveryKey = recordQuickLogPhotoAttachmentRecoveryLock(
        { ownerId, ...target },
        diaryEntryId,
      );
      if (!recoveryKey) return;
      setPhotoAttachmentUncertainRecoveryKeys((previous) => {
        if (previous.has(recoveryKey)) return previous;
        const next = new Set(previous);
        next.add(recoveryKey);
        return next;
      });
    },
    [],
  );
  // Re-check a remounted exact attempt through the signed-in owner's RLS
  // view. A no-row/error result deliberately leaves the fence in place; only
  // a confirmed exact diary row can re-enable this target's photo editor.
  useEffect(() => {
    const recovery = getQuickLogPhotoAttachmentRecoveryRecord(currentPhotoAttachmentRecoveryScope);
    const ownerId = currentPhotoAttachmentRecoveryScope.ownerId;
    if (!recovery?.diaryEntryId || typeof ownerId !== "string" || ownerId.trim() === "") return;

    let active = true;
    void hasConfirmedQuickLogPhotoDiaryEntryForOwner(ownerId, recovery.diaryEntryId).then(
      (confirmed) => {
        if (!active || !confirmed) return;
        clearQuickLogPhotoAttachmentRecoveryLock(currentPhotoAttachmentRecoveryScope);
        setPhotoAttachmentUncertainRecoveryKeys((previous) => {
          const recoveryKey = currentPhotoAttachmentRecoveryKey;
          if (!recoveryKey) return previous;
          const next = new Set(previous);
          next.delete(recoveryKey);
          return next;
        });
        dispatchQuickLogV2EntryCreated({
          createdAt: new Date().toISOString(),
          growEventId: null,
          source: "quick_log_v2",
          activityId: "photo",
        });
        // The original response was lost, so the normal success branch never
        // emitted its privacy-safe funnel event. This exact owner-scoped
        // reconciliation is the first confirmed save outcome for the attempt.
        trackQuickLogSuccess("photo", { reused: false });
      },
    );
    return () => {
      active = false;
    };
  }, [currentPhotoAttachmentRecoveryKey, currentPhotoAttachmentRecoveryScope]);
  const photoDiaryInFlightRef = useRef(false);
  const [saved, setSaved] = useState<SavedRecord[]>([]);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [errorForActivity, setErrorForActivity] = useState<QuickLogActivityId | null>(null);
  const [structuredWaterError, setStructuredWaterError] = useState<string | null>(null);
  const [structuredFeedError, setStructuredFeedError] = useState<string | null>(null);
  const { save, saving } = useQuickLogActivitySave();
  // The plant-page React Query reads have no listener for verdant:entry-created
  // (Timeline already refreshes itself). Without a provider there is no cache to refresh.
  const queryClient = useContext(QueryClientContext);
  const refreshConfirmedSave = useCallback(
    (target: QuickLogAllActivitiesSaveTarget) => {
      if (!queryClient) return;
      applyQuickLogV2Refresh(queryClient, resolveQuickLogV2RefreshScope(target));
    },
    [queryClient],
  );
  const localSaveInFlightRef = useRef(false);
  const activitySaveKeyRef = useRef<QuickLogSaveKeyState | null>(null);
  const [pendingActivity, setPendingActivity] = useState<PendingQuickLogActivity | null>(null);
  const [activityRecoveryBlocked, setActivityRecoveryBlocked] = useState(false);
  const [checkingMovedReceipt, setCheckingMovedReceipt] = useState(false);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const activePendingActivity =
    pendingActivity &&
    pendingActivity.ownerId === user?.id &&
    buildQuickLogRecoveryScopeKey(pendingActivity.input) ===
      buildQuickLogRecoveryScopeKey(currentTarget)
      ? pendingActivity
      : null;
  const pendingTargetChanged =
    !!activePendingActivity &&
    buildQuickLogTargetKey(activePendingActivity.input) !== currentTargetKey;
  const pendingPersistenceGate = useMemo(
    () =>
      activePendingActivity
        ? evaluateQuickLogPrePersistenceGate({
            activityId: activePendingActivity.input.activityId,
            currentPlantStage: plantStage,
            selectedTarget: activePendingActivity.input,
            currentTarget,
          })
        : null,
    [activePendingActivity, currentTarget, plantStage],
  );
  const confirmedPendingActivity = activePendingActivity
    ? readConfirmedPendingQuickLogActivity(activePendingActivity)
    : null;
  const rejectedPendingActivity = activePendingActivity
    ? readRejectedPendingQuickLogActivity(activePendingActivity)
    : false;
  const liveTargetKeyRef = useRef(currentTargetKey);
  const liveRecoveryScopeRef = useRef(buildQuickLogRecoveryScopeKey(currentTarget));
  const liveOwnerIdRef = useRef(user?.id ?? null);
  const saveLifetimeRef = useRef(0);
  useLayoutEffect(() => {
    saveLifetimeRef.current += 1;
    liveTargetKeyRef.current = currentTargetKey;
    liveRecoveryScopeRef.current = buildQuickLogRecoveryScopeKey(currentTarget);
    liveOwnerIdRef.current = user?.id ?? null;
    return () => {
      saveLifetimeRef.current += 1;
    };
  }, [currentTarget, currentTargetKey, user?.id]);
  useEffect(() => {
    const lookupPlantId =
      selected?.id === "note" && typeof plantId === "string" && plantId.length > 0 ? plantId : null;
    if (!lookupPlantId) {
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
      plantId: lookupPlantId,
      settled: false,
      queryable: false,
      failed: false,
      rows: [],
    };
    void QuickLogPlainNoteHistoryLookup.lookupRecentSamePlant({
      plantId: lookupPlantId,
      now: new Date(),
    }).then((lookup) => {
      if (cancelled) return;
      plainNoteLookupRef.current = {
        plantId: lookupPlantId,
        settled: true,
        queryable: lookup.queryable,
        failed: lookup.failed,
        rows: lookup.rows,
      };
    });
    return () => {
      cancelled = true;
    };
  }, [plantId, selected?.id]);
  useEffect(() => {
    // Selecting/cancelling an editor, completing a save, or changing owner
    // starts a new logical draft. Field edits are compared at submission.
    activitySaveKeyRef.current = null;
  }, [selectedDraft, user?.id]);
  const temperatureUnit = useTemperatureUnitPreference();
  // Pinned at the moment the Environment Check manual Temperature draft
  // transitions from empty to non-empty (see the detail-field onChange
  // below) so its label, plausibility bounds, and save payload all agree on
  // ONE unit even if the live preference changes while the grower is
  // mid-entry — the same contract as QuickLogWateringForm's water
  // temperature field. Null when no draft is in progress (falls back to the
  // live preference).
  const envCheckTempEntryUnitRef = useRef<TemperatureUnitPreference | null>(null);
  const activeEnvCheckTempUnit = envCheckTempEntryUnitRef.current ?? temperatureUnit;
  const restoreRejectedDraft = useCallback((record: PendingQuickLogActivity) => {
    const draft = restoreRejectedQuickLogActivityDraft(record);
    setNote(record.input.note ?? "");
    setDetailValues({ ...draft.detailValues });
    setHarvestWet(draft.harvestWet);
    setHarvestDry(draft.harvestDry);
    setHarvestUnit(draft.harvestUnit);
    setGuidedSymptomCheck(draft.guidedSymptomCheck);
    setGuidedSymptomStage(draft.guidedSymptomStage);
    setGuidedSymptomStageConfirmed(draft.guidedSymptomStageConfirmed);
    setGuidedSymptomNoneObserved(draft.guidedSymptomNoneObserved);
    envCheckTempEntryUnitRef.current = draft.temperatureEntryUnit;
  }, []);
  const requestedActivity =
    typeof requestedActivityId === "string" &&
    Object.prototype.hasOwnProperty.call(QUICK_LOG_ACTIVITY_DEFINITIONS, requestedActivityId)
      ? requestedActivityId
      : null;
  const requestedActivityRequestKey = requestedActivity
    ? `${currentTargetKey}:${requestedActivity}`
    : null;
  const appliedRequestedActivityKeyRef = useRef<string | null>(null);
  const revealedNoteRequestKeyRef = useRef<string | null>(null);
  const noteFormRef = useRef<HTMLDivElement | null>(null);
  const noteFieldRef = useRef<HTMLTextAreaElement | null>(null);
  const requestedActivityAvailability = useMemo(
    () =>
      requestedActivity
        ? evaluateQuickLogActivityAvailability(requestedActivity, plantStage, {
            hasStructuredWaterTarget,
          })
        : null,
    [hasStructuredWaterTarget, plantStage, requestedActivity],
  );

  const activityPersistenceBlockReason = useCallback(
    (activityId: QuickLogActivityId | null | undefined) => {
      if (externalPersistenceBlockReason) return externalPersistenceBlockReason;
      if (nonNoteArchivedGrowBlockReason && activityId && !isArchivedGrowNoteActivity(activityId)) {
        return nonNoteArchivedGrowBlockReason;
      }
      if (!quickLogActivityRequiresTent(activityId)) return null;
      return (
        tentRequiredBlockReason ??
        (!tentId ? QUICK_LOG_TARGET_BLOCKED_COPY.plant_tent_unassigned : null)
      );
    },
    [
      externalPersistenceBlockReason,
      nonNoteArchivedGrowBlockReason,
      tentId,
      tentRequiredBlockReason,
    ],
  );
  const requestedActivityBlockReason = activityPersistenceBlockReason(requestedActivity);
  const selectedActivityBlockReason = activityPersistenceBlockReason(selected?.id);

  const openStructuredWater = useCallback((): boolean => {
    const blockReason = activityPersistenceBlockReason("watering");
    if (blockReason) {
      setStructuredWaterError(blockReason);
      return false;
    }
    if (!growId) {
      setStructuredWaterError("Missing grow context. Nothing opened.");
      return false;
    }
    // A requested Water handoff can run before the passive recovery effect.
    // Read the exact target claim now, before opening a separate writer.
    const recovery = readPendingQuickLogActivity(user?.id, currentTarget);
    if (recovery.status !== "empty") {
      setStructuredWaterError(
        recovery.status === "blocked"
          ? ACTIVITY_RECOVERY_UNAVAILABLE
          : "Resolve the existing activity recovery before logging Water on this target.",
      );
      return false;
    }
    const intent = buildQuickLogV2OpenIntent({ plantId, tentId, action: "water" });
    if (!intent || typeof window === "undefined") {
      setStructuredWaterError("Choose a plant or tent before logging Water.");
      return false;
    }
    const waterBlockReason = onBeforeStructuredWaterOpen?.();
    if (typeof waterBlockReason === "string" && waterBlockReason.trim()) {
      setStructuredWaterError(waterBlockReason);
      return false;
    }
    window.dispatchEvent(new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, { detail: intent }));
    return true;
  }, [
    activityPersistenceBlockReason,
    currentTarget,
    growId,
    onBeforeStructuredWaterOpen,
    plantId,
    tentId,
    user?.id,
  ]);

  const openStructuredFeed = useCallback((): boolean => {
    const blockReason = activityPersistenceBlockReason("feeding");
    if (blockReason) {
      setStructuredFeedError(blockReason);
      return false;
    }
    if (!growId) {
      setStructuredFeedError("Missing grow context. Nothing opened.");
      return false;
    }
    const recovery = readPendingQuickLogActivity(user?.id, currentTarget);
    if (recovery.status !== "empty") {
      setStructuredFeedError(
        recovery.status === "blocked"
          ? ACTIVITY_RECOVERY_UNAVAILABLE
          : "Resolve the existing activity recovery before logging Feed on this target.",
      );
      return false;
    }
    const intent = buildQuickLogV2FeedOpenIntent({ plantId, tentId });
    if (!intent || typeof window === "undefined") {
      setStructuredFeedError("Choose a plant or tent before logging Feed.");
      return false;
    }
    window.dispatchEvent(new CustomEvent(QUICK_LOG_V2_FEED_OPEN_EVENT, { detail: intent }));
    return true;
  }, [activityPersistenceBlockReason, currentTarget, growId, plantId, tentId, user?.id]);

  useEffect(() => {
    if (previousTargetKeyRef.current === currentTargetKey) return;
    previousTargetKeyRef.current = currentTargetKey;

    // Drafts and receipts are target-specific. Never carry plant A's state
    // into plant B's Quick Log surface.
    setSelectedDraft(null);
    setNote("");
    setHarvestWet("");
    setHarvestDry("");
    setHarvestUnit("g");
    setDetailValues({});
    setGuidedSymptomCheck(false);
    setGuidedSymptomStage(null);
    setGuidedSymptomStageConfirmed(false);
    setGuidedSymptomNoneObserved(false);
    envCheckTempEntryUnitRef.current = null;
    photoContentGenerationRef.current += 1;
    setPhotoValidating(false);
    setPhotoFile(null);
    setErrorReason(null);
    setErrorForActivity(null);
    setStructuredWaterError(null);
    setStructuredFeedError(null);
    setRecoveryNotice(null);
    setSaved([]);
  }, [currentTargetKey]);

  // Ordered after the target reset: an async target resolution must reset
  // old target-specific state first, then apply the requested editor and
  // starter note to the newly verified target.
  useEffect(() => {
    if (!requestedActivity || !requestedActivityRequestKey) {
      appliedRequestedActivityKeyRef.current = null;
      return;
    }
    if (appliedRequestedActivityKeyRef.current === requestedActivityRequestKey) return;
    appliedRequestedActivityKeyRef.current = requestedActivityRequestKey;

    setErrorReason(null);
    setErrorForActivity(null);
    setStructuredWaterError(null);
    setStructuredFeedError(null);
    setNote("");
    setHarvestWet("");
    setHarvestDry("");
    setHarvestUnit("g");
    setDetailValues({});
    setGuidedSymptomCheck(false);
    setGuidedSymptomStage(null);
    setGuidedSymptomStageConfirmed(false);
    setGuidedSymptomNoneObserved(false);
    envCheckTempEntryUnitRef.current = null;
    photoContentGenerationRef.current += 1;
    setPhotoValidating(false);
    setPhotoFile(null);
    if (requestedActivityAvailability?.disabled) {
      setSelectedDraft(null);
      return;
    }
    if (requestedActivity === "watering") {
      setSelectedDraft(null);
      openStructuredWater();
      return;
    }
    if (requestedActivity === "feeding" && openStructuredFeeding) {
      setSelectedDraft(null);
      openStructuredFeed();
      return;
    }
    setSelectedDraft(bindQuickLogActivityDraft(requestedActivity, currentTarget));
    setNote(requestedNote ?? "");
  }, [
    currentTarget,
    openStructuredFeed,
    openStructuredFeeding,
    openStructuredWater,
    requestedActivity,
    requestedActivityAvailability?.disabled,
    requestedActivityRequestKey,
    requestedNote,
  ]);

  // A note link lands on a long page. Runs after the draft above has rendered,
  // in the next frame so the route's own scroll reset does not undo it.
  useEffect(() => {
    if (requestedActivity !== "note" || !requestedActivityRequestKey) {
      revealedNoteRequestKeyRef.current = null;
      return;
    }
    if (!revealRequestedNote || selected?.id !== "note") return;
    if (revealedNoteRequestKeyRef.current === requestedActivityRequestKey) return;
    const raf = window.requestAnimationFrame(() => {
      const field = noteFieldRef.current;
      if (!field) return;
      revealedNoteRequestKeyRef.current = requestedActivityRequestKey;
      noteFormRef.current?.scrollIntoView?.({ block: "center" });
      field.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [requestedActivity, requestedActivityRequestKey, revealRequestedNote, selected?.id]);

  // Recover an exact unresolved RPC attempt for this owner and target. A
  // different target keeps its own editor; returning here restores the retry.
  useEffect(() => {
    if (!user?.id || !currentTarget.growId) {
      setActivityRecoveryBlocked(false);
      setPendingActivity(null);
      return;
    }
    const recovery = readPendingQuickLogActivity(user?.id, currentTarget);
    setActivityRecoveryBlocked(recovery.status === "blocked");
    setPendingActivity(recovery.status === "pending" ? recovery.record : null);
    if (recovery.status !== "pending") return;
    setSelectedDraft(bindQuickLogActivityDraft(recovery.record.input.activityId, currentTarget));
    if (readRejectedPendingQuickLogActivity(recovery.record)) {
      restoreRejectedDraft(recovery.record);
    } else {
      setNote(recovery.record.input.note ?? "");
    }
    setErrorReason(
      readConfirmedPendingQuickLogActivity(recovery.record)
        ? ACTIVITY_RECOVERY_CLEAR_FAILED
        : readRejectedPendingQuickLogActivity(recovery.record)
          ? ACTIVITY_RECOVERY_REJECTED_CLEAR_FAILED
          : ACTIVITY_RECOVERY_PENDING,
    );
    setErrorForActivity(recovery.record.input.activityId);
  }, [currentTarget, currentTargetKey, restoreRejectedDraft, user?.id]);

  useEffect(() => {
    if (!onRecoveryLockChange || !currentTarget.growId) return;
    const locked =
      !!user?.id && readPendingQuickLogActivity(user.id, currentTarget).status !== "empty";
    onRecoveryLockChange(
      {
        growId: currentTarget.growId,
        tentId: currentTarget.tentId,
        plantId: currentTarget.plantId,
      },
      locked,
    );
  }, [activityRecoveryBlocked, currentTarget, onRecoveryLockChange, pendingActivity, user?.id]);

  const canPersistManualSensor = false; // Deferred to ManualSensorReadingCard.

  const harvestWetValidation = useMemo(() => validateHarvestWeightInput(harvestWet), [harvestWet]);
  const harvestDryValidation = useMemo(() => validateHarvestWeightInput(harvestDry), [harvestDry]);
  const harvestWeightsInvalid = !harvestWetValidation.ok || !harvestDryValidation.ok;
  // Blocking validation for number detail fields (e.g. manual env readings):
  // an out-of-band value must stop the save with an inline error — never be
  // silently dropped while the grower sees a success receipt.
  const detailNumberValidations = useMemo(() => {
    if (!selected) return [] as { key: string; ok: boolean; error: string | null }[];
    return getQuickLogActivityDetailFields(selected.id, activeEnvCheckTempUnit)
      .filter((f) => f.kind === "number")
      .map((f) => ({ key: f.key, ...validateQuickLogDetailNumberInput(f, detailValues[f.key]) }));
  }, [selected, detailValues, activeEnvCheckTempUnit]);
  const detailNumbersInvalid = detailNumberValidations.some((v) => !v.ok);
  const firstDetailNumberError = detailNumberValidations.find((v) => !v.ok)?.error ?? null;
  const selectedAvailability = useMemo(
    () =>
      selected
        ? evaluateQuickLogActivityAvailability(selected.id, plantStage, {
            hasStructuredWaterTarget,
          })
        : null,
    [hasStructuredWaterTarget, plantStage, selected],
  );

  const requiresNote = useMemo(() => {
    if (!selected) return false;
    return (
      selected.id === "note" ||
      selected.id === "feeding" ||
      selected.id === "training" ||
      selected.id === "defoliation" ||
      selected.id === "issue_observation" ||
      selected.id === "environment_check"
    );
  }, [selected]);

  const mutationBlocked =
    saving || saveBlocked || !!activePendingActivity || activityRecoveryBlocked;
  const isMutationBlocked = useCallback(
    () => mutationBlocked || localSaveInFlightRef.current || isSaveBlocked?.() === true,
    [isSaveBlocked, mutationBlocked],
  );

  const handleSelect = useCallback(
    (a: QuickLogActivityDefinition) => {
      if (isMutationBlocked()) return;
      setRecoveryNotice(null);
      setErrorReason(null);
      setErrorForActivity(null);
      setStructuredWaterError(null);
      setStructuredFeedError(null);
      setGuidedSymptomCheck(false);
      setGuidedSymptomStage(null);
      setGuidedSymptomStageConfirmed(false);
      setGuidedSymptomNoneObserved(false);
      if (a.id === "watering") {
        openStructuredWater();
        return;
      }
      if (a.id === "feeding" && openStructuredFeeding) {
        openStructuredFeed();
        return;
      }
      setSelectedDraft(bindQuickLogActivityDraft(a.id, currentTarget));
      setNote("");
      setHarvestWet("");
      setHarvestDry("");
      setHarvestUnit("g");
      setDetailValues({});
      envCheckTempEntryUnitRef.current = null;
      photoContentGenerationRef.current += 1;
      setPhotoValidating(false);
      setPhotoFile(null);
    },
    [
      currentTarget,
      isMutationBlocked,
      openStructuredFeed,
      openStructuredFeeding,
      openStructuredWater,
    ],
  );

  const handleStartSymptomCheck = useCallback(() => {
    if (isMutationBlocked() || !hasSymptomPlant) return;
    setErrorReason(null);
    setErrorForActivity(null);
    setStructuredWaterError(null);
    setSelectedDraft(bindQuickLogActivityDraft("issue_observation", currentTarget));
    setNote("");
    setDetailValues({});
    setGuidedSymptomCheck(true);
    setGuidedSymptomStage(resolveGuidedSymptomStage(plantStage));
    setGuidedSymptomStageConfirmed(false);
    setGuidedSymptomNoneObserved(false);
  }, [currentTarget, hasSymptomPlant, isMutationBlocked, plantStage]);

  const finishConfirmedPendingActivity = useCallback(
    (record: PendingQuickLogActivity, growEventId: string | null, cleared: boolean) => {
      const capturedTarget = Object.freeze({
        growId: record.input.growId,
        tentId: record.input.tentId,
        plantId: record.input.plantId,
      });
      refreshConfirmedSave(capturedTarget);
      const stillCurrent =
        liveOwnerIdRef.current === record.ownerId &&
        liveTargetKeyRef.current === buildQuickLogTargetKey(capturedTarget);
      const stillSameRecoveryScope =
        liveOwnerIdRef.current === record.ownerId &&
        liveRecoveryScopeRef.current === buildQuickLogRecoveryScopeKey(record.input);
      if (!cleared) {
        rememberConfirmedPendingQuickLogActivity(record, growEventId);
        if (stillSameRecoveryScope) {
          setErrorReason(ACTIVITY_RECOVERY_CLEAR_FAILED);
          setErrorForActivity(record.input.activityId);
        }
        return;
      }
      if (stillSameRecoveryScope) setPendingActivity(null);
      if (stillCurrent) {
        const source = toSavedSource(record.input.activityId);
        if (source) {
          const items = buildDailyCheckSavedItems({
            source,
            submittedAt: Date.now(),
            harvestDetails: source === "harvest" ? record.receipt.harvestDetails : null,
          });
          if (items.length > 0)
            setSaved((previous) => [
              ...previous,
              {
                id: `${record.input.idempotencyKey}-saved`,
                activityId: record.input.activityId,
                item: items[0],
                target: capturedTarget,
                growEventId,
                symptomCheck: record.receipt.symptomCheck,
                noteExcerpt: buildQuickLogSavedNoteExcerpt(record.input.note),
              },
            ]);
        }
        setSelectedDraft(null);
        setNote("");
        setHarvestWet("");
        setHarvestDry("");
        setHarvestUnit("g");
        setDetailValues({});
        setGuidedSymptomCheck(false);
        setGuidedSymptomStage(null);
        setGuidedSymptomStageConfirmed(false);
        setGuidedSymptomNoneObserved(false);
        envCheckTempEntryUnitRef.current = null;
        setErrorReason(null);
        setErrorForActivity(null);
      } else if (stillSameRecoveryScope) {
        setSelectedDraft(null);
        setErrorReason(null);
        setErrorForActivity(null);
        setRecoveryNotice(MOVED_ACTIVITY_RECEIPT_CONFIRMED);
      }
      try {
        onSaveSuccess?.({
          activityId: record.input.activityId,
          target: capturedTarget,
          growEventId,
          recovered: true,
          reviewedStarterHandoffKey: record.reviewedStarterHandoffKey ?? null,
          ...(record.input.activityId === "note" && record.input.note && record.input.note.trim()
            ? { noteText: record.input.note.trim() }
            : {}),
        });
      } catch {
        // The confirmed write remains successful if parent cleanup fails.
      }
    },
    [onSaveSuccess, refreshConfirmedSave],
  );

  const handleRetryPendingActivity = useCallback(async () => {
    if (saving || saveBlocked || isSaveBlocked?.() === true || localSaveInFlightRef.current) return;
    if (externalPersistenceBlockReason) {
      setErrorReason(externalPersistenceBlockReason);
      return;
    }
    const recovery = readPendingQuickLogActivity(user?.id, currentTarget);
    if (recovery.status === "blocked") {
      setActivityRecoveryBlocked(true);
      setErrorReason(ACTIVITY_RECOVERY_UNAVAILABLE);
      return;
    }
    if (recovery.status === "empty") {
      setPendingActivity(null);
      setSelectedDraft(null);
      setErrorReason(
        "The earlier activity is no longer pending here. Check Timeline before logging another.",
      );
      return;
    }
    const record = recovery.record;
    // A recovery record is untrusted input. Apply the same per-activity tent
    // gate as a fresh save before any receipt read or retry, and keep the
    // record so the draft stays recoverable once a tent is assigned.
    const retryBlockReason = activityPersistenceBlockReason(record.input.activityId);
    if (retryBlockReason) {
      setErrorReason(retryBlockReason);
      setErrorForActivity(record.input.activityId);
      return;
    }
    if (!activePendingActivity || !samePendingQuickLogActivity(activePendingActivity, record)) {
      setPendingActivity(record);
      setSelectedDraft(bindQuickLogActivityDraft(record.input.activityId, currentTarget));
      setNote(record.input.note ?? "");
      setErrorReason(ACTIVITY_RECOVERY_PENDING);
      setErrorForActivity(record.input.activityId);
      return;
    }
    const confirmed = readConfirmedPendingQuickLogActivity(record);
    if (confirmed) {
      finishConfirmedPendingActivity(
        record,
        confirmed.growEventId,
        clearPendingQuickLogActivity(record),
      );
      return;
    }
    if (readRejectedPendingQuickLogActivity(record)) {
      // Cleanup can finish after a reload. Restore the refused structured
      // fields before deleting the sole persisted copy of the original draft.
      restoreRejectedDraft(record);
      if (clearPendingQuickLogActivity(record)) {
        setPendingActivity(null);
        setErrorReason("The server refused this activity. Check its target and fields.");
      } else {
        setErrorReason(ACTIVITY_RECOVERY_REJECTED_CLEAR_FAILED);
      }
      setErrorForActivity(record.input.activityId);
      return;
    }
    if (buildQuickLogTargetKey(record.input) !== buildQuickLogTargetKey(currentTarget)) {
      localSaveInFlightRef.current = true;
      setCheckingMovedReceipt(true);
      try {
        const receipt = await readQuickLogPendingActivityReceipt(
          record.ownerId,
          record.input.idempotencyKey,
          record.input,
        );
        if (
          liveOwnerIdRef.current !== record.ownerId ||
          liveRecoveryScopeRef.current !== buildQuickLogRecoveryScopeKey(record.input)
        )
          return;
        if (receipt.status === "confirmed") {
          finishConfirmedPendingActivity(
            record,
            receipt.growEventId,
            clearPendingQuickLogActivity(record),
          );
          // This read-only reconciliation did not call the save hook, which
          // normally emits the Timeline refresh event on confirmed success.
          dispatchQuickLogV2EntryCreated({
            createdAt: new Date().toISOString(),
            growEventId: receipt.growEventId,
            source: "quick_log_v2",
          });
        } else {
          setErrorReason(
            receipt.status === "not_found"
              ? MOVED_ACTIVITY_RECEIPT_NOT_FOUND
              : MOVED_ACTIVITY_RECEIPT_UNAVAILABLE,
          );
          setErrorForActivity(record.input.activityId);
        }
      } finally {
        localSaveInFlightRef.current = false;
        setCheckingMovedReceipt(false);
      }
      return;
    }
    const persistenceGate = evaluateQuickLogPrePersistenceGate({
      activityId: record.input.activityId,
      currentPlantStage: plantStage,
      selectedTarget: record.input,
      currentTarget,
    });
    if (!persistenceGate.allowed) {
      setErrorReason(persistenceGate.blockedReason ?? "This activity is not available.");
      setErrorForActivity(record.input.activityId);
      return;
    }
    const capturedTarget = Object.freeze({
      growId: record.input.growId,
      tentId: record.input.tentId,
      plantId: record.input.plantId,
    });
    const acquired = onSaveStart ? onSaveStart(capturedTarget) : !localSaveInFlightRef.current;
    if (!acquired) return;
    localSaveInFlightRef.current = true;
    try {
      const result = await save(record.input);
      const stillCurrent =
        liveOwnerIdRef.current === record.ownerId &&
        liveTargetKeyRef.current === buildQuickLogTargetKey(capturedTarget);
      if (!result.ok) {
        // This is a retry of an earlier unresolved attempt. Even a definitive
        // rejection of this call cannot prove the earlier attempt did not write.
        if (stillCurrent) {
          setErrorReason(
            result.reason === "server_rejected"
              ? ACTIVITY_RECOVERY_RETRY_REJECTED
              : ACTIVITY_RECOVERY_PENDING,
          );
          setErrorForActivity(record.input.activityId);
        }
        return;
      }
      finishConfirmedPendingActivity(
        record,
        result.growEventId ?? null,
        clearPendingQuickLogActivity(record),
      );
    } finally {
      localSaveInFlightRef.current = false;
      if (onSaveStart) onSaveEnd?.();
    }
  }, [
    activePendingActivity,
    activityPersistenceBlockReason,
    currentTarget,
    externalPersistenceBlockReason,
    finishConfirmedPendingActivity,
    isSaveBlocked,
    onSaveEnd,
    onSaveStart,
    plantStage,
    restoreRejectedDraft,
    save,
    saveBlocked,
    saving,
    user?.id,
  ]);

  const handleSave = useCallback(async () => {
    if (isMutationBlocked()) return;
    if (selected?.id === "photo" && photoAttachmentUncertain) {
      setErrorReason(
        "Photo attachment status is uncertain. Check Timeline before adding another photo.",
      );
      setErrorForActivity("photo");
      return;
    }
    const blockReason = activityPersistenceBlockReason(selected?.id);
    if (blockReason) {
      setErrorReason(blockReason);
      setErrorForActivity(selected?.id ?? null);
      return;
    }
    if (!user?.id) {
      setErrorReason("Sign in before logging an activity.");
      setErrorForActivity(selected?.id ?? null);
      return;
    }
    const earlierActivity = readPendingQuickLogActivity(user?.id, currentTarget);
    if (earlierActivity.status === "blocked") {
      setActivityRecoveryBlocked(true);
      setErrorReason(ACTIVITY_RECOVERY_UNAVAILABLE);
      setErrorForActivity(selected?.id ?? null);
      return;
    }
    if (earlierActivity.status === "pending") {
      setPendingActivity(earlierActivity.record);
      setSelectedDraft(
        bindQuickLogActivityDraft(earlierActivity.record.input.activityId, currentTarget),
      );
      setNote(earlierActivity.record.input.note ?? "");
      setErrorReason(ACTIVITY_RECOVERY_PENDING);
      setErrorForActivity(earlierActivity.record.input.activityId);
      return;
    }
    if (!selected || !selectedDraft) return;
    // Re-evaluate against CURRENT context immediately before persistence.
    // This is independent of the picker/reset effect so a stale selection
    // cannot write after the grow, tent, plant, or stage changes.
    const persistenceGate = evaluateQuickLogPrePersistenceGate({
      activityId: selected.id,
      currentPlantStage: plantStage,
      selectedTarget: selectedDraft.target,
      currentTarget,
    });
    if (!persistenceGate.allowed) {
      setErrorReason(
        persistenceGate.blockedReason ??
          selected.disabledReason ??
          "This activity is not available.",
      );
      setErrorForActivity(selected.id);
      return;
    }
    if (!growId) {
      setErrorReason("Missing grow context. Nothing saved.");
      setErrorForActivity(selected.id);
      return;
    }
    // Manual sensor snapshot fence — deferred to existing card path.
    if (selected.id === "manual_sensor_snapshot" && !canPersistManualSensor) {
      setErrorReason(
        "Use the Manual Sensor Snapshot card to save readings. This section does not persist readings.",
      );
      setErrorForActivity(selected.id);
      return;
    }
    if (requiresNote && note.trim().length === 0) {
      setErrorReason("Add a short note before saving.");
      setErrorForActivity(selected.id);
      return;
    }
    const noteLengthError = validateQuickLogActivityNote(selected.id, note);
    if (noteLengthError) {
      setErrorReason(noteLengthError);
      setErrorForActivity(selected.id);
      return;
    }
    // Harvest inline validation fence — never persist negative or
    // malformed weights, even if the shared sanitizer would drop them.
    if (selected.id === "harvest" && harvestWeightsInvalid) {
      setErrorReason(
        harvestWetValidation.error ??
          harvestDryValidation.error ??
          "Fix harvest weight fields before saving.",
      );
      setErrorForActivity(selected.id);
      return;
    }
    // Out-of-band number detail (e.g. manual temp/RH) blocks the save so the
    // grower's entry is corrected, not discarded behind a success receipt.
    if (detailNumbersInvalid) {
      setErrorReason(firstDetailNumberError ?? "Fix the highlighted field before saving.");
      setErrorForActivity(selected.id);
      return;
    }

    // Harvest optional weight details — sanitized in the shared rules
    // module. Empty / invalid / negative values are dropped, never sent.
    const extraDetails: Record<string, unknown> = {};
    let harvestDetailsForBreakdown: {
      wetWeight?: string | null;
      dryWeight?: string | null;
      weightUnit?: string | null;
    } | null = null;
    if (selected.id === "harvest") {
      const harvestPayload = buildHarvestDetailsPayload({
        wetWeight: harvestWet,
        dryWeight: harvestDry,
        weightUnit: harvestUnit,
      });
      if (harvestPayload) {
        extraDetails.harvest = harvestPayload;
        harvestDetailsForBreakdown = {
          wetWeight: harvestPayload.wetWeight ?? null,
          dryWeight: harvestPayload.dryWeight ?? null,
          weightUnit: harvestPayload.weightUnit ?? null,
        };
      }
    }

    // Generic structured activity detail (e.g. training technique). Sanitized
    // to the closed spec — out-of-set, blank, reserved-identity, and over-long
    // values are dropped, never persisted. A temperature field's raw entry is
    // in `activeEnvCheckTempUnit` (the unit pinned when the draft was typed)
    // and is converted back to canonical °C exactly once, inside the sanitizer.
    const activityDetails = sanitizeQuickLogActivityDetails(
      selected.id,
      detailValues,
      activeEnvCheckTempUnit,
    );
    if (activityDetails) {
      Object.assign(extraDetails, activityDetails);
    }
    if (guidedSymptomCheck && selected.id === "issue_observation") {
      const symptom = guidedSymptomNoneObserved
        ? null
        : findCannabisSymptomByObservedSign(detailValues.observedSign);
      const guidedValidation = validateGuidedSymptomCheck({
        plantId,
        symptomId: symptom?.id ?? null,
        stage: guidedSymptomStage,
        stageConfirmed: guidedSymptomStageConfirmed,
        observationLocation: detailValues.observationLocation,
        noSymptomsObserved: guidedSymptomNoneObserved,
      });
      if (!guidedValidation.ok) {
        const failure = guidedValidation as { readonly ok: false; readonly reason: string };
        setErrorReason(failure.reason);
        setErrorForActivity(selected.id);
        return;
      }
      Object.assign(extraDetails, guidedValidation.details);
    }

    const capturedTarget = Object.freeze({
      growId,
      tentId: tentId ?? null,
      plantId: plantId ?? null,
    });
    const acquired = onSaveStart ? onSaveStart(capturedTarget) : !localSaveInFlightRef.current;
    if (!acquired) return;
    localSaveInFlightRef.current = true;
    const submissionLifetime = saveLifetimeRef.current;

    try {
      if (selected.id === "note") {
        // A retry of this exact unconfirmed save keeps its key, so it is never
        // blocked as a repeat: the server returns the original entry instead.
        const attemptSignature = buildQuickLogSaveSignature({
          ownerId: user?.id ?? null,
          activityId: selected.id,
          growId: capturedTarget.growId,
          tentId: capturedTarget.tentId,
          plantId: capturedTarget.plantId,
          note: note.trim().length > 0 ? note.trim() : null,
          extraDetails: Object.keys(extraDetails).length > 0 ? extraDetails : null,
        });
        const settledLookup = QuickLogPlainNoteRepeatGuard.settledSnapshot(
          plainNoteLookupRef.current,
          capturedTarget.plantId,
        );
        const recentEntries = settledLookup
          ? QuickLogPlainNoteRepeatGuard.recentEntriesFromKnown({
              plantId: capturedTarget.plantId,
              diaryRows: recentDiaryRef.current,
              ownerId: user?.id ?? null,
              lookupRows: settledLookup.rows,
              lookupQueryable: settledLookup.queryable,
              lookupFailed: settledLookup.failed,
              now: new Date(),
            })
          : await QuickLogPlainNoteRepeatGuard.recentEntries({
              plantId: capturedTarget.plantId,
              diaryRows: recentDiaryRef.current,
              ownerId: user?.id ?? null,
              now: new Date(),
            });
        const stillCurrentAfterLookup =
          saveLifetimeRef.current === submissionLifetime &&
          liveOwnerIdRef.current === (user?.id ?? null) &&
          liveTargetKeyRef.current === buildQuickLogTargetKey(capturedTarget);
        if (!stillCurrentAfterLookup) return;
        if (
          QuickLogNoteRepeatSaveRules.isRepeatOfRecentSavedNote({
            note,
            plantId: capturedTarget.plantId,
            eventType: "note",
            recentEntries,
            now: new Date(),
            sameSaveRetry: activitySaveKeyRef.current?.signature === attemptSignature,
          })
        ) {
          setErrorReason(QUICK_LOG_NOTE_ALREADY_SAVED_COPY);
          setErrorForActivity(selected.id);
          return;
        }
      }
      const activityInput = {
        activityId: selected.id,
        growId: capturedTarget.growId,
        tentId: capturedTarget.tentId,
        plantId: capturedTarget.plantId,
        note: note.trim().length > 0 ? note.trim() : null,
        extraDetails: Object.keys(extraDetails).length > 0 ? extraDetails : null,
      };
      const resolvedSaveKey =
        selected.id === "photo"
          ? null
          : resolveQuickLogSaveKey({
              current: activitySaveKeyRef.current,
              signature: buildQuickLogSaveSignature({
                ownerId: user?.id ?? null,
                ...activityInput,
              }),
              mint: () => newIdempotencyKey(selected.id),
            });
      if (resolvedSaveKey) activitySaveKeyRef.current = resolvedSaveKey.state;
      const idempotencyKey = resolvedSaveKey?.state.key ?? newIdempotencyKey(selected.id);
      let savedGrowEventId: string | null = null;
      if (selected.id === "photo") {
        // Photo goes diary-only through the proven QuickLog photo-attachment
        // path (upload to the private diary-photos bucket, then one
        // diary_entries row whose photo_url COLUMN carries the bare storage
        // path — the only shape Timeline signs and renders). The event-route
        // RPC is a dead end here: it stores p_photo_url only inside details,
        // which no photo surface reads, so it would confirm an invisible photo.
        if (!user) {
          setErrorReason("Sign in to attach photos.");
          setErrorForActivity(selected.id);
          return;
        }
        const capturedOwnerId = user.id;
        if (!photoFile) {
          setErrorReason("Choose a photo before saving.");
          setErrorForActivity(selected.id);
          return;
        }
        const photoDiaryEntryId = newPhotoDiaryEntryId();
        if (!photoDiaryEntryId) {
          setErrorReason(
            "Verdant could not prepare a safe photo attachment. Refresh and try again.",
          );
          setErrorForActivity(selected.id);
          return;
        }
        if (photoDiaryInFlightRef.current) return;
        photoDiaryInFlightRef.current = true;
        // Tracks a successful upload so a LATER rejection (e.g. the diary
        // insert dying mid-network) can clean up the orphaned object.
        let uploadedPath: string | null = null;
        try {
          const ext = (photoFile.name.split(".").pop() || "jpg").toLowerCase();
          // RLS: the first path segment MUST be the uploader's auth.uid().
          const path = `${user.id}/${capturedTarget.growId}/${Date.now()}.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from("diary-photos")
            .upload(path, photoFile, { contentType: photoFile.type, upsert: false });
          if (uploadError) {
            setErrorReason(`Photo upload failed: ${uploadError.message}`);
            setErrorForActivity(selected.id);
            return;
          }
          uploadedPath = path;
          // Structured photo detail (subject/caption) rides the same diary row.
          const photoExtraDetails: Record<string, string> = {};
          for (const [k, v] of Object.entries(extraDetails)) {
            if (typeof v === "string") photoExtraDetails[k] = v;
          }
          const entryResult = await createQuickLogPhotoDiaryEntry({
            ownerId: capturedOwnerId,
            growId: capturedTarget.growId,
            tentId: capturedTarget.tentId,
            plantId: capturedTarget.plantId,
            photoPath: path,
            noteRaw: note,
            action: "photo",
            // Displayable type: the standalone Photo activity badges as Photo
            // on Timeline/Recent Activity (allow-listed), unlike the V2-sheet
            // attachment marker the plant-memory episodes key on.
            eventType: "photo",
            extraDetails: Object.keys(photoExtraDetails).length > 0 ? photoExtraDetails : null,
            entryId: photoDiaryEntryId,
          });
          if (!entryResult.ok) {
            // (strictNullChecks is off in this app config, so cast the failure
            // branch explicitly rather than relying on discriminant narrowing.)
            const failure = entryResult as { ok: false; message: string; ambiguous?: boolean };
            // A returned database rejection proves no diary row committed, so
            // cleanup is safe. An unresolved response loss does not: retain the
            // object and lock only this captured target's photo writes.
            if (failure.ambiguous) {
              markPhotoAttachmentUncertain(capturedOwnerId, capturedTarget, photoDiaryEntryId);
              return;
            } else {
              try {
                await supabase.storage.from("diary-photos").remove([path]);
              } catch {
                // Best-effort only after a definitive non-commit.
              }
            }
            setErrorReason(failure.message);
            setErrorForActivity(selected.id);
            return;
          }
          // Replicate the orchestration save() provides on the RPC path:
          // timeline refresh + funnel telemetry, only after confirmed success.
          dispatchQuickLogV2EntryCreated({
            createdAt: new Date().toISOString(),
            growEventId: null,
            source: "quick_log_v2",
            activityId: "photo",
          });
          refreshConfirmedSave(capturedTarget);
          trackQuickLogSuccess("photo", { reused: false });
        } catch {
          // Any unexpected failure after upload remains unconfirmed. Retain
          // the object rather than risking a committed diary row pointing to a
          // deleted photo, and lock only this captured target's photo save.
          if (uploadedPath) {
            markPhotoAttachmentUncertain(capturedOwnerId, capturedTarget, photoDiaryEntryId);
            return;
          }
          setErrorReason("Photo save failed. Nothing was saved.");
          setErrorForActivity(selected.id);
          return;
        } finally {
          photoDiaryInFlightRef.current = false;
        }
      } else {
        // Fresh activities use the server's occurrence time. Keep the local
        // claim time for recovery metadata, not as an unbounded RPC timestamp.
        const createdAt = new Date().toISOString();
        const claim = claimPendingQuickLogActivity({
          version: 1,
          ownerId: user?.id ?? "",
          createdAt,
          ...(reviewedStarterHandoffKey ? { reviewedStarterHandoffKey } : {}),
          input: { ...activityInput, occurredAt: null, idempotencyKey },
          receipt: {
            symptomCheck: guidedSymptomCheck && selected.id === "issue_observation",
            harvestDetails: harvestDetailsForBreakdown,
          },
        });
        if (claim.status !== "claimed") {
          if (claim.status === "pending") {
            setPendingActivity(claim.record);
            setSelectedDraft(
              bindQuickLogActivityDraft(claim.record.input.activityId, capturedTarget),
            );
            setNote(claim.record.input.note ?? "");
            setErrorReason(ACTIVITY_RECOVERY_PENDING);
            setErrorForActivity(claim.record.input.activityId);
          } else {
            setActivityRecoveryBlocked(true);
            setErrorReason(ACTIVITY_RECOVERY_UNAVAILABLE);
            setErrorForActivity(selected.id);
          }
          return;
        }
        setPendingActivity(claim.record);
        const result = await save({
          ...claim.record.input,
        });
        const stillCurrent =
          liveOwnerIdRef.current === claim.record.ownerId &&
          liveTargetKeyRef.current === buildQuickLogTargetKey(capturedTarget);

        if (!result.ok) {
          if (result.reason !== "save_failed") {
            if (clearPendingQuickLogActivity(claim.record)) {
              if (stillCurrent) setPendingActivity(null);
            } else {
              rememberRejectedPendingQuickLogActivity(claim.record);
              if (stillCurrent) {
                setErrorReason(ACTIVITY_RECOVERY_REJECTED_CLEAR_FAILED);
                setErrorForActivity(selected.id);
              }
              return;
            }
          }
          if (stillCurrent) {
            setErrorReason(
              result.reason === "save_failed"
                ? ACTIVITY_RECOVERY_PENDING
                : (result.disabledReason ?? "Save was refused."),
            );
            setErrorForActivity(selected.id);
          }
          return;
        }
        savedGrowEventId = result.growEventId ?? null;
        refreshConfirmedSave(capturedTarget);
        if (clearPendingQuickLogActivity(claim.record)) {
          if (stillCurrent) setPendingActivity(null);
        } else {
          rememberConfirmedPendingQuickLogActivity(claim.record, savedGrowEventId);
          if (stillCurrent) {
            setErrorReason(ACTIVITY_RECOVERY_CLEAR_FAILED);
            setErrorForActivity(selected.id);
          }
          return;
        }
      }

      // Success path — build saved-item using the SHARED helper so no
      // local label array can drift out of sync.
      const stillCurrent =
        liveOwnerIdRef.current === user?.id &&
        liveTargetKeyRef.current === buildQuickLogTargetKey(capturedTarget);
      if (stillCurrent) {
        const source = toSavedSource(selected.id);
        if (source) {
          const items = buildDailyCheckSavedItems({
            source,
            submittedAt: Date.now(),
            harvestDetails: source === "harvest" ? harvestDetailsForBreakdown : null,
          });
          if (items.length > 0) {
            setSaved((prev) => [
              ...prev,
              {
                id: `${idempotencyKey}-saved`,
                activityId: selected.id,
                item: items[0],
                target: capturedTarget,
                growEventId: savedGrowEventId,
                symptomCheck: guidedSymptomCheck && selected.id === "issue_observation",
                noteExcerpt: buildQuickLogSavedNoteExcerpt(activityInput.note),
              },
            ]);
          }
        }
      }
      try {
        onSaveSuccess?.({
          activityId: selected.id,
          target: capturedTarget,
          growEventId: savedGrowEventId,
          ...(selected.id === "note" && activityInput.note ? { noteText: activityInput.note } : {}),
        });
        if (selected.id === "note" && activityInput.note && capturedTarget.plantId) {
          if (user?.id) {
            QuickLogPlainNoteSessionCache.remember({
              ownerId: user.id,
              plantId: capturedTarget.plantId,
              note: activityInput.note,
              eventType: "note",
              savedAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // Persistence already succeeded. A caller-owned local cleanup
        // failure must not turn a confirmed write into a false save error.
      }
      if (stillCurrent) {
        setNote("");
        setHarvestWet("");
        setHarvestDry("");
        setHarvestUnit("g");
        setDetailValues({});
        setGuidedSymptomCheck(false);
        setGuidedSymptomStage(null);
        setGuidedSymptomStageConfirmed(false);
        setGuidedSymptomNoneObserved(false);
        envCheckTempEntryUnitRef.current = null;
        photoContentGenerationRef.current += 1;
        setPhotoValidating(false);
        setPhotoFile(null);
        setSelectedDraft(null);
        setErrorReason(null);
        setErrorForActivity(null);
      }
    } finally {
      localSaveInFlightRef.current = false;
      if (onSaveStart) onSaveEnd?.();
    }
  }, [
    selected,
    selectedDraft,
    currentTarget,
    growId,
    tentId,
    plantId,
    plantStage,
    note,
    requiresNote,
    save,
    canPersistManualSensor,
    harvestWet,
    harvestDry,
    harvestUnit,
    harvestWeightsInvalid,
    harvestWetValidation,
    harvestDryValidation,
    detailValues,
    detailNumbersInvalid,
    firstDetailNumberError,
    user,
    photoFile,
    photoAttachmentUncertain,
    markPhotoAttachmentUncertain,
    onSaveStart,
    onSaveEnd,
    isMutationBlocked,
    activityPersistenceBlockReason,
    activeEnvCheckTempUnit,
    onSaveSuccess,
    refreshConfirmedSave,
    guidedSymptomCheck,
    guidedSymptomStage,
    guidedSymptomStageConfirmed,
    guidedSymptomNoneObserved,
    reviewedStarterHandoffKey,
  ]);

  const noContext = !growId;
  // A named target can be temporarily unresolved while its authoritative
  // selector query is pending or unavailable. Keep the existing no-context
  // guards intact, but do not pair their generic prompt with the stronger
  // verification block that already explains why saving is disabled.
  const showNoContextNotice = noContext && !externalPersistenceBlockReason;

  return (
    <section
      aria-label={heading}
      data-testid={testIdPrefix}
      className="rounded-2xl border border-border/60 bg-background/40 p-3 sm:p-4 space-y-3"
    >
      {diaryEntries.source}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-sm font-semibold">{heading}</h3>
        <p
          className="text-[11px] text-muted-foreground"
          data-testid={`${testIdPrefix}-safety-hint`}
        >
          Logs are grower memory, not diagnosis.
        </p>
      </div>

      {showNoContextNotice && (
        <p
          role="note"
          className="text-xs text-muted-foreground"
          data-testid={`${testIdPrefix}-no-grow`}
        >
          Select a grow to enable Quick Log actions.
        </p>
      )}

      {selectedActivityBlockReason && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-lg border border-border/60 bg-secondary/30 p-2.5 text-xs text-muted-foreground"
          data-testid={`${testIdPrefix}-persistence-block`}
        >
          {selectedActivityBlockReason}
        </p>
      )}

      {activityRecoveryBlocked && (
        <p
          role="alert"
          className="text-xs text-destructive"
          data-testid={`${testIdPrefix}-activity-recovery-blocked`}
        >
          {ACTIVITY_RECOVERY_UNAVAILABLE}
        </p>
      )}

      {recoveryNotice && (
        <p role="status" className="text-xs text-muted-foreground">
          {recoveryNotice}
        </p>
      )}

      {(requestedActivityAvailability?.disabled || requestedActivityBlockReason) && (
        <p
          role="note"
          className="text-xs text-muted-foreground"
          data-testid={`${testIdPrefix}-requested-activity-blocked`}
        >
          {requestedActivityBlockReason ??
            requestedActivityAvailability?.disabledReason ??
            "This activity is not available."}
        </p>
      )}

      <QuickLogActivityPicker
        onSelect={handleSelect}
        disabled={mutationBlocked}
        selectedId={selected?.id ?? null}
        plantStage={plantStage}
        hasStructuredWaterTarget={hasStructuredWaterTarget}
        testIdPrefix={`${testIdPrefix}-picker`}
      />

      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-[44px] w-full items-start justify-start whitespace-normal px-3 py-2.5 text-left sm:items-center"
        onClick={handleStartSymptomCheck}
        disabled={
          mutationBlocked ||
          noContext ||
          !hasSymptomPlant ||
          !!activityPersistenceBlockReason("issue_observation")
        }
        aria-describedby={
          !hasSymptomPlant && !noContext
            ? `${testIdPrefix}-symptom-check-plant-required`
            : undefined
        }
        data-testid={`${testIdPrefix}-start-symptom-check`}
      >
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2">
          <span className="leading-tight">Symptom Check</span>
          <span className="text-xs font-normal leading-tight text-muted-foreground">
            Guided observation — no diagnosis
          </span>
        </span>
      </Button>

      {!hasSymptomPlant && !noContext && (
        <p
          id={`${testIdPrefix}-symptom-check-plant-required`}
          role="note"
          className="text-xs text-muted-foreground"
          data-testid={`${testIdPrefix}-symptom-check-plant-required`}
        >
          Select a plant to start a Symptom Check.
        </p>
      )}

      {structuredWaterError && (
        <p
          role="alert"
          className="text-xs text-destructive"
          data-testid={`${testIdPrefix}-structured-water-error`}
        >
          {structuredWaterError}
        </p>
      )}

      {structuredFeedError && (
        <p
          role="alert"
          className="text-xs text-destructive"
          data-testid={`${testIdPrefix}-structured-feed-error`}
        >
          {structuredFeedError}
        </p>
      )}

      {selected && selected.enabled && (
        <div
          ref={noteFormRef}
          className="space-y-2 rounded-lg border border-border/50 bg-muted/20 p-2.5"
          data-testid={`${testIdPrefix}-form`}
          data-activity-id={selected.id}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="min-w-0 break-words text-xs font-medium">
              {selected.label}
              {selected.id === "note" && noteTargetName ? (
                <span data-testid={`${testIdPrefix}-note-target`}> for {noteTargetName}</span>
              ) : null}
            </p>
            <p className="text-[11px] text-muted-foreground">{selected.safetyNote}</p>
          </div>

          {activePendingActivity ? (
            <div className="space-y-2" data-testid={`${testIdPrefix}-pending-activity`}>
              <p role="status" className="text-xs text-muted-foreground">
                {saving
                  ? "Saving the original activity. Please wait for confirmation."
                  : confirmedPendingActivity
                    ? ACTIVITY_RECOVERY_CLEAR_FAILED
                    : rejectedPendingActivity
                      ? ACTIVITY_RECOVERY_REJECTED_CLEAR_FAILED
                      : `${ACTIVITY_RECOVERY_PENDING} You can check Timeline before retrying.`}
              </p>
              {!confirmedPendingActivity &&
                !rejectedPendingActivity &&
                pendingPersistenceGate?.allowed === false && (
                  <p role="note" className="text-xs text-muted-foreground">
                    {pendingTargetChanged
                      ? MOVED_ACTIVITY_RECOVERY_GUIDANCE
                      : (pendingPersistenceGate.blockedReason ?? "This activity is not available.")}
                  </p>
                )}
              {activePendingActivity.input.note && (
                <p className="text-xs whitespace-pre-wrap break-words">
                  Original note: {activePendingActivity.input.note}
                </p>
              )}
              {activePendingActivity.input.extraDetails && (
                <pre className="text-[11px] whitespace-pre-wrap break-words">
                  Original details:{" "}
                  {JSON.stringify(activePendingActivity.input.extraDetails, null, 2)}
                </pre>
              )}
              <Button
                type="button"
                size="sm"
                onClick={handleRetryPendingActivity}
                disabled={
                  saving ||
                  checkingMovedReceipt ||
                  saveBlocked ||
                  !!externalPersistenceBlockReason ||
                  (!confirmedPendingActivity &&
                    !rejectedPendingActivity &&
                    !pendingTargetChanged &&
                    pendingPersistenceGate?.allowed === false)
                }
                data-testid={`${testIdPrefix}-retry-original`}
              >
                {saving || checkingMovedReceipt
                  ? "Checking…"
                  : confirmedPendingActivity
                    ? "Clear saved recovery record"
                    : rejectedPendingActivity
                      ? "Clear rejected recovery record"
                      : pendingTargetChanged
                        ? "Check original save"
                        : "Retry original activity"}
              </Button>
            </div>
          ) : (
            <>
              {selected.id === "harvest" && selectedAvailability?.disabled && (
                <p
                  role="note"
                  className="text-xs text-muted-foreground"
                  data-testid={`${testIdPrefix}-harvest-stage-blocked`}
                >
                  {selectedAvailability.disabledReason ?? QUICK_LOG_HARVEST_STAGE_DISABLED_REASON}
                </p>
              )}

              {guidedSymptomCheck && selected.id === "issue_observation" ? (
                <QuickLogSymptomCheckFields
                  symptomObservedSign={detailValues.observedSign ?? ""}
                  observationLocation={detailValues.observationLocation ?? ""}
                  stage={guidedSymptomStage}
                  stageConfirmed={guidedSymptomStageConfirmed}
                  noSymptomsObserved={guidedSymptomNoneObserved}
                  disabled={mutationBlocked}
                  testIdPrefix={testIdPrefix}
                  onSymptomObservedSignChange={(value) =>
                    setDetailValues((previous) => ({ ...previous, observedSign: value }))
                  }
                  onObservationLocationChange={(value) =>
                    setDetailValues((previous) => ({ ...previous, observationLocation: value }))
                  }
                  onStageChange={(value) => {
                    setGuidedSymptomStage(value);
                    setGuidedSymptomStageConfirmed(false);
                  }}
                  onStageConfirmedChange={setGuidedSymptomStageConfirmed}
                  onNoSymptomsObservedChange={(value) => {
                    setGuidedSymptomNoneObserved(value);
                    if (value) {
                      setDetailValues((previous) => ({ ...previous, observedSign: "" }));
                    }
                  }}
                />
              ) : (
                getQuickLogActivityDetailFields(selected.id, activeEnvCheckTempUnit).length > 0 && (
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                    data-testid={`${testIdPrefix}-detail-fields`}
                  >
                    {getQuickLogActivityDetailFields(selected.id, activeEnvCheckTempUnit).map(
                      (field) => (
                        <div key={field.key} className="space-y-1">
                          <Label
                            htmlFor={`${testIdPrefix}-detail-${field.key}`}
                            className="text-[11px] text-muted-foreground"
                          >
                            {field.label}
                            {field.unit ? ` (${field.unit})` : ""} (optional)
                          </Label>
                          {field.kind === "select" ? (
                            <select
                              id={`${testIdPrefix}-detail-${field.key}`}
                              data-testid={`${testIdPrefix}-detail-${field.key}`}
                              value={detailValues[field.key] ?? ""}
                              onChange={(e) => {
                                if (isMutationBlocked()) return;
                                const v = e.target.value;
                                setDetailValues((prev) => ({ ...prev, [field.key]: v }));
                              }}
                              disabled={mutationBlocked}
                              className="w-full text-sm h-9 rounded-md border border-input bg-background px-2"
                            >
                              <option value="">Not recorded</option>
                              {(field.options ?? []).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <>
                              <Input
                                id={`${testIdPrefix}-detail-${field.key}`}
                                data-testid={`${testIdPrefix}-detail-${field.key}`}
                                value={detailValues[field.key] ?? ""}
                                onChange={(e) => {
                                  if (isMutationBlocked()) return;
                                  const v = e.target.value;
                                  if (field.temperatureCelsius) {
                                    // Pin the unit the instant this draft goes
                                    // empty → non-empty (using the LIVE preference at
                                    // that moment), so label/bounds/save agree even
                                    // if the preference changes mid-entry. Clearing
                                    // the field releases the pin.
                                    const wasEmpty = (detailValues[field.key] ?? "").trim() === "";
                                    const isEmpty = v.trim() === "";
                                    if (wasEmpty && !isEmpty) {
                                      envCheckTempEntryUnitRef.current = temperatureUnit;
                                    } else if (isEmpty) {
                                      envCheckTempEntryUnitRef.current = null;
                                    }
                                  }
                                  setDetailValues((prev) => ({ ...prev, [field.key]: v }));
                                }}
                                disabled={mutationBlocked}
                                inputMode={field.kind === "number" ? "decimal" : undefined}
                                // Text detail is capped at the persistence limit IN the
                                // input, so nothing a grower types is ever silently
                                // truncated behind a success receipt.
                                maxLength={
                                  field.kind === "text" ? QUICK_LOG_DETAIL_TEXT_MAX : undefined
                                }
                                aria-invalid={
                                  field.kind === "number"
                                    ? !(
                                        detailNumberValidations.find((v) => v.key === field.key)
                                          ?.ok ?? true
                                      )
                                    : undefined
                                }
                                placeholder={field.placeholder}
                                className="text-sm"
                              />
                              {field.kind === "number" &&
                                (() => {
                                  const v = detailNumberValidations.find(
                                    (x) => x.key === field.key,
                                  );
                                  return v && !v.ok ? (
                                    <p
                                      role="alert"
                                      className="text-[11px] text-destructive"
                                      data-testid={`${testIdPrefix}-detail-${field.key}-error`}
                                    >
                                      {v.error}
                                    </p>
                                  ) : null;
                                })()}
                            </>
                          )}
                        </div>
                      ),
                    )}
                  </div>
                )
              )}

              {selected.id === "photo" && (
                <div className="space-y-1" data-testid={`${testIdPrefix}-photo-picker`}>
                  <Label
                    htmlFor={`${testIdPrefix}-photo-file`}
                    className="text-[11px] text-muted-foreground"
                  >
                    Photo (required)
                  </Label>
                  <Input
                    id={`${testIdPrefix}-photo-file`}
                    data-testid={`${testIdPrefix}-photo-file`}
                    type="file"
                    accept="image/*"
                    disabled={mutationBlocked}
                    onChange={(e) => {
                      if (isMutationBlocked()) return;
                      const file = e.target.files?.[0] ?? null;
                      if (!file) {
                        photoContentGenerationRef.current += 1;
                        setPhotoValidating(false);
                        setPhotoFile(null);
                        return;
                      }
                      const check = validatePlantProfilePhotoFile(file);
                      if (!check.ok) {
                        photoContentGenerationRef.current += 1;
                        setPhotoValidating(false);
                        const failure = check as { ok: false; message: string };
                        setPhotoFile(null);
                        setErrorReason(failure.message);
                        setErrorForActivity("photo");
                        return;
                      }
                      if (!fileClaimsPng(file)) {
                        photoContentGenerationRef.current += 1;
                        setPhotoValidating(false);
                        setErrorReason(null);
                        setErrorForActivity(null);
                        setPhotoFile(file);
                        return;
                      }
                      const generation = photoContentGenerationRef.current + 1;
                      photoContentGenerationRef.current = generation;
                      setPhotoValidating(true);
                      setPhotoFile(null);
                      setErrorReason(null);
                      setErrorForActivity(null);
                      void validateQuickLogPngClaim(file).then(
                        (content) => {
                          if (generation !== photoContentGenerationRef.current) return;
                          setPhotoValidating(false);
                          if (!content.ok) {
                            setPhotoFile(null);
                            setErrorReason(content.message);
                            setErrorForActivity("photo");
                            return;
                          }
                          setErrorReason(null);
                          setErrorForActivity(null);
                          setPhotoFile(file);
                        },
                        () => {
                          if (generation !== photoContentGenerationRef.current) return;
                          setPhotoValidating(false);
                          setPhotoFile(null);
                          setErrorReason("That photo could not be read. Try a different file.");
                          setErrorForActivity("photo");
                        },
                      );
                    }}
                    className="text-sm"
                  />
                  {photoFile ? (
                    <p
                      className="text-[11px] text-muted-foreground"
                      data-testid={`${testIdPrefix}-photo-selected`}
                    >
                      Selected: {photoFile.name}
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      A photo entry needs an actual image — Save stays disabled until one is chosen.
                    </p>
                  )}
                  {photoAttachmentUncertain && (
                    <p
                      role="alert"
                      className="text-[11px] text-destructive"
                      data-testid={`${testIdPrefix}-photo-uncertain-recovery`}
                    >
                      Could not confirm the photo attachment for this selected target. Check
                      Timeline before adding another photo.
                    </p>
                  )}
                </div>
              )}

              {selected.id === "manual_sensor_snapshot" ? (
                onOpenManualSensorReading ? (
                  <div className="space-y-2" data-testid={`${testIdPrefix}-manual-sensor-hint`}>
                    <p className="text-xs text-muted-foreground">
                      Manual snapshots stay labeled manual, not live. This page records a reading
                      you enter. It does not control a device.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={mutationBlocked}
                      data-testid={`${testIdPrefix}-manual-sensor-open`}
                      onClick={() => {
                        if (isMutationBlocked()) return;
                        onOpenManualSensorReading();
                      }}
                    >
                      Record a manual sensor reading
                    </Button>
                  </div>
                ) : (
                  <p
                    className="text-xs text-muted-foreground"
                    data-testid={`${testIdPrefix}-manual-sensor-hint`}
                  >
                    Use the Manual Sensor Snapshot card on this page to record a reading. Manual
                    snapshots stay labeled manual, not live.
                  </p>
                )
              ) : selected.id === "harvest" ? (
                <div className="space-y-2" data-testid={`${testIdPrefix}-harvest-fields`}>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${testIdPrefix}-harvest-wet`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Wet weight (optional)
                      </Label>
                      <Input
                        id={`${testIdPrefix}-harvest-wet`}
                        data-testid={`${testIdPrefix}-harvest-wet`}
                        value={harvestWet}
                        onChange={(e) => {
                          if (isMutationBlocked()) return;
                          setHarvestWet(e.target.value);
                        }}
                        disabled={mutationBlocked}
                        inputMode="decimal"
                        placeholder="e.g. 120"
                        min={0}
                        aria-invalid={!harvestWetValidation.ok}
                        className="text-sm"
                      />
                      {harvestWetValidation.error && (
                        <p
                          role="alert"
                          className="text-[11px] text-destructive"
                          data-testid={`${testIdPrefix}-harvest-wet-error`}
                        >
                          {harvestWetValidation.error}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${testIdPrefix}-harvest-dry`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Dry weight (optional)
                      </Label>
                      <Input
                        id={`${testIdPrefix}-harvest-dry`}
                        data-testid={`${testIdPrefix}-harvest-dry`}
                        value={harvestDry}
                        onChange={(e) => {
                          if (isMutationBlocked()) return;
                          setHarvestDry(e.target.value);
                        }}
                        disabled={mutationBlocked}
                        inputMode="decimal"
                        placeholder="e.g. 22"
                        min={0}
                        aria-invalid={!harvestDryValidation.ok}
                        className="text-sm"
                      />
                      {harvestDryValidation.error && (
                        <p
                          role="alert"
                          className="text-[11px] text-destructive"
                          data-testid={`${testIdPrefix}-harvest-dry-error`}
                        >
                          {harvestDryValidation.error}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`${testIdPrefix}-harvest-unit`}
                        className="text-[11px] text-muted-foreground"
                      >
                        Weight unit
                      </Label>
                      <select
                        id={`${testIdPrefix}-harvest-unit`}
                        data-testid={`${testIdPrefix}-harvest-unit`}
                        value={harvestUnit}
                        onChange={(e) => {
                          if (isMutationBlocked()) return;
                          setHarvestUnit(e.target.value as QuickLogWeightUnit);
                        }}
                        disabled={mutationBlocked}
                        className="w-full text-sm h-9 rounded-md border border-input bg-background px-2"
                      >
                        {QUICK_LOG_WEIGHT_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`${testIdPrefix}-note`}
                      className="text-[11px] text-muted-foreground"
                    >
                      Note (optional)
                    </Label>
                    <Textarea
                      id={`${testIdPrefix}-note`}
                      data-testid={`${testIdPrefix}-note`}
                      value={note}
                      onChange={(e) => {
                        if (isMutationBlocked()) return;
                        setNote(e.target.value);
                      }}
                      disabled={mutationBlocked}
                      placeholder="Removed main cola, lower branches…"
                      className="min-h-[64px] text-sm"
                    />
                    <ActivityNoteLimit
                      testIdPrefix={testIdPrefix}
                      note={note}
                      activityId={selected.id}
                    />
                  </div>
                </div>
              ) : requiresNote ? (
                <div className="space-y-1">
                  <Label
                    htmlFor={`${testIdPrefix}-note`}
                    className="text-[11px] text-muted-foreground"
                  >
                    Note
                  </Label>
                  <Textarea
                    ref={noteFieldRef}
                    id={`${testIdPrefix}-note`}
                    data-testid={`${testIdPrefix}-note`}
                    value={note}
                    onChange={(e) => {
                      if (isMutationBlocked()) return;
                      setNote(e.target.value);
                    }}
                    disabled={mutationBlocked}
                    placeholder="Short observation…"
                    className="min-h-[64px] text-sm"
                  />
                  <ActivityNoteLimit
                    testIdPrefix={testIdPrefix}
                    note={note}
                    activityId={selected.id}
                  />
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Save to record this action on the plant timeline.
                </p>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSave}
                  disabled={
                    mutationBlocked ||
                    !!activityPersistenceBlockReason(selected.id) ||
                    noContext ||
                    (selected.id === "photo" && photoAttachmentUncertain) ||
                    selectedAvailability?.disabled ||
                    selected.id === "manual_sensor_snapshot" ||
                    (requiresNote && note.trim().length === 0) ||
                    (selected.id === "harvest" && harvestWeightsInvalid) ||
                    (selected.id === "photo" && !photoFile) ||
                    detailNumbersInvalid ||
                    (guidedSymptomCheck &&
                      selected.id === "issue_observation" &&
                      (!hasSymptomPlant ||
                        (!guidedSymptomNoneObserved &&
                          !findCannabisSymptomByObservedSign(detailValues.observedSign)) ||
                        !guidedSymptomStage ||
                        !guidedSymptomStageConfirmed))
                  }
                  data-testid={`${testIdPrefix}-save`}
                >
                  {saving ? "Saving…" : "Save"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (isMutationBlocked()) return;
                    photoContentGenerationRef.current += 1;
                    setPhotoValidating(false);
                    setPhotoFile(null);
                    setSelectedDraft(null);
                    setNote("");
                    setGuidedSymptomCheck(false);
                    setGuidedSymptomStage(null);
                    setGuidedSymptomStageConfirmed(false);
                    setGuidedSymptomNoneObserved(false);
                    setErrorReason(null);
                    setErrorForActivity(null);
                  }}
                  disabled={mutationBlocked}
                  data-testid={`${testIdPrefix}-cancel`}
                >
                  Cancel
                </Button>
              </div>
            </>
          )}

          {errorReason && errorForActivity === selected.id && (
            <p
              role="alert"
              className="text-xs text-destructive"
              data-testid={`${testIdPrefix}-error`}
            >
              {errorReason}
            </p>
          )}
        </div>
      )}

      {saved.length > 0 && (
        <div
          className="rounded-lg border border-primary/30 bg-primary/[0.04] p-2.5 space-y-1.5"
          data-testid={`${testIdPrefix}-saved`}
          aria-live="polite"
        >
          <p className="text-[11px] uppercase tracking-wide text-primary/80">What was saved</p>
          <ul className="text-xs space-y-0.5">
            {saved.map((s) => (
              <li
                key={s.id}
                data-testid={`${testIdPrefix}-saved-item`}
                data-saved-activity-id={s.activityId}
                data-saved-key={s.item.key}
                data-target-grow-id={s.target.growId}
                data-target-tent-id={s.target.tentId ?? undefined}
                data-target-plant-id={s.target.plantId ?? undefined}
              >
                <span>{s.item.label}</span>
                {s.noteExcerpt && (
                  <span
                    className="mt-0.5 block whitespace-pre-wrap break-words text-muted-foreground"
                    data-testid={`${testIdPrefix}-saved-note`}
                  >
                    “{s.noteExcerpt}”
                  </span>
                )}
                {s.symptomCheck &&
                  (() => {
                    const href = buildSymptomTimelineHref(s.target.growId, s.growEventId);
                    return href ? (
                      <Link
                        to={href}
                        className="ml-2 font-medium text-primary underline underline-offset-2"
                        data-testid={`${testIdPrefix}-review-symptom-evidence`}
                      >
                        Review evidence
                      </Link>
                    ) : null;
                  })()}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// Re-export a helper so callers/tests can reason about visible activity ids
// without duplicating taxonomy.
export const QUICK_LOG_ALL_ACTIVITIES_VISIBLE_IDS = Object.freeze(
  Object.keys(QUICK_LOG_ACTIVITY_DEFINITIONS) as QuickLogActivityId[],
);
