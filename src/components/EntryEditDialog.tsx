import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { Loader2, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { STAGES } from "@/lib/grow";
import {
  TIMELINE_STAGE_NOT_RECORDED_LABEL,
  timelineStagePresentationLabel,
} from "@/lib/timelineStagePresentationRules";
import { toast } from "sonner";
import DiaryStressObservationsSection from "@/components/DiaryStressObservationsSection";
import {
  isLinkedQuickLogDiaryDetails,
  LINKED_QUICKLOG_REVISION_COPY,
} from "@/lib/diaryEntryRemovalRules";

interface Entry {
  id: string;
  note: string;
  photo_url: string | null;
  stage: string | null;
  details: Record<string, unknown>;
  entry_at: string;
  plant_id?: string | null;
}

interface Props {
  entry: Entry | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved?: (updated: Partial<Entry> & { id: string }) => void;
  onDeleted?: (id: string) => void;
}

const SUGGESTED_KEYS = ["ph", "ec", "runoff", "watering", "nutrients", "training"];
// Radix Select items require a non-empty string; this UI token is never saved.
const UNRECORDED_STAGE_VALUE = "__unrecorded__";

const EVENT_TYPES = [
  { value: "observation", label: "Observation" },
  { value: "watering", label: "Watering" },
  { value: "feeding", label: "Feeding" },
  { value: "training", label: "Training" },
  { value: "defoliation", label: "Defoliation" },
  { value: "transplant", label: "Transplant" },
  { value: "measurement", label: "Measurement" },
  { value: "photo", label: "Photo" },
  { value: "diagnosis", label: "Diagnosis" },
  { value: "pest_disease", label: "Pest / Disease" },
  { value: "harvest", label: "Harvest" },
  { value: "other", label: "Other" },
];

export default function EntryEditDialog({ entry, open, onOpenChange, onSaved, onDeleted }: Props) {
  const [note, setNote] = useState("");
  const [stage, setStage] = useState<string | null>(null);
  const [stageChanged, setStageChanged] = useState(false);
  const [eventType, setEventType] = useState<string>("observation");
  const [rows, setRows] = useState<{ key: string; value: string }[]>([]);
  const [detailsDirty, setDetailsDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!entry || !open) return;
    setNote(entry.note || "");
    setStage(entry.stage ?? null);
    setStageChanged(false);
    setDetailsDirty(false);
    const d = entry.details || {};
    const inferred =
      typeof d.event_type === "string" && d.event_type
        ? d.event_type
        : entry.photo_url
          ? "photo"
          : "observation";
    setEventType(inferred);
    setRows(
      Object.entries(d)
        .filter(([k]) => k !== "event_type")
        .map(([key, value]) => ({ key, value: String(value ?? "") })),
    );
  }, [entry, open]);

  function setRow(i: number, patch: Partial<{ key: string; value: string }>) {
    setDetailsDirty(true);
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function addRow(key = "") {
    setDetailsDirty(true);
    setRows((rs) => [...rs, { key, value: "" }]);
  }
  function removeRow(i: number) {
    setDetailsDirty(true);
    setRows((rs) => rs.filter((_, idx) => idx !== i));
  }

  async function save() {
    if (!entry) return;
    if (isLinkedQuickLogDiaryDetails(entry.details)) {
      toast.error(LINKED_QUICKLOG_REVISION_COPY);
      return;
    }
    if (!note.trim()) {
      toast.error("Note can't be empty");
      return;
    }
    setBusy(true);
    let details: Record<string, unknown>;
    if (!detailsDirty) {
      // Note-only (and stage-only) saves keep stored details byte-for-byte.
      details = entry.details || {};
    } else {
      const rebuilt: Record<string, string> = {};
      if (eventType) rebuilt.event_type = eventType;
      for (const r of rows) {
        const k = r.key.trim();
        const v = r.value.trim();
        if (k && k !== "event_type" && v) rebuilt[k] = v;
      }
      details = rebuilt;
    }
    // An unrelated edit must not invent, normalize, or overwrite historical stage.
    const patch = { note: note.trim(), ...(stageChanged ? { stage } : {}), details };
    const { data: updated, error } = await supabase
      .from("diary_entries")
      .update({ ...patch, details: details as NonNullable<Json> })
      .eq("id", entry.id)
      .select("id")
      .maybeSingle();
    setBusy(false);
    if (error || updated?.id !== entry.id) {
      toast.error("Couldn't update this entry. Please try again.");
      return;
    }
    toast.success("Entry updated");
    onSaved?.({ id: entry.id, ...patch });
    onOpenChange(false);
  }

  async function remove() {
    if (!entry) return;
    if (isLinkedQuickLogDiaryDetails(entry.details)) {
      toast.error(LINKED_QUICKLOG_REVISION_COPY);
      return;
    }
    if (!confirm("Delete this entry? This can't be undone.")) return;
    setDeleting(true);
    const { data: deleted, error } = await supabase
      .from("diary_entries")
      .delete()
      .eq("id", entry.id)
      .select("id")
      .maybeSingle();
    setDeleting(false);
    if (error || deleted?.id !== entry.id) {
      toast.error("Couldn't delete this entry. Please try again.");
      return;
    }
    toast.success("Entry deleted");
    onDeleted?.(entry.id);
    onOpenChange(false);
  }

  const usedKeys = new Set(rows.map((r) => r.key.trim()).filter(Boolean));
  const quickAdd = SUGGESTED_KEYS.filter((k) => !usedKeys.has(k));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Edit entry</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Stage</Label>
              <Select
                value={stage ?? UNRECORDED_STAGE_VALUE}
                onValueChange={(value) => {
                  setStage(value === UNRECORDED_STAGE_VALUE ? null : value);
                  setStageChanged(true);
                }}
              >
                <SelectTrigger aria-label="Stage">
                  <SelectValue placeholder={TIMELINE_STAGE_NOT_RECORDED_LABEL}>
                    {timelineStagePresentationLabel(stage)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNRECORDED_STAGE_VALUE}>
                    {TIMELINE_STAGE_NOT_RECORDED_LABEL}
                  </SelectItem>
                  {STAGES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Event type</Label>
              <Select
                value={eventType}
                onValueChange={(value) => {
                  setDetailsDirty(true);
                  setEventType(value);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Note</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Details</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => addRow()}
                className="h-7 px-2 text-xs"
              >
                <Plus className="h-3 w-3" /> Add
              </Button>
            </div>
            {rows.length === 0 && (
              <p className="text-xs text-muted-foreground mb-2">
                No details yet. Add measurements or actions below.
              </p>
            )}
            <div className="space-y-2">
              {rows.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={r.key}
                    onChange={(e) => setRow(i, { key: e.target.value })}
                    placeholder="key"
                    className="w-1/3"
                  />
                  <Input
                    value={r.value}
                    onChange={(e) => setRow(i, { value: e.target.value })}
                    placeholder="value"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeRow(i)}
                    aria-label="Remove detail"
                    className="h-9 w-9 shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            {quickAdd.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {quickAdd.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => addRow(k)}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-secondary/60 border border-border/40 capitalize hover:bg-secondary"
                  >
                    + {k}
                  </button>
                ))}
              </div>
            )}
          </div>

          {entry && (
            <DiaryStressObservationsSection
              diaryEntryId={entry.id}
              plantId={entry.plant_id ?? null}
            />
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={remove}
            disabled={deleting || busy}
            className="text-destructive hover:text-destructive"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Delete
          </Button>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={save}
              disabled={busy}
              className="gradient-leaf text-primary-foreground"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
