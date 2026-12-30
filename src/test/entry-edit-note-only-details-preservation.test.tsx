/**
 * A note-only Timeline edit on an entry that is not linked to Quick Log must
 * keep every other stored details field byte-for-byte, including numbers and
 * empty values.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";

const { from, toastError } = vi.hoisted(() => ({ from: vi.fn(), toastError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock("@/components/DiaryStressObservationsSection", () => ({ default: () => null }));

import EntryEditDialog from "@/components/EntryEditDialog";

type Entry = NonNullable<ComponentProps<typeof EntryEditDialog>["entry"]>;
type Patch = Partial<Entry>;

const elementPrototype = Element.prototype as Element & {
  hasPointerCapture?: () => boolean;
  setPointerCapture?: () => void;
  releasePointerCapture?: () => void;
  scrollIntoView?: () => void;
};
elementPrototype.hasPointerCapture ??= () => false;
elementPrototype.setPointerCapture ??= () => {};
elementPrototype.releasePointerCapture ??= () => {};
elementPrototype.scrollIntoView ??= () => {};

const STORED_DETAILS = {
  event_type: "watering",
  ph: 6.2,
  runoff: "",
  watering: "1L",
  nested: { ml: 1000 },
};

function fixture(): Entry {
  return {
    id: "synthetic-entry-note-only",
    note: "Original observation",
    photo_url: null,
    stage: "veg",
    details: structuredClone(STORED_DETAILS),
    entry_at: "2026-10-20T12:00:00.000Z",
    plant_id: "synthetic-plant-note-only",
  };
}

function persistence(initial: Entry) {
  let stored = structuredClone(initial);
  const updates: Patch[] = [];
  from.mockImplementation((table: string) => {
    expect(table).toBe("diary_entries");
    return {
      update(patch: Patch) {
        const serialized = JSON.parse(JSON.stringify(patch)) as Patch;
        updates.push(serialized);
        return {
          eq(column: string, id: string) {
            expect([column, id]).toEqual(["id", initial.id]);
            return {
              select(columns: string) {
                expect(columns).toBe("id");
                return {
                  async maybeSingle() {
                    stored = { ...stored, ...serialized };
                    return { data: { id: stored.id }, error: null };
                  },
                };
              },
            };
          },
        };
      },
    };
  });
  return { updates, read: () => structuredClone(stored) };
}

beforeEach(() => {
  from.mockReset();
  toastError.mockReset();
});

describe("Timeline editor note-only details preservation", () => {
  it("keeps stored structured details byte-for-byte when only the note changes", async () => {
    const store = persistence(fixture());
    const onSaved = vi.fn();
    render(<EntryEditDialog entry={store.read()} open onOpenChange={() => {}} onSaved={onSaved} />);

    fireEvent.change(screen.getByDisplayValue("Original observation"), {
      target: { value: "Edited observation" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

    expect(store.updates).toHaveLength(1);
    expect(store.updates[0]?.note).toBe("Edited observation");
    expect(JSON.stringify(store.updates[0]?.details)).toBe(JSON.stringify(STORED_DETAILS));
    expect(store.updates[0]?.details).toEqual(STORED_DETAILS);
    expect(store.read().details).toEqual(STORED_DETAILS);
    expect(typeof (store.read().details as { ph: unknown }).ph).toBe("number");
    expect((store.read().details as { runoff: unknown }).runoff).toBe("");
  });
});
