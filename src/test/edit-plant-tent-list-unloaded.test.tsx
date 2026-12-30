/**
 * Saving Edit Plant before the tent list loads, or after that load fails,
 * must keep the plant's existing tent. Sending null would detach it.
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
  data: undefined as Array<{ id: string; name: string; grow_id: string }> | undefined,
  isLoading: true,
  isError: false,
  isSuccess: false,
}));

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

async function save() {
  fireEvent.click(screen.getByTestId("edit-plant-submit"));
  await waitFor(() => expect(backend.updates).toHaveLength(1));
}

beforeEach(() => {
  backend.updates = [];
  toast.success.mockReset();
  toast.error.mockReset();
  tentsQuery.data = undefined;
  tentsQuery.isLoading = true;
  tentsQuery.isError = false;
  tentsQuery.isSuccess = false;
});

describe("EditPlantDialog tent list not loaded", () => {
  it("keeps the existing tent when Save runs before the tent list loads", async () => {
    renderEditor();
    await save();
    expect(backend.updates[0].payload.tent_id).toBe("tent-a");
    expect(backend.updates[0].payload.tent_id).not.toBeNull();
    expect(backend.updates[0].payload.tent_id).not.toBe("");
  });

  it("keeps the existing tent when Save runs after the tent list fails to load", async () => {
    tentsQuery.isLoading = false;
    tentsQuery.isError = true;
    tentsQuery.isSuccess = false;
    tentsQuery.data = undefined;
    renderEditor();
    await save();
    expect(backend.updates[0].payload.tent_id).toBe("tent-a");
    expect(backend.updates[0].payload.tent_id).not.toBeNull();
    expect(backend.updates[0].payload.tent_id).not.toBe("");
  });
});
