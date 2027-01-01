import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { Link, useParams } from "@/lib/react-router-compat";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Loader2,
  Check,
  X,
  FlaskConical,
  CheckCircle2,
  Ban,
  History,
  CircleCheckBig,
} from "lucide-react";
import { toast } from "sonner";

import {
  type ActionStatus,
  type ActionEventType,
  type TransitionKind,
  isTerminalStatus,
  canApprove,
  canSimulate,
  canReject,
  canComplete,
  canCancel,
  buildActionQueueTransitionRpcArgs,
  parseActionQueueTransitionRpcResult,
  nextStatusFor,
  normalizeNote,
} from "@/lib/actionQueueTransitions";
import { safeActionQueueFailureCopy } from "@/lib/actionQueueFailureCopy";
import {
  ACTION_DECISION_AFTER,
  ACTION_DECISION_APPROVE_NEXT_STEP,
  ACTION_DECISION_DETAILS_LABEL,
  ACTION_DECISION_DISMISS,
  ACTION_DECISION_EFFECT,
  ACTION_DECISION_SAVING_LABEL,
  ACTION_DECISION_UNCONFIRMED_SAVE,
} from "@/constants/actionQueueDecisionCopy";
import {
  ACTION_DECISION_BODY_CLASS,
  ACTION_DECISION_DIALOG_CLASS,
  ACTION_DECISION_FOOTER_CLASS,
  ACTION_DECISION_NOTE_CLASS,
} from "@/lib/actionDecisionDialogFrameRules";
import { useActionDecisionDialog } from "@/hooks/useActionDecisionDialog";
import ActionDecisionSummary from "@/components/ActionDecisionSummary";
import {
  isMissingActionQueueTransitionRpcError,
  areActionQueueTransitionMutationsBlocked,
  ACTION_QUEUE_TRANSITION_RPC_UNAVAILABLE_COPY,
  ACTION_QUEUE_TRANSITION_ATTEMPT_UNSAVED_COPY,
  ACTION_QUEUE_TRANSITION_MUTATIONS_BLOCKED_REASON,
  ACTION_QUEUE_TRANSITION_RPC_TOAST_ID,
  type ActionQueueRpcAvailability,
} from "@/lib/actionQueueRpcAvailability";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import {
  actionsPath,
  aiDoctorSessionDetailPath,
  alertDetailPath,
  growDetailPath,
  growLearningPath,
  logsPath,
  plantDetailPath,
  tentDetailPath,
} from "@/lib/routes";
import { formatGrowDisplayLabel } from "@/lib/growDisplayLabel";
import {
  extractSourceAiDoctorSessionId,
  extractSourceAlertId,
  getActionQueueSourceLabel,
  isAiDoctorDerived,
  isAlertDerived,
  shouldWarnPendingActionHasClosedSourceAlert,
  stripBackPointerTokens,
} from "@/lib/actionQueueProvenanceRules";
import {
  buildActionButtonAriaLabel,
  buildStatusBadgeAriaLabel,
  sanitizeActionCopy,
  APPROVE_DIALOG_REASSURANCE,
} from "@/lib/actionQueueRowView";
import {
  buildActionEvidenceViewModel,
  ACTION_EVIDENCE_MISSING_PANEL_HELP,
} from "@/lib/actionQueueEvidenceViewModel";
import {
  buildMissingEvidenceReviewLink,
  ACTION_EVIDENCE_REVIEW_LINK_ARIA_LABEL,
} from "@/lib/actionQueueMissingEvidenceLink";

import { emitBreedingAuditEvent, isBreedingFollowUpAction } from "@/lib/genetics/breedingAuditLog";

import {
  ACTION_FOLLOWUP_EVENT_TYPE,
  buildActionFollowupDiaryDraft,
  followupMatchesAction,
} from "@/lib/actionFollowupRules";
import {
  ACTION_OUTCOME_EVENT_TYPE,
  ACTION_OUTCOME_KIND,
  OUTCOME_STATUSES,
  buildActionOutcomeDiaryDraft,
  outcomeMatchesAction,
  type OutcomeStatus,
} from "@/lib/actionOutcomeRules";

import GrowBreadcrumbs from "@/components/GrowBreadcrumbs";
import EvidenceLinkageBadges from "@/components/EvidenceLinkageBadges";
import ActionFollowUpEvidenceSection from "@/components/ActionFollowUpEvidenceSection";
import {
  ACTION_QUEUE_ALERT_DERIVED_EVIDENCE_NOT_LINKED_COPY,
  ACTION_QUEUE_AI_DOCTOR_DERIVED_EVIDENCE_NOT_LINKED_COPY,
} from "@/lib/originatingTimelineEventRules";
import { adaptOriginatingTimelineEventsFromRow } from "@/lib/originatingTimelineEventAdapter";
import { useAlertTargetNames } from "@/hooks/useAlertTargetNames";
import {
  ACTION_DETAIL_PLANT_LABEL_FALLBACK,
  ACTION_DETAIL_TENT_LABEL_FALLBACK,
} from "@/constants/actionDetailTargetCopy";
import { useActionEvidenceVerification } from "@/hooks/useActionEvidenceVerification";
import { useGrows } from "@/store/grows";
import { localizeReadingAtTimestamps } from "@/lib/alertReasonDisplayRules";
import { formatStatusTransition } from "@/lib/statusTransitionLabelRules";

/**
 * Narrow cast for `action_queue_transition` (typing may lag generated Database
 * types). Call through the client object — never extract the client's `rpc`
 * method into a free function. supabase-js implements rpc as
 * `return this.rest.rpc(...)`; an unbound extract leaves `this` undefined and
 * throws "Cannot read properties of undefined (reading 'rest')" (same class as
 * #1304).
 */
type UntypedActionQueueRpcClient = {
  rpc: (fn: string, args: unknown) => PromiseLike<{ data: unknown; error: unknown }>;
};

type Status = ActionStatus;
type EventType = ActionEventType;
type Kind = TransitionKind;
const isTerminal = isTerminalStatus;

interface ActionRow {
  id: string;
  grow_id: string;
  tent_id: string | null;
  plant_id: string | null;
  source: string;
  action_type: string;
  target_metric: string | null;
  target_device: string | null;
  suggested_change: string;
  reason: string;
  risk_level: "low" | "medium" | "high" | "critical";
  status: Status;
  approved_at: string | null;
  rejected_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  /** Safe persisted originating timeline event refs. Adapter-validated. */
  originating_timeline_events: Json;
}

interface EventRow {
  id: string;
  action_queue_id: string;
  event_type: EventType;
  previous_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
}

const RISK_VARIANT: Record<ActionRow["risk_level"], string> = {
  low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  critical: "bg-red-500/15 text-red-300 border-red-500/30",
};

const DIALOG_META: Record<
  Kind,
  {
    title: string;
    effect: string;
    after: string;
    label: string;
    placeholder: string;
    confirmLabel: string;
  }
> = {
  approve: {
    title: "Approve Action",
    effect: `${APPROVE_DIALOG_REASSURANCE} ${ACTION_DECISION_APPROVE_NEXT_STEP}`,
    after: ACTION_DECISION_AFTER.approve,
    label: "Approval note",
    placeholder: "Optional — why are you approving?",
    confirmLabel: "Approve",
  },
  reject: {
    title: "Reject Action",
    effect: ACTION_DECISION_EFFECT.reject,
    after: ACTION_DECISION_AFTER.reject,
    label: "Rejection reason",
    placeholder: "Optional — why are you rejecting?",
    confirmLabel: "Reject",
  },
  simulate: {
    title: "Simulate Action",
    effect: ACTION_DECISION_EFFECT.simulate,
    after: ACTION_DECISION_AFTER.simulate,
    label: "Simulation note",
    placeholder: "Optional — what did you simulate?",
    confirmLabel: "Simulate",
  },
  complete: {
    title: "Mark Action Complete",
    effect: ACTION_DECISION_EFFECT.complete,
    after: ACTION_DECISION_AFTER.complete,
    label: "Completion note",
    placeholder: "Optional — what did you do?",
    confirmLabel: "Mark Complete",
  },
  cancel: {
    title: "Cancel Action",
    effect: ACTION_DECISION_EFFECT.cancel,
    after: ACTION_DECISION_AFTER.cancel,
    label: "Cancellation reason",
    placeholder: "Optional — why are you cancelling?",
    confirmLabel: "Cancel Action",
  },
};

export default function ActionDetail() {
  const { actionId } = useParams<{ actionId: string }>();
  const { user } = useAuth();
  const { grows } = useGrows();
  // Read-only, RLS-scoped tent/plant names; the maps hold no id-shaped names.
  const targetNames = useAlertTargetNames();
  const [row, setRow] = useState<ActionRow | null>(null);
  // #1001: evidence refs are client-carried; verify sensor refs against the
  // grower's stored readings (RLS) before rendering any source as trusted.
  const evidenceRefs = useMemo(
    () => (row ? adaptOriginatingTimelineEventsFromRow(row) : []),
    [row],
  );
  const evidenceVerification = useActionEvidenceVerification(
    evidenceRefs,
    row?.tent_id ?? null,
    row?.target_metric ?? null,
    row,
  );
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rpcAvailability, setRpcAvailability] = useState<ActionQueueRpcAvailability>("unknown");
  const rpcUnavailable = areActionQueueTransitionMutationsBlocked(rpcAvailability);
  const [dialog, setDialog] = useState<Kind | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const decision = useActionDecisionDialog(dialog !== null);
  const [sourceAlertStatus, setSourceAlertStatus] = useState<string | null>(null);

  // Tracks which actionId has already emitted breeding_suggestion_viewed to prevent double-emit on re-load.
  const viewedBreedingRef = useRef<string | null>(null);

  // Outcome capture state
  const [existingOutcome, setExistingOutcome] = useState<{ status: string } | null>(null);
  const [followupEntryId, setFollowupEntryId] = useState<string | null>(null);
  const [outcomeDialogOpen, setOutcomeDialogOpen] = useState(false);
  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeStatus | "">("");
  const [outcomeNote, setOutcomeNote] = useState("");
  const [outcomeBusy, setOutcomeBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user || !actionId) return;
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from("action_queue")
        .select(
          "id,grow_id,tent_id,plant_id,source,action_type,target_metric,target_device,suggested_change,reason,risk_level,status,approved_at,rejected_at,completed_at,created_at,updated_at,originating_timeline_events",
        )
        .eq("id", actionId)
        .maybeSingle();
      if (error) {
        // Surface a sanitized error — never leak raw provider messages or IDs.
        setRow(null);
        setEvents([]);
        setLoadError("We couldn't load this action. Please try again.");
        setLoading(false);
        return;
      }
      if (!data) {
        setRow(null);
        setEvents([]);
        setNotFound(true);
        setLoading(false);
        return;
      }
      setRow(data as ActionRow);
      if (
        isBreedingFollowUpAction((data as ActionRow).action_type) &&
        viewedBreedingRef.current !== actionId
      ) {
        viewedBreedingRef.current = actionId;
        emitBreedingAuditEvent({
          eventType: "breeding_suggestion_viewed",
          actionId: (data as ActionRow).id,
          plantId: (data as ActionRow).plant_id,
          source: "breeding_v0",
          status: (data as ActionRow).status,
          actorId: user?.id ?? null,
          timestamp: new Date().toISOString(),
          requiresApproval: true,
        });
      }
      const { data: evs } = await supabase
        .from("action_queue_events")
        .select("id,action_queue_id,event_type,previous_status,new_status,note,created_at")
        .eq("action_queue_id", actionId)
        .order("created_at", { ascending: false });
      setEvents((evs ?? []) as EventRow[]);
      setLoading(false);
    } catch {
      setRow(null);
      setEvents([]);
      setLoadError("We couldn't load this action. Please try again.");
      setLoading(false);
    }
  }, [user, actionId]);

  useEffect(() => {
    load();
  }, [load]);

  // Read-only source-alert fetch (stale-action warning only).
  // Only runs when we have an alert-derived action with a parseable alert id.
  useEffect(() => {
    let cancelled = false;
    setSourceAlertStatus(null);
    if (!row) return;
    if (!isAlertDerived(row)) return;
    const sourceAlertId = extractSourceAlertId(row.reason);
    if (!sourceAlertId) return;
    (async () => {
      const { data, error } = await supabase
        .from("alerts")
        .select("id,status")
        .eq("id", sourceAlertId)
        .maybeSingle();
      if (cancelled || error || !data) return;
      setSourceAlertStatus(typeof data.status === "string" ? data.status : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [row]);

  const showStaleSourceAlertWarning = shouldWarnPendingActionHasClosedSourceAlert(
    row?.status,
    sourceAlertStatus,
  );

  // Fetch existing outcome and followup diary entries for completed actions.
  useEffect(() => {
    let cancelled = false;
    setExistingOutcome(null);
    setFollowupEntryId(null);
    if (!row || row.status !== "completed") return;
    (async () => {
      // Check for existing action_outcome
      const { data: outcomeRows } = await supabase
        .from("diary_entries")
        .select("id,details")
        .eq("grow_id", row.grow_id)
        .contains("details", {
          event_type: ACTION_OUTCOME_EVENT_TYPE,
          action_queue_id: row.id,
          outcome_kind: ACTION_OUTCOME_KIND,
        })
        .limit(1);
      if (cancelled) return;
      if (outcomeRows && outcomeRows.length > 0) {
        const d = outcomeRows[0].details as Record<string, unknown> | null;
        if (
          outcomeMatchesAction(
            {
              details: d as {
                event_type?: unknown;
                action_queue_id?: unknown;
                outcome_kind?: unknown;
              } | null,
            },
            row.id,
          )
        ) {
          setExistingOutcome({ status: (d?.outcome_status as string) ?? "unknown" });
        }
      }
      // Check for existing action_followup
      const { data: followupRows } = await supabase
        .from("diary_entries")
        .select("id,details")
        .eq("grow_id", row.grow_id)
        .contains("details", {
          event_type: ACTION_FOLLOWUP_EVENT_TYPE,
          action_queue_id: row.id,
        })
        .limit(1);
      if (cancelled) return;
      if (followupRows && followupRows.length > 0) {
        setFollowupEntryId(followupRows[0].id);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [row]);

  async function recordOutcome() {
    if (!row || row.status !== "completed" || !outcomeStatus) return;
    setOutcomeBusy(true);
    const result = buildActionOutcomeDiaryDraft(
      row,
      { outcome_status: outcomeStatus, note: outcomeNote },
      { followup_entry_id: followupEntryId },
    );
    if (!result.ok) {
      toast.error(
        "Could not build outcome entry: " + (result as { ok: false; reason: string }).reason,
      );
      setOutcomeBusy(false);
      return;
    }
    const { draft } = result;
    const { error } = await supabase.from("diary_entries").insert({
      grow_id: draft.grow_id,
      tent_id: draft.tent_id,
      plant_id: draft.plant_id,
      note: draft.note,
      details: draft.details as unknown as NonNullable<Json>,
    });
    if (error) {
      toast.error("Failed to record outcome", {
        description: safeActionQueueFailureCopy("outcome", error),
      });
    } else {
      setExistingOutcome({ status: outcomeStatus });
      toast.success("Outcome recorded");
    }
    setOutcomeBusy(false);
    setOutcomeDialogOpen(false);
    setOutcomeStatus("");
    setOutcomeNote("");
  }

  async function transition(
    current: ActionRow,
    kind: TransitionKind,
    note?: string,
  ): Promise<boolean> {
    if (areActionQueueTransitionMutationsBlocked(rpcAvailability)) {
      toast.error(ACTION_QUEUE_TRANSITION_RPC_UNAVAILABLE_COPY.title, {
        id: ACTION_QUEUE_TRANSITION_RPC_TOAST_ID,
        description: ACTION_QUEUE_TRANSITION_ATTEMPT_UNSAVED_COPY,
        duration: 10000,
      });
      return false;
    }
    setBusy(true);
    const attempt = decision.waitingAttempt();
    const rpcArgs = buildActionQueueTransitionRpcArgs({
      actionQueueId: current.id,
      transition: kind,
      expectedStatus: current.status,
      note,
    });
    let response: { data: unknown; error: unknown };
    try {
      response = await (supabase as unknown as UntypedActionQueueRpcClient).rpc(
        "action_queue_transition",
        rpcArgs,
      );
    } catch (thrown) {
      // A dropped connection can throw instead of returning an error.
      response = { data: null, error: thrown };
    }
    const { data, error } = response;
    const result = parseActionQueueTransitionRpcResult(data, rpcArgs);
    if (error || !result || result.ok !== true) {
      if (isMissingActionQueueTransitionRpcError(error)) {
        setRpcAvailability("unavailable");
        console.warn(
          JSON.stringify({
            event: "action_queue_transition_rpc_unavailable",
            severity: "critical",
            surface: "action_detail",
            transition: kind,
          }),
        );
        toast.error(ACTION_QUEUE_TRANSITION_RPC_UNAVAILABLE_COPY.title, {
          id: ACTION_QUEUE_TRANSITION_RPC_TOAST_ID,
          description: ACTION_QUEUE_TRANSITION_ATTEMPT_UNSAVED_COPY,
          duration: 10000,
        });
        decision.fail(attempt, ACTION_QUEUE_TRANSITION_ATTEMPT_UNSAVED_COPY);
        setBusy(false);
        return false;
      }
      const shouldReload =
        result?.ok === false &&
        (result.reason === "status_conflict" || result.reason === "action_not_found");
      if (shouldReload) {
        // The decision on screen is out of date, so close it and show why.
        if (decision.isWaiting(attempt)) cancelDialog();
        await load();
      }
      setBusy(false);
      setRpcAvailability("unknown");
      // Keep the pop-up and its note. Only a pop-up that is gone gets a toast.
      if (decision.fail(attempt, ACTION_DECISION_UNCONFIRMED_SAVE)) return false;
      toast.error(safeActionQueueFailureCopy("transition", error ?? result));
      return false;
    }

    // The server confirmed it, so the pop-up and its note can go.
    if (decision.isWaiting(attempt)) cancelDialog();

    // Follow-up diary entry: ONLY when this transition completes the action.
    // Non-blocking — if it fails we keep the completed status + audit row.
    if (result.new_status === "completed") {
      await maybeCreateFollowupDiaryEntry({
        ...current,
        status: "completed",
        completed_at: result.transitioned_at,
      });
    }
    setBusy(false);
    toast.dismiss(ACTION_QUEUE_TRANSITION_RPC_TOAST_ID);
    setRpcAvailability("available");
    await load();
    return true;
  }

  // SECURITY: never sends user_id (diary_entries.user_id now defaults to auth.uid()).
  // Idempotent: skips when an action_followup diary entry for this action already exists.
  async function maybeCreateFollowupDiaryEntry(completed: ActionRow) {
    const result = buildActionFollowupDiaryDraft(completed);
    if (!result.ok) return;
    const { draft } = result;

    // Idempotency lookup. RLS scopes this to the current user.
    const { data: existing, error: lookupErr } = await supabase
      .from("diary_entries")
      .select("id,details")
      .eq("grow_id", draft.grow_id)
      .contains("details", {
        event_type: ACTION_FOLLOWUP_EVENT_TYPE,
        action_queue_id: completed.id,
      })
      .limit(1);
    if (!lookupErr && existing && existing.length > 0) {
      // Defensive double-check via pure helper before bailing out.
      const row = existing[0] as { id: string; details: unknown };
      if (
        followupMatchesAction(
          { details: row.details as { event_type?: unknown; action_queue_id?: unknown } | null },
          completed.id,
        )
      ) {
        return;
      }
    }

    const { error: insErr } = await supabase.from("diary_entries").insert({
      grow_id: draft.grow_id,
      tent_id: draft.tent_id,
      plant_id: draft.plant_id,
      note: draft.note,
      details: draft.details as unknown as NonNullable<Json>,
    });
    if (insErr) {
      toast.warning("Action completed, but follow-up note could not be created.", {
        description: safeActionQueueFailureCopy("followup", insErr),
      });
    }
  }

  function openDialog(kind: Kind) {
    if (!row || isTerminal(row.status)) return;
    if (areActionQueueTransitionMutationsBlocked(rpcAvailability)) return;
    decision.rememberOpener();
    setNoteDraft("");
    setDialog(kind);
  }

  async function confirmDialog() {
    if (!row || !dialog) return;
    if (areActionQueueTransitionMutationsBlocked(rpcAvailability)) return;
    // One request per decision, even on a double tap.
    if (decision.begin() === null) return;
    const note = normalizeNote(noteDraft);
    const kind = dialog;

    const success = await transition(row, kind, note);
    if (success && kind === "simulate") {
      toast.message("Simulated (no device command sent)");
    }
    if (success && isBreedingFollowUpAction(row.action_type)) {
      const now = new Date().toISOString();
      if (kind === "approve") {
        emitBreedingAuditEvent({
          eventType: "breeding_suggestion_approved",
          actionId: row.id,
          plantId: row.plant_id,
          source: "breeding_v0",
          status: "approved",
          actorId: user?.id ?? null,
          timestamp: now,
          requiresApproval: true,
        });
      } else if (kind === "reject" || kind === "cancel") {
        emitBreedingAuditEvent({
          eventType: "breeding_suggestion_declined",
          actionId: row.id,
          plantId: row.plant_id,
          source: "breeding_v0",
          status: nextStatusFor(kind),
          actorId: user?.id ?? null,
          timestamp: now,
          requiresApproval: true,
        });
      }
    }
  }

  function cancelDialog() {
    decision.reset();
    setDialog(null);
    setNoteDraft("");
  }

  const meta = dialog ? DIALOG_META[dialog] : null;
  const dismissLabel = dialog ? ACTION_DECISION_DISMISS[dialog] : undefined;

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="mx-auto flex min-h-56 max-w-2xl flex-col items-center justify-center gap-3 rounded-3xl border border-border/60 bg-card/70 px-6 py-16 text-center text-muted-foreground shadow-card backdrop-blur-xl"
      >
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        <p className="text-sm">Loading action…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink />
        <div
          role="alert"
          aria-live="assertive"
          className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/70 p-8 text-center shadow-card backdrop-blur-xl"
        >
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-destructive/70" />
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10 text-destructive">
            <Ban className="size-5" aria-hidden="true" />
          </div>
          <h1 className="mb-2 font-display text-xl font-bold tracking-tight">
            We couldn't load this action
          </h1>
          <p className="mx-auto mb-5 max-w-md text-sm text-muted-foreground">{loadError}</p>
          <Button
            onClick={() => load()}
            className="focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (notFound || !row) {
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink />
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card/70 p-8 text-center shadow-card backdrop-blur-xl">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary/70" />
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
            <CircleCheckBig className="size-5" aria-hidden="true" />
          </div>
          <h1 className="mb-2 font-display text-xl font-bold tracking-tight">Action not found</h1>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            This action may have been removed, or you do not have access to it.
          </p>
        </div>
      </div>
    );
  }

  const growName = grows.find((g) => g.id === row.grow_id)?.name ?? null;
  return (
    <div className="mx-auto max-w-5xl">
      <GrowBreadcrumbs
        growId={row.grow_id}
        growName={growName}
        current="Action Detail"
        actionId={row.id}
        section="action-detail"
      />
      <BackLink />

      {rpcUnavailable && (
        <Alert
          variant="destructive"
          className="mb-4"
          role="alert"
          data-testid="action-detail-transition-rpc-unavailable-banner"
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>{ACTION_QUEUE_TRANSITION_RPC_UNAVAILABLE_COPY.title}</AlertTitle>
          <AlertDescription className="mt-1 space-y-2">
            <p>{ACTION_QUEUE_TRANSITION_RPC_UNAVAILABLE_COPY.body}</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setRpcAvailability("unknown");
                void load();
              }}
              data-testid="action-detail-transition-rpc-unavailable-retry"
            >
              Refresh action
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <header className="relative mb-6 overflow-hidden rounded-3xl border border-border/60 bg-card/70 p-5 shadow-card backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-primary/80"
        />
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <Badge
            variant="outline"
            className="uppercase text-[10px]"
            aria-label={buildStatusBadgeAriaLabel(row.status)}
          >
            {row.status}
          </Badge>
          <Badge variant="outline" className={RISK_VARIANT[row.risk_level]}>
            {row.risk_level}
          </Badge>
          <span className="text-xs text-muted-foreground">{row.action_type}</span>
          <Badge variant="outline" className="text-[10px] uppercase">
            {getActionQueueSourceLabel(row)}
          </Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">
          {sanitizeActionCopy(row.suggested_change)}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {localizeReadingAtTimestamps(sanitizeActionCopy(stripBackPointerTokens(row.reason)))}
        </p>
        {isAiDoctorDerived(row) &&
          (() => {
            const headerSessionId = extractSourceAiDoctorSessionId(row.reason);
            if (!headerSessionId) return null;
            return (
              <p
                className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"
                data-testid="action-detail-ai-doctor-session-header-link"
              >
                <span>Linked from AI Doctor</span>
                <Link
                  to={aiDoctorSessionDetailPath(headerSessionId)}
                  className="text-primary hover:underline"
                  title="Open the saved review snapshot."
                  data-testid="action-detail-ai-doctor-saved-session-link"
                >
                  View saved AI Doctor session
                </Link>
              </p>
            );
          })()}

        {(() => {
          const headerAlertId = extractSourceAlertId(row.reason);
          if (!headerAlertId) return null;
          return (
            <p
              className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"
              data-testid="action-detail-linked-alert-header"
            >
              <span>Linked alert</span>
              <Link
                to={alertDetailPath(headerAlertId)}
                className="text-primary hover:underline"
                title="Open the originating alert."
                data-testid="action-detail-linked-alert-link"
              >
                View linked alert
              </Link>
            </p>
          );
        })()}

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <IdField
            label="Grow"
            id={row.grow_id}
            to={growDetailPath(row.grow_id)}
            displayLabel={formatGrowDisplayLabel(growName, row.grow_id)}
            data-testid="action-detail-grow-label"
          />
          {row.tent_id && (
            <IdField
              label="Tent"
              id={row.tent_id}
              to={tentDetailPath(row.tent_id)}
              displayLabel={
                targetNames.tentNameById.get(row.tent_id) ?? ACTION_DETAIL_TENT_LABEL_FALLBACK
              }
              data-testid="action-detail-tent-label"
            />
          )}
          {row.plant_id && (
            <IdField
              label="Plant"
              id={row.plant_id}
              to={plantDetailPath(row.plant_id)}
              displayLabel={
                targetNames.plantNameById.get(row.plant_id) ?? ACTION_DETAIL_PLANT_LABEL_FALLBACK
              }
              data-testid="action-detail-plant-label"
            />
          )}
          <Field label="Created" value={new Date(row.created_at).toLocaleString()} />
          <Field label="Updated" value={new Date(row.updated_at).toLocaleString()} />
          {row.completed_at && (
            <Field label="Completed" value={new Date(row.completed_at).toLocaleString()} />
          )}
        </dl>

        {isAlertDerived(row) &&
          (() => {
            const sourceAlertId = extractSourceAlertId(row.reason);
            return (
              <div
                className="mt-4 rounded-lg border border-border/40 bg-secondary/20 p-3"
                aria-label="Action source"
              >
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Source</p>
                <p className="text-sm font-medium mt-0.5">Environment Alert</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {row.target_metric && (
                    <div>
                      <dt className="uppercase tracking-wider text-[10px]">Metric</dt>
                      <dd className="text-foreground">{row.target_metric}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="uppercase tracking-wider text-[10px]">Risk</dt>
                    <dd className="text-foreground">{row.risk_level}</dd>
                  </div>
                  {sourceAlertId && (
                    <div className="col-span-2">
                      <dt className="uppercase tracking-wider text-[10px]">Alert ID</dt>
                      <dd className="text-foreground font-mono truncate">{sourceAlertId}</dd>
                    </div>
                  )}
                </dl>
                {sourceAlertId && (
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <Link to={alertDetailPath(sourceAlertId)}>Open source alert</Link>
                  </Button>
                )}
                {showStaleSourceAlertWarning && (
                  <div
                    role="alert"
                    aria-label="Stale source alert warning"
                    data-testid="stale-source-alert-warning"
                    className="mt-3 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300"
                  >
                    The source alert is no longer open. Re-check current grow conditions before
                    approving this action.
                  </div>
                )}
                {(() => {
                  const ev = buildActionEvidenceViewModel({
                    source: row.source,
                    action_type: row.action_type,
                    captured_at: row.created_at,
                  });
                  return (
                    <>
                      <p
                        className="mt-3 text-[11px] text-muted-foreground"
                        data-testid="action-detail-evidence-quality"
                      >
                        {ev.evidenceQualityLabel}
                      </p>
                      {!ev.hasSnapshotQuality && (
                        <div
                          className="flex flex-col gap-2"
                          data-testid="action-detail-missing-evidence-group"
                        >
                          <p
                            className="text-[11px] text-muted-foreground"
                            data-testid="action-detail-evidence-missing-help"
                          >
                            {ACTION_EVIDENCE_MISSING_PANEL_HELP}
                          </p>
                          {!ev.hasSnapshotQuality &&
                            (() => {
                              const link = buildMissingEvidenceReviewLink({
                                grow_id: row.grow_id,
                                tent_id: row.tent_id,
                                plant_id: row.plant_id,
                              });
                              if (!link) return null;
                              return (
                                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="min-h-11 min-w-0 w-full sm:w-auto justify-center whitespace-normal"
                                  >
                                    <Link
                                      to={link.to}
                                      data-testid={link.testId}
                                      aria-label={ACTION_EVIDENCE_REVIEW_LINK_ARIA_LABEL}
                                    >
                                      {link.label}
                                    </Link>
                                  </Button>
                                  <p className="text-[11px] text-muted-foreground">{link.helper}</p>
                                </div>
                              );
                            })()}
                        </div>
                      )}
                    </>
                  );
                })()}

                <div className="mt-3" data-testid="action-detail-alert-evidence-linkage">
                  <EvidenceLinkageBadges
                    events={evidenceRefs}
                    verification={evidenceVerification}
                    surface="action-queue-suggestion"
                    fallbackCopy={ACTION_QUEUE_ALERT_DERIVED_EVIDENCE_NOT_LINKED_COPY}
                  />
                </div>
              </div>
            );
          })()}

        {isAiDoctorDerived(row) &&
          (() => {
            const sessionId = extractSourceAiDoctorSessionId(row.reason);
            return (
              <div
                className="mt-4 rounded-lg border border-border/40 bg-secondary/20 p-3"
                aria-label="Suggestion origin"
                data-testid="action-detail-ai-doctor-provenance"
              >
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Suggestion origin
                </p>
                <p className="text-sm font-medium mt-0.5">
                  Source: {getActionQueueSourceLabel(row)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Status: Grower review required</p>
                <p className="text-xs text-muted-foreground mt-2">
                  This action was suggested from an AI Doctor review and requires grower approval
                  before anything is completed.
                </p>
                {sessionId && (
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <Link
                      to={aiDoctorSessionDetailPath(sessionId)}
                      data-testid="action-detail-ai-doctor-session-link"
                    >
                      View saved AI Doctor session
                    </Link>
                  </Button>
                )}
                {(() => {
                  const ev = buildActionEvidenceViewModel({
                    source: row.source,
                    action_type: row.action_type,
                    captured_at: row.created_at,
                  });
                  return (
                    <>
                      <p
                        className="mt-3 text-[11px] text-muted-foreground"
                        data-testid="action-detail-evidence-quality"
                      >
                        {ev.evidenceQualityLabel}
                      </p>
                      {!ev.hasSnapshotQuality && (
                        <div
                          className="flex flex-col gap-2"
                          data-testid="action-detail-missing-evidence-group"
                        >
                          <p
                            className="text-[11px] text-muted-foreground"
                            data-testid="action-detail-evidence-missing-help"
                          >
                            {ACTION_EVIDENCE_MISSING_PANEL_HELP}
                          </p>
                          {!ev.hasSnapshotQuality &&
                            (() => {
                              const link = buildMissingEvidenceReviewLink({
                                grow_id: row.grow_id,
                                tent_id: row.tent_id,
                                plant_id: row.plant_id,
                              });
                              if (!link) return null;
                              return (
                                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
                                  <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="min-h-11 min-w-0 w-full sm:w-auto justify-center whitespace-normal"
                                  >
                                    <Link
                                      to={link.to}
                                      data-testid={link.testId}
                                      aria-label={ACTION_EVIDENCE_REVIEW_LINK_ARIA_LABEL}
                                    >
                                      {link.label}
                                    </Link>
                                  </Button>
                                  <p className="text-[11px] text-muted-foreground">{link.helper}</p>
                                </div>
                              );
                            })()}
                        </div>
                      )}
                    </>
                  );
                })()}

                <div className="mt-3" data-testid="action-detail-ai-doctor-evidence-linkage">
                  <EvidenceLinkageBadges
                    events={evidenceRefs}
                    verification={evidenceVerification}
                    surface="action-queue-suggestion"
                    fallbackCopy={ACTION_QUEUE_AI_DOCTOR_DERIVED_EVIDENCE_NOT_LINKED_COPY}
                  />
                </div>
              </div>
            );
          })()}

        {!isTerminalStatus(row.status) &&
          (() => {
            const disabled = busy || rpcUnavailable;
            const disabledReason = rpcUnavailable
              ? ACTION_QUEUE_TRANSITION_MUTATIONS_BLOCKED_REASON
              : busy
                ? "Saving — please wait"
                : null;
            return (
              <div className="mt-4 flex min-w-0 flex-wrap gap-2">
                {canApprove(row.status) && (
                  <Button
                    size="sm"
                    disabled={disabled}
                    onClick={() => openDialog("approve")}
                    className="gradient-leaf min-h-11 min-w-0 whitespace-normal text-primary-foreground sm:min-h-9"
                    data-testid="action-detail-approve"
                    aria-label={buildActionButtonAriaLabel("approve", row, { disabledReason })}
                    title={disabledReason ?? undefined}
                  >
                    <Check className="h-4 w-4" /> Approve
                  </Button>
                )}
                {canSimulate(row.status) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={disabled}
                    onClick={() => openDialog("simulate")}
                    className="min-h-11 min-w-0 whitespace-normal sm:min-h-9"
                    data-testid="action-detail-simulate"
                    aria-label={buildActionButtonAriaLabel("simulate", row, { disabledReason })}
                    title={disabledReason ?? undefined}
                  >
                    <FlaskConical className="h-4 w-4" /> Simulate
                  </Button>
                )}
                {canComplete(row.status) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={disabled}
                    onClick={() => openDialog("complete")}
                    className="min-h-11 min-w-0 whitespace-normal sm:min-h-9"
                    data-testid="action-detail-complete"
                    aria-label={buildActionButtonAriaLabel("complete", row, { disabledReason })}
                    title={disabledReason ?? undefined}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Mark Complete
                  </Button>
                )}
                {canReject(row.status) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => openDialog("reject")}
                    className="min-h-11 min-w-0 whitespace-normal sm:min-h-9"
                    data-testid="action-detail-reject"
                    aria-label={buildActionButtonAriaLabel("reject", row, { disabledReason })}
                    title={disabledReason ?? undefined}
                  >
                    <X className="h-4 w-4" /> Reject
                  </Button>
                )}
                {canCancel(row.status) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => openDialog("cancel")}
                    className="min-h-11 min-w-0 whitespace-normal sm:min-h-9"
                    data-testid="action-detail-cancel"
                    aria-label={buildActionButtonAriaLabel("cancel", row, { disabledReason })}
                    title={disabledReason ?? undefined}
                  >
                    <Ban className="h-4 w-4" /> Cancel
                  </Button>
                )}
              </div>
            );
          })()}
      </header>

      {row.status === "completed" && (
        <section
          id="outcome-section"
          className="glass rounded-2xl p-4 mb-4"
          aria-label="Record Outcome"
          data-testid="outcome-section"
        >
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1">
            <CircleCheckBig className="h-4 w-4" /> Outcome
          </h2>
          {existingOutcome ? (
            <div data-testid="outcome-recorded" className="flex items-center gap-2 text-sm">
              <Badge
                variant="outline"
                className="bg-teal-500/15 text-teal-300 border-teal-500/30 uppercase text-[10px]"
              >
                {existingOutcome.status.replace(/_/g, " ")}
              </Badge>
              <span className="text-muted-foreground">Outcome recorded</span>
              {row.grow_id && (
                <Link
                  to={growLearningPath(row.grow_id)}
                  className="ml-2 text-primary hover:underline"
                  data-testid="view-learning-episode-link"
                >
                  View full learning episode →
                </Link>
              )}
            </div>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              data-testid="record-outcome-btn"
              disabled={outcomeBusy}
              onClick={() => setOutcomeDialogOpen(true)}
            >
              <CircleCheckBig className="h-4 w-4" /> Record Outcome
            </Button>
          )}
          {followupEntryId && (
            <div className="mt-3 text-xs" data-testid="followup-link">
              <Link
                to={logsPath(row.grow_id)}
                className="text-primary hover:underline"
                aria-label="View follow-up diary entry"
              >
                View follow-up diary entry →
              </Link>
              <span className="ml-2 text-muted-foreground">
                24h re-check · Recorded after action completion
              </span>
            </div>
          )}
        </section>
      )}

      {row.status === "completed" && (
        <ActionFollowUpEvidenceSection
          action={{
            id: row.id,
            status: row.status,
            growId: row.grow_id,
            tentId: row.tent_id,
            plantId: row.plant_id,
            actionLabel: sanitizeActionCopy(row.suggested_change) || "Completed action",
          }}
        />
      )}

      <section className="glass rounded-2xl p-4" aria-label="Audit history">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1">
          <History className="h-4 w-4" /> Audit History ({events.length})
        </h2>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No audit events yet.</p>
        ) : (
          <ul className="space-y-2">
            {events.map((e) => (
              <li
                key={e.id}
                className="rounded-lg border border-border/40 bg-secondary/20 p-2 text-sm"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {e.event_type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatStatusTransition(e.previous_status, e.new_status)}
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {new Date(e.created_at).toLocaleString()}
                  </span>
                </div>
                {e.note && <p className="text-xs mt-1 italic text-muted-foreground">{e.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) cancelDialog();
        }}
      >
        <DialogContent className={ACTION_DECISION_DIALOG_CLASS} {...decision.contentProps}>
          {meta && (
            <>
              <DialogHeader className="shrink-0 px-6">
                <DialogTitle ref={decision.titleRef} tabIndex={-1} className="outline-hidden">
                  {meta.title}
                </DialogTitle>
              </DialogHeader>
              <div
                role="region"
                aria-label={ACTION_DECISION_DETAILS_LABEL}
                tabIndex={0}
                className={ACTION_DECISION_BODY_CLASS}
              >
                <ActionDecisionSummary row={row} growName={growName} names={targetNames} />
                <DialogDescription>
                  {meta.effect}
                  <span className="mt-1 block">{meta.after}</span>
                </DialogDescription>
                <div className="space-y-2">
                  <Label htmlFor="detail-action-note">{meta.label}</Label>
                  <Textarea
                    id="detail-action-note"
                    ref={decision.noteRef}
                    className={ACTION_DECISION_NOTE_CLASS}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={meta.placeholder}
                    readOnly={decision.saving}
                    rows={4}
                  />
                  <p className="text-xs text-muted-foreground">
                    Leave blank to confirm without a note. Notes are stored in the audit history and
                    cannot be edited.
                  </p>
                </div>
              </div>
              {decision.failureMessage && (
                <p
                  role="alert"
                  data-testid="action-decision-failure"
                  className="shrink-0 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-sm"
                >
                  {decision.failureMessage}
                </p>
              )}
              <DialogFooter className={ACTION_DECISION_FOOTER_CLASS}>
                <Button variant="ghost" onClick={cancelDialog}>
                  {dismissLabel ?? "Cancel"}
                </Button>
                <Button
                  onClick={confirmDialog}
                  disabled={
                    decision.saving || areActionQueueTransitionMutationsBlocked(rpcAvailability)
                  }
                >
                  {decision.saving ? ACTION_DECISION_SAVING_LABEL : meta.confirmLabel}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={outcomeDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setOutcomeDialogOpen(false);
            setOutcomeStatus("");
            setOutcomeNote("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Outcome</DialogTitle>
            <DialogDescription>
              Record what happened after the follow-up re-check. This is grower observation only —
              no automation is triggered.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="outcome-status-select">Outcome</Label>
              <Select
                value={outcomeStatus}
                onValueChange={(v) => setOutcomeStatus(v as OutcomeStatus)}
              >
                <SelectTrigger id="outcome-status-select" data-testid="outcome-status-select">
                  <SelectValue placeholder="Select outcome…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="improved">Improved</SelectItem>
                  <SelectItem value="unchanged">Unchanged</SelectItem>
                  <SelectItem value="worsened">Worsened</SelectItem>
                  <SelectItem value="more_data_needed">More data needed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="outcome-note">Note (optional)</Label>
              <Textarea
                id="outcome-note"
                data-testid="outcome-note"
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="Optional — describe what you observed."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setOutcomeDialogOpen(false);
                setOutcomeStatus("");
                setOutcomeNote("");
              }}
            >
              Cancel
            </Button>
            <Button disabled={!outcomeStatus || outcomeBusy} onClick={recordOutcome}>
              Record Outcome
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to={actionsPath()}
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <ArrowLeft className="h-4 w-4" /> Back to Action Queue
    </Link>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-muted-foreground uppercase tracking-wider text-[10px]">{label}</dt>
      <dd className={mono ? "font-mono text-[11px] break-all" : ""}>{value}</dd>
    </div>
  );
}

function IdField({
  label,
  id,
  to,
  displayLabel,
  "data-testid": testId,
}: {
  label: string;
  id: string;
  to: string | null;
  displayLabel?: string;
  "data-testid"?: string;
}) {
  const visible = displayLabel ?? id;
  const isPlainText = displayLabel !== undefined;
  return (
    <div data-testid={testId}>
      <dt className="text-muted-foreground uppercase tracking-wider text-[10px]">{label}</dt>
      <dd className={isPlainText ? "text-[11px]" : "font-mono text-[11px] break-all"}>
        {to ? (
          <Link to={to} className="text-primary hover:underline">
            {visible}
          </Link>
        ) : (
          <span>{visible}</span>
        )}
      </dd>
    </div>
  );
}
