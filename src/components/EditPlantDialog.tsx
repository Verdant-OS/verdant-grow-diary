import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/store/auth";
import { buildPlantTypeUpdate } from "@/lib/plantTypeRules";
import {
  plantStartDateInputMax,
  plantStartDateInputToIso,
  plantStartDateInputValue,
  plantStartDateSaveMessage,
} from "@/lib/plantStartDateRules";
import { useTents } from "@/hooks/use-tents";
import { SimilarNameWarningNote } from "@/components/SimilarNameWarningNote";
import { useGrows } from "@/store/grows";
import {
  buildPlantStageFollowUp,
  plantStageFollowUpFailureMessage,
} from "@/lib/plantStageFollowUpRules";
import { applyPlantStageFollowUp } from "@/lib/plantStageFollowUpService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pencil, Camera, ImagePlus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

import PlantPhoto from "@/components/PlantPhoto";
import {
  validatePlantProfilePhotoFile,
  PLANT_PROFILE_PHOTO_ALLOWED_MIME,
  type PlantProfilePhotoMime,
} from "@/lib/plantProfilePhotoFileRules";
import {
  uploadPlantProfilePhoto,
  removeUploadedPlantProfilePhoto,
} from "@/lib/plantProfilePhotoUploadService";
import { retirePreviousPlantProfilePhoto } from "@/lib/plantProfilePhotoReplacementCleanupService";
import { usePlantProfilePhotoPreview } from "@/hooks/usePlantProfilePhotoPreview";
import PlantProfilePhotoPreview from "@/components/PlantProfilePhotoPreview";
import {
  PLANT_EDIT_TENTS_LOADING_MESSAGE,
  PLANT_EDIT_TENTS_UNAVAILABLE_MESSAGE,
  PLANT_EDIT_TENT_UNKNOWN_PLACEHOLDER,
  buildPlantEditGrowIdFromTent,
  buildPlantEditTentUpdate,
  formatPlantEditSaveError,
  nextPlantEditTentSelectValue,
  normalizePlantEditTentSelectValue,
  resolvePlantEditTentOptions,
} from "@/lib/plantEditSaveRules";
import {
  PLANT_HEALTH_NOT_ASSESSED_LABEL,
  PLANT_HEALTH_NOT_ASSESSED_OPTION,
  buildPlantHealthEditUpdate,
  editablePlantHealth,
  plantHealthFromSelectValue,
} from "@/lib/plantHealthRules";

/**
 * Edits an existing plant's user-facing fields. Profile photo is now
 * a native camera / library upload — the grower never has to find or
 * enter a link. See docs/plant-profile-photo-upload-v1.md.
 *
 * RLS enforces ownership; user_id is never touched here. grow_id is only
 * written when re-homing from an empty-grow tent fallback (copy from the
 * selected tent). The save writes only to `plants` and only uploads to
 * the private `diary-photos` bucket. After a stage change it may OFFER to
 * move a lagging tent/grow `stage` along; that write happens only if the
 * grower taps the prompt's action (plantStageFollowUpService). No alerts,
 * Action Queue, sensor, AI, Edge Function, or device writes.
 */
const STAGES = [
  { value: "seedling", label: "Seedling" },
  { value: "veg", label: "Vegetative" },
  { value: "flower", label: "Flowering" },
  { value: "flush", label: "Flushing" },
  { value: "harvest", label: "Harvest" },
  { value: "cure", label: "Cure" },
];

const HEALTH = [
  { value: "healthy", label: "Healthy" },
  { value: "watch", label: "Watch" },
  { value: "issue", label: "Issue" },
];

const ACCEPT_ATTR = PLANT_PROFILE_PHOTO_ALLOWED_MIME.join(",");

interface Plant {
  id: string;
  name: string;
  strain?: string | null;
  stage: string;
  health?: string | null;
  startedAt?: string | null;
  tentId?: string | null;
  growId?: string | null;
  lastNote?: string | null;
  photo?: string | null;
  plantType?: string | null;
}

interface Props {
  plant: Plant;
  trigger?: React.ReactNode;
}

interface SelectedPhoto {
  file: File;
  mime: PlantProfilePhotoMime;
}

export default function EditPlantDialog({ plant, trigger }: Props) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: loadedTents, isError: tentsFailed } = useTents();
  // Undefined means "not known yet", which is different from "no tents".
  const tentsLoaded = loadedTents !== undefined;
  const allTents = useMemo(() => loadedTents ?? [], [loadedTents]);
  const { grows: knownGrows, refresh: refreshGrows } = useGrows();
  const tentOptions = useMemo(
    () =>
      resolvePlantEditTentOptions(
        allTents as Array<{ id: string; name: string; grow_id: string | null }>,
        plant.growId ?? null,
      ),
    [allTents, plant.growId],
  );
  const tents = tentOptions.tents;
  const availableTentIds = useMemo(() => tents.map((t) => t.id), [tents]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [clearPhoto, setClearPhoto] = useState(false);
  const [selected, setSelected] = useState<SelectedPhoto | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const tentChangedByGrower = useRef(false);

  const [form, setForm] = useState({
    name: plant.name ?? "",
    strain: plant.strain ?? "",
    stage: plant.stage ?? "seedling",
    health: editablePlantHealth(plant.health),
    tent_id: normalizePlantEditTentSelectValue(plant.tentId, availableTentIds),
    started_at: plantStartDateInputValue(plant.startedAt),
    last_note: plant.lastNote ?? "",
    plant_type: plant.plantType ?? "unknown",
  });

  function resetLocalPhotoState() {
    setSelected(null);
    setClearPhoto(false);
    setPhotoErr(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (libraryInputRef.current) libraryInputRef.current.value = "";
  }

  useEffect(() => {
    if (open) {
      setForm({
        name: plant.name ?? "",
        strain: plant.strain ?? "",
        stage: plant.stage ?? "seedling",
        health: editablePlantHealth(plant.health),
        tent_id: normalizePlantEditTentSelectValue(plant.tentId, availableTentIds),
        started_at: plantStartDateInputValue(plant.startedAt),
        last_note: plant.lastNote ?? "",
        plant_type: plant.plantType ?? "unknown",
      });
      tentChangedByGrower.current = false;
      resetLocalPhotoState();
    } else {
      resetLocalPhotoState();
    }
    // Also reset when the target plant id changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, plant.id]);

  // Tents can arrive after the dialog opens. Only the picker follows them:
  // resetting the whole form here would discard what the grower typed.
  const availableTentKey = availableTentIds.join("|");
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      tent_id: nextPlantEditTentSelectValue({
        current: prev.tent_id,
        changedByGrower: tentChangedByGrower.current,
        storedTentId: plant.tentId,
        availableTentIds,
      }),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableTentKey]);

  // Object-URL lifecycle (create + decode-probe + revoke) is owned by
  // the preview hook so unsupported HEIC/HEIF browsers see the
  // accessible "photo selected" fallback instead of a broken image.
  const { preview } = usePlantProfilePhotoPreview({
    file: selected?.file ?? null,
    mimeType: selected?.mime ?? null,
  });

  function onFileChosen(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    const v = validatePlantProfilePhotoFile(file);
    if (v.ok === false) {
      setPhotoErr(v.message);
      return;
    }
    setSelected({ file, mime: v.mime });
    setPhotoErr(null);
    setClearPhoto(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!user) {
      toast.error("Not signed in");
      return;
    }
    // Validate the calendar start date before any upload or write
    // (QA 2026-09-24, BUG-004/005), but only when the grower changed it: an
    // unchanged prefill is never rewritten, and a stored future date must
    // not block an unrelated edit (CodeRabbit review on #1683).
    let startedAtIso: string | null = null;
    if (form.started_at && form.started_at !== plantStartDateInputValue(plant.startedAt)) {
      const startedAt = plantStartDateInputToIso(form.started_at, new Date());
      if (startedAt.ok !== true) {
        toast.error(plantStartDateSaveMessage(startedAt.reason));
        return;
      }
      startedAtIso = startedAt.iso;
    }
    setBusy(true);

    let uploadedPath: string | null = null;
    let newReference: string | null = null;
    try {
      if (selected) {
        const result = await uploadPlantProfilePhoto({
          file: selected.file,
          mime: selected.mime,
          userId: user.id,
          plantId: plant.id,
          growId: plant.growId ?? null,
        });
        uploadedPath = result.path;
        newReference = result.reference;
      }
    } catch {
      setBusy(false);
      setPhotoErr("Upload failed. Try again in a moment.");
      return;
    }

    // Never re-submit a stale tent_id that is not in the selectable list —
    // plants UPDATE RLS WITH CHECK rejects missing tents and previously
    // blocked every field change (including stage → Flowering).
    const resolvedTentId =
      form.tent_id === "none" || !availableTentIds.includes(form.tent_id) ? null : form.tent_id;
    const selectedTent = resolvedTentId ? tents.find((t) => t.id === resolvedTentId) : undefined;
    const growPatch = buildPlantEditGrowIdFromTent({
      selectedTentId: resolvedTentId,
      selectedTentGrowId: selectedTent?.grow_id ?? null,
      plantGrowId: plant.growId ?? null,
      usedGrowFallback: tentOptions.usedGrowFallback,
    });

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      strain: form.strain.trim(),
      stage: form.stage,
      ...buildPlantHealthEditUpdate(plant.health, form.health),
      ...buildPlantEditTentUpdate({ tentsLoaded, selectedTentId: resolvedTentId }),
      last_note: form.last_note.trim() || null,
      ...buildPlantTypeUpdate(plant.plantType, form.plant_type),
      ...(growPatch ?? {}),
    };
    if (newReference) {
      payload.photo_url = newReference;
    } else if (clearPhoto) {
      payload.photo_url = null;
    }
    if (startedAtIso) {
      payload.started_at = startedAtIso;
    }

    const { error } = await supabase
      .from("plants")
      .update(payload as never)
      .eq("id", plant.id);

    if (error) {
      // Clean up orphan upload; keep old plant photo untouched.
      if (uploadedPath) {
        await removeUploadedPlantProfilePhoto(uploadedPath);
      }
      setBusy(false);
      setPhotoErr(null);
      // Fail closed with the real PostgREST / trigger message so RLS and
      // constraint failures are diagnosable (was: opaque retry toast).
      toast.error(formatPlantEditSaveError(error));
      return;
    }

    // Attempt to retire the previous private storage object. The
    // plant update above is the source of truth; cleanup is
    // secondary and must never roll back a successful save.
    let cleanupToast: { kind: "success" | "info"; msg: string } | null = null;
    if (newReference) {
      const cleanup = await retirePreviousPlantProfilePhoto({
        previousPhotoUrl: plant.photo ?? null,
        newPhotoUrl: newReference,
        authenticatedUserId: user.id,
        plantId: plant.id,
      });
      if (cleanup.status === "removed" || cleanup.status === "not_needed") {
        cleanupToast = { kind: "success", msg: "Plant photo updated." };
      } else if (cleanup.status === "protected" || cleanup.status === "skipped_for_safety") {
        cleanupToast = {
          kind: "info",
          msg: "Plant photo updated. The previous file was left in storage for safety.",
        };
      } else {
        cleanupToast = {
          kind: "info",
          msg: "Plant photo updated. The previous file could not be removed.",
        };
      }
    }

    setBusy(false);
    if (newReference && cleanupToast) {
      if (cleanupToast.kind === "success") toast.success(cleanupToast.msg);
      else toast.message(cleanupToast.msg);
    } else if (!newReference) {
      toast.success("Plant updated");
    }
    qc.invalidateQueries({ queryKey: ["plants"] });
    qc.invalidateQueries({ queryKey: ["grow", "plants"] });
    qc.invalidateQueries({ queryKey: ["grow", "plant", plant.id] });
    qc.invalidateQueries({ queryKey: ["tent-detail"] });
    // Plant, tent and grow store their own stage. Offer (never force) to bring
    // a lagging tent/grow along so headers and alert targets agree (#12).
    const tentRow = (
      allTents as Array<{ id: string; name?: string | null; stage?: string | null }>
    ).find((t) => t.id === resolvedTentId);
    // The same save may re-home the plant to the selected tent's grow.
    const savedGrowId = growPatch?.grow_id ?? plant.growId;
    const growRow = knownGrows?.find((g) => g.id === savedGrowId);
    const followUp = buildPlantStageFollowUp({
      plantName: form.name || plant.name,
      previousStage: plant.stage ?? null,
      newStage: form.stage,
      tent: tentRow
        ? { id: tentRow.id, name: tentRow.name ?? null, stage: tentRow.stage ?? null }
        : null,
      grow: growRow
        ? { id: growRow.id, name: growRow.name ?? null, stage: growRow.stage ?? null }
        : null,
    });
    if (followUp) {
      toast.message(followUp.message, {
        id: `plant-stage-follow-up-${plant.id}`,
        duration: 15000,
        action: {
          label: followUp.actionLabel,
          onClick: () => {
            void applyPlantStageFollowUp(followUp).then((result) => {
              qc.invalidateQueries({ queryKey: ["tents"] });
              qc.invalidateQueries({ queryKey: ["grow", "tents"] });
              qc.invalidateQueries({ queryKey: ["grow", "tent"] });
              qc.invalidateQueries({ queryKey: ["tent-detail"] });
              qc.invalidateQueries({ queryKey: ["grow", "plant"] });
              void refreshGrows?.();
              const failure = plantStageFollowUpFailureMessage(result);
              if (failure) {
                toast.error(failure);
              } else {
                toast.success("Stage updated.");
              }
            });
          },
        },
      });
    }
    resetLocalPhotoState();
    setOpen(false);
  }

  const previewName = form.name || plant.name;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" variant="outline" className="gap-1" data-testid="edit-plant-trigger">
            <Pencil className="h-4 w-4" /> Edit Plant
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        className="glass max-w-md w-[calc(100%-1.5rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto flex flex-col gap-4 top-4 translate-y-0 sm:top-[50%] sm:translate-y-[-50%] sm:max-h-[min(90vh,calc(100dvh-2rem))]"
        data-testid="edit-plant-dialog"
      >
        <DialogHeader>
          <DialogTitle className="font-display">Edit plant</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-3">
          <div>
            <Label>Profile photo for {previewName}</Label>
            <div className="flex items-start gap-3 mt-1">
              <div className="h-20 w-20 rounded-lg overflow-hidden border border-border/60 flex-shrink-0">
                {selected ? (
                  <PlantProfilePhotoPreview
                    state={preview}
                    altName={previewName}
                    onReplace={() => libraryInputRef.current?.click()}
                    onRemove={() => {
                      setSelected(null);
                      if (cameraInputRef.current) cameraInputRef.current.value = "";
                      if (libraryInputRef.current) libraryInputRef.current.value = "";
                    }}
                    testId="edit-plant-photo-preview"
                  />
                ) : (
                  <PlantPhoto
                    src={clearPhoto ? null : plant.photo}
                    alt={`Current profile photo for ${previewName}`}
                    className="h-full w-full"
                    iconClassName="h-4 w-4"
                    caption=""
                    ctaLabel={null}
                    testId="edit-plant-photo-preview"
                  />
                )}
              </div>
              <div className="flex-1 grid gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1 min-h-[44px]"
                    onClick={() => cameraInputRef.current?.click()}
                    data-testid="edit-plant-photo-camera"
                    aria-label="Take a photo of this plant"
                  >
                    <Camera className="h-4 w-4" /> Take Photo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1 min-h-[44px]"
                    onClick={() => libraryInputRef.current?.click()}
                    data-testid="edit-plant-photo-library"
                    aria-label="Choose a photo from your library"
                  >
                    <ImagePlus className="h-4 w-4" /> Choose from Library
                  </Button>
                </div>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept={ACCEPT_ATTR}
                  capture="environment"
                  className="sr-only"
                  aria-hidden="true"
                  tabIndex={-1}
                  onChange={(e) => onFileChosen(e.target.files)}
                  data-testid="edit-plant-photo-camera-input"
                />
                <input
                  ref={libraryInputRef}
                  type="file"
                  accept={ACCEPT_ATTR}
                  className="sr-only"
                  aria-hidden="true"
                  tabIndex={-1}
                  onChange={(e) => onFileChosen(e.target.files)}
                  data-testid="edit-plant-photo-library-input"
                />
                {selected ? (
                  <div
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                    aria-live="polite"
                    data-testid="edit-plant-photo-selected"
                  >
                    <span>Photo ready to upload</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      onClick={() => libraryInputRef.current?.click()}
                      data-testid="edit-plant-photo-replace"
                    >
                      Replace
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 gap-1"
                      onClick={() => {
                        setSelected(null);
                        if (cameraInputRef.current) cameraInputRef.current.value = "";
                        if (libraryInputRef.current) libraryInputRef.current.value = "";
                      }}
                      data-testid="edit-plant-photo-remove-selection"
                    >
                      <X className="h-3.5 w-3.5" /> Remove
                    </Button>
                  </div>
                ) : plant.photo && !clearPhoto ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 gap-1 self-start"
                    onClick={() => setClearPhoto(true)}
                    data-testid="edit-plant-photo-clear"
                  >
                    <X className="h-3.5 w-3.5" /> Clear photo
                  </Button>
                ) : clearPhoto ? (
                  <div
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                    data-testid="edit-plant-photo-cleared"
                  >
                    <span>Photo will be cleared on save</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      onClick={() => setClearPhoto(false)}
                      data-testid="edit-plant-photo-undo-clear"
                    >
                      Undo
                    </Button>
                  </div>
                ) : null}
                <p className="text-[11px] text-muted-foreground">
                  This updates the plant profile photo. It does not add a timeline log. Replacing
                  the profile photo does not delete older diary photos.
                </p>
                {photoErr && (
                  <p
                    role="alert"
                    className="text-xs text-destructive"
                    data-testid="edit-plant-photo-error"
                  >
                    {photoErr}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div>
            <Label>Name</Label>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              data-testid="edit-plant-name"
            />
            <SimilarNameWarningNote
              entity="plant"
              candidate={form.name}
              growId={plant.growId ?? null}
              excludeId={plant.id}
              testId="edit-plant-similar-name"
            />
          </div>
          <div>
            <Label>Strain</Label>
            <Input
              value={form.strain}
              onChange={(e) => setForm({ ...form, strain: e.target.value })}
              data-testid="edit-plant-strain"
            />
          </div>
          <div>
            <Label>Tent</Label>
            <Select
              value={tentsLoaded ? form.tent_id : ""}
              disabled={!tentsLoaded}
              onValueChange={(v) => {
                // The picker can report "" while its options change. That is
                // never a choice the grower made.
                if (!v) return;
                tentChangedByGrower.current = true;
                setForm({ ...form, tent_id: v });
              }}
            >
              <SelectTrigger data-testid="edit-plant-tent">
                <SelectValue
                  placeholder={
                    tentsFailed
                      ? PLANT_EDIT_TENT_UNKNOWN_PLACEHOLDER
                      : PLANT_EDIT_TENTS_LOADING_MESSAGE
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No tent</SelectItem>
                {tents.map((t: { id: string; name: string }) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!tentsLoaded && tentsFailed && (
              <p
                role="status"
                className="text-[11px] text-muted-foreground mt-1"
                data-testid="edit-plant-tents-unavailable"
              >
                {PLANT_EDIT_TENTS_UNAVAILABLE_MESSAGE}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Stage</Label>
              <Select value={form.stage} onValueChange={(v) => setForm({ ...form, stage: v })}>
                <SelectTrigger>
                  <SelectValue />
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
            <div>
              <Label>Health</Label>
              <Select
                value={form.health}
                onValueChange={(v) => setForm({ ...form, health: plantHealthFromSelectValue(v) })}
              >
                <SelectTrigger>
                  <SelectValue placeholder={PLANT_HEALTH_NOT_ASSESSED_LABEL} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PLANT_HEALTH_NOT_ASSESSED_OPTION}>
                    {PLANT_HEALTH_NOT_ASSESSED_LABEL}
                  </SelectItem>
                  {HEALTH.map((h) => (
                    <SelectItem key={h.value} value={h.value}>
                      {h.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Type</Label>
            <Select
              value={form.plant_type}
              onValueChange={(v) => setForm({ ...form, plant_type: v })}
            >
              <SelectTrigger data-testid="edit-plant-type-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unknown">Not sure</SelectItem>
                <SelectItem value="autoflower">Autoflower</SelectItem>
                <SelectItem value="photoperiod">Photoperiod</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground mt-1">
              Autoflower vs photoperiod — keeps AI guidance gentle and pheno comparisons honest.
            </p>
          </div>
          <div>
            <Label>Started at</Label>
            <Input
              type="date"
              // An unchanged stored date (even a legacy future one) must not
              // trip the browser's own limit and block unrelated edits.
              max={
                form.started_at === plantStartDateInputValue(plant.startedAt)
                  ? undefined
                  : plantStartDateInputMax(new Date())
              }
              value={form.started_at}
              onChange={(e) => setForm({ ...form, started_at: e.target.value })}
            />
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea
              value={form.last_note}
              onChange={(e) => setForm({ ...form, last_note: e.target.value })}
              rows={3}
              data-testid="edit-plant-notes"
            />
          </div>
          <Button
            disabled={busy}
            className="gradient-leaf text-primary-foreground gap-1"
            data-testid="edit-plant-submit"
            aria-live="polite"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
