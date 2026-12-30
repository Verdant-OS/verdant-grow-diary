/**
 * Code audit 2026-12-25: Edit Plant treated "tents still loading" and "tents
 * failed to load" as "no tent", so an unrelated edit wrote `tent_id: null` and
 * took the plant out of its tent. Tents arriving late also reset the form.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EditPlantDialog from "@/components/EditPlantDialog";

type TentsQuery = {
  data: Array<{ id: string; name: string; grow_id: string }> | undefined;
  isError: boolean;
};

const backend = vi.hoisted(() => ({
  updates: [] as Array<{ id: string; payload: Record<string, unknown> }>,
}));
const tentsQuery = vi.hoisted(() => ({
  current: { data: undefined, isError: false } as TentsQuery,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "owner-a" } }) }));
vi.mock("@/hooks/use-tents", () => ({ useTents: () => tentsQuery.current }));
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

const LOADING: TentsQuery = { data: undefined, isError: false };
const FAILED: TentsQuery = { data: undefined, isError: true };
const LOADED: TentsQuery = {
  data: [
    { id: "tent-a", name: "Tent A", grow_id: "grow-a" },
    { id: "tent-b", name: "Tent B", grow_id: "grow-a" },
  ],
  isError: false,
};

function openEditor() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <EditPlantDialog
        plant={{
          id: "plant-a",
          name: "Plant A",
          strain: "Strain A",
          stage: "veg",
          health: "healthy",
          tentId: "tent-a",
          growId: "grow-a",
          lastNote: "",
          startedAt: "2026-07-01T00:00:00+00:00",
          plantType: "photoperiod",
        }}
      />
    </QueryClientProvider>
  );
  const view = render(tree());
  fireEvent.click(screen.getByTestId("edit-plant-trigger"));
  return { rerender: () => view.rerender(tree()) };
}

function rename(value: string) {
  fireEvent.change(screen.getByTestId("edit-plant-name"), { target: { value } });
}

async function save() {
  fireEvent.click(screen.getByTestId("edit-plant-submit"));
  await waitFor(() => expect(backend.updates).toHaveLength(1));
  return backend.updates[0].payload;
}

beforeEach(() => {
  backend.updates.length = 0;
  tentsQuery.current = LOADING;
  Element.prototype.scrollIntoView = vi.fn();
});

describe("Edit Plant while the tent list is not known", () => {
  it.each([
    ["still loading", LOADING],
    ["failed to load", FAILED],
  ])("saves an unrelated edit without touching the tent when tents %s", async (_label, query) => {
    tentsQuery.current = query;
    openEditor();
    rename("Renamed");
    const payload = await save();
    expect(payload).toMatchObject({ name: "Renamed" });
    expect(payload).not.toHaveProperty("tent_id");
    expect(payload).not.toHaveProperty("grow_id");
  });

  it("does not show No tent for a plant whose tents are not known", () => {
    openEditor();
    expect(screen.getByTestId("edit-plant-tent")).not.toHaveTextContent("No tent");
    expect(screen.getByTestId("edit-plant-tent")).toBeDisabled();
    expect(screen.queryByTestId("edit-plant-tents-unavailable")).toBeNull();
  });

  it("tells the grower a failed tent read will not move the plant", () => {
    tentsQuery.current = FAILED;
    openEditor();
    expect(screen.getByTestId("edit-plant-tents-unavailable")).toHaveTextContent(
      "Saving keeps this plant in its current tent.",
    );
  });

  it("keeps typed edits and shows the stored tent when tents arrive late", async () => {
    const view = openEditor();
    rename("Typed early");
    tentsQuery.current = LOADED;
    view.rerender();
    await waitFor(() => expect(screen.getByTestId("edit-plant-tent")).toHaveTextContent("Tent A"));
    expect(screen.getByTestId("edit-plant-name")).toHaveValue("Typed early");
    const payload = await save();
    expect(payload).toMatchObject({ name: "Typed early", tent_id: "tent-a" });
  });
});

describe("Edit Plant once the tent list is known", () => {
  it("still clears a stored tent the loaded list does not contain", async () => {
    tentsQuery.current = {
      data: [{ id: "tent-b", name: "Tent B", grow_id: "grow-a" }],
      isError: false,
    };
    openEditor();
    rename("Renamed");
    expect(await save()).toMatchObject({ name: "Renamed", tent_id: null });
  });
});
