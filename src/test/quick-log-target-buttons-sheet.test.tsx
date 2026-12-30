/**
 * One-tap Whole tent and plant buttons in the Quick Log sheet, at runtime.
 *
 * What must hold: one tap switches the target in place, the typed entry stays,
 * and a save goes to the target shown as pressed, never to another one.
 *
 * All rows are synthetic. Auth, storage and network are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { clearLocalStorageForTest } from "./helpers/localStorageTestHelper";

const GROW = "66666666-6666-4666-8666-666666666666";
const TENT_A = "55555555-5555-4555-8555-55555555555a";
const TENT_B = "55555555-5555-4555-8555-55555555555b";
const PLANT_1 = "33333333-3333-4333-8333-333333333331";
const PLANT_2 = "33333333-3333-4333-8333-333333333332";
const PLANT_B = "33333333-3333-4333-8333-33333333333b";

type QueryState = { data: unknown[] | undefined; isLoading: boolean; isError: boolean };

const { rpcMock, wateringWriterMock, plantsState, tentsState, recentRows } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  wateringWriterMock: vi.fn(),
  plantsState: { data: [], isLoading: false, isError: false } as QueryState,
  tentsState: { data: [], isLoading: false, isError: false } as QueryState,
  recentRows: { current: [] as unknown[] },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("@/hooks/use-plants", () => ({ usePlants: () => plantsState }));
vi.mock("@/hooks/use-tents", () => ({ useTents: () => tentsState }));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: GROW, name: "Synthetic grow", stage: "flower" }] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRecentWateringsForVolumeDefaults: () => ({ data: recentRows.current }),
}));
vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: () => {
      const chain: Record<string, unknown> = {};
      const self = () => chain;
      for (const method of ["select", "eq", "is", "in", "order", "limit", "gte", "neq"]) {
        chain[method] = self;
      }
      chain.then = (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null }).then(resolve);
      return chain;
    },
  },
}));

// Radix's Select relies on pointer-capture APIs jsdom does not implement.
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

const plantRow = (id: string, name: string, tentId: string) => ({
  id,
  name,
  grow_id: GROW,
  tent_id: tentId,
  stage: "flowering",
});
const tentRow = (id: string, name: string) => ({ id, name, grow_id: GROW, archived_at: null });
const wateringRow = (id: string, plantId: string, ml: number) => ({
  id,
  plantId,
  tentId: TENT_A,
  eventType: "watering",
  entryAt: "2026-12-12T12:00:00.000Z",
  details: { watering_amount_ml: ml },
});

function sheet(client: QueryClient, defaultTargetKey: string | null) {
  return (
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey={defaultTargetKey} />
    </QueryClientProvider>
  );
}
function renderSheet(defaultTargetKey: string | null = `tent:${TENT_A}`) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(sheet(client, defaultTargetKey));
  return { ...view, refresh: () => view.rerender(sheet(client, defaultTargetKey)) };
}

const row = () => screen.getByRole("group", { name: "In Tent A" });
const button = (name: string) => within(row()).getByRole("button", { name });
const noteBox = () => screen.getByLabelText("Note (optional)") as HTMLTextAreaElement;
const pressed = (group: HTMLElement = row()) =>
  within(group)
    .getAllByRole("button")
    .filter((el) => el.getAttribute("aria-pressed") === "true")
    .map((el) => el.textContent);
const manualSaves = () =>
  rpcMock.mock.calls
    .filter(([fn]) => fn === "quicklog_save_manual")
    .map(([, payload]) => payload as Record<string, unknown>);

beforeEach(() => {
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  rpcMock.mockReset();
  rpcMock.mockResolvedValue({
    data: { ok: true, grow_event_id: "77777777-7777-4777-8777-000000000001" },
    error: null,
  });
  wateringWriterMock.mockReset();
  wateringWriterMock.mockResolvedValue({ ok: true, eventId: "water-event-1", reused: false });
  recentRows.current = [];
  Object.assign(plantsState, {
    data: [
      plantRow(PLANT_1, "SG-1", TENT_A),
      plantRow(PLANT_2, "SG-2", TENT_A),
      plantRow(PLANT_B, "Clone 1", TENT_B),
    ],
    isLoading: false,
    isError: false,
  });
  Object.assign(tentsState, {
    data: [tentRow(TENT_A, "Tent A"), tentRow(TENT_B, "Tent B")],
    isLoading: false,
    isError: false,
  });
  Object.defineProperty(window.navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, _opts: unknown, cb: () => unknown) => cb() },
  });
});
afterEach(() => cleanup());

describe("Quick Log target buttons: what is shown", () => {
  it("shows Whole tent first, pressed, then only the open tent's plants", () => {
    renderSheet();
    expect(
      within(row())
        .getAllByRole("button")
        .map((el) => el.textContent),
    ).toEqual(["Whole tent", "SG-1", "SG-2"]);
    expect(pressed()).toEqual(["Whole tent"]);
  });

  it("keeps the dropdown, and follows a target picked there into another tent", async () => {
    renderSheet();
    fireEvent.click(screen.getByLabelText("Target"));
    fireEvent.click(screen.getByRole("option", { name: "Clone 1 (Tent B)" }));
    const other = await screen.findByRole("group", { name: "In Tent B" });
    expect(pressed(other)).toEqual(["Clone 1"]);
    expect(screen.queryByRole("group", { name: "In Tent A" })).not.toBeInTheDocument();
    expect(screen.getByTestId("qlv2-save-target")).toHaveTextContent("Clone 1 (Tent B)");
  });

  it("offers one plant beside Whole tent, and no row when the tent has no plants", () => {
    plantsState.data = [plantRow(PLANT_1, "SG-1", TENT_A)];
    const view = renderSheet();
    expect(within(row()).getAllByRole("button")).toHaveLength(2);
    view.unmount();

    plantsState.data = [plantRow(PLANT_B, "Clone 1", TENT_B)];
    renderSheet();
    expect(screen.queryByTestId("qlv2-target-buttons")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Target")).toBeEnabled();
  });

  it("keeps long names readable and lists every plant of a full tent", () => {
    const long = "Strawberry Guava x Blue Dream backcross number twelve, left corner";
    plantsState.data = [
      plantRow(PLANT_1, long, TENT_A),
      ...Array.from({ length: 30 }, (_, i) => plantRow(`p-${i}`, `Row ${i + 1}`, TENT_A)),
    ];
    renderSheet();
    expect(within(row()).getAllByRole("button")).toHaveLength(32);
    const longButton = button(long);
    expect(longButton).toHaveTextContent(long);
    expect(longButton.className).toContain("whitespace-normal");
    expect(longButton.className).toContain("max-w-full");
    expect(longButton.className).not.toContain("truncate");
    for (const el of within(row()).getAllByRole("button")) {
      expect(el.className).toContain("min-h-11");
      expect(el).toHaveAttribute("type", "button");
    }
  });

  it("does not choose a target: no buttons until a tent is known", () => {
    renderSheet(null);
    expect(screen.queryByTestId("qlv2-target-buttons")).not.toBeInTheDocument();
    expect(screen.getByTestId("qlv2-save")).toBeDisabled();
  });
});

describe("Quick Log target buttons: switching", () => {
  it("switches in one tap and keeps the typed note", async () => {
    const user = userEvent.setup();
    renderSheet();
    await user.type(noteBox(), "Leaves praying");
    await user.click(button("SG-2"));
    expect(pressed()).toEqual(["SG-2"]);
    expect(noteBox().value).toBe("Leaves praying");
    expect(screen.getByTestId("qlv2-save-target")).toHaveTextContent("SG-2 (Tent A)");
    await user.click(button("Whole tent"));
    expect(pressed()).toEqual(["Whole tent"]);
    expect(noteBox().value).toBe("Leaves praying");
  });

  it("leaves the target chosen when its button is tapped again", async () => {
    const user = userEvent.setup();
    renderSheet();
    await user.dblClick(button("SG-1"));
    expect(pressed()).toEqual(["SG-1"]);
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    renderSheet();
    button("SG-1").focus();
    await user.keyboard("{Enter}");
    expect(pressed()).toEqual(["SG-1"]);
    button("SG-2").focus();
    await user.keyboard(" ");
    expect(pressed()).toEqual(["SG-2"]);
  });

  it("drops one plant's Better/Same/Worse mark on a switch, as the dropdown does", async () => {
    const user = userEvent.setup();
    renderSheet(`plant:${PLANT_1}`);
    await user.click(screen.getByTestId("qlv2-response-chip-better"));
    expect(noteBox().value).toBe("Response check: Better.");
    await user.click(button("SG-2"));
    await waitFor(() => expect(noteBox().value).toBe(""));
    expect(screen.getByTestId("qlv2-response-chip-better")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

describe("Quick Log target buttons: the save goes to the pressed target", () => {
  it("saves a note once, to the last target tapped, after fast switching", async () => {
    const user = userEvent.setup();
    renderSheet();
    await user.type(noteBox(), "Checked every plant");
    fireEvent.click(button("SG-1"));
    fireEvent.click(button("Whole tent"));
    fireEvent.click(button("SG-1"));
    fireEvent.click(button("SG-2"));
    const save = screen.getByTestId("qlv2-save");
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(manualSaves().length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByTestId("qlv2-post-save")).toBeInTheDocument());
    expect(manualSaves()).toHaveLength(1);
    expect(manualSaves()[0]).toMatchObject({
      p_target_type: "plant",
      p_target_id: PLANT_2,
      p_note: "Checked every plant",
    });
  });

  it("saves to the whole tent when Whole tent is pressed last", async () => {
    const user = userEvent.setup();
    renderSheet(`plant:${PLANT_1}`);
    await user.type(noteBox(), "Fan check");
    await user.click(button("Whole tent"));
    await user.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(manualSaves()).toHaveLength(1));
    expect(manualSaves()[0]).toMatchObject({ p_target_type: "tent", p_target_id: TENT_A });
  });

  it("cannot be switched while a save is in flight", async () => {
    let release: (value: unknown) => void = () => undefined;
    rpcMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const user = userEvent.setup();
    renderSheet(`plant:${PLANT_1}`);
    await user.type(noteBox(), "Slow signal");
    fireEvent.click(screen.getByTestId("qlv2-save"));
    fireEvent.click(button("SG-2"));
    expect(pressed()).toEqual(["SG-1"]);
    expect(button("SG-2")).toBeDisabled();
    await waitFor(() => expect(manualSaves()).toHaveLength(1));
    expect(manualSaves()[0]).toMatchObject({ p_target_id: PLANT_1 });
    release({
      data: { ok: true, grow_event_id: "77777777-7777-4777-8777-000000000001" },
      error: null,
    });
    await waitFor(() => expect(screen.getByTestId("qlv2-post-save")).toBeInTheDocument());
    expect(manualSaves()).toHaveLength(1);
  });

  it("keeps the first target locked while an unconfirmed save waits for its retry", async () => {
    rpcMock.mockRejectedValue(new Error("network down"));
    const user = userEvent.setup();
    renderSheet(`plant:${PLANT_1}`);
    await user.type(noteBox(), "No signal");
    await user.click(screen.getByTestId("qlv2-save"));
    await waitFor(() =>
      expect(screen.getByTestId("qlv2-save")).toHaveTextContent("Retry exact record"),
    );
    expect(button("SG-2")).toBeDisabled();
    fireEvent.click(button("SG-2"));
    expect(pressed()).toEqual(["SG-1"]);
  });

  it("offers nothing to tap while plants load, then switches correctly", async () => {
    Object.assign(plantsState, { data: undefined, isLoading: true });
    const user = userEvent.setup();
    const view = renderSheet();
    expect(screen.queryByTestId("qlv2-target-buttons")).not.toBeInTheDocument();
    expect(screen.getByTestId("qlv2-save")).toBeDisabled();

    Object.assign(plantsState, {
      data: [plantRow(PLANT_1, "SG-1", TENT_A), plantRow(PLANT_2, "SG-2", TENT_A)],
      isLoading: false,
    });
    view.refresh();
    expect(pressed()).toEqual(["Whole tent"]);
    await user.click(button("SG-2"));
    await user.type(noteBox(), "Loaded late");
    await user.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(manualSaves()).toHaveLength(1));
    expect(manualSaves()[0]).toMatchObject({ p_target_id: PLANT_2 });
  });

  it("blocks the save when the chosen plant disappears from the list", async () => {
    const user = userEvent.setup();
    const view = renderSheet();
    await user.click(button("SG-1"));
    await user.type(noteBox(), "Just harvested");
    plantsState.data = [plantRow(PLANT_2, "SG-2", TENT_A), plantRow(PLANT_B, "Clone 1", TENT_B)];
    view.refresh();
    await waitFor(() => expect(pressed()).toEqual([]));
    expect(screen.getByTestId("qlv2-save")).toBeDisabled();
    expect(noteBox().value).toBe("Just harvested");
  });
});

describe("Quick Log target buttons: Repeat last watering", () => {
  it("offers and saves the amount of the plant that is pressed", async () => {
    recentRows.current = [wateringRow("w1", PLANT_1, 1500), wateringRow("w2", PLANT_2, 900)];
    const user = userEvent.setup();
    renderSheet(`plant:${PLANT_1}`);
    const labelForPlant1 = screen.getByTestId("qlv2-repeat-last-watering").textContent;
    await user.click(button("SG-2"));
    expect(screen.getByTestId("qlv2-repeat-last-watering").textContent).not.toBe(labelForPlant1);
    const repeat = screen.getByTestId("qlv2-repeat-last-watering");
    fireEvent.click(repeat);
    fireEvent.click(repeat);
    await waitFor(() => expect(wateringWriterMock).toHaveBeenCalledTimes(1));
    expect(wateringWriterMock.mock.calls[0][0]).toMatchObject({
      volume_ml: 900,
      plant_id: PLANT_2,
      tent_id: TENT_A,
    });
  });

  it("stops offering it on a plant that was never watered", async () => {
    recentRows.current = [wateringRow("w1", PLANT_1, 1500)];
    const user = userEvent.setup();
    renderSheet(`plant:${PLANT_1}`);
    expect(screen.getByTestId("qlv2-repeat-last-watering")).toBeInTheDocument();
    await user.click(button("SG-2"));
    expect(screen.queryByTestId("qlv2-repeat-last-watering")).not.toBeInTheDocument();
  });
});
