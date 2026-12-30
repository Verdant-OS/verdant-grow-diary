import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { newQuickLogSaveKey } from "@/lib/quickLogIdempotencyKey";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { QuickLogSheetSaveFooterRules } from "@/lib/quickLogSheetSaveFooterRules";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gauge,
  Info,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/store/auth";
import { useGrows } from "@/store/grows";
import { applyQuickLogV2Refresh } from "@/lib/quickLogV2RefreshRules";
import { planQuickLogActionSwitchReset } from "@/lib/quickLogActionSwitchResetRules";
import {
  QUICK_LOG_POST_SAVE_TITLE,
  QUICK_LOG_POST_SAVE_VIEW_LABEL,
  QUICK_LOG_POST_SAVE_ANOTHER_LABEL,
  QUICK_LOG_POST_SAVE_CLOSE_LABEL,
  QUICK_LOG_SAVE_FAILED_MESSAGE,
  QUICK_LOG_CLOSE_BLOCKED_HINT,
  buildQuickLogPostSaveDescription,
  shouldBlockQuickLogClose,
} from "@/lib/quickLogSaveGuardRules";
import QuickLogAllActivitiesSection, {
  type QuickLogAllActivitiesSaveSuccess,
  type QuickLogAllActivitiesSaveTarget,
} from "@/components/QuickLogAllActivitiesSection";
import {
  QUICK_LOG_PENDING_SECTION_PHOTO_BLOCKED_COPY,
  resolveQuickLogPendingSectionPhotoBlock,
} from "@/lib/quickLogPendingSectionPhotoRules";
import { buildQuickLogTargetKey } from "@/lib/quickLogActivityRules";
import { readPendingQuickLogActivity } from "@/lib/quickLogPendingActivityStore";
import { STAGES } from "@/lib/grow";
import {
  resolveQuickLogStageDefault,
  normalizeQuickLogStage,
  isUserDrivenPlantSwitch,
} from "@/lib/quickLogStageDefaultRules";
import { EC_UNITS, EC_UNIT_LABEL, type EcUnit } from "@/constants/units";
import {
  MANUAL_SENSOR_TRUTH_TITLE,
  MANUAL_SENSOR_TRUTH_LINES,
  MANUAL_SENSOR_TRUTH_MISSING_READINGS_LINE,
} from "@/constants/manualSensorTruthCopy";
import { useOptionalDiaryEntries } from "@/hooks/useOptionalDiaryEntries";
import { usePlants } from "@/hooks/use-plants";
import { useTents } from "@/hooks/use-tents";
import { shouldRequireFirstTentSetup } from "@/lib/firstTentSetupRules";
import { evaluateQuickLogPreview } from "@/lib/quickLogPreviewRules";
import {
  QUICK_LOG_NOTE_ALREADY_SAVED_COPY,
  QuickLogNoteRepeatSaveRules,
  isPlainNoteSavePayload,
  applyPanelSavedNoteToPreviewWarnings,
  buildQuickLogNoteSavedToast,
  buildQuickLogSavedNoteExcerpt,
  isDuplicateOfPanelSavedNote,
} from "@/lib/quickLogNoteSaveRules";
import { QuickLogPlainNoteHistoryLookup } from "@/lib/quickLogPlainNoteHistoryLookup";
import {
  QuickLogPlainNoteRepeatGuard,
  type QuickLogPlainNoteLookupSnapshot,
} from "@/lib/quickLogPlainNoteRepeatGuard";
import { QuickLogPlainNoteSessionCache } from "@/lib/quickLogPlainNoteSessionCache";
import { QuickLogReadingLostReplyRecovery } from "@/lib/quickLogReadingLostReplyRecovery";
import { QuickLogReadingSignatureRules } from "@/lib/quickLogReadingSignatureRules";
import { buildQuickLogPhotoSavedToast } from "@/lib/quickLogPhotoSavedToastRules";
import {
  appendHardwareReadingsToNote,
  computeQuickLogHardwareDefaultOpen,
  hasAnyHardwareReading,
  validateHardwareReadings,
  type QuickLogHardwareReadings,
} from "@/lib/quickLogHardwareReadingsRules";
import {
  applyWateringVolumePreset,
  isWateringVolumePresetSelected,
  QUICK_LOG_WATERING_VOLUME_PRESET_HELP,
  QUICK_LOG_WATERING_VOLUME_PRESET_OPTIONS,
} from "@/lib/quickLogWateringVolumePresetRules";
import {
  buildQuickLogPlantSelectOptions,
  filterQuickLogPlantOptions,
  quickLogPlantHelperText,
} from "@/lib/quickLogPlantOptionRules";
import {
  isQuickLogGrowStageUnconfirmed,
  QUICK_LOG_GROW_STAGE_UNCONFIRMED_MESSAGE,
  shouldAttemptQuickLogGrowStageWriteback,
} from "@/lib/quickLogGrowStageWritebackRules";
import QuickLogSensorSnapshotStrip from "@/components/QuickLogSensorSnapshotStrip";
import GuidedGrowWalkPanel from "@/components/GuidedGrowWalkPanel";
import { type GrowWalkVisitMode } from "@/lib/growWalkContracts";
import EventTypeSelector from "@/components/EventTypeSelector";
import {
  clearPublicQuickLogStarterDraft,
  readPublicQuickLogStarterDraft,
} from "@/lib/publicQuickLogStarterDraftStore";
import { matchesReviewedPublicStarterDraftRevision } from "@/lib/publicQuickLogHandoffRules";
import { useLatestTentSensorSnapshot } from "@/lib/sensor";
import { buildQuickLogStripFromTentState } from "@/lib/quickLogSnapshotStripAdapter";
import { useQuickLogV2Save } from "@/hooks/useQuickLogV2Save";
import { trackQuickLogSuccess } from "@/lib/quickLogSuccessTelemetry";
import {
  STARTER_WATER_RECOVERY_CLEAR_FAILED,
  STARTER_WATER_RECOVERY_PENDING,
  STARTER_WATER_RECOVERY_UNAVAILABLE,
  STARTER_WATER_RETRACTED_CLEAR_FAILED,
  STARTER_WATER_SAVED_THEN_RETRACTED,
  TYPED_WATER_RECOVERY_PENDING,
  claimPendingStarterWater,
  canPersistStarterWaterRecovery,
  clearUnreadablePendingStarterWater,
  reconcilePendingStarterWaterClear,
  readPendingStarterWater,
  type PendingStarterWater,
} from "@/lib/quickLogPendingStarterWaterStore";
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
import {
  appendLegacyDetailsToNote,
  buildLegacyQuickLogUnifiedPayload,
  isSupportedLegacyEventType,
  isVerifiedPublicStarterWateringHandoff,
  ORDINARY_LEGACY_WATERING_BLOCKED_COPY,
  UNSUPPORTED_EVENT_TYPE_COPY,
} from "@/lib/legacyQuickLogUnifiedSave";
import { buildQuickLogEarlyStageNoteText } from "@/lib/quickLogEarlyNoteTextRules";
import {
  assessWateringVolumeInput,
  QUICK_LOG_WATER_VOLUME_TOO_LARGE_MESSAGE,
} from "@/lib/quickLogWateringFormViewModel";
import {
  ARCHIVED_GROW_QUICK_LOG_BLOCKED_COPY,
  isArchivedGrowId,
  isArchivedGrowQuickLogNote,
} from "@/lib/archivedGrowQuickLogRules";
import {
  QUICK_LOG_TARGET_BLOCKED_COPY,
  quickLogPrefillTargetKey,
  resolveQuickLogEditorTarget,
  resolveQuickLogPrefillTarget,
  resolveQuickLogWriteTarget,
  type QuickLogResolvedTarget,
} from "@/lib/quickLogTargetIntegrityRules";
import { legacyQuickLogEventRequiresTent } from "@/lib/quickLogTentRequirementRules";
import {
  buildRecentTargetStorageKey,
  getRecentTargetSuggestionWakeDelayMs,
  parseRecentTargetRecord,
  resolveRecentTargetSuggestion,
} from "@/lib/quickLogRecentTargetSuggestion";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";
import { rememberRecentQuickLogTarget } from "@/lib/quickLogRecentTargetStore";
import { resolveQuickLogTargetPlan } from "@/lib/quickLogTargetResolutionRules";
import { buildSensorSnapshotSavePayload } from "@/lib/latestSensorSnapshotRules";
import { persistedSensorSourceLabel } from "@/lib/quickLogSnapshotStripAdapter";
import {
  isQuickLogAttachSource,
  QUICK_LOG_IN_WINDOW_ATTACH_COPY,
  QUICK_LOG_NO_RECENT_READING_COPY,
  QUICK_LOG_NO_RECENT_SENSOR_CONTEXT,
  resolveQuickLogAttachWiring,
} from "@/lib/quickLogSnapshotAttachWindowRules";
import {
  quickLogDraftPreservedFailureMessage,
  quickLogReasonToOperatorMessage,
  quickLogSaveRecoveryAction,
  quickLogSaveRequiresHistoryCheck,
  canDiscardQuickLogHistoryDraft,
  QUICK_LOG_HISTORY_REVIEW_CLOSE_COPY,
  QUICK_LOG_HISTORY_REVIEW_LINK_LABEL,
  QUICK_LOG_HISTORY_DISCARD_LABEL,
  QUICK_LOG_HISTORY_DISCARD_HELPER,
  QUICK_LOG_HISTORY_DISCARD_FAILED,
} from "@/lib/quickLogSaveErrorMessage";
import { buildStaleSnapshotHelperCopy } from "@/lib/quickLogStaleSnapshotHelperCopy";
import { buildQuickLogDraftPreview } from "@/lib/quickLogDraftPreviewViewModel";
import {
  RESPONSE_CHECK_STATUSES,
  applyResponseCheck,
  appendQuickLogObservation,
  readResponseCheckStatus,
  type ResponseCheckStatus,
} from "@/lib/tenSecondQuickCheckRules";
import { buildQuickLogTimelineNavTarget } from "@/lib/quickLogTimelineNavigationTarget";
import {
  EARLY_STAGE_MILESTONES,
  EARLY_STAGE_VIGOR_OPTIONS,
  EARLY_STAGE_PHOTO_HINT,
  EARLY_STAGE_NOTE_PLACEHOLDER,
  buildEarlyStageDetails,
  hasQuickLogNoteText,
  evaluateEarlyStageVisibility,
  type EarlyStageMilestone,
  type EarlyStageVigor,
} from "@/lib/earlyStageQuickLogRules";
import {
  ENVIRONMENT_CHECK_HELPER_COPY,
  ENVIRONMENT_CHECK_SECTION_TITLE,
  buildEnvironmentCheckDetails,
  hasAnyEnvironmentCheckMeasurement,
  resolvePreviewWaterTempC,
  validateEnvironmentCheckSensorBand,
  type EnvironmentCheckWaterTempUnit,
} from "@/lib/environmentCheckQuickLogRules";
import {
  buildEcCompensationPreview,
  EC_COMPENSATION_PREVIEW_DISCLAIMER,
} from "@/lib/ecCompensationPreviewViewModel";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import { buildEnvironmentCheckSensorContext } from "@/lib/environmentCheckSensorContextRules";
import { buildSensorNormalizationPreviewViewModel } from "@/lib/sensors/sensorNormalizationPreviewViewModel";
import { SensorNormalizationPreviewPanel } from "@/components/SensorNormalizationPreviewPanel";
import PhenoEvidenceQuickLogPanel from "@/components/PhenoEvidenceQuickLogPanel";
import { usePhenoEvidenceCaptureContext } from "@/hooks/usePhenoEvidenceCaptureContext";
import { buildPhenoEvidenceReceiptDetails } from "@/lib/phenoEvidenceCaptureRules";
import type { PhenoEvidenceGoalId } from "@/lib/phenoEvidenceGoals";
import {
  resolveQuickLogPhenoGoalSeed,
  resolveQuickLogPhenoHuntId,
} from "@/lib/quickLogPhenoEvidenceHandoffRules";
import {
  buildHarvestInspectionPreviewViewModel,
  HARVEST_PHOTO_COMPARISON_ANGLES,
  HARVEST_PHOTO_COMPARISON_LIGHTINGS,
  type HarvestPhotoAngle,
  type HarvestPhotoLighting,
} from "@/lib/harvestInspectionQuickLogPreviewRules";
import type { QuickLogActivityId } from "@/constants/quickLogActivityTypes";

export interface QuickLogPrefill {
  plantId?: string | null;
  plantName?: string | null;
  growId?: string | null;
  tentId?: string | null;
  eventType?: string | null;
  /**
   * Shared Quick Log activity to select for a Fast Add handoff. Selection is
   * presentation only; the canonical activity editor still validates and
   * requires the grower to save explicitly.
   */
  activityId?: QuickLogActivityId | null;
  suggestSnapshot?: boolean | null;
  /**
   * Optional starter note text. Seeded into the Quick Log note field when
   * the user has not yet typed anything. The grower still reviews/edits
   * and confirms the save manually.
   */
  note?: string | null;
  /**
   * Optional handoff source label (e.g. "hyperlog", "harvest-watch-inspection").
   * Drives the draft preview header copy — never used as a write path
   * discriminator.
   */
  source?: "hyperlog" | "harvest-watch-inspection" | string | null;
  /**
   * Optional count of locally previewed photos waiting in the upstream
   * caller (HyperLog modal). Drives the "Photo preview only" copy.
   * The legacy Quick Log editor never receives the files themselves.
   */
  photoCount?: number | null;
  /**
   * Optional Harvest Watch inspection preset key (e.g. "trichome_inspection",
   * "close_flower_photo"). Drives the Harvest Watch preview panel only.
   * Never used as a write path discriminator.
   */
  preset?: string | null;
  /**
   * Optional Pheno evidence-goal handoff (grower clicked "Record <goal>
   * evidence" in the hunt workspace/compare). Seeds the evidence-goal chip
   * ONLY when the loaded Pheno context confirms the plant, hunt, and goal —
   * and the existing reset/revalidation still applies: the selection clears
   * on plant/hunt/dialog change and is re-checked against the hunt's live
   * configured goals at save time. Never selects a goal on its own.
   */
  phenoHuntId?: string | null;
  phenoEvidenceGoal?: string | null;
  /**
   * Optional watering amount (ml) from the public starter handoff. Seeded
   * into the watering field ONLY when the grower has not typed a volume,
   * exactly like `note`. The grower still reviews and saves manually.
   */
  wateringVolumeMl?: number | null;
  /**
   * Opaque id of the public starter draft this prefill came from — never
   * grower content. When present AND the save succeeds AND the on-device
   * draft still has this id, the draft is cleared (consume-once). It is
   * never sent anywhere and never triggers a write by itself.
   */
  publicStarterDraftId?: string | null;
  /**
   * Revision (updatedAt) of the exact draft revision reviewed. Draft ids
   * survive edits, so consume-once requires BOTH id and revision to match
   * the stored draft — never clearing an edit made after review.
   */
  publicStarterDraftUpdatedAt?: string | null;
  /**
   * True when an ambiguous starter handoff requires the grower to choose
   * the plant themselves: suppresses the dialog's last-target/only-plant
   * auto-defaulting so nothing is quietly pre-selected.
   */
  suppressPlantDefault?: boolean | null;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated?: () => void;
  prefill?: QuickLogPrefill | null;
  successMessage?: string;
}

function quickLogDraftHandoffKeyPart(value: unknown): string | number | boolean | null {
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

function quickLogDraftHandoffKey(prefill?: QuickLogPrefill | null): string | null {
  if (!prefill) return null;
  try {
    return JSON.stringify([
      quickLogDraftHandoffKeyPart(prefill.plantId),
      quickLogDraftHandoffKeyPart(prefill.plantName),
      quickLogDraftHandoffKeyPart(prefill.growId),
      quickLogDraftHandoffKeyPart(prefill.tentId),
      quickLogDraftHandoffKeyPart(prefill.eventType),
      quickLogDraftHandoffKeyPart(prefill.activityId),
      quickLogDraftHandoffKeyPart(prefill.suggestSnapshot),
      quickLogDraftHandoffKeyPart(prefill.note),
      quickLogDraftHandoffKeyPart(prefill.source),
      quickLogDraftHandoffKeyPart(prefill.photoCount),
      quickLogDraftHandoffKeyPart(prefill.preset),
      quickLogDraftHandoffKeyPart(prefill.phenoHuntId),
      quickLogDraftHandoffKeyPart(prefill.phenoEvidenceGoal),
      quickLogDraftHandoffKeyPart(prefill.wateringVolumeMl),
      quickLogDraftHandoffKeyPart(prefill.publicStarterDraftId),
      quickLogDraftHandoffKeyPart(prefill.publicStarterDraftUpdatedAt),
      quickLogDraftHandoffKeyPart(prefill.suppressPlantDefault),
    ]);
  } catch {
    return null;
  }
}

const QUICK_OBSERVATION_CHIPS = [
  { label: "Watered", text: "Watered today." },
  { label: "Fed", text: "Fed today." },
  { label: "Spotted issue", text: "Spotted an issue — see photo or notes." },
  { label: "Photo only", text: "Photo only — no other changes today." },
] as const;

const WATER_CONTEXT_CHANGED_MESSAGE =
  "Watering was saved after this plant changed tents or grows. Open its Timeline to confirm the saved location.";

type SavedTarget = {
  id: string;
  name: string;
  tentName: string | null;
  growName: string | null;
  growId: string | null;
  tentId: string | null;
  growEventId: string | null;
  eventType: string;
  savedAt: string;
  growStageUnconfirmed?: boolean;
  waterContextChanged?: boolean;
  /** Excerpt of the note this save wrote, shown in the confirmation. */
  noteExcerpt?: string | null;
};

type LastQuickLogTarget = {
  plantId: string;
  growId: string | null;
  tentId: string | null;
  savedAt: string;
};

type InFlightSaveContext = Readonly<{
  target: QuickLogResolvedTarget;
  plantName: string;
  tentName: string | null;
  growName: string | null;
  eventType: string;
  stage: string;
  stageWasUserTouched: boolean;
}>;

function rememberLastTarget(target: LastQuickLogTarget, userId?: string | null) {
  // ACCOUNT-SCOPED ONLY (slice D5, per the approved map: "v1 write retired").
  //
  // An earlier revision also wrote the unscoped `…lastTarget.v1` key "for
  // existing readers". Measured: there are NO readers — the only other
  // reference in the repo is the diagnostics inventory entry. Worse, that
  // write happened BEFORE the user check, so an anonymous session stored a
  // plant id after all, contradicting this slice's own account-scoped
  // boundary. Retired here.
  //
  // Only the scoped record may ever be offered back, and only as a visible
  // suggestion the grower chooses. A shared browser cannot surface another
  // account's plant because the key carries the user id, and with no user
  // there is no key and nothing is written at all.
  rememberRecentQuickLogTarget(target, userId ?? null);
  TimelineOpenedGrow.record({
    storage: TimelineOpenedGrow.browserSessionStorage(),
    ownerId: userId ?? null,
    growId: target.growId,
    reason: "log",
    atMs: Date.now(),
  });
}

/** Read the account-scoped recent target. Never throws; never falls back. */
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

function savedVerb(eventType: string): string {
  if (eventType === "watering") return "watering";
  if (eventType === "feeding") return "feeding";
  if (eventType === "observation") return "observation";
  if (eventType === "photo") return "photo note";
  if (eventType === "environment") return "environment check";
  return "log";
}

export default function QuickLog({
  open,
  onOpenChange,
  onCreated,
  prefill,
  successMessage = "Logged 🌱",
}: Props) {
  const { user } = useAuth();
  const { grows, archivedGrows, activeGrow, activeGrowId, setActiveGrowId } = useGrows();
  const archivedGrowList = useMemo(() => archivedGrows ?? [], [archivedGrows]);
  const plantsQuery = usePlants();
  const tentsQuery = useTents();
  const plants = useMemo(() => plantsQuery.data ?? [], [plantsQuery.data]);
  const activeTents = useMemo(() => tentsQuery.data ?? [], [tentsQuery.data]);
  const queryClient = useQueryClient();
  const diaryEntries = useOptionalDiaryEntries();
  const recentDiaryRef = diaryEntries.rowsRef;
  const plainNoteLookupRef = useRef<QuickLogPlainNoteLookupSnapshot>({
    plantId: null,
    settled: false,
    queryable: false,
    failed: false,
    rows: [],
  });
  const { save: saveViaRpc } = useQuickLogV2Save();
  const verifiedPublicStarterWatering = isVerifiedPublicStarterWateringHandoff(
    prefill,
    readPublicQuickLogStarterDraft(),
  );

  const tentSetupRequired =
    shouldRequireFirstTentSetup(activeTents) &&
    !plants.some((p) => typeof p.tent_id === "string" && p.tent_id.length > 0);

  const [note, setNote] = useState("");
  // Slice A2: stage starts UNKNOWN ("") and is defaulted from the selected
  // plant / active grow by the effect below. It is NOT hardcoded to "veg" —
  // an unknown context must stay unknown, not be mislabeled Vegetative.
  const [stage, setStage] = useState<string>("");
  // True once the grower picks a stage by hand; suppresses re-defaulting so
  // we never clobber their explicit choice. Mirrors snapshotUserTouchedRef.
  const stageUserTouchedRef = useRef(false);
  // Tracks the previously selected plant so we can distinguish a real
  // user-driven plant switch (re-default) from the initial ""→P route prefill
  // (keep any stage the grower already picked).
  const prevPlantIdRef = useRef<string>("");
  const [eventType, setEventType] = useState<string>("observation");
  // Until the grower deliberately changes activities, treat a prefilled event
  // as the effective submit event even if its hydration effect has not flushed.
  // Once touched, stale prefill metadata must never override the current form.
  const eventTypeUserTouchedRef = useRef(false);
  const [plantId, setPlantId] = useState<string>("");
  /** Field Edition visit mode — presentation-only; never part of save payloads. */
  const [visitMode, setVisitMode] = useState<GrowWalkVisitMode>("fast_check");
  const [dismissedBlockedPrefillKey, setDismissedBlockedPrefillKey] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState(false);
  const [remindAt, setRemindAt] = useState<string>("");
  const [showMore, setShowMore] = useState(false);
  const [details, setDetails] = useState<{
    ec: string;
    ecUnit: EcUnit;
    nutrients: string;
    training: string;
    watering: string;
  }>({
    ec: "",
    ecUnit: "mS/cm",
    nutrients: "",
    training: "",
    watering: "",
  });
  const [hardware, setHardware] = useState<QuickLogHardwareReadings>({
    inputPh: "",
    inputEc: "",
    runoffPh: "",
    runoffEc: "",
    ppfdCanopy: "",
    lightDistance: "",
  });
  const [busy, setBusy] = useState(false);
  const [childSaveBusy, setChildSaveBusy] = useState(false);
  const [activityRecoveryLockKey, setActivityRecoveryLockKey] = useState<string | null>(null);
  const [inFlightSaveContext, setInFlightSaveContext] = useState<InFlightSaveContext | null>(null);
  const [hardwareOpen, setHardwareOpen] = useState(false);
  const [wateringError, setWateringError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // The All activity types Photo editor saves its image itself; Save log never carries it.
  const [sectionPhotoPending, setSectionPhotoPending] = useState(false);
  const handleSectionPhotoPendingChange = useCallback((pending: boolean) => {
    setSectionPhotoPending(pending);
    // Once the photo is saved, cleared or rejected, drop only this block message.
    if (!pending) {
      setSaveError((current) =>
        current === QUICK_LOG_PENDING_SECTION_PHOTO_BLOCKED_COPY ? null : current,
      );
    }
  }, []);
  const [starterWaterPending, setStarterWaterPending] = useState<PendingStarterWater | null>(null);
  const [starterWaterStorageBlocked, setStarterWaterStorageBlocked] = useState(false);
  const [historyCheckRequired, setHistoryCheckRequired] = useState(false);
  const historyCheckRequiredRef = useRef(false);
  const historyDraftOwnerRef = useRef<string | null>(null);
  // The starter Water recovery claim a history check is about, if any. Only the
  // grower's explicit "I checked Timeline" discard may release it.
  const historyWaterRecordRef = useRef<PendingStarterWater | null>(null);
  const [historyReviewNavigation, setHistoryReviewNavigation] =
    useState<ReturnType<typeof buildQuickLogTimelineNavTarget>>(null);
  const [savedTarget, setSavedTarget] = useState<SavedTarget | null>(null);
  // Note text the All activity types panel saved for a plant in this Quick Log
  // session. While it matches, the form below stops asking for a note and
  // Save log refuses to write the same note again.
  const [panelSavedNote, setPanelSavedNote] = useState<{
    text: string;
    plantId: string | null;
  } | null>(null);
  // A confirmed Note panel save closes Quick Log once the child save has
  // released its lock, so the grower ends on one entry and a clear end state.
  const [closeAfterPanelNoteSave, setCloseAfterPanelNoteSave] = useState(false);
  const resetAfterPanelNoteCloseRef = useRef(false);
  const [savedDraftHandoffKey, setSavedDraftHandoffKey] = useState<string | null>(null);
  const [earlyMilestone, setEarlyMilestone] = useState<EarlyStageMilestone | null>(null);
  const [earlyVigor, setEarlyVigor] = useState<EarlyStageVigor | null>(null);
  const [earlyNotes, setEarlyNotes] = useState<string>("");
  const [earlyManuallyOpen, setEarlyManuallyOpen] = useState(false);
  const [envRoomTempF, setEnvRoomTempF] = useState<string>("");
  const [envHumidityPct, setEnvHumidityPct] = useState<string>("");
  const [envVpdKpa, setEnvVpdKpa] = useState<string>("");
  const [envWaterTempValue, setEnvWaterTempValue] = useState<string>("");
  // The legacy Environment Check water-temp field is already unit-aware via
  // an explicit °F/°C selector (conversion happens once inside
  // environmentCheckQuickLogRules). Seed and reset that selector from the
  // grower's temperature unit preference instead of hardcoding °F.
  const temperatureUnitPreference = useTemperatureUnitPreference();
  const defaultEnvWaterTempUnit: EnvironmentCheckWaterTempUnit =
    temperatureUnitPreference === "celsius" ? "C" : "F";
  const [envWaterTempUnit, setEnvWaterTempUnit] =
    useState<EnvironmentCheckWaterTempUnit>(defaultEnvWaterTempUnit);
  // Room temperature has no independent unit selector of its own — it
  // always follows the grower's global display preference directly.
  const envRoomTempUnit: EnvironmentCheckWaterTempUnit =
    temperatureUnitPreference === "celsius" ? "C" : "F";
  // Pins the unit an OPEN, non-empty room-temp draft was typed under, captured
  // at the first keystroke from empty. `temperatureUnitPreference` above is
  // live-reactive (cross-tab `storage` + same-tab TEMPERATURE_UNIT_CHANGE_EVENT),
  // so without this pin a preference flip while the grower has an unsaved digit
  // in the field would silently reinterpret that digit under the NEW unit at
  // save time (e.g. a typed "25" meaning 25°C persisted as 25°F instead).
  // Un-pinned (null) whenever the draft is empty, so an empty field's label/
  // placeholder still reflects the live preference.
  const [pinnedEnvRoomTempUnit, setPinnedEnvRoomTempUnit] =
    useState<EnvironmentCheckWaterTempUnit | null>(null);
  const effectiveEnvRoomTempUnit: EnvironmentCheckWaterTempUnit =
    pinnedEnvRoomTempUnit ?? envRoomTempUnit;
  const [envEcMscm, setEnvEcMscm] = useState<string>("");
  const [harvestPhotoAngle, setHarvestPhotoAngle] = useState<HarvestPhotoAngle | "">("");
  const [harvestPhotoLighting, setHarvestPhotoLighting] = useState<HarvestPhotoLighting | "">("");
  const [selectedPhenoEvidenceGoal, setSelectedPhenoEvidenceGoal] =
    useState<PhenoEvidenceGoalId | null>(null);

  const wateringInputRef = useRef<HTMLInputElement | null>(null);
  const plantSelectTriggerRef = useRef<HTMLButtonElement | null>(null);
  const attachWrapperRef = useRef<HTMLLabelElement | null>(null);
  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const viewPlantBtnRef = useRef<HTMLAnchorElement | null>(null);
  const hardwareUserTouchedRef = useRef(false);
  const snapshotUserTouchedRef = useRef(false);
  // One synchronous guard shared by the parent form and the all-activities
  // child. Presenter state complements this ref but never replaces it.
  const saveInFlightRef = useRef(false);
  const saveLocked = busy || childSaveBusy || historyCheckRequired;
  // A known unresolved Water locks the dialog. If storage is unavailable
  // before any known attempt, only Water dispatch needs the storage fence;
  // Note and other activities have independent receipts and may still save.
  const recoveryLocked = starterWaterPending !== null;
  const isMainDraftMutationLocked = useCallback(
    () =>
      saveInFlightRef.current || historyCheckRequiredRef.current || saveLocked || recoveryLocked,
    [saveLocked, recoveryLocked],
  );
  // One idempotency key per LOGICAL submission (quickLogIdempotencyKey
  // contract, same pattern as the V2 sheet): retries after a failure or a
  // lost response REUSE the key so the RPC dedupes instead of writing a
  // second entry. Rotated when a submission completes successfully, when
  // the grower starts a genuinely new log (reset / Log another), or when
  // the payload CHANGES after a failed attempt — an edited retry is a new
  // submission, and a dedupe hit would hand back the OLD entry while the
  // edits silently never saved.
  const saveIdempotencyKeyRef = useRef<string>(newQuickLogSaveKey());
  const readingRecoveryCleanupFailedRef = useRef(new Set<string>());
  // Signature (key + timestamp excluded) of the last FAILED attempt's
  // payload, so an edited retry is distinguished from a pure retry.
  const lastFailedSaveSigRef = useRef<string | null>(null);
  const saveLifetimeRef = useRef(0);
  useLayoutEffect(() => {
    saveLifetimeRef.current += 1;
    return () => {
      saveLifetimeRef.current += 1;
    };
  }, [open, plantId, user?.id]);

  useEffect(() => {
    const lookupPlantId = typeof plantId === "string" && plantId.length > 0 ? plantId : null;
    if (!open || !lookupPlantId) {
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
  }, [open, plantId]);

  useEffect(() => {
    if (!open || !user?.id) {
      setStarterWaterPending(null);
      setStarterWaterStorageBlocked(false);
      return;
    }
    const current = readPendingStarterWater(user.id);
    setStarterWaterPending(current.status === "pending" ? current.record : null);
    setStarterWaterStorageBlocked(current.status === "blocked");
    if (current.status === "pending") setSaveError(STARTER_WATER_RECOVERY_PENDING);
    if (current.status === "blocked") setSaveError(STARTER_WATER_RECOVERY_UNAVAILABLE);
  }, [open, user?.id]);

  const prefillRequestKey = quickLogPrefillTargetKey(prefill);
  const draftHandoffKey = quickLogDraftHandoffKey(prefill);
  const reviewedStarterHandoffKey =
    prefill?.source === "public-starter" &&
    prefill.publicStarterDraftId &&
    prefill.publicStarterDraftUpdatedAt
      ? draftHandoffKey
      : null;
  const namedPrefillQueryError =
    prefillRequestKey !== null && (plantsQuery.isError || tentsQuery.isError);
  const namedPrefillQueryPending =
    prefillRequestKey !== null &&
    !namedPrefillQueryError &&
    (plantsQuery.isPending ||
      plantsQuery.isLoading ||
      tentsQuery.isPending ||
      tentsQuery.isLoading);
  const strictPrefillTarget = useMemo(
    () =>
      namedPrefillQueryPending || namedPrefillQueryError
        ? ({ status: "blocked", reason: "prefill_target_pending" } as const)
        : resolveQuickLogPrefillTarget({ prefill, plants, tents: activeTents }),
    [prefill, plants, activeTents, namedPrefillQueryPending, namedPrefillQueryError],
  );
  const prefillTarget = useMemo(
    () =>
      namedPrefillQueryPending || namedPrefillQueryError
        ? ({ status: "blocked", reason: "prefill_target_pending" } as const)
        : resolveQuickLogPrefillTarget({
            prefill,
            plants,
            tents: activeTents,
            requireTent: false,
          }),
    [prefill, plants, activeTents, namedPrefillQueryPending, namedPrefillQueryError],
  );
  const prefillPlantId = prefillTarget.status === "ready" ? prefillTarget.target.plantId : null;
  const prefillGrowId = prefillTarget.status === "ready" ? prefillTarget.target.growId : null;
  const archivedGrowIds = useMemo(
    () =>
      archivedGrowList
        .map((grow) => grow.id)
        .filter((id): id is string => typeof id === "string" && id.trim().length > 0),
    [archivedGrowList],
  );
  const namedGrowArchived = isArchivedGrowId(prefillGrowId, archivedGrowIds);
  const allowArchivedGrowNote = isArchivedGrowQuickLogNote({
    eventType: eventTypeUserTouchedRef.current ? eventType : (prefill?.eventType ?? eventType),
    activityId: prefill?.activityId ?? null,
  });
  // Legacy adapter boundary: AppShell currently supplies one already-collapsed
  // named prefill, so this first consumer maps it to the highest named tier.
  // The shared resolver still owns the complete explicit → route → selection
  // ordering for later surface migrations. Ownership proof remains with
  // resolveQuickLogPrefillTarget above; no remembered target enters here.
  const targetPlan = useMemo(
    () =>
      resolveQuickLogTargetPlan({
        explicitPrefillOrIntent:
          prefillRequestKey === null
            ? null
            : {
                requestKey: prefillRequestKey,
                resolution:
                  prefillTarget.status === "ready"
                    ? {
                        status: "ready",
                        target: {
                          type: "plant",
                          plantId: prefillTarget.target.plantId,
                          tentId: prefillTarget.target.tentId ?? null,
                          growId: prefillTarget.target.growId,
                        },
                      }
                    : prefillTarget,
              },
        routeContext: null,
        explicitGrowerSelection:
          typeof plantId === "string" && plantId.trim().length > 0
            ? {
                requestKey: null,
                resolution: {
                  status: "ready",
                  target: {
                    type: "plant",
                    plantId,
                    tentId: null,
                    growId: null,
                  },
                },
              }
            : null,
        dismissedBlockedPrefillKey,
      }),
    [prefillRequestKey, prefillTarget, dismissedBlockedPrefillKey, plantId],
  );
  const prefillHoldActive = targetPlan.holdActive;
  const editorPlantId = targetPlan.editorPlantId;

  // Slice D5 — remembered target as a VISIBLE suggestion, never a default.
  // Offered only while the launcher has not already named a plant and the
  // grower has not chosen one. An unscoped open may offer any valid remembered
  // plant; a grow/tent recovery may offer it only when the live row matches
  // that named scope. In every case the grower must explicitly accept.
  //
  // AppShell sends an activity-only prefill (`{ eventType: "feeding" }`) for a
  // context-free Fast Add; it names no target and remains eligible. A plant
  // prefill is authoritative and suppresses the memory read entirely.
  const [recentSuggestionDismissed, setRecentSuggestionDismissed] = useState(false);
  // Scheduled boundary ticks re-evaluate a future record when it becomes
  // current, then retire it when its 14-day window closes. This is not a
  // polling clock and never changes selection or storage.
  const [recentSuggestionClockMs, setRecentSuggestionClockMs] = useState(() => Date.now());
  const prefillNamesPlant = prefillRequestKey !== null;
  const recentTargetStorageKey = buildRecentTargetStorageKey(user?.id ?? null);
  const [recentTargetSnapshot, setRecentTargetSnapshot] = useState(() => ({
    storageKey: recentTargetStorageKey,
    record: open && !prefillNamesPlant ? loadRecentTargetRecord(user?.id ?? null) : null,
  }));
  // Keep the snapshot paired with the account key that produced it. On an
  // account change this makes the old account's record ineligible during the
  // render before the effect below loads the new key.
  const recentTargetRecord =
    open && !prefillNamesPlant && recentTargetSnapshot.storageKey === recentTargetStorageKey
      ? recentTargetSnapshot.record
      : null;
  useEffect(() => {
    if (!open || prefillNamesPlant || !recentTargetStorageKey) {
      setRecentTargetSnapshot({ storageKey: recentTargetStorageKey, record: null });
      return;
    }

    setRecentTargetSnapshot({
      storageKey: recentTargetStorageKey,
      record: loadRecentTargetRecord(user?.id ?? null),
    });

    // `storage` fires in the other document, not the tab that performed the
    // write. Follow only this signed-in account's key. Always re-read current
    // storage instead of trusting event.newValue: if an older event arrives
    // after a newer write, the rendered offer must not regress.
    const handleRecentTargetStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== recentTargetStorageKey) return;
      const record = loadRecentTargetRecord(user?.id ?? null);
      setRecentTargetSnapshot({ storageKey: recentTargetStorageKey, record });
    };
    window.addEventListener("storage", handleRecentTargetStorage);
    return () => window.removeEventListener("storage", handleRecentTargetStorage);
  }, [open, prefillNamesPlant, recentTargetStorageKey, user?.id]);
  const recentTargetSuggestion = useMemo(
    () =>
      resolveRecentTargetSuggestion({
        record: recentTargetRecord,
        // Date.now() revalidates on ordinary renders; the state timestamp is
        // advanced by boundary timers to guarantee a render at each boundary.
        now: Math.max(Date.now(), recentSuggestionClockMs),
        visiblePlants: plants,
        visibleGrows: grows,
        visibleTents: activeTents,
        requiredGrowId: prefill?.growId,
        requiredTentId: prefill?.tentId,
      }),
    [
      recentTargetRecord,
      plants,
      grows,
      activeTents,
      recentSuggestionClockMs,
      prefill?.growId,
      prefill?.tentId,
    ],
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
  const showRecentTargetSuggestion =
    !prefillNamesPlant && !recentSuggestionDismissed && !plantId && recentTargetSuggestion !== null;

  useEffect(() => {
    // Match V2 sheet open reset: a fresh dialog session always starts on Fast Check.
    if (open) setVisitMode("fast_check");
  }, [open]);

  useEffect(() => {
    if (!open || saveLocked) return;
    if (targetPlan.step === "apply-named") {
      // Only an id already in the active roster may become the stored setup.
      // Archived grows are absent from that roster, so this launch cannot
      // write one and then have the store snap back to another grow.
      if (
        targetPlan.target.growId &&
        targetPlan.target.growId !== activeGrowId &&
        grows.some((grow) => grow.id === targetPlan.target.growId)
      ) {
        setActiveGrowId(targetPlan.target.growId);
      }
      setPlantId(targetPlan.target.type === "plant" ? targetPlan.target.plantId : "");
    } else if (targetPlan.step === "hold-empty") {
      // A named target that cannot be proven must hold the editor empty. It
      // may be released only by an explicit grower selection below.
      setPlantId("");
    } else if (targetPlan.step === "manual-selection") {
      // Global and grow-only launchers always begin as manual selection.
      setPlantId("");
    }
    if (!prefill?.plantId && prefill?.growId && prefill.growId !== activeGrowId) {
      // Grow/tent launchers without a plant remain explicit manual-selection
      // flows. Preserve their known grow scope, but never invent a plant.
      if (grows.some((grow) => grow.id === prefill.growId)) {
        setActiveGrowId(prefill.growId);
      }
    }
    if (prefill?.eventType) {
      eventTypeUserTouchedRef.current = false;
      setEventType(prefill.eventType);
    }
    if (prefill?.suggestSnapshot && prefill.tentId) setSnapshot(true);
    // Seed a starter note only when the grower has not yet typed anything,
    // so we never overwrite in-progress text on re-open.
    if (typeof prefill?.note === "string" && prefill.note.length > 0) {
      setNote((prev) => (prev.trim().length === 0 ? (prefill.note ?? "") : prev));
    }
    // Same only-if-empty rule for a starter watering amount: never clobber
    // a volume the grower already typed.
    if (
      typeof prefill?.wateringVolumeMl === "number" &&
      Number.isFinite(prefill.wateringVolumeMl) &&
      prefill.wateringVolumeMl > 0
    ) {
      setDetails((prev) =>
        prev.watering.trim().length === 0
          ? { ...prev, watering: String(prefill.wateringVolumeMl) }
          : prev,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    open,
    prefill?.growId,
    prefill?.tentId,
    prefill?.eventType,
    prefill?.suggestSnapshot,
    prefill?.note,
    prefill?.wateringVolumeMl,
    prefillPlantId,
    prefillGrowId,
    prefillRequestKey,
    dismissedBlockedPrefillKey,
    saveLocked,
  ]);

  const scopedPlants = useMemo(
    () => filterQuickLogPlantOptions(plants, activeGrowId),
    [plants, activeGrowId],
  );
  const archivedNamedPlant = useMemo(() => {
    if (!editorPlantId || !namedGrowArchived) return null;
    return plants.find((plant) => plant.id === editorPlantId) ?? null;
  }, [editorPlantId, namedGrowArchived, plants]);
  const plantSelectOptions = useMemo(
    () => buildQuickLogPlantSelectOptions(scopedPlants, archivedNamedPlant),
    [archivedNamedPlant, scopedPlants],
  );

  const selectedPlant = useMemo(
    () =>
      scopedPlants.find((p) => p.id === editorPlantId) ??
      (archivedNamedPlant?.id === editorPlantId ? archivedNamedPlant : null),
    [archivedNamedPlant, editorPlantId, scopedPlants],
  );

  const selectedPhenoHuntId = useMemo(() => {
    const plantHuntRaw = (selectedPlant as { pheno_hunt_id?: unknown } | null)?.pheno_hunt_id;
    return resolveQuickLogPhenoHuntId({
      plantHuntId: typeof plantHuntRaw === "string" ? plantHuntRaw : null,
      prefillHuntId: prefill?.phenoHuntId,
      prefillPlantId: prefill?.plantId,
      selectedPlantId: selectedPlant?.id ?? null,
    });
  }, [selectedPlant, prefill?.phenoHuntId, prefill?.plantId]);
  const phenoEvidenceContext = usePhenoEvidenceCaptureContext(
    selectedPhenoHuntId,
    selectedPlant?.id ?? null,
  );

  const selectedTent = useMemo(
    () => activeTents.find((t) => t.id === selectedPlant?.tent_id) ?? null,
    [activeTents, selectedPlant?.tent_id],
  );

  const strictWriteTarget = useMemo(
    () =>
      resolveQuickLogWriteTarget({
        activeGrowId,
        selectedPlant,
        selectedTent,
      }),
    [activeGrowId, selectedPlant, selectedTent],
  );
  const writeTarget = useMemo(
    () =>
      resolveQuickLogWriteTarget({
        activeGrowId,
        selectedPlant,
        selectedTent,
        requireTent: false,
      }),
    [activeGrowId, selectedPlant, selectedTent],
  );
  const strictEditorTarget = useMemo(
    () =>
      resolveQuickLogEditorTarget({
        prefill,
        prefillResolution: strictPrefillTarget,
        writeResolution: strictWriteTarget,
        dismissedBlockedPrefillKey,
        namedGrowArchived,
        allowArchivedGrowNote,
      }),
    [
      prefill,
      strictPrefillTarget,
      strictWriteTarget,
      dismissedBlockedPrefillKey,
      namedGrowArchived,
      allowArchivedGrowNote,
    ],
  );
  const editorTarget = useMemo(
    () =>
      resolveQuickLogEditorTarget({
        prefill,
        prefillResolution: prefillTarget,
        writeResolution: writeTarget,
        dismissedBlockedPrefillKey,
        namedGrowArchived,
        allowArchivedGrowNote,
      }),
    [
      prefill,
      prefillTarget,
      writeTarget,
      dismissedBlockedPrefillKey,
      namedGrowArchived,
      allowArchivedGrowNote,
    ],
  );
  const editorResolvedTarget = editorTarget.status === "ready" ? editorTarget.target : null;
  const resolvedTarget = inFlightSaveContext?.target ?? editorResolvedTarget;
  const panelSavedNoteForTarget =
    panelSavedNote && panelSavedNote.plantId === (resolvedTarget?.plantId ?? null)
      ? panelSavedNote.text
      : null;
  const sameTargetRecoveryLocked =
    !!resolvedTarget && activityRecoveryLockKey === buildQuickLogTargetKey(resolvedTarget);
  const resolvedTargetGrow = useMemo(
    () =>
      resolvedTarget
        ? (grows.find((grow) => grow.id === resolvedTarget.growId) ??
          archivedGrowList.find((grow) => grow.id === resolvedTarget.growId) ??
          null)
        : null,
    [archivedGrowList, grows, resolvedTarget],
  );
  const resolvedTargetPlant = useMemo(
    () =>
      resolvedTarget ? (plants.find((plant) => plant.id === resolvedTarget.plantId) ?? null) : null,
    [plants, resolvedTarget],
  );
  const resolvedTargetTent = useMemo(
    () =>
      resolvedTarget
        ? (activeTents.find((tent) => tent.id === resolvedTarget.tentId) ?? null)
        : null,
    [activeTents, resolvedTarget],
  );

  const beginAllActivitiesSave = useCallback(
    (target: QuickLogAllActivitiesSaveTarget): boolean => {
      if (saveInFlightRef.current || !target.plantId || !target.growId) {
        return false;
      }
      const targetPlant = plants.find((plant) => plant.id === target.plantId) ?? null;
      const targetTent = target.tentId
        ? (activeTents.find((tent) => tent.id === target.tentId) ?? null)
        : null;
      const targetGrow = grows.find((grow) => grow.id === target.growId) ?? null;
      if (
        !targetPlant ||
        (target.tentId !== null && !targetTent) ||
        !targetGrow ||
        targetPlant.grow_id !== target.growId ||
        (targetPlant.tent_id ?? null) !== (target.tentId ?? null) ||
        (targetTent !== null && targetTent.grow_id !== target.growId)
      ) {
        return false;
      }

      saveInFlightRef.current = true;
      setChildSaveBusy(true);
      setInFlightSaveContext(
        Object.freeze({
          target: Object.freeze({
            plantId: target.plantId,
            tentId: target.tentId,
            growId: target.growId,
          }),
          plantName: targetPlant.name,
          tentName: targetTent?.name ?? null,
          growName: targetGrow.name ?? null,
          eventType,
          stage,
          stageWasUserTouched: stageUserTouchedRef.current,
        }),
      );
      return true;
    },
    [activeTents, eventType, grows, plants, stage],
  );

  const endAllActivitiesSave = useCallback(() => {
    saveInFlightRef.current = false;
    setChildSaveBusy(false);
    setInFlightSaveContext(null);
  }, []);
  const handleActivityRecoveryLockChange = useCallback(
    (target: QuickLogAllActivitiesSaveTarget, locked: boolean) => {
      const targetKey = buildQuickLogTargetKey(target);
      setActivityRecoveryLockKey((current) =>
        locked ? targetKey : current === targetKey ? null : current,
      );
    },
    [],
  );
  const isSaveInFlight = useCallback(() => saveInFlightRef.current, []);
  const consumeReviewedPublicStarterDraft = useCallback(() => {
    if (
      matchesReviewedPublicStarterDraftRevision({
        storedDraft: readPublicQuickLogStarterDraft(),
        reviewedDraftId: prefill?.publicStarterDraftId,
        reviewedUpdatedAt: prefill?.publicStarterDraftUpdatedAt,
      })
    ) {
      clearPublicQuickLogStarterDraft();
    }
  }, [prefill?.publicStarterDraftId, prefill?.publicStarterDraftUpdatedAt]);

  /**
   * Every successful save must refresh the remembered target, not only the
   * legacy form's. The "All activity types" section has its own save path, and
   * wiring only the draft-consume to it left a grower who logs that way being
   * offered an OLDER plant — or nothing — on their next unscoped open, even
   * though they had just used a target.
   *
   * A grow- or tent-scoped save carries no plantId; there is nothing to
   * remember, and inventing one is exactly what this slice forbids. The
   * opened-grow log mark still records the grow that was saved.
   */
  const handleAllActivitiesSaveSuccess = useCallback(
    (result: QuickLogAllActivitiesSaveSuccess) => {
      // An older recovered write must not consume the draft on screen. A
      // recovered write carrying this exact reviewed handoff did save it.
      if (
        result.recovered &&
        (!reviewedStarterHandoffKey ||
          result.reviewedStarterHandoffKey !== reviewedStarterHandoffKey)
      )
        return;
      if (result.noteText && result.target.plantId) {
        const savedAt = new Date().toISOString();
        queryClient.setQueryData(["diary_entries"], (current) =>
          QuickLogNoteRepeatSaveRules.rememberConfirmedNote(current, {
            plantId: result.target.plantId as string,
            note: result.noteText as string,
            eventType: "note",
            savedAt,
          }),
        );
        if (user?.id) {
          QuickLogPlainNoteSessionCache.remember({
            ownerId: user.id,
            plantId: result.target.plantId as string,
            note: result.noteText as string,
            eventType: "note",
            savedAt,
          });
        }
      }
      if (result.noteText) {
        setPanelSavedNote({ text: result.noteText, plantId: result.target.plantId ?? null });
        if (!result.recovered && result.activityId === "note") {
          const savedToast = buildQuickLogNoteSavedToast(result.noteText);
          toast.success(
            savedToast.title,
            savedToast.description ? { description: savedToast.description } : undefined,
          );
          setCloseAfterPanelNoteSave(true);
        }
      }
      // #3112: a confirmed Photo panel save gets the same kind of toast a Note
      // gets; before this it only grew the small "What was saved" list.
      const photoToast = buildQuickLogPhotoSavedToast(result);
      if (photoToast) toast.success(photoToast.title);
      if (draftHandoffKey !== null) setSavedDraftHandoffKey(draftHandoffKey);
      consumeReviewedPublicStarterDraft();
      const plantId = result.target.plantId;
      if (!plantId) {
        TimelineOpenedGrow.record({
          storage: TimelineOpenedGrow.browserSessionStorage(),
          ownerId: user?.id ?? null,
          growId: result.target.growId,
          reason: "log",
          atMs: Date.now(),
        });
        return;
      }
      rememberLastTarget(
        {
          plantId,
          growId: result.target.growId,
          tentId: result.target.tentId,
          savedAt: new Date().toISOString(),
        },
        user?.id ?? null,
      );
    },
    [
      consumeReviewedPublicStarterDraft,
      draftHandoffKey,
      queryClient,
      reviewedStarterHandoffKey,
      user?.id,
    ],
  );

  // Slice A2: re-enable stage defaulting ONLY when the grower actively switches
  // from one already-selected plant to a different one — the new target's stage
  // should win. It must NOT clear the touched flag on the initial ""→P
  // resolution (async plants load / prefill), because the grower
  // may have already picked a stage before the plant resolved; clobbering that
  // would silently discard their choice. prevPlantIdRef tracks the last
  // NON-EMPTY plant id so a switch that passes through the cleared "Choose a
  // plant…" state (A → "" → B) is still seen as A→B. Ordered BEFORE the
  // defaulting effect so the flag is settled before the default is recomputed.
  useEffect(() => {
    if (!open || saveLocked) return;
    if (isUserDrivenPlantSwitch(prevPlantIdRef.current, editorPlantId)) {
      stageUserTouchedRef.current = false;
    }
    if (editorPlantId) prevPlantIdRef.current = editorPlantId;
  }, [open, editorPlantId, saveLocked]);

  // Slice A2: default the stage from the selected plant, else the active grow.
  // Skipped once the grower has manually chosen a stage (touched ref). The
  // `stage` column on the plant row is read structurally — a narrow, explicit
  // read that does not depend on the generated types exposing it, and never
  // widens the value to `any`.
  useEffect(() => {
    if (!open || saveLocked) return;
    if (stageUserTouchedRef.current) return;
    const resolved = resolveQuickLogStageDefault({
      plantStage: (selectedPlant as { stage?: unknown } | null)?.stage ?? null,
      growStage: activeGrow?.stage ?? null,
    });
    setStage((prev) => (prev === resolved ? prev : resolved));
  }, [open, selectedPlant, activeGrow?.stage, saveLocked]);

  const sensorTentId = resolvedTarget?.tentId ?? null;
  const sensorState = useLatestTentSensorSnapshot(sensorTentId);
  const stripView = useMemo(
    () =>
      buildQuickLogStripFromTentState({
        status: sensorState.status,
        snapshot: sensorState.snapshot,
        hasTent: !!sensorTentId,
        attached: snapshot,
        // Read-only reference value (Pattern B) — this memo only drives the
        // .status auto-attach effects below, but must still stay unit-aware
        // like every other consumer of this adapter.
        temperatureUnit: temperatureUnitPreference,
      }),
    [sensorState.status, sensorState.snapshot, sensorTentId, snapshot, temperatureUnitPreference],
  );

  // Copy tracks the live decision. The save handler captures its own instant.
  const [attachClock, setAttachClock] = useState(() => new Date());
  useEffect(() => {
    if (!open) return;
    setAttachClock(new Date());
    const id = window.setInterval(() => setAttachClock(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, [open]);

  const persistedSnapshotForAttach = sensorState.snapshot
    ? {
        ...sensorState.snapshot,
        source: persistedSensorSourceLabel(
          sensorState.snapshot.source,
        ) as typeof sensorState.snapshot.source,
      }
    : null;
  // Same function the save path uses. The Live label stays on the 15-minute
  // rule; this flag is only the 60-minute attach window.
  const attachWiring = resolveQuickLogAttachWiring(
    persistedSnapshotForAttach,
    attachClock,
    snapshot,
  );
  const windowAttachable = attachWiring.attachable;
  // Sources outside live/manual/csv keep today's strip gate.
  const legacyAttachable =
    stripView.status === "usable" &&
    stripView.trustBadge.attachable &&
    persistedSnapshotForAttach != null &&
    !isQuickLogAttachSource(persistedSnapshotForAttach.source);
  const outOfWindowFamily =
    attachWiring.saveMarker &&
    persistedSnapshotForAttach != null &&
    isQuickLogAttachSource(persistedSnapshotForAttach.source);

  useEffect(() => {
    if (!open || saveInFlightRef.current) return;
    if (snapshotUserTouchedRef.current) return;
    if (!selectedPlant?.tent_id) return;
    if ((windowAttachable || legacyAttachable) && !snapshot) setSnapshot(true);
  }, [open, windowAttachable, legacyAttachable, selectedPlant?.tent_id, snapshot]);

  useEffect(() => {
    if (!open || saveInFlightRef.current) return;
    if (!windowAttachable && !legacyAttachable && snapshot) setSnapshot(false);
  }, [open, windowAttachable, legacyAttachable, snapshot]);

  useEffect(() => {
    if (!open || saveInFlightRef.current) return;
    snapshotUserTouchedRef.current = false;
  }, [open, selectedPlant?.tent_id]);

  useEffect(() => {
    if (!open || saveInFlightRef.current) return;
    if (eventType === "watering") setShowMore(true);
  }, [open, eventType]);

  // A receipt always requires a fresh, explicit goal selection for the
  // current candidate. Never carry a choice between plants or dialog opens.
  useEffect(() => {
    if (saveInFlightRef.current) return;
    setSelectedPhenoEvidenceGoal(null);
  }, [open, editorPlantId, selectedPhenoHuntId]);

  // One-shot guard for the evidence-goal handoff seed. It is consumed the
  // moment the goal is seeded and reset only when the dialog closes, so a
  // React Query refetch that replaces phenoEvidenceContext.context (window
  // focus, or the pheno_evidence_receipts-family invalidation after a
  // successful save) can NEVER silently re-seed the original goal after the
  // grower changed it or cleared it via "Log another". Fresh explicit
  // selection stays the grower's, not the handoff's.
  const phenoSeedConsumedRef = useRef(false);
  useEffect(() => {
    if (!open) phenoSeedConsumedRef.current = false;
  }, [open]);

  // Seed the goal from a "Record <goal> evidence" handoff — the grower
  // clicked that exact goal in the workspace. Declared AFTER the reset
  // effect so a legitimate seed survives the same-commit reset, and guarded
  // so it only applies when the ready context confirms the same plant, the
  // same hunt, and that the goal is still one of the hunt's configured
  // goals. Any mismatch (candidate changed, hunt changed, goal unconfigured)
  // leaves the selection empty — never auto-picks a different goal. Runs at
  // most ONCE per dialog handoff via phenoSeedConsumedRef.
  useEffect(() => {
    if (saveInFlightRef.current) return;
    const decision = resolveQuickLogPhenoGoalSeed({
      open,
      alreadyConsumed: phenoSeedConsumedRef.current,
      prefillGoalId: prefill?.phenoEvidenceGoal,
      prefillHuntId: prefill?.phenoHuntId,
      prefillPlantId: prefill?.plantId,
      selectedPlantId: selectedPlant?.id ?? null,
      resolvedHuntId: selectedPhenoHuntId,
      contextStatus: phenoEvidenceContext.status,
      contextHuntId: phenoEvidenceContext.context?.huntId ?? null,
      configuredGoalIds: phenoEvidenceContext.context?.coverage.goals.map((g) => g.id) ?? null,
    });
    if (decision.action !== "seed") return;
    // Consume the handoff BEFORE seeding so any concurrent context refetch
    // that re-runs this effect finds the guard already set.
    phenoSeedConsumedRef.current = true;
    setSelectedPhenoEvidenceGoal(decision.goalId as PhenoEvidenceGoalId);
  }, [
    open,
    prefill?.phenoEvidenceGoal,
    prefill?.phenoHuntId,
    prefill?.plantId,
    selectedPlant?.id,
    selectedPhenoHuntId,
    phenoEvidenceContext.status,
    phenoEvidenceContext.context,
  ]);

  useEffect(() => {
    if (eventType !== "watering" || details.watering.trim()) setWateringError(null);
  }, [eventType, details.watering]);

  useEffect(() => {
    if (!open) {
      hardwareUserTouchedRef.current = false;
      return;
    }
    if (saveInFlightRef.current) return;
    if (hardwareUserTouchedRef.current) return;
    setHardwareOpen(computeQuickLogHardwareDefaultOpen(hardware));
  }, [open, hardware]);

  function emptyDetails() {
    return { ec: "", ecUnit: "mS/cm" as EcUnit, nutrients: "", training: "", watering: "" };
  }

  function emptyHardware(): QuickLogHardwareReadings {
    return {
      inputPh: "",
      inputEc: "",
      runoffPh: "",
      runoffEc: "",
      ppfdCanopy: "",
      lightDistance: "",
    };
  }

  function reset() {
    // Closing rotates the key for a genuinely new submission. An uncertain
    // starter Water attempt is never abandoned here: its exact payload and
    // key stay in session storage, and the next open must reconcile it first.
    saveIdempotencyKeyRef.current = newQuickLogSaveKey();
    lastFailedSaveSigRef.current = null;
    setNote("");
    setPanelSavedNote(null);
    setShowMore(false);
    eventTypeUserTouchedRef.current = false;
    setEventType("observation");
    setPlantId("");
    setVisitMode("fast_check");
    setDismissedBlockedPrefillKey(null);
    setRecentSuggestionDismissed(false);
    setStage("");
    stageUserTouchedRef.current = false;
    prevPlantIdRef.current = "";
    setSnapshot(false);
    snapshotUserTouchedRef.current = false;
    setRemindAt("");
    setDetails(emptyDetails());
    setHardware(emptyHardware());
    hardwareUserTouchedRef.current = false;
    setHardwareOpen(false);
    setWateringError(null);
    setSaveError(null);
    setSavedTarget(null);
    setSavedDraftHandoffKey(null);
    setEarlyMilestone(null);
    setEarlyVigor(null);
    setEarlyNotes("");
    setEarlyManuallyOpen(false);
    setEnvRoomTempF("");
    setPinnedEnvRoomTempUnit(null);
    setEnvHumidityPct("");
    setEnvVpdKpa("");
    setEnvWaterTempValue("");
    setEnvWaterTempUnit(defaultEnvWaterTempUnit);
    setEnvEcMscm("");
    setHarvestPhotoAngle("");
    setHarvestPhotoLighting("");
    setSelectedPhenoEvidenceGoal(null);
    setInFlightSaveContext(null);
  }

  // Close after a confirmed Note panel save, once no child save holds the lock.
  useEffect(() => {
    if (!closeAfterPanelNoteSave || childSaveBusy || saveInFlightRef.current) return;
    setCloseAfterPanelNoteSave(false);
    if (!open) return;
    resetAfterPanelNoteCloseRef.current = true;
    onOpenChange(false);
  }, [closeAfterPanelNoteSave, childSaveBusy, open, onOpenChange]);

  // The parent owns `open`: clear the form only once it has actually closed,
  // the same reset every other close path runs.
  useEffect(() => {
    if (open || !resetAfterPanelNoteCloseRef.current) return;
    resetAfterPanelNoteCloseRef.current = false;
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset is a per-render function
  }, [open]);

  /**
   * Wrap setEventType so switching activity clears stale event-specific
   * draft fields, previews, and the previous save's status. Scoped per
   * `planQuickLogActionSwitchReset` — only fields owned by the family
   * we're leaving get cleared. Global fields (target plant, note,
   * stage, snapshot, remindAt) are preserved.
   */
  function handleEventTypeChange(next: string) {
    if (isMainDraftMutationLocked()) return;
    const plan = planQuickLogActionSwitchReset(eventType, next);
    // Radix clears a controlled value when an unverified legacy Water option
    // is filtered out. An empty callback is normalization, not grower intent.
    if (next.trim().length > 0) eventTypeUserTouchedRef.current = true;
    setEventType(next);
    if (!plan.changed) return;
    if (plan.clearHarvest) {
      setHarvestPhotoAngle("");
      setHarvestPhotoLighting("");
    }
    if (plan.clearFeeding) {
      setDetails(emptyDetails());
      setHardware(emptyHardware());
      hardwareUserTouchedRef.current = false;
      setHardwareOpen(false);
    }
    if (plan.clearEnvironment) {
      setEnvRoomTempF("");
      setPinnedEnvRoomTempUnit(null);
      setEnvHumidityPct("");
      setEnvVpdKpa("");
      setEnvWaterTempValue("");
      setEnvWaterTempUnit(defaultEnvWaterTempUnit);
      setEnvEcMscm("");
    }
    if (plan.clearMaturity) {
      setEarlyMilestone(null);
      setEarlyVigor(null);
      setEarlyNotes("");
      setEarlyManuallyOpen(false);
    }
    if (plan.clearSaveStatus) {
      setSavedTarget(null);
      setSaveError(null);
      setWateringError(null);
    }
  }

  function handleResponseCheck(status: ResponseCheckStatus) {
    if (isMainDraftMutationLocked()) return;
    setNote((previous) => applyResponseCheck(previous, status));
    setSaveError(null);
  }

  function restoreLockedDraftValue(
    control: HTMLInputElement | HTMLTextAreaElement,
    currentValue: string,
  ): boolean {
    if (!isMainDraftMutationLocked()) return false;
    // A native input event updates the DOM before React invokes its handler.
    // During the submit-to-rerender gap, immediately restore the controlled
    // value as well as rejecting the state mutation.
    control.value = currentValue;
    return true;
  }

  function resetForAnother() {
    if (recoveryLocked) return;
    // "Log another" starts a genuinely new logical submission.
    saveIdempotencyKeyRef.current = newQuickLogSaveKey();
    lastFailedSaveSigRef.current = null;
    const keepPlantId = savedTarget?.id ?? plantId;
    setNote("");
    setPanelSavedNote(null);
    setShowMore(false);
    eventTypeUserTouchedRef.current = true;
    setEventType("observation");
    setVisitMode("fast_check");
    setSnapshot(false);
    snapshotUserTouchedRef.current = false;
    setRemindAt("");
    setDetails(emptyDetails());
    setHardware(emptyHardware());
    hardwareUserTouchedRef.current = false;
    setHardwareOpen(false);
    setWateringError(null);
    setSaveError(null);
    setSavedTarget(null);
    setSavedDraftHandoffKey(null);
    setEarlyMilestone(null);
    setEarlyVigor(null);
    setEarlyNotes("");
    setEnvRoomTempF("");
    setPinnedEnvRoomTempUnit(null);
    setEnvHumidityPct("");
    setEnvVpdKpa("");
    setEnvWaterTempValue("");
    setEnvWaterTempUnit(defaultEnvWaterTempUnit);
    setEnvEcMscm("");
    setHarvestPhotoAngle("");
    setHarvestPhotoLighting("");
    setSelectedPhenoEvidenceGoal(null);
    if (keepPlantId) setPlantId(keepPlantId);
    setTimeout(() => noteRef.current?.focus(), 0);
  }

  function focusPlant() {
    plantSelectTriggerRef.current?.focus();
    plantSelectTriggerRef.current?.scrollIntoView?.({ block: "center" });
  }

  function focusAttach() {
    attachWrapperRef.current?.focus();
    attachWrapperRef.current?.scrollIntoView?.({ block: "center" });
  }

  function focusWatering() {
    if (isMainDraftMutationLocked()) return;
    setShowMore(true);
    setTimeout(() => {
      wateringInputRef.current?.focus();
      wateringInputRef.current?.scrollIntoView?.({ block: "center" });
    }, 0);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const pendingSectionPhotoBlock = resolveQuickLogPendingSectionPhotoBlock(sectionPhotoPending);
    if (pendingSectionPhotoBlock) {
      setSaveError(pendingSectionPhotoBlock);
      return;
    }
    // The previous Water may have committed. Never let a new/edited payload
    // rotate its key until the exact stored attempt has been reconciled.
    if (user?.id) {
      const recovery = readPendingStarterWater(user.id);
      if (recovery.status === "pending") {
        setStarterWaterPending(recovery.record);
        setSaveError(STARTER_WATER_RECOVERY_PENDING);
        return;
      }
      const intendedEventType = eventTypeUserTouchedRef.current
        ? eventType
        : (prefill?.eventType ?? eventType);
      if (recovery.status === "blocked" && intendedEventType === "watering") {
        setStarterWaterStorageBlocked(true);
        setSaveError(STARTER_WATER_RECOVERY_UNAVAILABLE);
        return;
      }
      if (recovery.status === "empty" && starterWaterStorageBlocked) {
        setStarterWaterStorageBlocked(false);
      }
    }
    if (saveInFlightRef.current || historyCheckRequiredRef.current || saveLocked || savedTarget)
      return;
    if (user?.id && resolvedTarget) {
      const recovery = readPendingQuickLogActivity(user.id, resolvedTarget);
      if (recovery.status !== "empty") {
        setActivityRecoveryLockKey(buildQuickLogTargetKey(resolvedTarget));
        return;
      }
    }
    saveInFlightRef.current = true;
    try {
      await runSubmit();
    } finally {
      saveInFlightRef.current = false;
    }
  }

  async function runSubmit() {
    const submissionLifetime = saveLifetimeRef.current;
    const canContinueNote = () => saveLifetimeRef.current === submissionLifetime;
    setSaveError(null);

    const effectiveEventType = eventTypeUserTouchedRef.current
      ? eventType
      : (prefill?.eventType ?? eventType);

    if (!user) {
      const message = "Pick a workspace first";
      setSaveError(message);
      toast.error(message);
      return;
    }
    if (!isSupportedLegacyEventType(effectiveEventType)) {
      toast.message(UNSUPPORTED_EVENT_TYPE_COPY);
      return;
    }
    const saveTargetResolution =
      legacyQuickLogEventRequiresTent(effectiveEventType) || snapshot
        ? strictEditorTarget
        : editorTarget;
    if (
      saveTargetResolution.status !== "ready" ||
      !selectedPlant ||
      (legacyQuickLogEventRequiresTent(effectiveEventType) && !selectedTent)
    ) {
      const message =
        saveTargetResolution.status === "blocked"
          ? QUICK_LOG_TARGET_BLOCKED_COPY[saveTargetResolution.reason]
          : "Review the Quick Log target before saving.";
      setSaveError(message);
      toast.error(message);
      if (!selectedPlant) focusPlant();
      return;
    }
    const saveTarget = Object.freeze({ ...saveTargetResolution.target });
    const saveDraftHandoffKey = draftHandoffKey;
    const saveStage = stage;
    const saveStageWasUserTouched = stageUserTouchedRef.current;
    const saveEventType = effectiveEventType;
    const savePlant = selectedPlant;
    const saveTent = selectedTent;
    const saveGrow = resolvedTargetGrow;
    if (
      isDuplicateOfPanelSavedNote({
        note,
        panelSavedNote: panelSavedNoteForTarget,
        eventType: saveEventType,
      })
    ) {
      toast.message(QUICK_LOG_NOTE_ALREADY_SAVED_COPY);
      return;
    }
    if (!hasQuickLogNoteText({ note, earlyNotes }) && saveEventType !== "watering") {
      const message = "Add a quick note";
      setSaveError(message);
      toast.error(message);
      noteRef.current?.focus();
      return;
    }
    if (saveEventType === "watering") {
      const assessedVolume = assessWateringVolumeInput(details.watering);
      if (!assessedVolume.ok) {
        const message =
          assessedVolume.reason === "too_large"
            ? QUICK_LOG_WATER_VOLUME_TOO_LARGE_MESSAGE
            : "Add a watering volume (ml) to save.";
        setShowMore(true);
        setWateringError(message);
        setSaveError(message);
        focusWatering();
        toast.error(message);
        return;
      }
    }
    if (
      saveEventType === "watering" &&
      !isVerifiedPublicStarterWateringHandoff(prefill, readPublicQuickLogStarterDraft())
    ) {
      setSaveError(ORDINARY_LEGACY_WATERING_BLOCKED_COPY);
      toast.message(ORDINARY_LEGACY_WATERING_BLOCKED_COPY);
      return;
    }
    const hardwareValidation = validateHardwareReadings(hardware);
    if (hardwareValidation.ok !== true) {
      setSaveError(hardwareValidation.message);
      toast.error(hardwareValidation.message);
      return;
    }

    setInFlightSaveContext(
      Object.freeze({
        target: saveTarget,
        plantName: savePlant.name,
        tentName: saveTent?.name ?? null,
        growName: saveGrow?.name ?? null,
        eventType: saveEventType,
        stage: saveStage,
        stageWasUserTouched: saveStageWasUserTouched,
      }),
    );
    setBusy(true);
    try {
      const noteWithHardware = appendHardwareReadingsToNote(note, hardware);
      // Persist a contract-valid source for manual/CSV aliases.
      // See persistedSensorSourceLabel — Codex P1 + Copilot on #1170.
      const persistedSnapshot = sensorState.snapshot
        ? {
            ...sensorState.snapshot,
            source: persistedSensorSourceLabel(
              sensorState.snapshot.source,
            ) as typeof sensorState.snapshot.source,
          }
        : null;
      // One save instant for the decision and the payload. The server stamps
      // the log because p_occurred_at is null, so the window is measured
      // from this moment, not from when the dialog opened.
      // The 60-minute window deliberately overrides attachable=false
      // per Cheek's call on Dec 9, 2026. Toggle OFF saves no sensor and no marker.
      // A loaded snapshot the window rejects still saves the marker.
      const saveNow = new Date();
      const saveWiring = resolveQuickLogAttachWiring(persistedSnapshot, saveNow, snapshot);
      const legacyAliasGate =
        snapshot &&
        !!sensorTentId &&
        stripView.status === "usable" &&
        stripView.trustBadge.attachable &&
        persistedSnapshot != null &&
        !isQuickLogAttachSource(persistedSnapshot.source);
      const sensorAttachPayload =
        saveWiring.saveSensor && sensorTentId && saveWiring.selection.kind === "attach"
          ? buildSensorSnapshotSavePayload(saveWiring.selection.snapshot)
          : legacyAliasGate
            ? buildSensorSnapshotSavePayload(persistedSnapshot)
            : null;
      const noRecentSensorContext =
        sensorAttachPayload == null && saveWiring.saveMarker && sensorTentId
          ? QUICK_LOG_NO_RECENT_SENSOR_CONTEXT
          : null;
      const earlyStageEnvelope = buildEarlyStageDetails({
        milestone: earlyMilestone,
        vigor: earlyVigor,
        notes: earlyNotes,
        stage: saveStage,
      });
      const earlyStageRecord: Record<string, unknown> | null = earlyStageEnvelope
        ? { ...earlyStageEnvelope }
        : null;
      const earlyStageSuffix = buildQuickLogEarlyStageNoteText({
        milestone: earlyMilestone,
        vigor: earlyVigor,
        notes: earlyNotes,
        stage: saveStage,
        otherNoteText: appendLegacyDetailsToNote(noteWithHardware, details),
      });
      // Block out-of-band air-sensor values before building the envelope so an
      // implausible reading surfaces the same per-metric copy Quick Log v2
      // shows — instead of the old silent clamp-to-null that discarded the
      // grower's number. Reuses the single canonical band via the shared guard.
      if (saveEventType === "environment") {
        const bandCheck = validateEnvironmentCheckSensorBand({
          roomTempF: envRoomTempF,
          roomTempUnit: effectiveEnvRoomTempUnit,
          humidityPct: envHumidityPct,
          vpdKpa: envVpdKpa,
        });
        if (bandCheck.ok !== true) {
          const message = quickLogReasonToOperatorMessage(bandCheck.reason);
          setSaveError(message);
          // Allow-listed reason code only — never tokens, endpoints, or payload.
          toast.error(`${message} [${bandCheck.reason}]`);
          return;
        }
      }
      const environmentCheckEnvelope =
        saveEventType === "environment"
          ? buildEnvironmentCheckDetails({
              roomTempF: envRoomTempF,
              roomTempUnit: effectiveEnvRoomTempUnit,
              humidityPct: envHumidityPct,
              vpdKpa: envVpdKpa,
              waterTempValue: envWaterTempValue,
              waterTempUnit: envWaterTempUnit,
              ecMscm: envEcMscm,
              note: null,
            })
          : null;
      const environmentCheckRecord: Record<string, unknown> | null = environmentCheckEnvelope
        ? { ...environmentCheckEnvelope }
        : null;
      const configuredPhenoGoal =
        saveEventType === "observation" &&
        selectedPhenoEvidenceGoal &&
        phenoEvidenceContext.status === "ready" &&
        phenoEvidenceContext.context?.huntId === selectedPhenoHuntId &&
        phenoEvidenceContext.context.plantId === saveTarget.plantId &&
        phenoEvidenceContext.context.coverage.goals.some(
          (goal) => goal.id === selectedPhenoEvidenceGoal,
        )
          ? selectedPhenoEvidenceGoal
          : null;
      const phenoEvidenceReceipt = configuredPhenoGoal
        ? buildPhenoEvidenceReceiptDetails({
            huntId: selectedPhenoHuntId,
            plantId: saveTarget.plantId,
            evidenceGoal: configuredPhenoGoal,
            stage: normalizeQuickLogStage(saveStage),
          })
        : null;
      const built = buildLegacyQuickLogUnifiedPayload({
        eventType: saveEventType,
        idempotencyKey: saveIdempotencyKeyRef.current,
        noteWithHardware,
        plantId: saveTarget.plantId,
        plantTentId: saveTarget.tentId,
        details,
        stage: saveStage,
        sensorAttachPayload,
        noRecentSensorContext,
        earlyStage: earlyStageRecord,
        environmentCheck: environmentCheckRecord,
        phenoEvidenceReceipt,
        noteSuffix: earlyStageSuffix || null,
      });
      if (built.ok !== true) {
        setSaveError(built.message);
        toast.error(built.message);
        return;
      }

      // Pure retries reuse the idempotency key; EDITED retries must not.
      // Compare this attempt's payload (key + occurred_at excluded) to the
      // last failed attempt: a change means new content, so a fresh key —
      // otherwise a lost-response dedupe would return the old entry and
      // silently drop the edits.
      // A retry that only crosses the attach window keeps the same key.
      // The signature uses the snapshot id, not the clock-derived sensor or
      // marker body. An edited note, a different snapshot, or a toggle-off
      // save that drops both still mints a new key.
      const detailsForRetry = built.payload.p_details;
      let detailsForSig: unknown = detailsForRetry;
      if (detailsForRetry && typeof detailsForRetry === "object") {
        const copy = { ...(detailsForRetry as Record<string, unknown>) };
        if ("sensor" in copy || "sensor_context" in copy) {
          delete copy.sensor;
          delete copy.sensor_context;
          copy.attach_retry_identity = persistedSnapshot?.sensor_snapshot_id ?? null;
        }
        detailsForSig = copy;
      }
      const attemptSig = JSON.stringify({
        ...built.payload,
        p_details: detailsForSig,
        p_idempotency_key: null,
        p_occurred_at: null,
      });
      if (lastFailedSaveSigRef.current !== null && lastFailedSaveSigRef.current !== attemptSig) {
        saveIdempotencyKeyRef.current = newQuickLogSaveKey();
        built.payload.p_idempotency_key = saveIdempotencyKeyRef.current;
      }
      const persistedNote = typeof built.payload.p_note === "string" ? built.payload.p_note : note;
      // Only a plain note can repeat: readings, a photo, water or a check
      // make a new entry even with the same text.
      const hardwareReadingSave = hasAnyHardwareReading(hardware);
      const plainNoteSave = isPlainNoteSavePayload(built.payload) && !hardwareReadingSave;
      const readingSignature = hardwareReadingSave
        ? QuickLogReadingSignatureRules.dailyGrowCheckReadingSignature({
            plantId: savePlant.id,
            note,
            hardware,
            payload: built.payload,
            attachRetryIdentity: persistedSnapshot?.sensor_snapshot_id ?? null,
          })
        : null;
      if (hardwareReadingSave && user?.id && readingSignature) {
        if (
          readingRecoveryCleanupFailedRef.current.has(readingSignature) &&
          QuickLogReadingLostReplyRecovery.matchingRecord({
            ownerId: user.id,
            plantId: savePlant.id,
            signature: readingSignature,
            nowMs: Date.now(),
          })
        ) {
          setSaveError(
            "Your reading was saved, but Verdant could not clear the retry record. Check Timeline, and do not save the same reading again for 10 minutes.",
          );
          return;
        }
        const recoveredReading = QuickLogReadingLostReplyRecovery.matchingRecord({
          ownerId: user.id,
          plantId: savePlant.id,
          signature: readingSignature,
          nowMs: Date.now(),
        });
        if (recoveredReading) {
          saveIdempotencyKeyRef.current = recoveredReading.key;
          built.payload.p_idempotency_key = recoveredReading.key;
          if (typeof recoveredReading.note === "string") {
            built.payload.p_note = recoveredReading.note;
          }
        }
        const stored = QuickLogReadingLostReplyRecovery.remember({
          ownerId: user.id,
          plantId: savePlant.id,
          signature: readingSignature,
          key: saveIdempotencyKeyRef.current,
          savedAt: Date.now(),
          ...(typeof built.payload.p_note === "string" ? { note: built.payload.p_note } : {}),
        });
        if (!stored) {
          setSaveError(
            "Verdant could not store the reading retry record. Check browser storage and try again.",
          );
          return;
        }
      }
      const settledLookup = QuickLogPlainNoteRepeatGuard.settledSnapshot(
        plainNoteLookupRef.current,
        savePlant.id,
      );
      const recentEntries = !plainNoteSave
        ? []
        : settledLookup
          ? QuickLogPlainNoteRepeatGuard.recentEntriesFromKnown({
              plantId: savePlant.id,
              diaryRows: recentDiaryRef.current,
              ownerId: user?.id ?? null,
              lookupRows: settledLookup.rows,
              lookupQueryable: settledLookup.queryable,
              lookupFailed: settledLookup.failed,
              now: new Date(),
            })
          : await QuickLogPlainNoteRepeatGuard.recentEntries({
              plantId: savePlant.id,
              diaryRows: recentDiaryRef.current,
              ownerId: user?.id ?? null,
              now: new Date(),
            });
      if (!canContinueNote()) return;
      if (
        plainNoteSave &&
        QuickLogNoteRepeatSaveRules.isRepeatOfRecentSavedNote({
          note: persistedNote,
          plantId: savePlant.id,
          eventType: saveEventType,
          recentEntries,
          now: new Date(),
          sameSaveRetry: lastFailedSaveSigRef.current === attemptSig,
        })
      ) {
        toast.message(QUICK_LOG_NOTE_ALREADY_SAVED_COPY);
        return;
      }

      let waterRecord: PendingStarterWater | null = null;
      if (saveEventType === "watering") {
        // Keep the client time as recovery metadata. A fresh Watering leaves
        // occurrence time null so the server assigns it; retries replay that
        // same null rather than inventing a later client timestamp.
        const firstAttemptAt = new Date().toISOString();
        const claim = await claimPendingStarterWater({
          version: 1,
          ownerId: user.id,
          createdAt: firstAttemptAt,
          payload: built.payload,
          target: saveTarget,
          plantName: savePlant.name,
          tentName: saveTent?.name ?? null,
          growName: saveGrow?.name ?? null,
          stageWasUserTouched: saveStageWasUserTouched,
          reviewedDraftId: prefill?.publicStarterDraftId ?? null,
          reviewedDraftUpdatedAt: prefill?.publicStarterDraftUpdatedAt ?? null,
        });
        if (claim.status !== "claimed") {
          if (claim.status === "pending") setStarterWaterPending(claim.record);
          else if (claim.status === "blocked") setStarterWaterStorageBlocked(true);
          setSaveError(
            claim.status === "pending"
              ? STARTER_WATER_RECOVERY_PENDING
              : claim.status === "other_pending"
                ? TYPED_WATER_RECOVERY_PENDING
                : STARTER_WATER_RECOVERY_UNAVAILABLE,
          );
          return;
        }
        waterRecord = claim.record;
        setStarterWaterStorageBlocked(false);
        setStarterWaterPending(waterRecord);
        // Dispatch the serialized copy. It is the exact payload every later
        // retry will replay, including the target, null occurrence time and key.
        built.payload = waterRecord.payload;
      }

      // The shared RPC hook also serves non-Quick-Log adapters. Opt in with
      // the grower's validated UI selection so observation/environment keep
      // their semantic activity even though the legacy RPC stores both as
      // `p_action: "note"`.
      // Water remains untracked until its tab recovery record is cleared.
      // A later exact-key replay may be `reused`, but no success was counted
      // for this logical submission while its first receipt was uncertain.
      const result = await saveViaRpc(
        built.payload,
        saveEventType === "watering"
          ? { expectedWaterTarget: saveTarget }
          : { telemetryIntent: saveEventType },
      );
      if (!result.ok) {
        // A history-check reason cannot confirm or rule out the original
        // Watering, so its recovery claim is kept while the form locks for
        // review; it is neither cleared nor left silently pending.
        const waterHistoryCheck =
          waterRecord !== null && quickLogSaveRequiresHistoryCheck(result.reason);
        if (
          waterRecord &&
          !waterHistoryCheck &&
          result.definitiveRejected !== true &&
          result.savedThenRetracted !== true
        ) {
          setSaveError(STARTER_WATER_RECOVERY_PENDING);
          toast.message(STARTER_WATER_RECOVERY_PENDING);
          return;
        }
        if (waterRecord && !waterHistoryCheck) {
          const clearance = await reconcilePendingStarterWaterClear(waterRecord);
          if (clearance.status !== "cleared" && clearance.status !== "already_cleared") {
            setStarterWaterStorageBlocked(true);
            setSaveError(STARTER_WATER_RECOVERY_UNAVAILABLE);
            return;
          }
          setStarterWaterPending(null);
          setStarterWaterStorageBlocked(false);
          saveIdempotencyKeyRef.current = newQuickLogSaveKey();
        }
        if (result.savedThenRetracted === true) {
          lastFailedSaveSigRef.current = null;
          setSaveError(STARTER_WATER_SAVED_THEN_RETRACTED);
          toast.message(STARTER_WATER_SAVED_THEN_RETRACTED);
          return;
        }
        lastFailedSaveSigRef.current = attemptSig;
        const reason = result.reason ?? "save_failed";
        const message = quickLogReasonToOperatorMessage(reason);
        setSaveError(quickLogDraftPreservedFailureMessage(reason));
        if (quickLogSaveRequiresHistoryCheck(reason)) {
          historyCheckRequiredRef.current = true;
          historyDraftOwnerRef.current = user.id;
          historyWaterRecordRef.current = waterHistoryCheck ? waterRecord : null;
          setHistoryCheckRequired(true);
          // A moved receipt's original entry no longer lives on the draft's
          // target; review it where the verified readback says it is now.
          const movedReceipt =
            reason === "receipt_target_moved" && result.persistedGrowId !== undefined;
          setHistoryReviewNavigation(
            buildQuickLogTimelineNavTarget(
              movedReceipt
                ? {
                    growId: result.persistedGrowId ?? null,
                    plantId: result.persistedPlantId ?? null,
                    tentId: result.persistedTentId ?? null,
                  }
                : {
                    growId: saveTarget.growId,
                    targetType: "plant",
                    targetId: saveTarget.plantId,
                    plantId: saveTarget.plantId,
                    tentId: saveTarget.tentId,
                  },
            ),
          );
        }
        // Surface the (allow-listed) reason code alongside the friendly
        // copy so the operator and tests can correlate the failure with
        // logs without exposing tokens, endpoints, or raw payloads.
        toast.error(`${message} [${reason}]`);
        // Safe diagnostic only — reason code is allow-listed, never tokens/payload.
        console.error("[QuickLog] RPC save error", { reason });
        return;
      }

      if (
        plainNoteSave &&
        (saveEventType === "observation" || saveEventType === "note") &&
        note.trim().length > 0
      ) {
        const savedAt = new Date().toISOString();
        queryClient.setQueryData(["diary_entries"], (current) =>
          QuickLogNoteRepeatSaveRules.rememberConfirmedNote(current, {
            plantId: savePlant.id,
            note: persistedNote,
            eventType: saveEventType,
            savedAt,
          }),
        );
        if (user?.id) {
          QuickLogPlainNoteSessionCache.remember({
            ownerId: user.id,
            plantId: savePlant.id,
            note: persistedNote,
            eventType: saveEventType,
            savedAt,
          });
        }
      }
      let readingCleanupFailed = false;
      if (user?.id && readingSignature) {
        if (!QuickLogReadingLostReplyRecovery.settleConfirmed(user.id, readingSignature)) {
          readingRecoveryCleanupFailedRef.current.add(readingSignature);
          readingCleanupFailed = true;
        } else {
          readingRecoveryCleanupFailedRef.current.delete(readingSignature);
        }
      }

      const confirmedTarget = result.savedWaterTarget ?? saveTarget;
      const waterContextChanged = result.waterContextChanged === true;

      const waterClear = waterRecord ? await reconcilePendingStarterWaterClear(waterRecord) : null;
      const waterRecoveryClearFailed =
        waterClear !== null &&
        waterClear.status !== "cleared" &&
        waterClear.status !== "already_cleared";
      if (waterRecoveryClearFailed) {
        setStarterWaterStorageBlocked(waterClear.status === "blocked");
        if (waterClear.status === "pending") setStarterWaterPending(waterClear.record);
        setSaveError(STARTER_WATER_RECOVERY_CLEAR_FAILED);
      } else if (waterRecord) {
        setStarterWaterPending(null);
        if (waterClear?.status === "cleared") trackQuickLogSuccess("water");
      }

      // Persist the stage back to the grow ONLY when the grower changed it by
      // hand. Originally `stage` initialized to the grow's own stage, so this
      // writeback fired only on a manual edit; Slice A2 now defaults `stage`
      // from the selected PLANT, which can differ from the grow, so we gate on
      // the touched ref to avoid silently mutating the grow's stage on an
      // ordinary save. Still never writes an unknown/empty stage.
      let growStageUnconfirmed = waterContextChanged && saveStageWasUserTouched;
      if (
        !waterContextChanged &&
        shouldAttemptQuickLogGrowStageWriteback({
          saveGrow,
          saveStageWasUserTouched,
          saveStage,
        })
      ) {
        // The diary entry is already confirmed. A separate stage write must
        // neither hide its own failure nor turn that saved entry into a retry.
        try {
          const { data: updatedGrow, error: stageError } = await supabase
            .from("grows")
            .update({ stage: saveStage })
            .eq("id", saveTarget.growId)
            .select("id,stage")
            .maybeSingle();
          growStageUnconfirmed = isQuickLogGrowStageUnconfirmed({
            stageError,
            updatedGrow,
            expectedGrowId: saveTarget.growId!,
            expectedStage: saveStage,
          });
        } catch {
          growStageUnconfirmed = true;
        }
      }

      // Submission completed: the next logical submission gets a fresh key.
      // (Failures/exceptions above return first, so retries reuse the key
      // and the RPC dedupes a lost-response double-submit.)
      saveIdempotencyKeyRef.current = newQuickLogSaveKey();
      lastFailedSaveSigRef.current = null;

      const plantLabel = savePlant.name;
      const finalMessage =
        successMessage && successMessage !== "Logged 🌱"
          ? successMessage
          : `Saved ${savedVerb(saveEventType)} for ${plantLabel}`;
      if (waterRecoveryClearFailed) {
        toast.message(STARTER_WATER_RECOVERY_CLEAR_FAILED, { duration: 12_000 });
      } else if (waterContextChanged) {
        toast.message(WATER_CONTEXT_CHANGED_MESSAGE, { duration: 12_000 });
      } else if (growStageUnconfirmed) {
        // Some callers navigate after onCreated, so keep the partial outcome
        // visible outside this dialog as well as in its saved-entry panel.
        toast.message(QUICK_LOG_GROW_STAGE_UNCONFIRMED_MESSAGE, { duration: 12_000 });
      } else {
        toast.success(finalMessage);
      }

      rememberLastTarget(
        {
          plantId: saveTarget.plantId,
          growId: confirmedTarget.growId,
          tentId: confirmedTarget.tentId,
          savedAt: new Date().toISOString(),
        },
        user?.id ?? null,
      );
      setSavedDraftHandoffKey(saveDraftHandoffKey);
      setSavedTarget({
        id: savePlant.id,
        name: plantLabel,
        tentName: waterContextChanged ? null : (saveTent?.name ?? null),
        growName: waterContextChanged ? null : (saveGrow?.name ?? null),
        growId: confirmedTarget.growId ?? null,
        tentId: confirmedTarget.tentId ?? null,
        growEventId: result.growEventId ?? null,
        eventType: saveEventType,
        savedAt: new Date().toISOString(),
        growStageUnconfirmed,
        waterContextChanged,
        noteExcerpt: buildQuickLogSavedNoteExcerpt(note),
      });
      if (canContinueNote()) onCreated?.();
      // Public starter handoff consume-once: the shared helper clears the
      // anonymous on-device draft only after either authenticated save path
      // confirms a write, and only when storage still has the exact revision
      // the grower reviewed. Failures return before this line and retain it.
      consumeReviewedPublicStarterDraft();
      setTimeout(() => viewPlantBtnRef.current?.focus(), 0);
      applyQuickLogV2Refresh(queryClient, {
        targetType: "plant",
        targetId: saveTarget.plantId,
        tentId: confirmedTarget.tentId,
      });
      // Explicit, statically-grep-able invalidations for the two V0-loop
      // memory surfaces (Recent Plant Activity + shared diary_entries
      // reads). `applyQuickLogV2Refresh` also covers these keys; the
      // duplicate invalidate is cheap and locks the V0 contract.
      queryClient.invalidateQueries({ queryKey: ["plant_recent_activity"] });
      queryClient.invalidateQueries({ queryKey: ["diary_entries"] });
      window.dispatchEvent(
        new CustomEvent("verdant:entry-created", {
          detail: { createdAt: new Date().toISOString() },
        }),
      );
      if (readingCleanupFailed) {
        setSaveError(
          "Your reading was saved, but Verdant could not clear the retry record. Check Timeline, and do not save the same reading again for 10 minutes.",
        );
        return;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to save";
      setSaveError(QUICK_LOG_SAVE_FAILED_MESSAGE);
      toast.error(message);
      console.error("[QuickLog] unexpected error", err);
    } finally {
      setBusy(false);
      setInFlightSaveContext(null);
    }
  }

  // The grower checked Timeline and clears an unreadable starter Water key.
  // Nothing is replayed; a readable record found instead goes back to Retry.
  async function clearUnreadableStarterWater() {
    const ownerId = user?.id;
    if (
      !ownerId ||
      !mayClearUnreadableWaterRecovery({
        blocked: starterWaterStorageBlocked,
        hasReadableRecord: starterWaterPending !== null,
        ownerId,
        inFlight: saveInFlightRef.current || saveLocked,
      })
    )
      return;
    saveInFlightRef.current = true;
    let outcome: ReturnType<typeof unreadableWaterRecoveryOutcome>;
    try {
      outcome = unreadableWaterRecoveryOutcome(await clearUnreadablePendingStarterWater(ownerId));
    } finally {
      saveInFlightRef.current = false;
    }
    if (outcome === "still_blocked") {
      setSaveError(QUICK_LOG_WATER_RECOVERY_UNREADABLE_CLEAR_FAILED);
      return;
    }
    const current = readPendingStarterWater(ownerId);
    setStarterWaterPending(current.status === "pending" ? current.record : null);
    setStarterWaterStorageBlocked(current.status === "blocked");
    setSaveError(
      current.status === "pending"
        ? STARTER_WATER_RECOVERY_PENDING
        : current.status === "blocked"
          ? STARTER_WATER_RECOVERY_UNAVAILABLE
          : null,
    );
  }

  async function retryStarterWater() {
    if (!user?.id || saveInFlightRef.current || saveLocked) return;
    const current = readPendingStarterWater(user.id);
    if (current.status !== "pending") {
      setStarterWaterPending(null);
      setStarterWaterStorageBlocked(current.status === "blocked");
      setSaveError(
        current.status === "blocked"
          ? STARTER_WATER_RECOVERY_UNAVAILABLE
          : "The earlier Watering is no longer pending. Review the Timeline before saving again.",
      );
      return;
    }
    const record = current.record;
    saveInFlightRef.current = true;
    setBusy(true);
    setSaveError(null);
    setInFlightSaveContext({
      target: record.target,
      plantName: record.plantName,
      tentName: record.tentName,
      growName: record.growName,
      eventType: "watering",
      stage: "",
      stageWasUserTouched: record.stageWasUserTouched,
    });
    try {
      const result = await saveViaRpc(record.payload, { expectedWaterTarget: record.target });
      if (!result.ok) {
        // A sign-in refusal is returned before the idempotency lookup, so on a
        // retry it cannot show that the original key never committed. Keep the
        // exact claim for a retry after sign-in instead of releasing the key.
        const signInRefused = result.reason === "not_authenticated";
        if (
          (result.definitiveRejected === true && !signInRefused) ||
          result.savedThenRetracted === true
        ) {
          const clearance = await reconcilePendingStarterWaterClear(record);
          if (clearance.status !== "cleared" && clearance.status !== "already_cleared") {
            setStarterWaterStorageBlocked(clearance.status === "blocked");
            if (clearance.status === "pending") setStarterWaterPending(clearance.record);
            setSaveError(
              result.savedThenRetracted === true
                ? STARTER_WATER_RETRACTED_CLEAR_FAILED
                : STARTER_WATER_RECOVERY_UNAVAILABLE,
            );
            return;
          }
          setStarterWaterPending(null);
          setStarterWaterStorageBlocked(false);
          saveIdempotencyKeyRef.current = newQuickLogSaveKey();
          lastFailedSaveSigRef.current = null;
          const message =
            result.savedThenRetracted === true
              ? STARTER_WATER_SAVED_THEN_RETRACTED
              : `${quickLogReasonToOperatorMessage(result.reason)} Your input is still here — re-select a valid grow, tent, and plant before saving again.`;
          setSaveError(message);
          toast.message(message);
          return;
        }
        if (quickLogSaveRequiresHistoryCheck(result.reason)) {
          // Every retry of this key returns the same answer, so hand the
          // claim to the history-review escape instead of retrying forever.
          historyCheckRequiredRef.current = true;
          historyDraftOwnerRef.current = user.id;
          historyWaterRecordRef.current = record;
          setHistoryCheckRequired(true);
          setHistoryReviewNavigation(
            buildQuickLogTimelineNavTarget({
              growId: record.target.growId,
              targetType: "plant",
              targetId: record.target.plantId,
              plantId: record.target.plantId,
              tentId: record.target.tentId,
            }),
          );
          setSaveError(quickLogDraftPreservedFailureMessage(result.reason));
          return;
        }
        setSaveError(
          signInRefused
            ? `${quickLogSaveRecoveryAction(result.reason)} ${STARTER_WATER_RECOVERY_PENDING}`
            : STARTER_WATER_RECOVERY_PENDING,
        );
        return;
      }
      const confirmedTarget = result.savedWaterTarget ?? record.target;
      const waterContextChanged = result.waterContextChanged === true;
      const clearance = await reconcilePendingStarterWaterClear(record);
      const resolved = clearance.status === "cleared" || clearance.status === "already_cleared";
      setStarterWaterStorageBlocked(clearance.status === "blocked");
      if (resolved) {
        setStarterWaterPending(null);
        if (clearance.status === "cleared") trackQuickLogSuccess("water");
      } else {
        if (clearance.status === "pending") setStarterWaterPending(clearance.record);
        setSaveError(STARTER_WATER_RECOVERY_CLEAR_FAILED);
      }
      saveIdempotencyKeyRef.current = newQuickLogSaveKey();
      lastFailedSaveSigRef.current = null;

      const savedAt = new Date().toISOString();
      rememberLastTarget({ ...confirmedTarget, savedAt }, user.id);
      setSavedTarget({
        id: record.target.plantId,
        name: record.plantName,
        tentName: waterContextChanged ? null : record.tentName,
        growName: waterContextChanged ? null : record.growName,
        growId: confirmedTarget.growId,
        tentId: confirmedTarget.tentId,
        growEventId: result.growEventId ?? null,
        eventType: "watering",
        savedAt,
        // A separate grow-stage write was not proven by the ambiguous RPC.
        growStageUnconfirmed: record.stageWasUserTouched,
        waterContextChanged,
      });
      if (
        record.reviewedDraftId === prefill?.publicStarterDraftId &&
        record.reviewedDraftUpdatedAt === prefill?.publicStarterDraftUpdatedAt
      ) {
        setSavedDraftHandoffKey(draftHandoffKey);
      }
      if (
        matchesReviewedPublicStarterDraftRevision({
          storedDraft: readPublicQuickLogStarterDraft(),
          reviewedDraftId: record.reviewedDraftId,
          reviewedUpdatedAt: record.reviewedDraftUpdatedAt,
        })
      ) {
        clearPublicQuickLogStarterDraft();
      }
      onCreated?.();
      applyQuickLogV2Refresh(queryClient, {
        targetType: "plant",
        targetId: record.target.plantId,
        tentId: confirmedTarget.tentId,
      });
      queryClient.invalidateQueries({ queryKey: ["plant_recent_activity"] });
      queryClient.invalidateQueries({ queryKey: ["diary_entries"] });
      window.dispatchEvent(
        new CustomEvent("verdant:entry-created", { detail: { createdAt: savedAt } }),
      );
      if (!resolved) toast.message(STARTER_WATER_RECOVERY_CLEAR_FAILED, { duration: 12_000 });
      else if (waterContextChanged)
        toast.message(WATER_CONTEXT_CHANGED_MESSAGE, { duration: 12_000 });
      else if (record.stageWasUserTouched)
        toast.message(QUICK_LOG_GROW_STAGE_UNCONFIRMED_MESSAGE, { duration: 12_000 });
      else toast.success(`Saved watering for ${record.plantName}`);
      setTimeout(() => viewPlantBtnRef.current?.focus(), 0);
    } catch {
      setSaveError(STARTER_WATER_RECOVERY_PENDING);
    } finally {
      setBusy(false);
      setInFlightSaveContext(null);
      saveInFlightRef.current = false;
    }
  }

  const snapshotUsable = stripView.status === "usable" || windowAttachable;
  // Attach eligibility is the 60-minute window, not the Live label.
  const snapshotAttachable = windowAttachable || legacyAttachable;
  const attachDisabled = saveLocked || !resolvedTarget?.tentId || !snapshotAttachable;
  const showMismatch = !!(
    prefill?.plantId &&
    selectedPlant &&
    selectedPlant.id !== prefill.plantId
  );
  const showStaleHelper = !!(
    selectedPlant &&
    !snapshotUsable &&
    stripView.status !== "no_data" &&
    !tentSetupRequired
  );
  const showWateringErr = !!wateringError;
  const targetQueryPending = inFlightSaveContext === null && namedPrefillQueryPending;
  const targetQueryError = inFlightSaveContext === null && namedPrefillQueryError;
  const targetSelectionLocked = saveLocked || targetQueryPending || targetQueryError;
  const displayedPlantId = inFlightSaveContext?.target.plantId ?? editorPlantId;
  const displayedGrowId = inFlightSaveContext?.target.growId ?? activeGrowId ?? "";
  const displayedEventType = inFlightSaveContext?.eventType ?? eventType;
  const displayedStage = inFlightSaveContext?.stage ?? stage;
  const targetPlantName =
    inFlightSaveContext?.plantName ??
    (resolvedTarget ? (resolvedTargetPlant?.name ?? "Assigned plant") : "Choose a plant");
  const targetTentName =
    inFlightSaveContext?.tentName ??
    (resolvedTarget
      ? (resolvedTargetTent?.name ?? "No tent assigned")
      : "Plant required before save");
  const targetGrowName =
    inFlightSaveContext?.growName ??
    (resolvedTarget ? (resolvedTargetGrow?.name ?? "Assigned grow") : "No setup selected");
  const mainFormRequiresTent = legacyQuickLogEventRequiresTent(displayedEventType) || snapshot;
  const mainFormTarget =
    inFlightSaveContext === null && mainFormRequiresTent ? strictEditorTarget : editorTarget;
  const mainFormResolvedTarget =
    mainFormTarget.status === "ready"
      ? mainFormTarget.target
      : (inFlightSaveContext?.target ?? null);
  const allActivitiesTentRequiredBlockReason =
    strictEditorTarget.status === "blocked"
      ? QUICK_LOG_TARGET_BLOCKED_COPY[strictEditorTarget.reason]
      : null;
  const editorTargetBlocked =
    inFlightSaveContext === null &&
    !targetQueryPending &&
    !targetQueryError &&
    mainFormTarget.status === "blocked";
  const showTargetError = editorTargetBlocked && (prefillHoldActive || selectedPlant !== null);
  const plantSelectErrorId = targetQueryPending
    ? "quick-log-target-loading"
    : targetQueryError
      ? "quick-log-target-query-error"
      : editorTargetBlocked
        ? showTargetError
          ? "quick-log-target-error"
          : "quick-log-plant-error"
        : undefined;
  const targetQueryErrorSubject =
    plantsQuery.isError && tentsQuery.isError
      ? "plant and tent details"
      : plantsQuery.isError
        ? "plant details"
        : "tent details";
  const selectedResponseStatus = readResponseCheckStatus(note);
  const emptyDraftNoteWasSaved =
    draftHandoffKey !== null && savedDraftHandoffKey === draftHandoffKey;

  const historyDiscardAllowed = canDiscardQuickLogHistoryDraft({
    historyCheckRequired,
    inFlight: busy || childSaveBusy || saveInFlightRef.current,
    currentOwnerId: user?.id,
    draftOwnerId: historyDraftOwnerRef.current,
  });
  async function handleDiscardHistoryDraft() {
    if (!historyDiscardAllowed || saveInFlightRef.current) return;
    const waterRecord = historyWaterRecordRef.current;
    if (waterRecord) {
      // The grower reviewed Timeline and chose to release the unresolved
      // Watering claim. If tab storage refuses, the lock stays in place.
      const clearance = await reconcilePendingStarterWaterClear(waterRecord);
      if (clearance.status !== "cleared" && clearance.status !== "already_cleared") {
        setStarterWaterStorageBlocked(clearance.status === "blocked");
        if (clearance.status === "pending") setStarterWaterPending(clearance.record);
        setSaveError(QUICK_LOG_HISTORY_DISCARD_FAILED);
        return;
      }
      historyWaterRecordRef.current = null;
      setStarterWaterPending(null);
      setStarterWaterStorageBlocked(false);
      lastFailedSaveSigRef.current = null;
    }
    historyCheckRequiredRef.current = false;
    historyDraftOwnerRef.current = null;
    setHistoryCheckRequired(false);
    setHistoryReviewNavigation(null);
    reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          const blocked = shouldBlockQuickLogClose({
            saving: saveLocked,
            inFlight: saveInFlightRef.current,
          });
          if (blocked) {
            toast.message(
              historyCheckRequired
                ? QUICK_LOG_HISTORY_REVIEW_CLOSE_COPY
                : QUICK_LOG_CLOSE_BLOCKED_HINT,
            );
            return;
          }
          onOpenChange(false);
          reset();
          return;
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="glass max-w-md max-h-[90vh] overflow-y-auto">
        {diaryEntries.source}
        <DialogHeader>
          <DialogTitle className="font-display flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Quick Log
          </DialogTitle>
          <DialogDescription
            data-testid="quick-log-subtitle"
            className="text-[12px] text-muted-foreground leading-snug"
          >
            One target. One truth label. One save.
          </DialogDescription>
        </DialogHeader>

        {/* Field Edition first paint — presentation order only. Visit modes
            must own the grower Quick Log surface ahead of the legacy
            "All activity types" menu; save payloads and idempotency are
            unchanged. Fast Check remains the default visitMode. */}
        <GuidedGrowWalkPanel
          visitMode={visitMode}
          onVisitModeChange={setVisitMode}
          targetOk={!!resolvedTarget}
          tentId={resolvedTarget?.tentId ?? null}
          targetType={resolvedTarget ? "plant" : null}
          stage={
            (resolvedTargetPlant as { stage?: string | null } | null)?.stage ??
            (stage.trim().length > 0 ? stage : null)
          }
          testIdPrefix="ql"
          onApplyCloseoutToNote={(composed) => {
            setNote((previous) => {
              const existing = previous.trimEnd();
              if (!existing) return composed;
              return `${existing}\n\n${composed}`;
            });
          }}
        />

        {/* Shared v1a activity surface — consumes canonical
            QUICK_LOG_ACTIVITY_DEFINITIONS. Additive to the existing
            note/photo/watering flow below; every save routes through
            useQuickLogActivitySave and dispatches
            verdant:entry-created only on confirmed success. Kept reachable
            below Field Edition; must not own first paint. */}
        <QuickLogAllActivitiesSection
          growId={
            resolvedTarget?.growId ?? (namedGrowArchived ? prefillGrowId : (activeGrow?.id ?? null))
          }
          tentId={
            resolvedTarget?.tentId ??
            (namedGrowArchived && prefillTarget.status === "ready"
              ? prefillTarget.target.tentId
              : null)
          }
          plantId={resolvedTarget?.plantId ?? (namedGrowArchived ? prefillPlantId : null)}
          tentRequiredBlockReason={allActivitiesTentRequiredBlockReason}
          externalPersistenceBlockReason={
            targetQueryPending
              ? QUICK_LOG_TARGET_BLOCKED_COPY.prefill_target_pending
              : targetQueryError
                ? `We couldn't load the ${targetQueryErrorSubject} needed to confirm this Quick Log target.`
                : editorTarget.status === "blocked" && editorTarget.reason !== "grow_archived"
                  ? QUICK_LOG_TARGET_BLOCKED_COPY[editorTarget.reason]
                  : null
          }
          nonNoteArchivedGrowBlockReason={
            namedGrowArchived ? ARCHIVED_GROW_QUICK_LOG_BLOCKED_COPY : null
          }
          plantStage={(resolvedTargetPlant as { stage?: unknown } | null)?.stage ?? null}
          heading="All activity types"
          testIdPrefix="quick-log-dialog-all-activities"
          requestedActivityId={prefill?.activityId ?? null}
          requestedNote={prefill?.activityId ? (prefill.note ?? null) : null}
          reviewedStarterHandoffKey={reviewedStarterHandoffKey}
          onSaveSuccess={handleAllActivitiesSaveSuccess}
          onSaveStart={beginAllActivitiesSave}
          onSaveEnd={endAllActivitiesSave}
          onRecoveryLockChange={handleActivityRecoveryLockChange}
          onPendingPhotoChange={handleSectionPhotoPendingChange}
          saveBlocked={saveLocked || recoveryLocked}
          isSaveBlocked={isSaveInFlight}
          onBeforeStructuredWaterOpen={() => {
            // This tab's starter form may claim Water after the dialog mounts.
            // Read recovery at the handoff boundary, not only in the
            // mount-time effect that supplies the presenter's current state.
            const current = readPendingStarterWater(user?.id);
            if (
              current.status !== "empty" ||
              (starterWaterStorageBlocked && !canPersistStarterWaterRecovery(user?.id))
            ) {
              const reason =
                current.status === "pending"
                  ? STARTER_WATER_RECOVERY_PENDING
                  : STARTER_WATER_RECOVERY_UNAVAILABLE;
              setStarterWaterPending(current.status === "pending" ? current.record : null);
              setStarterWaterStorageBlocked(
                current.status === "blocked" || starterWaterStorageBlocked,
              );
              setSaveError(reason);
              return reason;
            }
            setStarterWaterPending(null);
            setStarterWaterStorageBlocked(false);
            onOpenChange(false);
            reset();
            return undefined;
          }}
        />

        <form onSubmit={submit} className="grid gap-4">
          {sameTargetRecoveryLocked && (
            <p
              role="status"
              data-testid="quick-log-activity-recovery-lock"
              className="text-sm text-muted-foreground"
            >
              An earlier activity save for this target is unresolved. Retry it in All activity types
              before saving another log.
            </p>
          )}
          <fieldset
            data-testid="quick-log-main-draft-fields"
            disabled={saveLocked || recoveryLocked}
            aria-disabled={saveLocked || recoveryLocked}
            className="contents"
          >
            {(() => {
              const draftPreview = buildQuickLogDraftPreview({ prefill });
              if (!draftPreview.show) return null;
              return (
                <div
                  data-testid="quick-log-draft-preview"
                  data-source={prefill?.source ?? "unknown"}
                  data-has-note={String(Boolean(draftPreview.noteSummary))}
                  className="rounded-lg border border-primary/30 bg-primary/[0.04] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p
                      data-testid="quick-log-draft-preview-headline"
                      className="text-[11px] uppercase tracking-wide text-primary/80"
                    >
                      {draftPreview.headline ?? "Draft handoff"}
                    </p>
                    {draftPreview.sourceLabel ? (
                      <span
                        data-testid="quick-log-draft-preview-source"
                        className="text-[10px] uppercase tracking-wide text-amber-200/80 rounded-sm border border-amber-200/30 px-1.5 py-0.5"
                      >
                        {draftPreview.sourceLabel}
                      </span>
                    ) : null}
                  </div>
                  {draftPreview.goalLabel ? (
                    <p
                      data-testid="quick-log-draft-preview-goal"
                      className="text-[12px] text-foreground/90 leading-snug"
                    >
                      {draftPreview.goalLabel}
                    </p>
                  ) : null}
                  {draftPreview.noteSummary ? (
                    <p
                      data-testid="quick-log-draft-preview-note"
                      className="text-[12px] text-foreground/90 leading-snug"
                    >
                      {draftPreview.noteSummary}
                    </p>
                  ) : null}
                  {draftPreview.emptyNoteHint && !emptyDraftNoteWasSaved ? (
                    <p
                      data-testid="quick-log-draft-preview-empty-note"
                      className="text-[11px] text-muted-foreground italic"
                    >
                      {draftPreview.emptyNoteHint}
                    </p>
                  ) : null}
                  {draftPreview.snapshotLabel ? (
                    <p
                      data-testid="quick-log-draft-preview-snapshot"
                      className="text-[11px] text-muted-foreground italic"
                    >
                      {draftPreview.snapshotLabel}
                    </p>
                  ) : null}
                  {draftPreview.photoLabel ? (
                    <p
                      data-testid="quick-log-draft-preview-photo"
                      className="text-[11px] text-muted-foreground italic"
                    >
                      {draftPreview.photoLabel}
                    </p>
                  ) : null}
                </div>
              );
            })()}
            {(() => {
              const hv = buildHarvestInspectionPreviewViewModel(prefill ?? null);
              if (!hv.show) return null;
              return (
                <div
                  data-testid="quick-log-harvest-inspection-preview"
                  data-preset={hv.preset ?? ""}
                  className="rounded-lg border border-amber-400/30 bg-amber-400/[0.04] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p
                      className="text-[11px] uppercase tracking-wide text-amber-200/90"
                      data-testid="quick-log-harvest-inspection-preview-label"
                    >
                      Harvest Watch · {hv.presetLabel}
                    </p>
                    <span
                      className="text-[10px] uppercase tracking-wide text-muted-foreground rounded-sm border border-border/60 px-1.5 py-0.5"
                      data-testid="quick-log-harvest-inspection-preview-event-type"
                    >
                      {hv.eventTypeLabel}
                    </span>
                  </div>
                  <p
                    className="text-[11px] text-amber-200/80"
                    data-testid="quick-log-harvest-inspection-preview-caution"
                  >
                    {hv.caution}
                  </p>
                  <p
                    className="text-[11px] text-muted-foreground"
                    data-testid="quick-log-harvest-inspection-preview-review"
                  >
                    {hv.reviewCopy}
                  </p>
                  {hv.note ? (
                    <pre
                      data-testid="quick-log-harvest-inspection-preview-note"
                      className="text-[12px] text-foreground/90 leading-snug whitespace-pre-wrap font-sans"
                    >
                      {hv.note}
                    </pre>
                  ) : null}
                  <p
                    className="text-[11px] text-muted-foreground italic"
                    data-testid="quick-log-harvest-inspection-preview-grower"
                  >
                    Grower reviews before saving.
                  </p>
                  {hv.showPhotoComparison ? (
                    <div
                      data-testid="quick-log-harvest-photo-comparison"
                      className="grid gap-2 sm:grid-cols-2 pt-1"
                    >
                      <div className="grid gap-1">
                        <Label
                          htmlFor="ql-harvest-angle"
                          className="text-[11px] text-muted-foreground"
                        >
                          Angle (optional)
                        </Label>
                        <Select
                          value={harvestPhotoAngle}
                          onValueChange={(v) => {
                            if (isMainDraftMutationLocked()) return;
                            setHarvestPhotoAngle(v as HarvestPhotoAngle);
                          }}
                        >
                          <SelectTrigger
                            id="ql-harvest-angle"
                            data-testid="quick-log-harvest-photo-angle"
                            className="h-8 text-xs"
                          >
                            <SelectValue placeholder="Select angle" />
                          </SelectTrigger>
                          <SelectContent>
                            {HARVEST_PHOTO_COMPARISON_ANGLES.map((opt) => (
                              <SelectItem
                                key={opt.value}
                                value={opt.value}
                                data-testid={`quick-log-harvest-photo-angle-${opt.value}`}
                              >
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-1">
                        <Label
                          htmlFor="ql-harvest-lighting"
                          className="text-[11px] text-muted-foreground"
                        >
                          Lighting (optional)
                        </Label>
                        <Select
                          value={harvestPhotoLighting}
                          onValueChange={(v) => {
                            if (isMainDraftMutationLocked()) return;
                            setHarvestPhotoLighting(v as HarvestPhotoLighting);
                          }}
                        >
                          <SelectTrigger
                            id="ql-harvest-lighting"
                            data-testid="quick-log-harvest-photo-lighting"
                            className="h-8 text-xs"
                          >
                            <SelectValue placeholder="Select lighting" />
                          </SelectTrigger>
                          <SelectContent>
                            {HARVEST_PHOTO_COMPARISON_LIGHTINGS.map((opt) => (
                              <SelectItem
                                key={opt.value}
                                value={opt.value}
                                data-testid={`quick-log-harvest-photo-lighting-${opt.value}`}
                              >
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })()}
            {(showMismatch || showStaleHelper || showWateringErr) && (
              <div
                data-testid="quick-log-review-issues"
                role="group"
                aria-label="Review Quick Log issues"
                className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5 space-y-1"
              >
                <p className="text-[11px] uppercase tracking-wide text-amber-200/80">
                  Review before saving
                </p>
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {showMismatch && (
                    <li>
                      <button
                        type="button"
                        data-testid="quick-log-review-jump-mismatch"
                        onClick={focusPlant}
                        className="text-[12px] underline text-amber-200 rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Check target
                      </button>
                    </li>
                  )}
                  {showStaleHelper && (
                    <li>
                      <button
                        type="button"
                        data-testid="quick-log-review-jump-snapshot"
                        onClick={focusAttach}
                        className="text-[12px] underline text-amber-200 rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Check sensor truth
                      </button>
                    </li>
                  )}
                  {showWateringErr && (
                    <li>
                      <button
                        type="button"
                        data-testid="quick-log-review-jump-watering"
                        onClick={focusWatering}
                        className="text-[12px] underline text-amber-200 rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Add Watering (ml)
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            )}

            <section
              data-testid="quick-log-target-card"
              data-target-plant-id={resolvedTarget?.plantId}
              data-target-tent-id={resolvedTarget?.tentId}
              data-target-grow-id={resolvedTarget?.growId}
              aria-label="Quick Log target"
              className="rounded-xl border border-primary/40 bg-primary/5 p-3 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Logging to
                  </p>
                  <p
                    data-testid="quick-log-target-plant"
                    className="text-base font-semibold text-foreground"
                  >
                    {targetPlantName}
                  </p>
                  <p
                    data-testid="quick-log-target-tent"
                    className="text-[12px] text-muted-foreground"
                  >
                    {targetTentName}
                  </p>
                  <p
                    data-testid="quick-log-target-grow"
                    className="text-[12px] text-muted-foreground"
                  >
                    {targetGrowName}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={focusPlant}
                  disabled={targetSelectionLocked}
                >
                  Change
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Plant</Label>
                  <Select
                    value={displayedPlantId || "__none"}
                    disabled={targetSelectionLocked}
                    onValueChange={(v) => {
                      if (targetSelectionLocked || isMainDraftMutationLocked()) return;
                      setDismissedBlockedPrefillKey(prefillRequestKey);
                      setPlantId(v === "__none" ? "" : v);
                      setSaveError(null);
                    }}
                  >
                    <SelectTrigger
                      ref={plantSelectTriggerRef}
                      data-testid="quick-log-plant-select"
                      aria-invalid={editorTargetBlocked}
                      aria-describedby={plantSelectErrorId}
                    >
                      <SelectValue placeholder="Choose a plant" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Choose a plant…</SelectItem>
                      {plantSelectOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          <span data-testid="quick-log-plant-option-name">{p.name}</span>
                          {p.strain ? ` · ${p.strain}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Current Setup</Label>
                  <Select
                    value={displayedGrowId}
                    disabled={targetSelectionLocked}
                    onValueChange={(v) => {
                      if (targetSelectionLocked || isMainDraftMutationLocked()) return;
                      setDismissedBlockedPrefillKey(prefillRequestKey);
                      setActiveGrowId(v);
                      setSaveError(null);
                    }}
                  >
                    <SelectTrigger data-testid="quick-log-grow-select">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {grows.map((g) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {targetQueryPending ? (
                <p
                  id="quick-log-target-loading"
                  role="status"
                  className="text-[11px] text-muted-foreground"
                  data-testid="quick-log-target-loading"
                >
                  {QUICK_LOG_TARGET_BLOCKED_COPY.prefill_target_pending}
                </p>
              ) : targetQueryError ? (
                <div className="flex items-center justify-between gap-3">
                  <p
                    id="quick-log-target-query-error"
                    role="alert"
                    className="text-[11px] text-destructive"
                    data-testid="quick-log-target-query-error"
                  >
                    We couldn't load the {targetQueryErrorSubject} needed to confirm this Quick Log
                    target.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="quick-log-target-retry"
                    onClick={() => {
                      if (plantsQuery.isError) void plantsQuery.refetch();
                      if (tentsQuery.isError) void tentsQuery.refetch();
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ) : showTargetError && mainFormTarget.status === "blocked" ? (
                <p
                  id="quick-log-target-error"
                  role="alert"
                  className="text-[11px] text-destructive"
                  data-testid="quick-log-target-error"
                >
                  {QUICK_LOG_TARGET_BLOCKED_COPY[mainFormTarget.reason]}
                </p>
              ) : !selectedPlant ? (
                <p
                  id="quick-log-plant-error"
                  role="alert"
                  className="text-[11px] text-destructive"
                  data-testid="quick-log-plant-error"
                >
                  Choose a plant before saving this entry.
                </p>
              ) : (
                <p
                  className="text-[11px] text-muted-foreground"
                  data-testid="quick-log-plant-helper"
                >
                  {quickLogPlantHelperText(activeGrow?.name ?? null, !!activeGrowId)}
                </p>
              )}
            </section>

            {showRecentTargetSuggestion && recentTargetSuggestion && (
              <div
                data-testid="quick-log-recent-target-suggestion"
                className="rounded-lg border border-border/60 bg-secondary/20 p-2.5 text-[12px] flex flex-wrap items-center gap-2"
              >
                <span className="text-muted-foreground">
                  Continue with {recentTargetSuggestion.plantName}?
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  data-testid="quick-log-recent-target-accept"
                  onClick={() => {
                    // Exactly the same explicit selection the Select performs.
                    if (targetSelectionLocked || isMainDraftMutationLocked()) return;
                    // Freshness is revalidated AT ACCEPTANCE, not at open. The
                    // dialog can sit open across the 14-day boundary (or the
                    // plant can stop being visible), and a value captured when
                    // it opened would let an expired target through on a click
                    // made minutes or hours later. Re-run the same pure rule
                    // against the current clock; if it no longer holds, retire
                    // the offer instead of applying it.
                    const latestRecord = loadRecentTargetRecord(user?.id ?? null);
                    const current = resolveRecentTargetSuggestion({
                      record: latestRecord,
                      now: Date.now(),
                      visiblePlants: plants,
                      visibleGrows: grows,
                      visibleTents: activeTents,
                      requiredGrowId: prefill?.growId,
                      requiredTentId: prefill?.tentId,
                    });
                    if (!current) {
                      setRecentTargetSnapshot({
                        storageKey: recentTargetStorageKey,
                        record: latestRecord,
                      });
                      setRecentSuggestionDismissed(true);
                      return;
                    }
                    // The click belongs to the plant named on the rendered
                    // button. If another tab replaced A with B before its
                    // storage event arrived, redraw B and require a new click;
                    // never reinterpret consent for A as consent for B.
                    if (current.plantId !== recentTargetSuggestion.plantId) {
                      setRecentTargetSnapshot({
                        storageKey: recentTargetStorageKey,
                        record: latestRecord,
                      });
                      return;
                    }
                    if (current.growId && current.growId !== activeGrowId) {
                      setActiveGrowId(current.growId);
                    }
                    setPlantId(current.plantId);
                    setSaveError(null);
                    setRecentSuggestionDismissed(true);
                  }}
                >
                  Continue
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  data-testid="quick-log-recent-target-dismiss"
                  onClick={() => setRecentSuggestionDismissed(true)}
                >
                  Choose another
                </Button>
              </div>
            )}

            {prefill?.plantId && selectedPlant && selectedPlant.id !== prefill.plantId && (
              <div
                data-testid="quick-log-plant-mismatch-banner"
                role="status"
                aria-live="polite"
                tabIndex={-1}
                className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-2.5 text-[12px] text-amber-200 flex items-start gap-2"
              >
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  Logging to <strong className="font-semibold">{selectedPlant.name}</strong>
                  {prefill.plantName ? (
                    <>
                      , not <strong className="font-semibold">{prefill.plantName}</strong>
                    </>
                  ) : (
                    ", not the plant currently open"
                  )}
                  .
                </span>
              </div>
            )}

            <section
              data-testid="quick-log-truth-section"
              className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2"
              aria-label="Quick Log sensor truth"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                  <Gauge className="h-4 w-4 text-primary" aria-hidden="true" />
                  Sensor truth
                </span>
                <span
                  data-testid="quick-log-truth-pill"
                  data-status={stripView.status}
                  className="rounded px-1.5 py-0.5 bg-muted/60 text-[10px] uppercase tracking-wide text-muted-foreground"
                >
                  {stripView.status === "usable"
                    ? "Usable"
                    : stripView.status === "stale"
                      ? "Stale"
                      : stripView.status === "invalid"
                        ? "Invalid"
                        : "No data"}
                </span>
              </div>
              <p
                data-testid="quick-log-truth-copy"
                className="text-[12px] text-muted-foreground leading-snug"
              >
                {stripView.status === "usable"
                  ? snapshotAttachable
                    ? snapshot
                      ? "Sensor context is usable and will attach to this log."
                      : "Sensor context is usable but not attached."
                    : "Sensor context is present but not attachable. This will save as a manual log only."
                  : stripView.status === "no_data"
                    ? "No usable sensor context. This will save as a manual log only."
                    : windowAttachable
                      ? QUICK_LOG_IN_WINDOW_ATTACH_COPY
                      : outOfWindowFamily
                        ? QUICK_LOG_NO_RECENT_READING_COPY
                        : "Sensor context is not usable enough to attach. This will save as a manual log only."}
              </p>

              <div
                data-testid="quick-log-snapshot-manual-truth"
                className="rounded-lg border border-border/50 bg-background/40 p-2 text-[11px] leading-snug space-y-0.5"
              >
                <p className="font-medium text-foreground">{MANUAL_SENSOR_TRUTH_TITLE}</p>
                <ul className="text-muted-foreground space-y-0.5">
                  {MANUAL_SENSOR_TRUTH_LINES.map((line) => (
                    <li key={line} data-testid="quick-log-snapshot-manual-truth-line">
                      {line}
                    </li>
                  ))}
                  {(!snapshot || !snapshotUsable || !snapshotAttachable) && (
                    <li
                      data-testid="quick-log-snapshot-manual-truth-missing"
                      className="text-muted-foreground"
                    >
                      {MANUAL_SENSOR_TRUTH_MISSING_READINGS_LINE}
                    </li>
                  )}
                </ul>
              </div>

              {tentSetupRequired ? (
                <p
                  data-testid="quick-log-snapshot-tent-required"
                  className="rounded-lg border border-border/60 bg-secondary/30 p-3 text-[12px] text-muted-foreground"
                >
                  Sensor snapshots need a tent first.{" "}
                  <a href="/tents" className="underline text-primary">
                    Create your first tent
                  </a>{" "}
                  to attach environment context to logs.
                </p>
              ) : (
                <>
                  <label
                    ref={attachWrapperRef}
                    tabIndex={-1}
                    data-testid="quick-log-snapshot-attach-section"
                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${attachDisabled ? "border-border/40 opacity-60" : "border-border/60"}`}
                  >
                    <span className="text-sm">Attach sensor snapshot</span>
                    <Switch
                      data-testid="quick-log-snapshot-toggle"
                      data-snapshot-status={stripView.status}
                      data-snapshot-attachable={snapshotAttachable ? "true" : "false"}
                      checked={snapshot && !!selectedPlant && snapshotUsable && snapshotAttachable}
                      onCheckedChange={(v) => {
                        if (isMainDraftMutationLocked()) return;
                        // Refuse to arm local snapshot state for a
                        // non-attachable row (GDP #1170 residual): `disabled`
                        // is presentation, not a fence — a forced/programmatic
                        // onCheckedChange(true) must not set `snapshot` when
                        // the trust verdict forbids attach. The refused gesture
                        // also never counts as a grower touch. Turning OFF
                        // stays allowed. The save gate's own attachable AND
                        // stays regardless.
                        if (v && !snapshotAttachable) return;
                        snapshotUserTouchedRef.current = true;
                        setSnapshot(v);
                      }}
                      disabled={attachDisabled}
                      aria-label="Attach sensor snapshot to this log"
                      aria-describedby="quick-log-snapshot-session-helper"
                    />
                  </label>
                  <p
                    id="quick-log-snapshot-session-helper"
                    data-testid="quick-log-snapshot-session-helper"
                    className="text-[11px] text-muted-foreground"
                  >
                    {selectedPlant && snapshotUsable && !snapshotAttachable ? (
                      <span data-testid="quick-log-snapshot-non-attachable-helper">
                        This snapshot is view-only and won't be included in this log.
                      </span>
                    ) : selectedPlant && windowAttachable && stripView.status !== "usable" ? (
                      <span data-testid="quick-log-snapshot-window-attach-copy">
                        {QUICK_LOG_IN_WINDOW_ATTACH_COPY}
                      </span>
                    ) : selectedPlant && !snapshotUsable && stripView.status !== "no_data" ? (
                      <span data-testid="quick-log-snapshot-stale-helper">
                        {buildStaleSnapshotHelperCopy(stripView.capturedAt)}
                        {outOfWindowFamily ? ` ${QUICK_LOG_NO_RECENT_READING_COPY}` : ""}
                      </span>
                    ) : (
                      "Applies to this log only. Closing Quick Log resets this choice."
                    )}
                  </p>
                </>
              )}
            </section>

            {!tentSetupRequired && (
              <QuickLogSensorSnapshotStrip
                growId={resolvedTarget?.growId ?? null}
                tentId={resolvedTarget?.tentId ?? null}
                attached={snapshot && !!resolvedTarget && snapshotAttachable}
                showAttachWindowCopy
                attachLogTime={attachClock}
              />
            )}

            <section className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <EventTypeSelector
                  id="quick-log-event-type"
                  value={displayedEventType}
                  onValueChange={handleEventTypeChange}
                  disabled={saveLocked}
                  allowLegacyWatering={verifiedPublicStarterWatering}
                />
                <div>
                  <Label className="text-xs">Stage</Label>
                  <Select
                    value={displayedStage}
                    disabled={saveLocked}
                    onValueChange={(v) => {
                      if (isMainDraftMutationLocked()) return;
                      stageUserTouchedRef.current = true;
                      setStage(v);
                    }}
                  >
                    <SelectTrigger data-testid="quick-log-stage-select">
                      <SelectValue placeholder="Select stage" />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <h3
                data-testid="quick-log-section-observation"
                className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                What happened?
              </h3>
              <div
                data-testid="quick-log-prompt-chips"
                role="group"
                aria-label="Quick observation prompts"
                className="flex flex-wrap gap-1.5"
              >
                {QUICK_OBSERVATION_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    data-testid={`quick-log-chip-${chip.label.toLowerCase().replace(/\s+/g, "-")}`}
                    aria-label={`Insert observation: ${chip.label}`}
                    onClick={() => {
                      if (isMainDraftMutationLocked()) return;
                      setNote((previous) => appendQuickLogObservation(previous, chip.text));
                      setSaveError(null);
                    }}
                    className="rounded-full border border-border/60 bg-secondary/30 px-2.5 py-1 text-[11px] text-foreground hover:bg-secondary/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <div>
                  <p className="text-xs font-medium text-foreground">How did the plant respond?</p>
                  <p className="text-[11px] text-muted-foreground">
                    Use this after a previous change has had time to show up.
                  </p>
                </div>
                <div
                  data-testid="quick-log-response-chips"
                  role="group"
                  aria-label="Plant response check"
                  className="flex flex-wrap gap-1.5"
                >
                  {RESPONSE_CHECK_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      data-testid={`quick-log-chip-${status.toLowerCase()}`}
                      aria-label={`Response check: ${status}`}
                      aria-pressed={selectedResponseStatus === status}
                      onClick={() => handleResponseCheck(status)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                        selectedResponseStatus === status
                          ? "border-primary/70 bg-primary/10 text-primary"
                          : "border-border/60 bg-secondary/30 text-foreground hover:bg-secondary/60"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Better, Same, or Worse records the plant response—not the grow action.
                </p>
              </div>
              <Label htmlFor="quicklog-note-textarea">Short note</Label>
              <Textarea
                id="quicklog-note-textarea"
                ref={noteRef}
                data-testid="quicklog-note"
                value={note}
                onChange={(e) => {
                  if (restoreLockedDraftValue(e.currentTarget, note)) return;
                  setNote(e.target.value);
                  setSaveError(null);
                }}
                onInput={(e) => {
                  if (restoreLockedDraftValue(e.currentTarget, note)) return;
                  // Native input events (paste, dictation, programmatic
                  // dispatchEvent) may bypass React's synthetic onChange in
                  // some environments. Mirror the DOM value into state so
                  // preview validation and save always see what the grower
                  // visibly typed.
                  const v = (e.currentTarget as HTMLTextAreaElement).value;
                  setNote((prev) => (prev === v ? prev : v));
                }}
                onCompositionEnd={(e) => {
                  if (restoreLockedDraftValue(e.currentTarget, note)) return;
                  // IME / dictation finalization: commit the final composed
                  // value into React state so validation clears immediately.
                  const v = (e.currentTarget as HTMLTextAreaElement).value;
                  setNote((prev) => (prev === v ? prev : v));
                }}
                onBlur={(e) => {
                  if (restoreLockedDraftValue(e.currentTarget, note)) return;
                  // Last-chance sync before the grower taps Save.
                  const v = e.currentTarget.value;
                  setNote((prev) => (prev === v ? prev : v));
                }}
                placeholder="Watered, looking healthy, slight yellowing on a fan leaf…"
                rows={3}
                aria-label="Quick log observation note"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="sentences"
                spellCheck={true}
              />
            </section>

            {selectedPhenoHuntId && eventType === "observation" && (
              <PhenoEvidenceQuickLogPanel
                status={
                  phenoEvidenceContext.status === "ready"
                    ? "ready"
                    : phenoEvidenceContext.status === "error"
                      ? "error"
                      : "loading"
                }
                context={phenoEvidenceContext.context}
                candidateLabel={
                  typeof (selectedPlant as { candidate_label?: unknown } | null)
                    ?.candidate_label === "string"
                    ? (selectedPlant as { candidate_label: string }).candidate_label || null
                    : null
                }
                selectedGoal={selectedPhenoEvidenceGoal}
                onSelectedGoalChange={(goal) => {
                  if (isMainDraftMutationLocked()) return;
                  setSelectedPhenoEvidenceGoal(goal);
                }}
              />
            )}

            {(() => {
              const visibility = evaluateEarlyStageVisibility({
                stage,
                plantCreatedAt:
                  (selectedPlant as { created_at?: string | null } | null)?.created_at ?? null,
              });
              if (visibility === "hidden" && !earlyManuallyOpen) return null;
              const isCollapsed = visibility === "suggested" && !earlyManuallyOpen;
              return (
                <section
                  data-testid="quick-log-early-stage-section"
                  data-visibility={visibility}
                  aria-label="Early-stage milestone (germination/seedling)"
                  className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Early stage · germination / seedling
                    </h3>
                    {visibility !== "visible" && (
                      <button
                        type="button"
                        data-testid="quick-log-early-stage-toggle"
                        onClick={() => {
                          if (isMainDraftMutationLocked()) return;
                          setEarlyManuallyOpen((v) => !v);
                        }}
                        className="text-[11px] underline text-muted-foreground"
                      >
                        {isCollapsed ? "Open" : "Hide"}
                      </button>
                    )}
                  </div>
                  {!isCollapsed && (
                    <>
                      <div
                        data-testid="quick-log-early-stage-milestone-chips"
                        role="radiogroup"
                        aria-label="Early-stage milestone"
                        className="flex flex-wrap gap-1.5"
                      >
                        {EARLY_STAGE_MILESTONES.map((m) => {
                          const selected = earlyMilestone === m.value;
                          return (
                            <button
                              key={m.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              data-testid={`quick-log-early-stage-milestone-${m.value}`}
                              onClick={() => {
                                if (isMainDraftMutationLocked()) return;
                                setEarlyMilestone(selected ? null : m.value);
                              }}
                              className={`rounded-full border px-2.5 py-1 text-[11px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                                selected
                                  ? "border-primary bg-primary/15 text-foreground"
                                  : "border-border/60 bg-secondary/30 text-foreground hover:bg-secondary/60"
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                      <div
                        data-testid="quick-log-early-stage-vigor-chips"
                        role="radiogroup"
                        aria-label="Plant vigor"
                        className="flex flex-wrap gap-1.5"
                      >
                        {EARLY_STAGE_VIGOR_OPTIONS.map((v) => {
                          const selected = earlyVigor === v.value;
                          return (
                            <button
                              key={v.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              data-testid={`quick-log-early-stage-vigor-${v.value}`}
                              onClick={() => {
                                if (isMainDraftMutationLocked()) return;
                                setEarlyVigor(selected ? null : v.value);
                              }}
                              className={`rounded-full border px-2.5 py-1 text-[11px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                                selected
                                  ? "border-primary bg-primary/15 text-foreground"
                                  : "border-border/60 bg-secondary/30 text-foreground hover:bg-secondary/60"
                              }`}
                            >
                              Vigor: {v.label}
                            </button>
                          );
                        })}
                      </div>
                      <div>
                        <Label htmlFor="quick-log-early-stage-notes" className="text-xs">
                          {EARLY_STAGE_NOTE_PLACEHOLDER}
                        </Label>
                        <Input
                          id="quick-log-early-stage-notes"
                          data-testid="quick-log-early-stage-notes"
                          value={earlyNotes}
                          onChange={(e) => {
                            if (restoreLockedDraftValue(e.currentTarget, earlyNotes)) return;
                            setEarlyNotes(e.target.value);
                            setSaveError(null);
                          }}
                          placeholder="Optional — short observation"
                          autoComplete="off"
                        />
                      </div>
                      <p
                        data-testid="quick-log-early-stage-photo-hint"
                        className="text-[11px] text-muted-foreground"
                      >
                        {EARLY_STAGE_PHOTO_HINT}
                      </p>
                    </>
                  )}
                </section>
              );
            })()}

            {eventType === "environment" &&
              (() => {
                const hasMeasurement = hasAnyEnvironmentCheckMeasurement({
                  roomTempF: envRoomTempF,
                  roomTempUnit: effectiveEnvRoomTempUnit,
                  humidityPct: envHumidityPct,
                  vpdKpa: envVpdKpa,
                  waterTempValue: envWaterTempValue,
                  waterTempUnit: envWaterTempUnit,
                  ecMscm: envEcMscm,
                });
                const previewTempC = resolvePreviewWaterTempC({
                  waterTempValue: envWaterTempValue,
                  waterTempUnit: envWaterTempUnit,
                });
                const ecPreview = buildEcCompensationPreview({
                  ec: envEcMscm,
                  ecUnit: "mS/cm",
                  waterTempC: previewTempC,
                  sourceLabel: "manual",
                });
                const sensorContext = buildEnvironmentCheckSensorContext({
                  tentId: sensorTentId,
                  plantId: selectedPlant?.id ?? null,
                  sourceLabel: "manual",
                  hasMeasurements: hasMeasurement,
                });
                const ctxTone =
                  sensorContext.status === "valid"
                    ? "border-emerald-500/40 bg-emerald-500/10"
                    : sensorContext.status === "blocked"
                      ? "border-destructive/40 bg-destructive/10"
                      : sensorContext.status === "warning"
                        ? "border-amber-500/40 bg-amber-500/10"
                        : "border-border/60 bg-secondary/30";
                return (
                  <section
                    data-testid="quick-log-environment-check-section"
                    aria-label={ENVIRONMENT_CHECK_SECTION_TITLE}
                    className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2"
                  >
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {ENVIRONMENT_CHECK_SECTION_TITLE}
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs" htmlFor="quick-log-env-room-temp-f">
                          Room temperature ({effectiveEnvRoomTempUnit === "C" ? "°C" : "°F"})
                        </Label>
                        <Input
                          id="quick-log-env-room-temp-f"
                          data-testid="quick-log-env-room-temp-f"
                          inputMode="decimal"
                          value={envRoomTempF}
                          onChange={(e) => {
                            if (restoreLockedDraftValue(e.currentTarget, envRoomTempF)) return;
                            const nextValue = e.target.value;
                            // Pin the unit this draft is interpreted under at the
                            // FIRST keystroke from empty, so a live preference
                            // change later (cross-tab or same-tab) can never
                            // silently reinterpret digits the grower already
                            // typed. Un-pin when the field is cleared back to
                            // empty so a fresh draft reflects the live unit.
                            if (nextValue.trim().length > 0 && envRoomTempF.trim().length === 0) {
                              setPinnedEnvRoomTempUnit(envRoomTempUnit);
                            } else if (nextValue.trim().length === 0) {
                              setPinnedEnvRoomTempUnit(null);
                            }
                            setEnvRoomTempF(nextValue);
                          }}
                          placeholder={effectiveEnvRoomTempUnit === "C" ? "24" : "76"}
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <Label className="text-xs" htmlFor="quick-log-env-humidity">
                          Humidity (%)
                        </Label>
                        <Input
                          id="quick-log-env-humidity"
                          data-testid="quick-log-env-humidity"
                          inputMode="decimal"
                          value={envHumidityPct}
                          onChange={(e) => {
                            if (restoreLockedDraftValue(e.currentTarget, envHumidityPct)) return;
                            setEnvHumidityPct(e.target.value);
                          }}
                          placeholder="55"
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <Label className="text-xs" htmlFor="quick-log-env-vpd">
                          VPD (kPa)
                        </Label>
                        <Input
                          id="quick-log-env-vpd"
                          data-testid="quick-log-env-vpd"
                          inputMode="decimal"
                          value={envVpdKpa}
                          onChange={(e) => {
                            if (restoreLockedDraftValue(e.currentTarget, envVpdKpa)) return;
                            setEnvVpdKpa(e.target.value);
                          }}
                          placeholder="1.1"
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <Label className="text-xs" htmlFor="quick-log-env-ec">
                          EC (mS/cm)
                        </Label>
                        <Input
                          id="quick-log-env-ec"
                          data-testid="quick-log-env-ec"
                          inputMode="decimal"
                          value={envEcMscm}
                          onChange={(e) => {
                            if (restoreLockedDraftValue(e.currentTarget, envEcMscm)) return;
                            setEnvEcMscm(e.target.value);
                          }}
                          placeholder="1.4"
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <Label className="text-xs" htmlFor="quick-log-env-water-temp">
                          Water/root-zone temperature
                        </Label>
                        <Input
                          id="quick-log-env-water-temp"
                          data-testid="quick-log-env-water-temp"
                          inputMode="decimal"
                          value={envWaterTempValue}
                          onChange={(e) => {
                            if (restoreLockedDraftValue(e.currentTarget, envWaterTempValue)) return;
                            setEnvWaterTempValue(e.target.value);
                          }}
                          placeholder={envWaterTempUnit === "F" ? "68" : "20"}
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Water temp unit</Label>
                        <Select
                          value={envWaterTempUnit}
                          onValueChange={(v) => {
                            if (isMainDraftMutationLocked()) return;
                            setEnvWaterTempUnit(v as EnvironmentCheckWaterTempUnit);
                          }}
                        >
                          <SelectTrigger data-testid="quick-log-env-water-temp-unit">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="F">°F</SelectItem>
                            <SelectItem value="C">°C</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {!hasMeasurement && (
                      <p
                        data-testid="quick-log-env-helper"
                        className="text-[11px] text-muted-foreground"
                      >
                        {ENVIRONMENT_CHECK_HELPER_COPY}
                      </p>
                    )}
                    {sensorContext.status !== "not_applicable" && (
                      <div
                        data-testid="quick-log-env-sensor-context"
                        data-status={sensorContext.status}
                        data-reason={sensorContext.reasonCode}
                        className={`rounded-lg border p-2.5 space-y-0.5 ${ctxTone}`}
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground">
                          {sensorContext.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{sensorContext.message}</p>
                        <p
                          data-testid="quick-log-env-sensor-context-source"
                          className="text-[11px] text-muted-foreground"
                        >
                          Source: {sensorContext.sourceLabel}
                        </p>
                      </div>
                    )}
                    {ecPreview.visible && (
                      <div
                        data-testid="quick-log-env-ec-preview"
                        data-tone={ecPreview.tone}
                        className="rounded-lg border border-border/60 bg-secondary/30 p-2.5 space-y-0.5"
                      >
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          {ecPreview.label}
                        </p>
                        <p className="text-sm font-medium text-foreground">
                          {ecPreview.valueDisplay}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {EC_COMPENSATION_PREVIEW_DISCLAIMER}
                        </p>
                      </div>
                    )}
                    {hasMeasurement &&
                      (() => {
                        const normPreviewVm = buildSensorNormalizationPreviewViewModel({
                          payload: {
                            [effectiveEnvRoomTempUnit === "C" ? "temperature_c" : "temperature_f"]:
                              envRoomTempF || undefined,
                            humidity_pct: envHumidityPct || undefined,
                            vpd_kpa: envVpdKpa || undefined,
                            soil_ec_ms_cm: envEcMscm || undefined,
                            [envWaterTempUnit === "C"
                              ? "soil_temperature_c"
                              : "soil_temperature_f"]: envWaterTempValue || undefined,
                          },
                          options: {
                            source: "manual",
                            sourceIdentity: "manual_entry",
                            transport: "manual",
                            tentId: sensorTentId,
                            plantId: selectedPlant?.id ?? null,
                            capturedAt: new Date().toISOString(),
                          },
                        });
                        return (
                          <div data-testid="quick-log-env-normalization-preview-slot">
                            <SensorNormalizationPreviewPanel
                              viewModel={normPreviewVm}
                              variant="compact"
                              title="Sensor normalization preview"
                            />
                          </div>
                        );
                      })()}
                  </section>
                );
              })()}

            {eventType === "reminder" && (
              <div>
                <Label className="text-xs">Remind me at</Label>
                <Input
                  type="datetime-local"
                  value={remindAt}
                  onChange={(e) => {
                    if (restoreLockedDraftValue(e.currentTarget, remindAt)) return;
                    setRemindAt(e.target.value);
                  }}
                />
              </div>
            )}

            <h3
              data-testid="quick-log-section-optional"
              className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Optional details
            </h3>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-border/60 p-3">
              <span className="text-sm">Add more details</span>
              <Switch
                checked={showMore}
                onCheckedChange={(checked) => {
                  if (isMainDraftMutationLocked()) return;
                  setShowMore(checked);
                }}
              />
            </label>

            {showMore && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">EC value</Label>
                  <Input
                    inputMode="decimal"
                    value={details.ec}
                    onChange={(e) => {
                      if (restoreLockedDraftValue(e.currentTarget, details.ec)) return;
                      setDetails({ ...details, ec: e.target.value });
                    }}
                    placeholder="1.4"
                    data-testid="quicklog-details-ec-value"
                  />
                </div>
                <div>
                  <Label className="text-xs">EC unit</Label>
                  <Select
                    value={details.ecUnit}
                    onValueChange={(v) => {
                      if (isMainDraftMutationLocked()) return;
                      setDetails({ ...details, ecUnit: v as EcUnit });
                    }}
                  >
                    <SelectTrigger data-testid="quicklog-details-ec-unit">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EC_UNITS.map((u) => (
                        <SelectItem key={u} value={u}>
                          {EC_UNIT_LABEL[u]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs" htmlFor="quicklog-watering-ml">
                    Watering (ml)
                    {eventType === "watering" ? (
                      <span aria-hidden="true" className="text-destructive">
                        {" "}
                        *
                      </span>
                    ) : null}
                  </Label>
                  <Input
                    id="quicklog-watering-ml"
                    ref={wateringInputRef}
                    data-testid="quicklog-watering-ml"
                    inputMode="decimal"
                    value={details.watering}
                    onChange={(e) => {
                      if (restoreLockedDraftValue(e.currentTarget, details.watering)) return;
                      setDetails({ ...details, watering: e.target.value });
                    }}
                    required={eventType === "watering"}
                    aria-required={eventType === "watering"}
                    aria-invalid={!!wateringError}
                    aria-describedby={
                      wateringError
                        ? "quicklog-watering-error quicklog-watering-presets-help"
                        : "quicklog-watering-presets-help"
                    }
                  />
                  <div
                    className="mt-2 flex flex-wrap gap-1.5"
                    role="group"
                    aria-label="Volume presets"
                    data-testid="quicklog-watering-volume-presets"
                  >
                    {QUICK_LOG_WATERING_VOLUME_PRESET_OPTIONS.map((preset) => {
                      const selected = isWateringVolumePresetSelected(details.watering, preset);
                      return (
                        <Button
                          key={preset.ml}
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          aria-pressed={selected}
                          disabled={saveLocked}
                          data-testid={`quicklog-watering-preset-${preset.ml}`}
                          onClick={() => {
                            if (isMainDraftMutationLocked()) return;
                            setDetails({
                              ...details,
                              watering: applyWateringVolumePreset(details.watering, preset),
                            });
                          }}
                        >
                          {preset.label}
                        </Button>
                      );
                    })}
                  </div>
                  <p
                    id="quicklog-watering-presets-help"
                    className="text-[11px] text-muted-foreground mt-1"
                  >
                    {QUICK_LOG_WATERING_VOLUME_PRESET_HELP}
                  </p>
                  {wateringError && (
                    <p
                      id="quicklog-watering-error"
                      role="alert"
                      data-testid="quicklog-watering-error"
                      className="text-[11px] text-destructive mt-1"
                    >
                      {wateringError}
                    </p>
                  )}
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Nutrients</Label>
                  <Input
                    value={details.nutrients}
                    onChange={(e) => {
                      if (restoreLockedDraftValue(e.currentTarget, details.nutrients)) return;
                      setDetails({ ...details, nutrients: e.target.value });
                    }}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Training / actions</Label>
                  <Input
                    value={details.training}
                    onChange={(e) => {
                      if (restoreLockedDraftValue(e.currentTarget, details.training)) return;
                      setDetails({ ...details, training: e.target.value });
                    }}
                    placeholder="LST, defoliation…"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                </div>
              </div>
            )}

            <section
              data-testid="quicklog-hardware-readings"
              data-has-readings={String(hasAnyHardwareReading(hardware))}
              data-open={String(hardwareOpen)}
              className="rounded-lg border border-border/60 p-3 space-y-2"
            >
              <button
                type="button"
                data-testid="quicklog-hardware-toggle"
                aria-expanded={hardwareOpen}
                aria-controls="quicklog-hardware-body"
                onClick={() => {
                  if (isMainDraftMutationLocked()) return;
                  hardwareUserTouchedRef.current = true;
                  setHardwareOpen((v) => !v);
                }}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span className="text-sm font-medium">
                  Hardware readings
                  <span
                    data-testid="quicklog-hardware-manual-subtitle"
                    className="ml-2 text-[10px] font-normal uppercase tracking-wide text-muted-foreground"
                  >
                    Manual readings · handheld only, not telemetry
                  </span>
                </span>
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {hardwareOpen ? "Optional" : "Tap to add"}
                </span>
              </button>
              {hardwareOpen && (
                <div id="quicklog-hardware-body" className="space-y-2">
                  <p
                    data-testid="quicklog-hardware-helper"
                    className="text-[11px] text-muted-foreground leading-snug"
                  >
                    Manual handheld readings — not live sensor data. EC fields are EC mS/cm only.
                    Use the optional EC value above to record other scales.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">Feed/Input pH</Label>
                      <Input
                        inputMode="decimal"
                        value={hardware.inputPh ?? ""}
                        onChange={(e) => {
                          if (restoreLockedDraftValue(e.currentTarget, hardware.inputPh ?? ""))
                            return;
                          setHardware({ ...hardware, inputPh: e.target.value });
                        }}
                        placeholder="6.2"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Feed/Input EC mS/cm</Label>
                      <Input
                        inputMode="decimal"
                        value={hardware.inputEc ?? ""}
                        onChange={(e) => {
                          if (restoreLockedDraftValue(e.currentTarget, hardware.inputEc ?? ""))
                            return;
                          setHardware({ ...hardware, inputEc: e.target.value });
                        }}
                        placeholder="1.4"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Runoff pH</Label>
                      <Input
                        inputMode="decimal"
                        value={hardware.runoffPh ?? ""}
                        onChange={(e) => {
                          if (restoreLockedDraftValue(e.currentTarget, hardware.runoffPh ?? ""))
                            return;
                          setHardware({ ...hardware, runoffPh: e.target.value });
                        }}
                        placeholder="6.0"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Runoff EC mS/cm</Label>
                      <Input
                        inputMode="decimal"
                        value={hardware.runoffEc ?? ""}
                        onChange={(e) => {
                          if (restoreLockedDraftValue(e.currentTarget, hardware.runoffEc ?? ""))
                            return;
                          setHardware({ ...hardware, runoffEc: e.target.value });
                        }}
                        placeholder="1.6"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">PPFD canopy (µmol)</Label>
                      <Input
                        inputMode="decimal"
                        value={hardware.ppfdCanopy ?? ""}
                        onChange={(e) => {
                          if (restoreLockedDraftValue(e.currentTarget, hardware.ppfdCanopy ?? ""))
                            return;
                          setHardware({ ...hardware, ppfdCanopy: e.target.value });
                        }}
                        placeholder="650"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Light distance (cm)</Label>
                      <Input
                        inputMode="decimal"
                        value={hardware.lightDistance ?? ""}
                        onChange={(e) => {
                          if (
                            restoreLockedDraftValue(e.currentTarget, hardware.lightDistance ?? "")
                          )
                            return;
                          setHardware({ ...hardware, lightDistance: e.target.value });
                        }}
                        placeholder="45"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>

            {(() => {
              const preview = evaluateQuickLogPreview({
                note: note.trim() ? note : earlyNotes,
                eventType,
                stage,
                remindAt,
                details,
              });
              const previewLines = applyPanelSavedNoteToPreviewWarnings(
                preview.warnings,
                panelSavedNoteForTarget,
              );
              if (previewLines.length === 0) return null;
              return (
                <div
                  data-testid="quicklog-preview"
                  data-has-issues={String(preview.hasIssues)}
                  className="rounded-lg border border-border/60 bg-secondary/30 p-3 space-y-1.5"
                >
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Validation preview
                  </p>
                  <ul className="space-y-1">
                    {previewLines.map((w) => {
                      const Icon = w.severity === "warning" ? AlertTriangle : Info;
                      const tone =
                        w.severity === "warning" ? "text-amber-300" : "text-muted-foreground";
                      return (
                        <li
                          key={w.code}
                          data-testid={`quicklog-preview-${w.code}`}
                          className={`flex items-start gap-1.5 text-[12px] ${tone}`}
                        >
                          <Icon className="h-3 w-3 mt-0.5 shrink-0" />
                          <span>{w.message}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })()}

            {saveError && (
              <p
                data-testid="quick-log-save-error"
                role="alert"
                aria-live="assertive"
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-[12px] text-destructive"
              >
                {saveError}
              </p>
            )}

            <div
              data-testid="quick-log-save-footer"
              className={QuickLogSheetSaveFooterRules.footerClassName()}
            >
            <Button
              type="submit"
              disabled={
                saveLocked ||
                recoveryLocked ||
                sameTargetRecoveryLocked ||
                !mainFormResolvedTarget ||
                !!savedTarget
              }
              data-testid="quick-log-save"
              className="gradient-leaf text-primary-foreground w-full"
            >
              {busy || childSaveBusy ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                "Save log"
              )}
            </Button>
            <p
              data-testid="quick-log-save-helper"
              className="text-[11px] text-muted-foreground mt-2"
            >
              Failed saves keep your input in place. You can add more detail later from the
              timeline.
            </p>
            </div>

            {savedTarget && (
              <div
                data-testid="quick-log-post-save"
                role="status"
                aria-live="polite"
                className="rounded-lg border border-primary/40 bg-primary/5 p-3 flex flex-col gap-2"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5" aria-hidden="true" />
                  <div>
                    <p
                      className="text-sm font-semibold text-foreground"
                      data-testid="quick-log-post-save-title"
                    >
                      {QUICK_LOG_POST_SAVE_TITLE}
                    </p>
                    <p
                      className="text-[12px] text-muted-foreground"
                      data-testid="quick-log-post-save-description"
                    >
                      {buildQuickLogPostSaveDescription({
                        targetName: savedTarget.name,
                        tentName: savedTarget.tentName ?? null,
                        growName: savedTarget.growName ?? null,
                        action: savedVerb(savedTarget.eventType),
                        photoAttached: false,
                      })}
                    </p>
                    {savedTarget.noteExcerpt && (
                      <p
                        className="mt-1 whitespace-pre-wrap break-words text-[12px] text-foreground"
                        data-testid="quick-log-post-save-note"
                      >
                        “{savedTarget.noteExcerpt}”
                      </p>
                    )}
                    {savedTarget.growStageUnconfirmed && (
                      <p
                        className="mt-2 text-xs text-amber-700 dark:text-amber-400"
                        data-testid="quick-log-stage-save-unconfirmed"
                      >
                        {QUICK_LOG_GROW_STAGE_UNCONFIRMED_MESSAGE}
                      </p>
                    )}
                    {savedTarget.waterContextChanged && (
                      <p
                        className="mt-2 text-xs text-amber-700 dark:text-amber-400"
                        data-testid="quick-log-water-context-changed"
                      >
                        {WATER_CONTEXT_CHANGED_MESSAGE}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const diaryNav = buildQuickLogTimelineNavTarget({
                      growId: savedTarget.growId,
                      targetType: "plant",
                      targetId: savedTarget.id,
                      tentId: savedTarget.tentId,
                      plantId: savedTarget.id,
                      growEventId: savedTarget.growEventId,
                    });
                    if (!diaryNav) {
                      return (
                        <Button
                          type="button"
                          disabled
                          data-testid="quick-log-view-target-plant"
                          data-target-plant-id={savedTarget.id}
                          className="inline-flex items-center justify-center gap-1.5"
                        >
                          {QUICK_LOG_POST_SAVE_VIEW_LABEL}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      );
                    }
                    return (
                      <a
                        ref={viewPlantBtnRef}
                        href={diaryNav.href}
                        data-testid="quick-log-view-target-plant"
                        data-target-plant-id={savedTarget.id}
                        data-target-grow-id={savedTarget.growId ?? undefined}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-[13px] font-medium text-primary-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        onClick={() => {
                          if (typeof document !== "undefined") {
                            (document.activeElement as HTMLElement | null)?.blur?.();
                          }
                          // Match the Dialog wrapper's close path: without reset()
                          // the component (kept mounted in AppShell) reopens showing
                          // the stale post-save panel instead of a fresh form.
                          onOpenChange(false);
                          reset();
                        }}
                      >
                        {QUICK_LOG_POST_SAVE_VIEW_LABEL}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    );
                  })()}
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="quick-log-post-save-another"
                    onClick={resetForAnother}
                  >
                    {QUICK_LOG_POST_SAVE_ANOTHER_LABEL}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    data-testid="quick-log-post-save-close"
                    onClick={() => {
                      // Same reset-on-close as the Dialog wrapper path — see
                      // the View-plant handler above.
                      onOpenChange(false);
                      reset();
                    }}
                  >
                    {QUICK_LOG_POST_SAVE_CLOSE_LABEL}
                  </Button>
                </div>
              </div>
            )}
          </fieldset>
          {(recoveryLocked || starterWaterStorageBlocked) && (
            <div
              data-testid="quick-log-starter-water-recovery"
              role="alert"
              className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 space-y-2 text-sm"
            >
              <p>
                {starterWaterStorageBlocked
                  ? STARTER_WATER_RECOVERY_UNAVAILABLE
                  : STARTER_WATER_RECOVERY_PENDING}
              </p>
              {starterWaterPending && (
                <>
                  <p data-testid="quick-log-starter-water-original">
                    Original Watering: {starterWaterPending.payload.p_volume_ml} ml for{" "}
                    {starterWaterPending.plantName}
                    {starterWaterPending.tentName ? ` · ${starterWaterPending.tentName}` : ""}.
                  </p>
                  <Button
                    type="button"
                    data-testid="quick-log-starter-water-retry"
                    disabled={saveLocked}
                    onClick={() => void retryStarterWater()}
                  >
                    Retry original Watering
                  </Button>
                </>
              )}
              {starterWaterStorageBlocked && !starterWaterPending && (
                <>
                  <p data-testid="quick-log-starter-water-unreadable-helper">
                    {QUICK_LOG_WATER_RECOVERY_UNREADABLE_HELPER}
                  </p>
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
                    variant="outline"
                    data-testid="quick-log-starter-water-clear-unreadable"
                    disabled={saveLocked}
                    onClick={() => void clearUnreadableStarterWater()}
                  >
                    {QUICK_LOG_WATER_RECOVERY_UNREADABLE_CLEAR_LABEL}
                  </Button>
                </>
              )}
            </div>
          )}
          {/* Outside the draft fieldset on purpose: that fieldset is disabled while a
              history check is required, and a button inside a disabled fieldset
              cannot be clicked in a browser. This panel is the only exit from that
              state (save, close and Escape are locked), so it must stay enabled. */}
          {historyCheckRequired && (
            <div className="rounded-lg border border-amber-500/40 p-3 space-y-2">
              {historyReviewNavigation && (
                <a
                  href={historyReviewNavigation.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block underline"
                >
                  {QUICK_LOG_HISTORY_REVIEW_LINK_LABEL}
                </a>
              )}
              <p className="text-sm">{QUICK_LOG_HISTORY_DISCARD_HELPER}</p>
              <Button
                type="button"
                variant="outline"
                disabled={!historyDiscardAllowed}
                onClick={() => void handleDiscardHistoryDraft()}
              >
                {QUICK_LOG_HISTORY_DISCARD_LABEL}
              </Button>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
