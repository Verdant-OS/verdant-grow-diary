// Tent page plant rows (Cheek, 2026-12-25): each row shows the plant's photo,
// its last log in one line and a "+" that opens the shared Quick Log on that
// plant without opening the plant. Everything comes from the diary rows the
// page already loads. jsdom has no layout, so touch size is pinned by class and
// the 375px check is recorded on the pull request.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "@/lib/react-router-compat";
import { TentQuickLogTargetScope } from "@/components/TentQuickLogTargetScope";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";
import { plantDetailPath } from "@/lib/routes";

const fixture = vi.hoisted(() => ({
  auth: { user: { id: "owner-1" }, loading: false },
  plants: [] as Record<string, unknown>[],
  roster: {} as Record<string, unknown>,
}));

vi.mock("@/store/auth", () => ({ useAuth: () => fixture.auth }));
vi.mock("@/hooks/useTentPlantRosterActivity", () => ({
  useTentPlantRosterActivity: () => fixture.roster,
}));
// Sign owned storage paths deterministically, through the real owner guard.
vi.mock("@/hooks/useDiaryPhotoDisplayRows", async () => {
  const rules = await import("@/lib/diaryPhotoDisplayRules");
  return {
    useDiaryPhotoDisplayRows: (rawRows: ReadonlyArray<Record<string, unknown>> | null) => ({
      rows: (rawRows ?? []).map((row) => {
        const reference = rules.parseDiaryPhotoDisplayReferenceFromRow(row, {
          viewerUserId: "owner-1",
        });
        return {
          ...row,
          photo_url:
            reference.kind === "storage" ? `https://signed.example/${reference.path}` : null,
        };
      }),
    }),
  };
});
vi.mock("@/hooks/usePlantProfilePhotoSource", () => ({
  usePlantProfilePhotoSource: (src: string | null | undefined) => ({
    displayUrl: src?.startsWith("https://") ? src : null,
    isLoading: false,
    // An owned private photo whose file is gone.
    isError: src?.endsWith("/gone.jpg") ?? false,
  }),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useImportedSensorHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useImportedSensorHistory")>()),
  useImportedSensorHistory: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@/components/QuickLogV2Fab", () => ({ default: () => null }));
vi.mock("@/components/EcowittLatestSnapshotCard", () => ({ default: () => null }));
vi.mock("@/components/WateringCadenceHistoryStrip", () => ({ default: () => null }));
vi.mock("@/components/DrybackMonitoringStrip", () => ({ default: () => null }));
vi.mock("@/components/TentAiDoctorSessionsPanel", () => ({ default: () => null }));
vi.mock("@/components/TentManualSnapshotHistoryList", () => ({ default: () => null }));
vi.mock("@/components/ManualSnapshotTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/TimelineMemorySection", () => ({ default: () => null }));
vi.mock("@/components/QuickLogGroupedTimelineSection", () => ({ default: () => null }));
vi.mock("@/components/TentSensorWebhookSettingsCard", () => ({ default: () => null }));
vi.mock("@/components/TentBridgeTokensCard", () => ({ default: () => null }));
vi.mock("@/components/TentSensorSourceHealthCard", () => ({ default: () => null }));
// Not part of the rows. Unmocked, it sends a real request that can answer after
// this file is torn down.
vi.mock("@/components/TentPendingOutcomeNotice", () => ({ default: () => null }));
vi.mock("@/components/CreatePlantDialog", () => ({ default: () => null }));
vi.mock("@/components/AddExistingPlantDialog", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/PlantCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/hooks/useGrowData", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useGrowData")>()),
  useGrowTent: () => ({
    data: {
      id: "tent-77",
      name: "Tent 77",
      growId: "grow-1",
      stage: "veg",
      light: { on: true, schedule: "18/6", wattage: 400 },
    },
    isLoading: false,
    isError: false,
  }),
  useGrowPlants: () => ({
    data: fixture.plants,
    isLoading: false,
    isFetching: false,
    isError: false,
  }),
  useGrowPlant: () => ({ data: null, isLoading: false, isError: false }),
}));

import TentDetail from "@/pages/TentDetail";

const ITEM = "tent-detail-plants-glance-item";
const LONG_NAME = "Blueberry Muffin x Purple Punch Autoflower Pheno 14 North Shelf Left";

function plant(id: string, name: string, photo: string | null = null) {
  return {
    id,
    name,
    strain: "OG",
    stage: "veg",
    health: "ok",
    photo,
    tentId: "tent-77",
    growId: "grow-1",
    startedAt: "2026-08-01T00:00:00.000Z",
    isArchived: false,
    lastNote: "",
  };
}

const HOUR = 3_600_000;
function log(id: string, plantId: string, type: string, ageMs: number, photo = false) {
  const at = new Date(Date.now() - ageMs).toISOString();
  return {
    id,
    user_id: "owner-1",
    plant_id: plantId,
    tent_id: "tent-77",
    entry_at: at,
    created_at: at,
    details: { event_type: type },
    photo_url: photo ? `owner-1/diary/${id}.jpg` : null,
  };
}

function roster(rows: unknown[], readStateByPlantId: Record<string, string>) {
  return { byPlantId: {}, rows, readStateByPlantId, isLoading: false, isError: false };
}

function PlantRouteMarker() {
  const location = useLocation();
  return <div data-testid="plant-route">{location.pathname + location.search}</div>;
}

function renderTent() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tents/tent-77"]}>
        <TentQuickLogTargetScope register={vi.fn()}>
          <Routes>
            <Route path="/tents/:id" element={<TentDetail />} />
            <Route path="/plants/:plantId" element={<PlantRouteMarker />} />
          </Routes>
        </TentQuickLogTargetScope>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const statuses = () => screen.getAllByTestId(`${ITEM}-status`).map((el) => el.textContent);

let opened: unknown[] = [];
const recordOpen = (event: Event) => opened.push((event as CustomEvent).detail);

beforeEach(() => {
  opened = [];
  window.addEventListener(PLANT_QUICKLOG_PREFILL_EVENT, recordOpen);
  fixture.plants = [plant("A", "Alpha"), plant("B", "Bravo")];
  fixture.roster = roster(
    [log("a1", "A", "watering", 49 * HOUR), log("b1", "B", "photo", 5 * HOUR, true)],
    { A: "ready", B: "ready" },
  );
});
afterEach(() => {
  window.removeEventListener(PLANT_QUICKLOG_PREFILL_EVENT, recordOpen);
  cleanup();
});

describe("Tent page plant rows", () => {
  it("shows each plant's own last log beside its name", () => {
    renderTent();
    expect(screen.getAllByTestId(ITEM).map((link) => link.textContent)).toEqual(["Alpha", "Bravo"]);
    expect(statuses()).toEqual(["Watered 2d ago", "Photo · 5h ago"]);
    expect(screen.getAllByTestId(ITEM)[0]).toHaveAccessibleDescription("Watered 2d ago");
  });

  it("never invents a status: empty, loading and failed reads each say so", () => {
    fixture.plants = [plant("A", "Alpha"), plant("B", "Bravo"), plant("C", "Charlie")];
    fixture.roster = roster([], { A: "ready", B: "loading", C: "error" });
    renderTent();
    expect(statuses()).toEqual(["No logs yet", "Loading last log…", "Last log unavailable"]);
    // The rows still work without the diary read.
    expect(screen.getAllByTestId(`${ITEM}-log`).every((el) => !el.hasAttribute("disabled"))).toBe(
      true,
    );
  });

  it("shows the plant's real photo, or a neutral icon when it has none", () => {
    fixture.plants = [
      plant("A", "Alpha"),
      plant("B", "Bravo"),
      plant("C", "Charlie", "https://cdn.example/charlie.jpg"),
    ];
    renderTent();
    const photos = screen.getAllByTestId(`${ITEM}-photo`);
    expect(photos.map((img) => [img.getAttribute("alt"), img.getAttribute("src")])).toEqual([
      ["Latest photo of Bravo", "https://signed.example/owner-1/diary/b1.jpg"],
      ["Profile photo of Charlie", "https://cdn.example/charlie.jpg"],
    ]);
    expect(screen.getAllByTestId(`${ITEM}-no-photo`)).toHaveLength(1);
    // A photo that fails to load falls back to the same icon.
    fireEvent.error(photos[0]);
    expect(screen.getAllByTestId(`${ITEM}-photo`)).toHaveLength(1);
    expect(screen.getAllByTestId(`${ITEM}-no-photo`)).toHaveLength(2);
  });

  it("shows the newest log photo ahead of the profile photo, which stays on the card", () => {
    fixture.plants = [plant("B", "Bravo", "https://cdn.example/bravo.jpg")];
    fixture.roster = roster(
      [log("b-new", "B", "photo", 5 * HOUR, true), log("b-old", "B", "photo", 90 * HOUR, true)],
      { B: "ready" },
    );
    renderTent();
    const photo = screen.getByTestId(`${ITEM}-photo`);
    expect(photo).toHaveAttribute("src", "https://signed.example/owner-1/diary/b-new.jpg");
    expect(photo).toHaveAttribute("alt", "Latest photo of Bravo");
    expect(within(screen.getByTestId("tent-detail-plant-card")).getByRole("img")).toHaveAttribute(
      "src",
      "https://cdn.example/bravo.jpg",
    );
    // When the log photo fails to load, the row shows the profile photo and says so.
    fireEvent.error(photo);
    expect(screen.getByTestId(`${ITEM}-photo`)).toHaveAttribute(
      "src",
      "https://cdn.example/bravo.jpg",
    );
    expect(screen.getByTestId(`${ITEM}-photo`)).toHaveAttribute("alt", "Profile photo of Bravo");
    fireEvent.error(screen.getByTestId(`${ITEM}-photo`));
    expect(screen.getByTestId(`${ITEM}-no-photo`)).toBeInTheDocument();
  });

  it.each([48, 49])(
    "with %i plants, a failed last profile still gets its log photo on the card",
    async (count) => {
      const ids = Array.from({ length: count }, (_, i) => `P${String(i + 1).padStart(2, "0")}`);
      const last = ids[count - 1];
      fixture.plants = ids.map((id) =>
        plant(
          id,
          `Plant ${id}`,
          id === last
            ? `storage://diary-photos/owner-1/grow-1/plant-profiles/${id}/gone.jpg`
            : `https://cdn.example/${id}.jpg`,
        ),
      );
      fixture.roster = roster(
        ids.map((id) => log(`log-${id}`, id, "photo", 5 * HOUR, true)),
        Object.fromEntries(ids.map((id) => [id, "ready"])),
      );
      renderTent();
      const cardImage = (id: string) => {
        const card = screen
          .getAllByTestId("tent-detail-plant-card")
          .find((el) => el.textContent?.includes(`Plant ${id}`));
        return within(card!).queryByRole("img")?.getAttribute("src");
      };
      await waitFor(() =>
        expect(cardImage(last)).toBe(`https://signed.example/owner-1/diary/log-${last}.jpg`),
      );
      // Rows show the log photo first, healthy cards keep the profile photo.
      expect(screen.getAllByTestId(`${ITEM}-photo`)[0]).toHaveAttribute(
        "src",
        "https://signed.example/owner-1/diary/log-P01.jpg",
      );
      expect(cardImage("P01")).toBe("https://cdn.example/P01.jpg");
      expect(cardImage(ids[count - 2])).toBe(`https://cdn.example/${ids[count - 2]}.jpg`);
    },
  );

  it("opens the shared Quick Log on that plant from + and stays on the tent", async () => {
    const user = userEvent.setup();
    renderTent();
    const plus = screen.getByRole("button", { name: "Log for Bravo" });
    expect(plus).toHaveClass("min-h-11", "min-w-11");
    // Beside the plant link, never inside it.
    expect(plus.closest("a")).toBeNull();

    await user.click(plus);
    expect(opened).toEqual([
      expect.objectContaining({
        plantId: "B",
        plantName: "Bravo",
        tentId: "tent-77",
        growId: "grow-1",
        eventType: "observation",
      }),
    ]);
    // Keyboard works the same way.
    plus.focus();
    await user.keyboard("{Enter}");
    expect(opened).toHaveLength(2);
    expect(screen.queryByTestId("plant-route")).toBeNull();
  });

  it("does not let the + tap reach the row around it", async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    const { default: TentPlantGlanceRow } = await import("@/components/TentPlantGlanceRow");
    render(
      <MemoryRouter initialEntries={["/tents/tent-77"]}>
        <div onClick={onRowClick}>
          <TentPlantGlanceRow
            name="Alpha"
            href="/plants/A"
            status="No logs yet"
            diaryPhotoUrl={null}
            profilePhoto={null}
            quickLogPrefill={{
              plantId: "A",
              plantName: "Alpha",
              growId: "grow-1",
              tentId: "tent-77",
              tentName: "Tent 77",
              eventType: "observation",
              suggestSnapshot: true,
            }}
            testId="row"
          />
        </div>
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Log for Alpha" }));
    expect(opened).toHaveLength(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("still opens the plant from the rest of the row, without opening Quick Log", async () => {
    const user = userEvent.setup();
    renderTent();
    const link = screen.getAllByTestId(ITEM)[0];
    // The link's hit area covers the whole row under the button.
    expect(link).toHaveClass("after:absolute", "after:inset-0");
    await user.click(link);
    expect(await screen.findByTestId("plant-route")).toHaveTextContent(
      plantDetailPath("A", { tentId: "tent-77" }),
    );
    expect(opened).toEqual([]);
  });

  it("keeps a long plant name on one line and in the button's label", () => {
    fixture.plants = [plant("A", LONG_NAME)];
    renderTent();
    expect(screen.getByTestId(ITEM).firstElementChild).toHaveClass("truncate");
    expect(screen.getByRole("button", { name: `Log for ${LONG_NAME}` })).toBeEnabled();
  });
});
