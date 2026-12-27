/**
 * A water amount filled in from one target's last watering must not stay in the
 * box when the grower switches to another plant or to Whole tent, by button or
 * by dropdown. Amounts the grower typed or changed stay.
 *
 * All rows are synthetic. Auth, storage and network are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import {
  clearLocalStorageForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

const GROW = "66666666-6666-4666-8666-666666666666";
const TENT_A = "55555555-5555-4555-8555-55555555555a";
const PLANT_1 = "33333333-3333-4333-8333-333333333331";
const PLANT_2 = "33333333-3333-4333-8333-333333333332";

const { wateringWriterMock, plantRows, tentRows } = vi.hoisted(() => ({
  wateringWriterMock: vi.fn(),
  plantRows: { current: [] as unknown[] },
  tentRows: { current: [] as unknown[] },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [
      { id: PLANT_1, name: "SG-1", grow_id: GROW, tent_id: TENT_A, stage: "flowering" },
      { id: PLANT_2, name: "SG-2", grow_id: GROW, tent_id: TENT_A, stage: "flowering" },
    ],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [{ id: TENT_A, name: "Tent A", grow_id: GROW, archived_at: null }],
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: GROW, name: "Synthetic grow", stage: "flower" }] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRecentWateringsForVolumeDefaults: () => ({ data: plantRows.current }),
}));
vi.mock("@/hooks/useRecentWholeTentWaterings", () => ({
  useRecentWholeTentWaterings: () => ({ data: tentRows.current }),
}));
vi.mock("@/lib/writeQuickLogWateringTypedEvent", () => ({
  writeQuickLogWateringTypedEvent: (...args: unknown[]) => wateringWriterMock(...args),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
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

const watering = (id: string, plantId: string | null, ml: number) => ({
  id,
  plantId,
  tentId: TENT_A,
  eventType: "watering",
  entryAt: "2026-12-12T12:00:00.000Z",
  details: { watering_amount_ml: ml },
});

function renderSheet(defaultTargetKey = `plant:${PLANT_1}`) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open onOpenChange={() => undefined} defaultTargetKey={defaultTargetKey} />
    </QueryClientProvider>,
  );
}

const volume = () => document.getElementById("qlv2-volume") as HTMLInputElement;
const ph = () => document.getElementById("qlv2-water-ph") as HTMLInputElement;
const prefillLabel = () => screen.queryByTestId("qlv2-watering-volume-defaults-label");
const type = (field: HTMLInputElement, value: string) =>
  fireEvent.change(field, { target: { value } });

const storedEntry = () =>
  Array.from({ length: window.sessionStorage.length }, (_, index) =>
    window.sessionStorage.getItem(window.sessionStorage.key(index) ?? ""),
  ).join("\n");

const byButton = (name: string) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: "In Tent A" })).getByRole("button", { name }),
  );
const DROPDOWN_LABEL: Record<string, RegExp> = {
  "Whole tent": /^(?!SG-).*Tent A/,
  "SG-1": /^SG-1/,
  "SG-2": /^SG-2/,
};
const byDropdown = (name: string) => {
  fireEvent.click(screen.getByLabelText("Target"));
  fireEvent.click(screen.getByRole("option", { name: DROPDOWN_LABEL[name] }));
};
const expectTarget = (name: string) =>
  waitFor(() =>
    expect(
      within(screen.getByRole("group", { name: "In Tent A" })).getByRole("button", { name }),
    ).toHaveAttribute("aria-pressed", "true"),
  );

async function openWaterWithPrefill(ml: string) {
  const view = renderSheet();
  fireEvent.click(screen.getByRole("button", { name: "Water" }));
  await waitFor(() => expect(volume()).toHaveValue(ml));
  expect(prefillLabel()).toBeInTheDocument();
  return view;
}

beforeEach(() => {
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  setLocalStorageItemForTest("verdant:waterVolumeEntryUnit", "ml");
  wateringWriterMock.mockReset();
  wateringWriterMock.mockResolvedValue({ ok: true, eventId: "water-event-1", reused: false });
  plantRows.current = [watering("w1", PLANT_1, 1500)];
  tentRows.current = [];
  Object.defineProperty(window.navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, _opts: unknown, cb: () => unknown) => cb() },
  });
});
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe.each([
  ["button", byButton],
  ["dropdown", byDropdown],
] as const)("Water amount filled in from a last watering, switched by %s", (_how, switchTo) => {
  it("does not follow the grower to a plant that was never watered", async () => {
    await openWaterWithPrefill("1500");
    switchTo("SG-2");
    await expectTarget("SG-2");
    await waitFor(() => expect(volume()).toHaveValue(""));
    expect(prefillLabel()).not.toBeInTheDocument();
  });

  it("does not follow the grower to Whole tent", async () => {
    await openWaterWithPrefill("1500");
    switchTo("Whole tent");
    await expectTarget("Whole tent");
    await waitFor(() => expect(volume()).toHaveValue(""));
    expect(prefillLabel()).not.toBeInTheDocument();
  });

  it("gives way to the new plant's own last amount, and back again", async () => {
    plantRows.current = [watering("w1", PLANT_1, 1500), watering("w2", PLANT_2, 900)];
    await openWaterWithPrefill("1500");
    switchTo("SG-2");
    await waitFor(() => expect(volume()).toHaveValue("900"));
    expect(prefillLabel()).toBeInTheDocument();
    switchTo("SG-1");
    await waitFor(() => expect(volume()).toHaveValue("1500"));
  });

  it("stays when the grower typed it, even over a plant with its own last amount", async () => {
    plantRows.current = [watering("w2", PLANT_2, 900)];
    renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Water" }));
    type(volume(), "750");
    switchTo("SG-2");
    await expectTarget("SG-2");
    expect(volume()).toHaveValue("750");
    switchTo("Whole tent");
    await expectTarget("Whole tent");
    expect(volume()).toHaveValue("750");
    expect(prefillLabel()).not.toBeInTheDocument();
  });

  it("stays when the grower changed it, and is no longer called prefilled", async () => {
    plantRows.current = [watering("w1", PLANT_1, 1500), watering("w2", PLANT_2, 900)];
    await openWaterWithPrefill("1500");
    type(volume(), "1200");
    switchTo("SG-2");
    await expectTarget("SG-2");
    expect(volume()).toHaveValue("1200");
    await waitFor(() => expect(prefillLabel()).not.toBeInTheDocument());
  });
});

describe("Water amount filled in from a last watering: what a switch keeps and saves", () => {
  it("clears only the amount, never a reading the grower typed", async () => {
    await openWaterWithPrefill("1500");
    type(ph(), "6.2");
    byButton("SG-2");
    await waitFor(() => expect(volume()).toHaveValue(""));
    expect(ph()).toHaveValue("6.2");
  });

  it("clears an amount shown in liters, the default unit", async () => {
    clearLocalStorageForTest();
    await openWaterWithPrefill("1.5");
    byButton("SG-2");
    await waitFor(() => expect(volume()).toHaveValue(""));
  });

  it("saves the new plant's amount, not the old plant's", async () => {
    plantRows.current = [watering("w1", PLANT_1, 1500), watering("w2", PLANT_2, 900)];
    await openWaterWithPrefill("1500");
    byButton("SG-2");
    await expectTarget("SG-2");
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await waitFor(() => expect(wateringWriterMock).toHaveBeenCalledTimes(1));
    expect(wateringWriterMock.mock.calls[0][0]).toMatchObject({
      plant_id: PLANT_2,
      volume_ml: 900,
    });
  });

  it("writes nothing when the new plant has no amount yet", async () => {
    await openWaterWithPrefill("1500");
    byButton("SG-2");
    await waitFor(() => expect(volume()).toHaveValue(""));
    fireEvent.click(screen.getByTestId("qlv2-save"));
    await expectTarget("SG-2");
    expect(wateringWriterMock).not.toHaveBeenCalled();
  });

  it("still clears after the sheet is closed and the unsaved entry comes back", async () => {
    const first = await openWaterWithPrefill("1500");
    type(ph(), "6.2");
    await waitFor(() => expect(storedEntry()).toContain("6.2"));
    first.unmount();

    renderSheet();
    await waitFor(() => expect(ph()).toHaveValue("6.2"));
    expect(volume()).toHaveValue("1500");
    byButton("SG-2");
    await waitFor(() => expect(volume()).toHaveValue(""));
    expect(ph()).toHaveValue("6.2");
  });

  it("clears a repeated Whole tent amount that was still waiting for its size check", async () => {
    plantRows.current = [];
    tentRows.current = [watering("t1", null, 12000)];
    renderSheet(`tent:${TENT_A}`);
    fireEvent.click(await screen.findByTestId("qlv2-repeat-last-watering"));
    await waitFor(() => expect(volume()).toHaveValue("12000"));
    expect(screen.getByTestId("qlv2-large-water-warning")).toBeInTheDocument();
    byButton("SG-1");
    await waitFor(() => expect(volume()).toHaveValue(""));
    expect(wateringWriterMock).not.toHaveBeenCalled();
  });
});
