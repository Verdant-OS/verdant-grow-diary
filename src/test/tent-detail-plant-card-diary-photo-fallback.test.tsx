/**
 * Tent page plant cards fall back to the plant's newest diary photo, like the
 * /plants cards (#3121, #2257 option A) and the Plant Detail hero. QA walk at
 * build d0a6ca96 (2026-11-30): the tent card said "No plant photo yet" while
 * the same page's roster said "Recent photo on file".
 *
 * The roster activity read (already on this page, newest diary rows per plant)
 * is the source; no new query. Signing is stubbed with the real owner guard so
 * another owner's path never reaches a card.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";

import { TentQuickLogTargetScope } from "@/components/TentQuickLogTargetScope";

const USER_ID = "owner-1";
const signer = vi.hoisted(() => ({ paths: new Set<string>() }));

function plant(id: string, name: string, photo: string | null) {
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

const photoRow = (id: string, plantId: string, entryAt: string, owner = USER_ID) => ({
  id,
  user_id: owner,
  plant_id: plantId,
  tent_id: "tent-77",
  entry_at: entryAt,
  created_at: entryAt,
  entry_type: "photo",
  photo_url: `${owner}/diary/${id}.jpg`,
});

let tentPlants: ReturnType<typeof plant>[] = [];
let rosterRows: Record<string, unknown>[] = [];

// One stable auth value: hooks below the page key effects on the user object,
// and a fresh object each render re-runs them without end.
const auth = vi.hoisted(() => ({ user: { id: "owner-1" }, loading: false }));
vi.mock("@/store/auth", () => ({ useAuth: () => auth }));

// Sign owned storage paths deterministically, through the real owner guard.
vi.mock("@/hooks/useDiaryPhotoDisplayRows", async () => {
  const rules = await import("@/lib/diaryPhotoDisplayRules");
  return {
    useDiaryPhotoDisplayRows: (rawRows: ReadonlyArray<Record<string, unknown>> | null) => {
      const rows = (rawRows ?? []).map((row) => {
        const reference = rules.parseDiaryPhotoDisplayReferenceFromRow(row, {
          viewerUserId: "owner-1",
        });
        if (reference.kind === "storage") {
          signer.paths.add(reference.path);
          return { ...row, photo_url: `https://signed.example/${reference.path}` };
        }
        if (reference.kind === "external") return { ...row, photo_url: reference.url };
        return { ...row, photo_url: null };
      });
      return {
        rows,
        isResolvingPrivatePhotos: false,
        isPrivatePhotoReadPaused: false,
        hasPrivatePhotoError: false,
        hasPhotoReference: rows.some((row) => row.photo_url),
        refetchPrivatePhotos: async () => undefined,
      };
    },
  };
});

// Profile photos resolve without storage: https as given, one owned storage
// reference whose object is gone fails, anything else shows the placeholder.
vi.mock("@/hooks/usePlantProfilePhotoSource", () => ({
  usePlantProfilePhotoSource: (src: string | null | undefined) => {
    if (src === "storage://diary-photos/owner-1/grow-1/plant-profiles/A/gone.jpg") {
      return { displayUrl: null, isLoading: false, isError: true };
    }
    if (typeof src === "string" && src.startsWith("https://")) {
      return { displayUrl: src, isLoading: false, isError: false };
    }
    return { displayUrl: null, isLoading: false, isError: false };
  },
}));

vi.mock("@/hooks/useTentPlantRosterActivity", () => ({
  useTentPlantRosterActivity: () => ({
    byPlantId: {},
    rows: rosterRows,
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/components/QuickLogV2Fab", () => ({ default: () => null }));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@/hooks/useImportedSensorHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useImportedSensorHistory")>()),
  useImportedSensorHistory: () => ({ data: [], isLoading: false, isError: false }),
}));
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
vi.mock("@/components/CreatePlantDialog", () => ({ default: () => null }));
vi.mock("@/components/AddExistingPlantDialog", () => ({ default: () => null }));
vi.mock("@/components/StartPhenoHuntButton", () => ({ default: () => null }));
vi.mock("@/components/TentCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/PlantCardActionsMenu", () => ({ default: () => null }));

vi.mock("@/hooks/useGrowData", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useGrowData")>();
  return {
    ...actual,
    useGrowTent: () => ({
      data: {
        id: "tent-77",
        name: "Tent 77",
        growId: "grow-1",
        light: { on: true, schedule: "18/6", wattage: 400 },
        ventilation: { fanOn: true, exhaustOn: true, intakeOn: true },
        currentStage: "veg",
      },
      isLoading: false,
      isError: false,
    }),
    useGrowPlants: () => ({
      data: tentPlants,
      isLoading: false,
      isFetching: false,
      isError: false,
    }),
    useGrowPlant: () => ({ data: null, isLoading: false, isError: false }),
  };
});

import TentDetail from "@/pages/TentDetail";

function renderTentDetail() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/tents/tent-77"]}>
        <TentQuickLogTargetScope register={vi.fn()}>
          <Routes>
            <Route path="/tents/:id" element={<TentDetail />} />
          </Routes>
        </TentQuickLogTargetScope>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function card(name: string) {
  const found = screen
    .getAllByTestId("tent-detail-plant-card")
    .find((el) => el.textContent?.includes(name));
  expect(found).toBeDefined();
  return found!;
}

beforeEach(() => {
  signer.paths = new Set();
  tentPlants = [plant("A", "Alpha", null), plant("B", "Bravo", null)];
  rosterRows = [
    photoRow("a-new", "A", "2026-11-29T10:00:00Z"),
    photoRow("a-old", "A", "2026-11-20T10:00:00Z"),
  ];
});

describe("tent page plant card diary-photo fallback", () => {
  it("shows the plant's newest diary photo instead of the empty state", async () => {
    renderTentDetail();
    await waitFor(() => {
      expect(within(card("Alpha")).getByRole("img")).toHaveAttribute(
        "src",
        `https://signed.example/${USER_ID}/diary/a-new.jpg`,
      );
    });
    expect(within(card("Alpha")).queryByText("No plant photo yet")).toBeNull();
  });

  it("signs only the newest photo per card", async () => {
    renderTentDetail();
    await waitFor(() => expect(signer.paths.size).toBeGreaterThan(0));
    expect([...signer.paths]).toEqual([`${USER_ID}/diary/a-new.jpg`]);
  });

  it("keeps the empty state for a plant with no diary photo", async () => {
    renderTentDetail();
    await waitFor(() => expect(signer.paths.size).toBeGreaterThan(0));
    expect(within(card("Bravo")).getByText("No plant photo yet")).toBeInTheDocument();
  });

  it("keeps the profile photo first on the card and signs one diary photo for the row", async () => {
    tentPlants = [plant("A", "Alpha", "https://cdn.example/profile-a.jpg")];
    renderTentDetail();
    await waitFor(() => {
      expect(within(card("Alpha")).getByRole("img")).toHaveAttribute(
        "src",
        "https://cdn.example/profile-a.jpg",
      );
    });
    expect([...signer.paths]).toEqual([`${USER_ID}/diary/a-new.jpg`]);
  });

  it("never signs or shows a photo stored under another owner's path", async () => {
    rosterRows = [...rosterRows, photoRow("b-foreign", "B", "2026-11-28T10:00:00Z", "owner-2")];
    renderTentDetail();
    await waitFor(() => expect(signer.paths.size).toBeGreaterThan(0));
    expect([...signer.paths]).not.toContain("owner-2/diary/b-foreign.jpg");
    expect(within(card("Bravo")).getByText("No plant photo yet")).toBeInTheDocument();
  });

  it("falls back to the diary photo when the profile photo fails to load", async () => {
    // Pins TentDetail's onProfileUnavailable wiring: an owned storage profile
    // counts as usable until it fails, so without the callback the card would
    // keep the placeholder.
    tentPlants = [
      plant("A", "Alpha", "storage://diary-photos/owner-1/grow-1/plant-profiles/A/gone.jpg"),
    ];
    renderTentDetail();
    await waitFor(() => {
      expect(within(card("Alpha")).getByRole("img")).toHaveAttribute(
        "src",
        `https://signed.example/${USER_ID}/diary/a-new.jpg`,
      );
    });
  });
});
