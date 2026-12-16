/**
 * QuickLogEntryIntegrityControls — "Correct" / "Retract" affordances for a
 * single Quick Log entry (issue #786).
 *
 * Safety:
 *   - Append-only: both actions call SECURITY DEFINER RPCs that write an
 *     immutable revision ledger row. Nothing here deletes anything.
 *   - Retraction always goes through an explicit confirmation dialog with a
 *     required reason chip; the copy states the entry is removed from active
 *     history but retained in the audit trail.
 *   - Hidden when no Quick Log handle can be resolved (legacy/plain diary
 *     rows keep their existing Edit / Remove controls, untouched).
 *   - No entitlement/plan gating — identical for every plan.
 *   - Fixed copy; never echoes raw DB errors.
 */
import { useId, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PencilLine, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useTemperatureUnitPreference } from "@/hooks/useTemperatureUnitPreference";
import { convertTypedTemperatureToCelsius } from "@/lib/quickLogTypedTemperatureRules";
import {
  convertCelsiusForDisplay,
  getTemperatureUnitSymbol,
} from "@/lib/temperatureUnitPreference";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  QUICKLOG_CORRECT_DIALOG_BODY,
  QUICKLOG_CORRECT_DIALOG_TITLE,
  QUICKLOG_CORRECTION_REASON_CHIPS,
  QUICKLOG_RETRACT_CONFIRM_LABEL,
  QUICKLOG_RETRACT_DIALOG_BODY,
  QUICKLOG_RETRACT_DIALOG_TITLE,
  QUICKLOG_RETRACTION_REASON_CHIPS,
  QUICKLOG_REVISION_NOTE_MAX_LENGTH,
  QUICKLOG_REVISION_REASON_LABELS,
  quickLogCorrectionEnvironmentCheckReadingsNote,
  quickLogRevisionFailureCopy,
  type QuickLogCorrectionChanges,
  type QuickLogCorrectionSensorValues,
  type QuickLogCorrectionValueContext,
  type QuickLogRevisionReasonCode,
} from "@/lib/quick-log/quickLogRevisionRules";
import { quickLogCorrectionStructuredReadingsNote } from "@/lib/quickLogStructuredReadingRules";
import type { QuickLogEntryHandle } from "@/lib/quickLogRevisionService";
import { useQuickLogRevisionMutation } from "@/hooks/useQuickLogRevisionMutation";
import { useQuickLogCorrectionPlantOptions } from "@/hooks/useQuickLogCorrectionPlantOptions";
import {
  QUICKLOG_CORRECTION_PLANT_NOT_OFFERED_COPY,
  resolveQuickLogCorrectionPlantPick,
} from "@/lib/quickLogCorrectionPlantOptionRules";
import { useAuth } from "@/store/auth";
import {
  QUICKLOG_REVISION_INVALIDATION_KEY_CONTAINS,
  buildQuickLogRevisionInvalidationKeys,
} from "@/lib/quickLogRevisionInvalidationRules";
import { cn } from "@/lib/utils";

export interface QuickLogEntryIntegrityControlsProps {
  handle: QuickLogEntryHandle;
  /** Current values used to prefill the correction form. */
  currentNote?: string | null;
  currentOccurredAt?: string | null;
  currentPlantId?: string | null;
  /** Volume, dose, or sensor values for this entry type. Omitted for other types. */
  correctionValues?: QuickLogCorrectionValueContext | null;
  /** Saved `details`; Environment checks get a note on readings the dialog has no field for. */
  environmentCheckDetails?: unknown;
  /**
   * Invalidation scope (best-effort; broad prefixes are used regardless).
   * These come from the screen, which may pass the active grow. The Plant
   * picker does not use them: it reads the entry's own row through `handle`.
   */
  plantId?: string | null;
  tentId?: string | null;
  growId?: string | null;
  onChanged?: () => void;
  className?: string;
}

function draftSensor(
  values: QuickLogCorrectionValueContext | null | undefined,
  key: keyof QuickLogCorrectionSensorValues,
): string {
  const value =
    values?.kind === "sensor" || values?.kind === "watering" ? values.sensor?.[key] : undefined;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function volumeDraftFrom(values: QuickLogCorrectionValueContext | null | undefined): string {
  if (
    (values?.kind === "watering" || values?.kind === "feeding") &&
    values.volumeMl != null &&
    Number.isFinite(values.volumeMl)
  ) {
    return String(values.volumeMl);
  }
  return "";
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

function RevisionInlineFailure({ reason, testId }: { reason: string | null; testId: string }) {
  if (!reason) return null;
  return (
    <p
      role="alert"
      data-testid={testId}
      className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-[12px] text-destructive"
    >
      {quickLogRevisionFailureCopy(reason)}
    </p>
  );
}

function ReasonChips({
  chips,
  selected,
  onSelect,
  testIdPrefix,
}: {
  chips: readonly QuickLogRevisionReasonCode[];
  selected: QuickLogRevisionReasonCode | null;
  onSelect: (r: QuickLogRevisionReasonCode) => void;
  testIdPrefix: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Reason">
      {chips.map((chip) => (
        <button
          key={chip}
          type="button"
          role="radio"
          aria-checked={selected === chip}
          data-testid={`${testIdPrefix}-reason-${chip}`}
          onClick={() => onSelect(chip)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs transition",
            selected === chip
              ? "border-primary bg-primary/15 text-primary"
              : "border-border/60 text-muted-foreground hover:bg-secondary/40",
          )}
        >
          {QUICKLOG_REVISION_REASON_LABELS[chip]}
        </button>
      ))}
    </div>
  );
}

export default function QuickLogEntryIntegrityControls(props: QuickLogEntryIntegrityControlsProps) {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;
  return (
    <RevisionControls
      key={JSON.stringify([
        ownerId,
        props.handle.growEventId ?? null,
        props.handle.diaryEntryId ?? null,
      ])}
      {...props}
      ownerId={ownerId}
    />
  );
}

function RevisionControls({
  handle,
  currentNote,
  currentOccurredAt,
  currentPlantId,
  correctionValues,
  environmentCheckDetails,
  plantId,
  tentId,
  growId,
  onChanged,
  className,
  ownerId,
}: QuickLogEntryIntegrityControlsProps & { ownerId: string | null }) {
  const queryClient = useQueryClient();
  const [correctOpen, setCorrectOpen] = useState(false);
  const [retractOpen, setRetractOpen] = useState(false);
  const { busy, unconfirmed, pendingKind, submit } = useQuickLogRevisionMutation(ownerId, handle);

  const [correctReason, setCorrectReason] = useState<QuickLogRevisionReasonCode | null>(null);
  const [retractReason, setRetractReason] = useState<QuickLogRevisionReasonCode | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>(currentNote ?? "");
  const [timeDraft, setTimeDraft] = useState<string>(toDatetimeLocalValue(currentOccurredAt));
  const [plantDraft, setPlantDraft] = useState<string>(currentPlantId ?? "");
  // A watering log saved with readings corrects its volume and readings together.
  const editsSensor =
    correctionValues?.kind === "sensor" ||
    (correctionValues?.kind === "watering" && correctionValues.sensor != null);
  const readingsNote = quickLogCorrectionEnvironmentCheckReadingsNote(environmentCheckDetails, {
    offersAirReadingFields: editsSensor,
  });
  // Structured soil/CO₂/PPFD readings are read-only until the correction RPC
  // is extended (spec quick-log-structured-sensor-readings §3.5).
  const structuredReadingsNote = quickLogCorrectionStructuredReadingsNote(environmentCheckDetails);
  const [volumeDraft, setVolumeDraft] = useState<string>(volumeDraftFrom(correctionValues));
  const [doseDraft, setDoseDraft] = useState<string>(
    correctionValues?.kind === "feeding" && correctionValues.doseAmount != null
      ? String(correctionValues.doseAmount)
      : "",
  );
  const temperatureUnit = useTemperatureUnitPreference();
  const [temperatureTouched, setTemperatureTouched] = useState(false);
  const [temperatureError, setTemperatureError] = useState<string | null>(null);
  const temperatureErrorId = useId();
  const [temperatureDraft, setTemperatureDraft] = useState<string>(() => {
    const stored = draftSensor(correctionValues, "temperature_c");
    if (stored === "") return "";
    const shown = convertCelsiusForDisplay(Number(stored), temperatureUnit);
    return shown === null ? stored : String(Math.round(shown * 100) / 100);
  });
  const [humidityDraft, setHumidityDraft] = useState<string>(
    draftSensor(correctionValues, "humidity_pct"),
  );
  const [vpdDraft, setVpdDraft] = useState<string>(draftSensor(correctionValues, "vpd_kpa"));
  const [explain, setExplain] = useState("");
  const [correctFailureReason, setCorrectFailureReason] = useState<string | null>(null);
  const [retractFailureReason, setRetractFailureReason] = useState<string | null>(null);

  // Only plants in the grow saved on this entry's own row: never the whole
  // account's roster, and never the grow the screen happens to be showing.
  const plantsQuery = useQuickLogCorrectionPlantOptions(correctOpen, ownerId, handle);

  const hasHandle = !!handle.growEventId || !!handle.diaryEntryId;
  const invalidate = useMemo(
    () => () => {
      const keys = buildQuickLogRevisionInvalidationKeys({
        growEventId: handle.growEventId ?? null,
        diaryEntryIds: handle.diaryEntryId ? [handle.diaryEntryId] : null,
        plantId,
        tentId,
        growId,
      });
      // Owner-prefixed keys (buildPrivateGrowQueryKey) cannot be matched by
      // prefix from pure code; match them by contained token instead so the
      // mounted root-zone/AI-context queries refresh too.
      void queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey.some(
            (part) =>
              typeof part === "string" &&
              QUICKLOG_REVISION_INVALIDATION_KEY_CONTAINS.includes(part),
          ),
      });
      for (const key of keys) {
        void queryClient.invalidateQueries({ queryKey: key as unknown[] });
      }
    },
    [queryClient, handle.growEventId, handle.diaryEntryId, plantId, tentId, growId],
  );

  if (!hasHandle) return null;

  const openCorrect = () => {
    setCorrectFailureReason(null);
    if (unconfirmed) {
      setCorrectOpen(true);
      return;
    }
    setNoteDraft(currentNote ?? "");
    setVolumeDraft(volumeDraftFrom(correctionValues));
    setDoseDraft(
      correctionValues?.kind === "feeding" && correctionValues.doseAmount != null
        ? String(correctionValues.doseAmount)
        : "",
    );
    setTemperatureTouched(false);
    setTemperatureError(null);
    setTemperatureDraft(() => {
      const stored = draftSensor(correctionValues, "temperature_c");
      if (stored === "") return "";
      const shown = convertCelsiusForDisplay(Number(stored), temperatureUnit);
      return shown === null ? stored : String(Math.round(shown * 100) / 100);
    });
    setHumidityDraft(draftSensor(correctionValues, "humidity_pct"));
    setVpdDraft(draftSensor(correctionValues, "vpd_kpa"));
    setTimeDraft(toDatetimeLocalValue(currentOccurredAt));
    setPlantDraft(currentPlantId ?? "");
    setExplain("");
    setCorrectReason(null);
    setCorrectOpen(true);
  };

  const rememberDefiniteFailure = (reason: string, setReason: (next: string | null) => void) => {
    // Ambiguous commits already render the same copy in the role="status"
    // recovery line. A second alert would duplicate that path.
    setReason(reason === "rpc_error" ? null : reason);
  };

  const submitCorrection = async () => {
    if (!correctReason) {
      toast.error("Pick a reason chip first.");
      return;
    }
    setCorrectFailureReason(null);
    const changes: QuickLogCorrectionChanges = {};
    if ((currentNote ?? "") !== noteDraft) changes.note = noteDraft;
    const originalTime = toDatetimeLocalValue(currentOccurredAt);
    if (timeDraft && timeDraft !== originalTime) {
      const parsed = new Date(timeDraft);
      if (!Number.isNaN(parsed.getTime())) changes.occurredAt = parsed.toISOString();
    }
    const plantPick = resolveQuickLogCorrectionPlantPick({
      pickedPlantId: plantDraft,
      currentPlantId,
      offered: plantsQuery.data,
      // An unconfirmed change is frozen and replayed as first sent.
      retryingUnconfirmed: unconfirmed,
    });
    if (plantPick.kind === "not_offered") {
      // The list was read again, or is being read, since the pick was made.
      // Nothing is sent; the select goes back to what it now shows.
      setPlantDraft(currentPlantId ?? "");
      toast.error(QUICKLOG_CORRECTION_PLANT_NOT_OFFERED_COPY);
      return;
    }
    if (plantPick.kind === "move") {
      changes.targetType = "plant";
      changes.targetId = plantPick.plantId;
    }
    if (
      correctionValues?.kind === "watering" ||
      (correctionValues?.kind === "feeding" && correctionValues.volumeMl != null)
    ) {
      const parsed = Number(volumeDraft);
      if (volumeDraft.trim() !== "" && parsed !== correctionValues.volumeMl) {
        changes.volumeMl = parsed;
        changes.volumeKind = correctionValues.kind;
      }
    }
    if (correctionValues?.kind === "feeding") {
      const parsed = Number(doseDraft);
      if (doseDraft.trim() !== "" && parsed !== correctionValues.doseAmount) {
        changes.doseAmount = parsed;
      }
    }
    if (editsSensor && correctionValues) {
      const sensor: QuickLogCorrectionSensorValues = {};
      const original = correctionValues.sensor ?? {};
      const convertedTemperature = temperatureTouched
        ? convertTypedTemperatureToCelsius(temperatureDraft, temperatureUnit)
        : null;
      if (convertedTemperature?.kind === "unconvertible") {
        setTemperatureError("Enter a temperature that can be saved.");
        return;
      }
      const temperature =
        convertedTemperature?.kind === "celsius" ? convertedTemperature.value : undefined;
      const humidity = humidityDraft.trim() === "" ? undefined : Number(humidityDraft);
      const vpd = vpdDraft.trim() === "" ? undefined : Number(vpdDraft);
      if (temperature !== undefined && temperature !== original.temperature_c) {
        sensor.temperature_c = temperature;
      }
      if (humidity !== undefined && humidity !== original.humidity_pct)
        sensor.humidity_pct = humidity;
      if (vpd !== undefined && vpd !== original.vpd_kpa) sensor.vpd_kpa = vpd;
      if (Object.keys(sensor).length > 0) changes.sensorValues = sensor;
    }
    const result = await submit("correction", correctReason, changes, explain);
    if (!result) return;
    if (!result.ok) {
      rememberDefiniteFailure(result.reason, setCorrectFailureReason);
      toast.error(quickLogRevisionFailureCopy(result.reason));
      return;
    }
    toast.success("Entry corrected. The original stays in its history.");
    setCorrectOpen(false);
    invalidate();
    onChanged?.();
  };

  const submitRetraction = async () => {
    if (!retractReason) {
      toast.error("Pick a reason chip first.");
      return;
    }
    setRetractFailureReason(null);
    const result = await submit("retraction", retractReason, {}, explain);
    if (!result) return;
    if (!result.ok) {
      rememberDefiniteFailure(result.reason, setRetractFailureReason);
      toast.error(quickLogRevisionFailureCopy(result.reason));
      return;
    }
    toast.success("Entry retracted. It stays in your audit trail.");
    setRetractOpen(false);
    invalidate();
    onChanged?.();
  };

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <button
        type="button"
        onClick={(ev) => {
          ev.stopPropagation();
          openCorrect();
        }}
        aria-label="Correct this Quick Log entry"
        data-testid="quicklog-entry-correct-button"
        disabled={busy || pendingKind === "retraction"}
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground hover:text-primary hover:bg-primary/10 transition"
      >
        <PencilLine className="h-3 w-3" />
        Correct
      </button>
      <button
        type="button"
        onClick={(ev) => {
          ev.stopPropagation();
          setRetractFailureReason(null);
          if (!unconfirmed) {
            setRetractReason(null);
            setExplain("");
          }
          setRetractOpen(true);
        }}
        aria-label="Retract this Quick Log entry"
        data-testid="quicklog-entry-retract-button"
        disabled={busy || pendingKind === "correction"}
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition"
      >
        <Undo2 className="h-3 w-3" />
        Retract
      </button>

      <Dialog
        open={correctOpen}
        onOpenChange={(open) => {
          if (busy) return;
          if (!open) setCorrectFailureReason(null);
          setCorrectOpen(open);
        }}
      >
        <DialogContent data-testid="quicklog-entry-correct-dialog">
          <DialogHeader>
            <DialogTitle>{QUICKLOG_CORRECT_DIALOG_TITLE}</DialogTitle>
            <DialogDescription>{QUICKLOG_CORRECT_DIALOG_BODY}</DialogDescription>
          </DialogHeader>
          {unconfirmed && <p role="status">{quickLogRevisionFailureCopy("rpc_error")}</p>}
          <RevisionInlineFailure
            reason={correctFailureReason}
            testId="quicklog-correct-inline-error"
          />
          <fieldset disabled={busy || unconfirmed} className="space-y-3">
            <ReasonChips
              chips={QUICKLOG_CORRECTION_REASON_CHIPS}
              selected={correctReason}
              onSelect={(reason) => {
                setCorrectFailureReason(null);
                setCorrectReason(reason);
              }}
              testIdPrefix="quicklog-correct"
            />
            {(correctionValues?.kind === "watering" ||
              (correctionValues?.kind === "feeding" && correctionValues.volumeMl != null)) && (
              <label className="block text-xs text-muted-foreground">
                Volume (ml)
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={volumeDraft}
                  onChange={(e) => {
                    setCorrectFailureReason(null);
                    setVolumeDraft(e.target.value);
                  }}
                  data-testid="quicklog-correct-volume-input"
                  className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
                />
              </label>
            )}
            {correctionValues?.kind === "feeding" && (
              <label className="block text-xs text-muted-foreground">
                Dose
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={doseDraft}
                  onChange={(e) => {
                    setCorrectFailureReason(null);
                    setDoseDraft(e.target.value);
                  }}
                  data-testid="quicklog-correct-dose-input"
                  className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
                />
              </label>
            )}
            {readingsNote && (
              <p
                className="text-xs text-muted-foreground"
                data-testid="quicklog-correct-readings-note"
              >
                {readingsNote}
              </p>
            )}
            {structuredReadingsNote && (
              <p
                className="text-xs text-muted-foreground"
                data-testid="quicklog-correct-structured-readings-note"
              >
                {structuredReadingsNote}
              </p>
            )}
            {editsSensor && (
              <div className="space-y-2">
                <label className="block text-xs text-muted-foreground">
                  Temperature ({getTemperatureUnitSymbol(temperatureUnit)})
                  <input
                    type="number"
                    step="any"
                    value={temperatureDraft}
                    onChange={(e) => {
                      setCorrectFailureReason(null);
                      setTemperatureError(null);
                      setTemperatureTouched(true);
                      setTemperatureDraft(e.target.value);
                    }}
                    aria-invalid={temperatureError ? true : undefined}
                    aria-describedby={temperatureError ? temperatureErrorId : undefined}
                    data-testid="quicklog-correct-temperature-input"
                    className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
                  />
                </label>
                {temperatureError && (
                  <p
                    id={temperatureErrorId}
                    role="alert"
                    className="text-xs text-destructive"
                    data-testid="quicklog-correct-temperature-error"
                  >
                    {temperatureError}
                  </p>
                )}
                <label className="block text-xs text-muted-foreground">
                  Humidity (%)
                  <input
                    type="number"
                    step="any"
                    value={humidityDraft}
                    onChange={(e) => {
                      setCorrectFailureReason(null);
                      setHumidityDraft(e.target.value);
                    }}
                    data-testid="quicklog-correct-humidity-input"
                    className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
                  />
                </label>
                <label className="block text-xs text-muted-foreground">
                  VPD (kPa)
                  <input
                    type="number"
                    step="any"
                    value={vpdDraft}
                    onChange={(e) => {
                      setCorrectFailureReason(null);
                      setVpdDraft(e.target.value);
                    }}
                    data-testid="quicklog-correct-vpd-input"
                    className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
                  />
                </label>
              </div>
            )}
            <label className="block text-xs text-muted-foreground">
              Note
              <textarea
                value={noteDraft}
                onChange={(e) => {
                  setCorrectFailureReason(null);
                  setNoteDraft(e.target.value);
                }}
                rows={3}
                data-testid="quicklog-correct-note-input"
                className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
              />
            </label>
            <label className="block text-xs text-muted-foreground">
              When it happened
              <input
                type="datetime-local"
                value={timeDraft}
                onChange={(e) => {
                  setCorrectFailureReason(null);
                  setTimeDraft(e.target.value);
                }}
                data-testid="quicklog-correct-time-input"
                className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
              />
            </label>
            <label className="block text-xs text-muted-foreground">
              Plant
              <select
                value={plantDraft}
                onChange={(e) => {
                  setCorrectFailureReason(null);
                  setPlantDraft(e.target.value);
                }}
                data-testid="quicklog-correct-plant-select"
                className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
              >
                <option value="">Keep current plant</option>
                {(plantsQuery.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-muted-foreground">
              Why (optional)
              <input
                type="text"
                value={explain}
                maxLength={QUICKLOG_REVISION_NOTE_MAX_LENGTH}
                onChange={(e) => {
                  setCorrectFailureReason(null);
                  setExplain(e.target.value);
                }}
                data-testid="quicklog-correct-explain-input"
                className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
              />
            </label>
          </fieldset>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCorrectFailureReason(null);
                setCorrectOpen(false);
              }}
              disabled={busy}
              data-testid="quicklog-correct-cancel"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void submitCorrection()}
              disabled={busy || !correctReason}
              data-testid="quicklog-correct-save"
            >
              Save correction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={retractOpen}
        onOpenChange={(open) => {
          if (busy) return;
          if (!open) setRetractFailureReason(null);
          setRetractOpen(open);
        }}
      >
        <AlertDialogContent data-testid="quicklog-entry-retract-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{QUICKLOG_RETRACT_DIALOG_TITLE}</AlertDialogTitle>
            <AlertDialogDescription>{QUICKLOG_RETRACT_DIALOG_BODY}</AlertDialogDescription>
          </AlertDialogHeader>
          {unconfirmed && <p role="status">{quickLogRevisionFailureCopy("rpc_error")}</p>}
          <RevisionInlineFailure
            reason={retractFailureReason}
            testId="quicklog-retract-inline-error"
          />
          <fieldset disabled={busy || unconfirmed} className="space-y-3">
            <ReasonChips
              chips={QUICKLOG_RETRACTION_REASON_CHIPS}
              selected={retractReason}
              onSelect={(reason) => {
                setRetractFailureReason(null);
                setRetractReason(reason);
              }}
              testIdPrefix="quicklog-retract"
            />
            <label className="block text-xs text-muted-foreground">
              Why (optional)
              <input
                type="text"
                value={explain}
                maxLength={QUICKLOG_REVISION_NOTE_MAX_LENGTH}
                onChange={(e) => {
                  setRetractFailureReason(null);
                  setExplain(e.target.value);
                }}
                data-testid="quicklog-retract-explain-input"
                className="mt-1 w-full rounded-md border border-border/60 bg-background p-2 text-sm"
              />
            </label>
          </fieldset>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy} data-testid="quicklog-retract-cancel">
              Keep entry
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="quicklog-retract-confirm"
              onClick={(ev) => {
                ev.preventDefault();
                void submitRetraction();
              }}
              disabled={busy || !retractReason}
            >
              {QUICKLOG_RETRACT_CONFIRM_LABEL}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </span>
  );
}

/** Compact "edited" disclosure badge for corrected entries. */
export function QuickLogEditedBadge({
  correctionCount,
  className,
}: {
  correctionCount: number;
  className?: string;
}) {
  if (correctionCount <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-border/60 bg-secondary/40 px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground",
        className,
      )}
      title={
        correctionCount === 1
          ? "Corrected once. The original values are kept in the audit history."
          : `Corrected ${correctionCount} times. The original values are kept in the audit history.`
      }
      data-testid="quicklog-entry-edited-badge"
    >
      edited
    </span>
  );
}
