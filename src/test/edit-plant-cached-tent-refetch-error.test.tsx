/**
 * Cached tents plus a failed background refetch must still count as loaded.
 * Picking Tent B or No tent must save that choice, not the stored tent.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditPlantDialog from "@/components/EditPlantDialog";

const backend = vi.hoisted(() => ({
  updates: [] as Array<{ id: string; payload: Record<string, unknown> }>,
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), message: vi.fn() }));
const tentsQuery = vi.hoisted(() => ({
  data: [
    { id: "tent-a", name: "Tent A", grow_id: "grow-a" },
    { id: "tent-b", name: "Tent B", grow_id: "grow-a" },
  ] as Array<{ id: string; name: string; grow_id: string }>,
  isLoading: false,
  isError: true,
  isSuccess: false,
}));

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

vi.mock("sonner", () => ({ toast }));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "owner-a" } }) }));
vi.mock("@/hooks/use-tents", () => ({ useTents: () => tentsQuery }));
vi.mock("@/components/PlantPhoto", () => ({ default: () => <span>Profile photo</span> }));
vi.mock("@/hooks/usePlantProfilePhotoPreview", () => ({
  usePlantProfilePhotoPreview: () => ({ preview: { status: "none" } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (payload: Record<string, unknown>) => ({
        eq: async (_column: string, id: string) => {
          backend.updates.push({ id, payload: { ...payload } });
          return { error: null };
        },
      }),
    }),
  },
}));

function renderEditor() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <EditPlantDialog
        plant={{
          id: "plant-a",
          name: "Plant A",
          strain: "Recorded strain",
          stage: "veg",
          health: "healthy",
          tentId: "tent-a",
          growId: "grow-a",
          lastNote: "Existing note",
          plantType: "photoperiod",
        }}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByTestId("edit-plant-trigger"));
}

async function chooseTent(label: string) {
  fireEvent.keyDown(screen.getByTestId("edit-plant-tent"), { key: "ArrowDown", code: "ArrowDown" });
  fireEvent.click(await screen.findByRole("option", { name: label }));
}

async function save() {
  fireEvent.click(screen.getByTestId("edit-plant-submit"));
  await waitFor(() => expect(backend.updates).toHaveLength(1));
}

beforeEach(() => {
  backend.updates = [];
  toast.success.mockReset();
  toast.error.mockReset();
});

describe("EditPlantDialog cached tents after a failed refetch", () => {
  it("saves Tent B when the tent list is cached and the refetch failed", async () => {
    renderEditor();
    await chooseTent("Tent B");
    await save();
    expect(backend.updates[0].payload.tent_id).toBe("tent-b");
  });

  it("saves No tent when the tent list is cached and the refetch failed", async () => {
    renderEditor();
    await chooseTent("No tent");
    await save();
    expect(backend.updates[0].payload.tent_id).toBeNull();
  });
});
