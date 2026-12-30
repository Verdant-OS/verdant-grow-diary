/**
 * Quick Log Feed in the sheet: the grower types the feed amount and runoff in
 * ml, L or gal, and the saved feeding stays in ml through a unit switch, a
 * rejected save, a retry and a reload.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY } from "@/lib/waterVolumeEntryUnitPreference";
import {
  getLocalStorageItemForTest,
  removeLocalStorageItemForTest,
  setLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: vi.fn(),
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
    from: () => ({ insert: vi.fn() }),
  },
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "plant-1", name: "Plant 1", tent_id: "tent-1", grow_id: "grow-1" }],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({ data: [{ id: "tent-1", name: "Tent 1", grow_id: "grow-1" }] }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: "grow-1", name: "Grow 1" }] }),
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const writeFeedingMock = vi.fn();
vi.mock("@/lib/writeFeedingTypedEvent", () => ({
  writeFeedingTypedEvent: (...args: unknown[]) => writeFeedingMock(...args),
}));
vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));

type Unit = "ml" | "L" | "gal";

function openSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open={true} onOpenChange={() => {}} defaultTargetKey="plant:plant-1" />
    </QueryClientProvider>,
  );
}

function openFeed() {
  openSheet();
  fireEvent.click(screen.getByRole("button", { name: "Feed" }));
}

const amount = () => screen.getByLabelText(/^Applied volume \((ml|L|gal)\)$/) as HTMLInputElement;
const runoff = () => screen.getByLabelText(/^Runoff \((ml|L|gal)\)$/) as HTMLInputElement;
const unitButton = (unit: Unit) =>
  within(screen.getByRole("group", { name: "Volume unit" })).getByRole("button", { name: unit });
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const save = () => fireEvent.click(screen.getByTestId("qlv2-save"));

function fillRecipe() {
  type(screen.getByLabelText("Nutrient line"), "veg-week-3");
  type(screen.getByLabelText("Product 1 name"), "Base A");
  type(screen.getByLabelText("Product 1 amount"), "2");
}

beforeEach(() => {
  window.sessionStorage.clear();
  removeLocalStorageItemForTest(WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY);
  writeFeedingMock.mockReset();
  writeFeedingMock.mockResolvedValue({ ok: true, eventId: "evt-1", reused: false });
});

describe("Quick Log Feed amounts in ml, L or gal", () => {
  it("opens in ml on a phone that never picked a unit, and saves what was typed", async () => {
    openFeed();
    expect(unitButton("ml")).toHaveAttribute("aria-pressed", "true");
    fillRecipe();
    type(screen.getByLabelText("Applied volume (ml)"), "750");
    expect(screen.queryByTestId("qlv2-feed-volume-saves-as")).toBeNull();
    save();
    await waitFor(() => expect(writeFeedingMock).toHaveBeenCalledTimes(1));
    expect(writeFeedingMock.mock.calls[0][0].volume_ml).toBe(750);
    expect(getLocalStorageItemForTest(WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY)).toBeNull();
  });

  it("saves gallons as ml, for the feed amount and the runoff", async () => {
    openFeed();
    fillRecipe();
    fireEvent.click(unitButton("gal"));
    type(screen.getByLabelText("Applied volume (gal)"), "1");
    type(screen.getByLabelText("Runoff (gal)"), "0.25");
    expect(screen.getByTestId("qlv2-feed-volume-saves-as")).toHaveTextContent("Saves as 3,785 ml.");
    expect(screen.getByTestId("qlv2-feed-runoff-saves-as")).toHaveTextContent("Saves as 946 ml.");
    expect(amount()).toHaveAccessibleDescription(/Saves as 3,785 ml\./);
    expect(runoff()).toHaveAccessibleDescription("Saves as 946 ml.");
    save();
    await waitFor(() => expect(writeFeedingMock).toHaveBeenCalledTimes(1));
    const payload = writeFeedingMock.mock.calls[0][0];
    expect(payload.volume_ml).toBe(3785);
    expect(payload.runoff_ml).toBe(946);
    expect(JSON.stringify(payload)).not.toMatch(/entry|gal/i);
  });

  it("reads typed amounts in the newly picked unit, once, however often it changes", () => {
    openFeed();
    type(amount(), "2");
    type(runoff(), "0.5");
    for (const unit of ["L", "gal", "ml", "L"] as const) fireEvent.click(unitButton(unit));
    expect(amount().value).toBe("2");
    expect(runoff().value).toBe("0.5");
    expect(screen.getByTestId("qlv2-feed-volume-saves-as")).toHaveTextContent("Saves as 2,000 ml.");
    expect(screen.getByTestId("qlv2-feed-runoff-saves-as")).toHaveTextContent("Saves as 500 ml.");
  });

  it("shares the last picked unit with Water, both ways", () => {
    openFeed();
    fireEvent.click(unitButton("gal"));
    fireEvent.click(screen.getByRole("button", { name: "Water" }));
    expect(screen.getByLabelText("Volume (gal)")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("qlv2-volume-unit-L"));
    fireEvent.click(screen.getByRole("button", { name: "Feed" }));
    expect(screen.getByLabelText("Applied volume (L)")).toBeInTheDocument();
    expect(screen.getByLabelText("Runoff (L)")).toBeInTheDocument();
  });

  it.each([
    ["1e3", "Applied volume must be a positive number of liters, up to 1,000 L."],
    ["0", "Applied volume must be a positive number of liters, up to 1,000 L."],
    ["1000.001", "Applied volume must be a positive number of liters, up to 1,000 L."],
    ["", "Enter the total nutrient solution applied before saving."],
  ])("does not save %j liters and says why", async (typed, message) => {
    setLocalStorageItemForTest(WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY, "L");
    openFeed();
    fillRecipe();
    type(amount(), typed);
    save();
    await waitFor(() => expect(screen.getByTestId("qlv2-error")).toHaveTextContent(message));
    expect(writeFeedingMock).not.toHaveBeenCalled();
    expect(amount().value).toBe(typed);
  });

  it("keeps the typed amount and unit after a rejected save, and the retry saves the same ml", async () => {
    writeFeedingMock.mockResolvedValueOnce({ ok: false, reason: "rpc:invalid_typed_payload" });
    openFeed();
    fillRecipe();
    fireEvent.click(unitButton("gal"));
    type(amount(), "1.5");
    save();
    await waitFor(() => expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/did not save/));
    expect(screen.getByLabelText("Applied volume (gal)")).toHaveValue("1.5");
    save();
    await waitFor(() => expect(writeFeedingMock).toHaveBeenCalledTimes(2));
    expect(writeFeedingMock.mock.calls.map(([payload]) => payload.volume_ml)).toEqual([5678, 5678]);
  });

  it("restores an unsaved entry in the unit it was typed in, even if the phone's unit changed", async () => {
    openFeed();
    fillRecipe();
    fireEvent.click(unitButton("gal"));
    type(amount(), "1.5");
    type(runoff(), "0.25");
    await waitFor(() => expect(window.sessionStorage.length).toBeGreaterThan(0));
    cleanup();
    setLocalStorageItemForTest(WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY, "L");

    openSheet();
    expect(await screen.findByLabelText("Applied volume (gal)")).toHaveValue("1.5");
    expect(screen.getByLabelText("Runoff (gal)")).toHaveValue("0.25");
    save();
    await waitFor(() => expect(writeFeedingMock).toHaveBeenCalledTimes(1));
    expect(writeFeedingMock.mock.calls[0][0]).toMatchObject({ volume_ml: 5678, runoff_ml: 946 });
  });

  it("reads an older unsaved entry as ml, whatever unit the phone shows", async () => {
    openFeed();
    fillRecipe();
    type(amount(), "750");
    await waitFor(() => expect(window.sessionStorage.length).toBeGreaterThan(0));
    cleanup();
    // The same draft as the version before this change stored it: ml text, no unit.
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i) as string;
      const stored = window.sessionStorage.getItem(key) as string;
      window.sessionStorage.setItem(
        key,
        stored.replace(/,"volumeEntryUnit":"ml","volumeEntryText":"750"/, ""),
      );
      expect(window.sessionStorage.getItem(key)).not.toContain("volumeEntry");
    }
    setLocalStorageItemForTest(WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY, "L");

    openSheet();
    expect(await screen.findByLabelText("Applied volume (L)")).toHaveValue("0.75");
    fireEvent.click(unitButton("gal"));
    expect(amount()).toHaveValue("0.2");
    save();
    await waitFor(() => expect(writeFeedingMock).toHaveBeenCalledTimes(1));
    expect(writeFeedingMock.mock.calls[0][0].volume_ml).toBe(750);
  });

  it("shows a negative runoff from an older entry, so it can be cleared and the feeding saved", async () => {
    openFeed();
    fillRecipe();
    type(amount(), "750");
    type(runoff(), "-1");
    await waitFor(() =>
      expect(Object.values({ ...window.sessionStorage }).join()).toContain('"runoffMl":"-1"'),
    );
    cleanup();
    // The same draft as the version before this change stored it: ml text, no unit.
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i) as string;
      const stored = window.sessionStorage.getItem(key) as string;
      window.sessionStorage.setItem(
        key,
        stored
          .replace(/,"volumeEntryUnit":"ml"/, "")
          .replace(/,"volumeEntryText":"750"/, "")
          .replace(/,"runoffEntryText":"-1"/, ""),
      );
      expect(window.sessionStorage.getItem(key)).not.toMatch(/volumeEntry|runoffEntry/);
    }
    setLocalStorageItemForTest(WATER_VOLUME_ENTRY_UNIT_STORAGE_KEY, "L");

    openSheet();
    expect(await screen.findByLabelText("Runoff (L)")).toHaveValue("-1");
    save();
    await waitFor(() => expect(screen.getByTestId("qlv2-error")).toHaveTextContent(/Runoff/));
    expect(writeFeedingMock).not.toHaveBeenCalled();
    type(runoff(), "");
    save();
    await waitFor(() => expect(writeFeedingMock).toHaveBeenCalledTimes(1));
    const payload = writeFeedingMock.mock.calls[0][0];
    expect(payload.volume_ml).toBe(750);
    expect(payload.runoff_ml ?? null).toBeNull();
  });

  it("reaches the units and the amount from the keyboard, in reading order", () => {
    openFeed();
    const stops = [unitButton("ml"), unitButton("L"), unitButton("gal"), amount()];
    for (const stop of stops) {
      expect(stop.tabIndex).toBe(0);
      stop.focus();
      expect(stop).toHaveFocus();
    }
    for (let i = 1; i < stops.length; i += 1) {
      expect(
        stops[i - 1].compareDocumentPosition(stops[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });
});
