/**
 * #3177: /plants must not show "No plant photo yet" while a profile URL is
 * still signing or the diary fallback has not settled. The empty caption is
 * only for a finished load with no photo. A failed read is its own state.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";
import { mapPlantRow } from "@/lib/growAdapters";
import type { PlantRow } from "@/lib/db";
import type { Plant } from "@/mock";
import { PlantCardPhotoPresentation } from "@/lib/plantCardPhotoPresentationRules";
import PlantPhoto from "@/components/PlantPhoto";

const USER_ID = "owner-1";
const STORAGE_PHOTO = `storage://diary-photos/${USER_ID}/unassigned/plant-profiles/plant-1/hero.jpg`;

const settled = <T,>(data: T) => ({
  data,
  status: "success" as const,
  fetchStatus: "idle" as const,
  isLoading: false,
  isPending: false,
  isError: false,
  isFetching: false,
  isPlaceholderData: false,
  error: null,
  refetch: vi.fn(),
});

const loadingQuery = {
  data: undefined,
  status: "pending" as const,
  fetchStatus: "fetching" as const,
  isLoading: true,
  isPending: true,
  isError: false,
  isFetching: true,
  isPlaceholderData: false,
  error: null,
  refetch: vi.fn(),
};

let plants: Plant[] = [];
let diaryLoading = false;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        createSignedUrl: () => new Promise(() => undefined),
        createSignedUrls: () => new Promise(() => undefined),
      }),
    },
  },
}));
vi.mock("@/store/auth", () => ({ useAuth: () => ({ user: { id: USER_ID }, loading: false }) }));
vi.mock("@/hooks/useGrowData", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useGrowData")>()),
  useGrowPlants: () => settled(plants),
  useGrowTents: () => settled([]),
}));
vi.mock("@/hooks/use-diary-entries", () => ({
  useDiaryEntries: () => (diaryLoading ? loadingQuery : settled([])),
}));
vi.mock("@/hooks/use-sensor-readings", () => ({
  useSensorReadings: () => settled([]),
  useSensorReadingsByTents: () => ({
    byTent: {},
    statusByTent: {},
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/hooks/useScopedGrow", () => ({
  useScopedGrow: () => ({
    urlGrowId: null,
    scopedGrow: null,
    scopedGrowName: null,
    isValidScopedGrow: false,
    backHref: null,
  }),
}));
vi.mock("@/store/grows", () => ({ useGrows: () => ({ grows: [], loading: false, error: null }) }));
vi.mock("@/hooks/useDashboardScopedData", () => ({
  useDashboardScopedData: () => ({
    recent: { status: "ok", items: [] },
    pending: { status: "ok", items: [] },
  }),
}));
vi.mock("@/hooks/useOneTentActivationEvidence", () => ({
  useOneTentActivationEvidence: () => ({
    status: "idle",
    summary: { count: 0, latestAt: null, latestSource: null },
  }),
}));
vi.mock("@/hooks/useLatestSensorSnapshot", () => ({
  useLatestSensorSnapshot: () => ({
    status: "idle",
    snapshot: { source: "unavailable", ts: null },
  }),
}));
vi.mock("@/hooks/useEnvironmentTrends", () => ({
  useEnvironmentTrends: () => ({ status: "idle", trends: null }),
}));
vi.mock("@/hooks/useGrowTargets", () => ({
  useGrowTargets: () => ({ status: "idle", targets: null, reload: vi.fn() }),
}));
vi.mock("@/hooks/usePersistEnvironmentAlerts", () => ({
  usePersistEnvironmentAlerts: () => undefined,
}));
vi.mock("@/hooks/useAlertsList", () => ({
  useAlertsList: () => ({ status: "ok", alerts: [], error: null, reload: vi.fn() }),
}));
vi.mock("@/hooks/usePageSeo", () => ({ usePageSeo: () => undefined }));
vi.mock("@/components/CreatePlantDialog", () => ({ default: () => null }));
vi.mock("@/components/PlantCardActionsMenu", () => ({ default: () => null }));
vi.mock("@/components/GrowDataSourceDisclosure", () => ({ default: () => null }));

import Plants from "@/pages/Plants";

function plant(id: string, name: string, photoUrl: string | null): Plant {
  return mapPlantRow({
    id,
    user_id: USER_ID,
    name,
    tent_id: null,
    grow_id: null,
    strain: "",
    stage: "veg",
    started_at: "2026-08-01T00:00:00Z",
    health: "healthy",
    photo_url: photoUrl,
    last_note: null,
    is_archived: false,
    schema_version: 1,
    medium: null,
    pot_size: null,
    pheno_hunt_id: null,
    plant_type: "unknown",
    candidate_label: null,
    candidate_number: null,
    created_at: "2026-08-01T00:00:00Z",
    updated_at: "2026-10-15T00:00:00Z",
  } as unknown as PlantRow);
}

function renderPlants() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/plants"]}>
        <Plants />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderPhoto(src: string | null, flags?: { pending?: boolean; failed?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlantPhoto
        src={src}
        fallbackPending={flags?.pending}
        fallbackFailed={flags?.failed}
        caption={PlantCardPhotoPresentation.emptyCaption}
        ctaLabel={PlantCardPhotoPresentation.emptyCta}
      />
    </QueryClientProvider>,
  );
}

describe("PlantCardPhotoPresentation", () => {
  it("keeps an in-flight sign distinct from an empty plant and a failed read", () => {
    expect(
      PlantCardPhotoPresentation.resolve({
        profileDisplayUrl: null,
        profileLoading: true,
        profileError: false,
        fallbackDisplayUrl: null,
        fallbackPending: false,
        fallbackError: false,
      }).phase,
    ).toBe("loading");
    expect(
      PlantCardPhotoPresentation.resolve({
        profileDisplayUrl: null,
        profileLoading: false,
        profileError: false,
        fallbackDisplayUrl: null,
        fallbackPending: false,
        fallbackError: false,
      }).phase,
    ).toBe("empty");
    expect(
      PlantCardPhotoPresentation.resolve({
        profileDisplayUrl: null,
        profileLoading: false,
        profileError: true,
        fallbackDisplayUrl: null,
        fallbackPending: false,
        fallbackError: false,
      }).phase,
    ).toBe("error");
  });
});

describe("/plants photo loading (#3177)", () => {
  it("shows a loading placeholder instead of the empty caption while the diary fallback is unsettled", () => {
    plants = [plant("plant-1", "Gelonade", null)];
    diaryLoading = true;
    renderPlants();
    expect(screen.getByTestId("plant-photo-loading")).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
    expect(screen.queryByText(/add photo/i)).toBeNull();
  });

  it("shows the empty caption only after the load finishes with no photo", () => {
    plants = [plant("plant-1", "Gelonade", null)];
    diaryLoading = false;
    renderPlants();
    expect(screen.getByText(/no plant photo yet/i)).toBeInTheDocument();
    expect(screen.queryByTestId("plant-photo-loading")).toBeNull();
  });

  it("shows a loading placeholder while a profile storage URL is signing", () => {
    renderPhoto(STORAGE_PHOTO);
    expect(screen.getByTestId("plant-photo-loading")).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
  });

  it("shows an error caption when signing failed and there is no fallback", () => {
    renderPhoto(null, { failed: true });
    expect(screen.getByText(/photo unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/add photo/i)).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
  });
});
