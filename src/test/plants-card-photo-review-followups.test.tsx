/**
 * #3212 review follow-ups. New file only. Does not edit locked scorers.
 * A whole createSignedUrls failure is "Photo unavailable". One missing
 * path stays the empty caption and is pinned in
 * plants-card-diary-photo-fallback.test.tsx.
 */
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";
import { mapPlantRow } from "@/lib/growAdapters";
import type { PlantRow } from "@/lib/db";
import type { Plant } from "@/mock";
import { PlantCardPhotoPresentation } from "@/lib/plantCardPhotoPresentationRules";
import { usePlantProfilePhotoSource } from "@/hooks/usePlantProfilePhotoSource";
import PlantPhoto from "@/components/PlantPhoto";

const USER_ID = "owner-1";
const STORAGE_PHOTO = `storage://diary-photos/${USER_ID}/unassigned/plant-profiles/plant-1/hero.jpg`;

const signer = vi.hoisted(() => ({
  batchError: false,
  profileError: false,
  holdProfile: false,
  holdBatch: false,
  profileCalls: 0,
  batchCalls: 0,
  releaseBatch: null as null | (() => void),
}));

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

let plants: Plant[] = [];
let diary: Record<string, unknown>[] = [];
let diaryFailed = false;
let diaryRefetchFailedWithRows = false;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        createSignedUrl: () => {
          signer.profileCalls += 1;
          if (signer.holdProfile) return new Promise(() => undefined);
          if (signer.profileError) {
            return Promise.resolve({ data: null, error: { message: "Object not found" } });
          }
          return Promise.resolve({
            data: { signedUrl: "https://profiles.example/hero.jpg" },
            error: null,
          });
        },
        createSignedUrls: () => {
          signer.batchCalls += 1;
          const signed = signer.batchError
            ? { data: null, error: { message: "batch failed" } }
            : {
                data: [
                  {
                    path: `${USER_ID}/diary/entry-1.jpg`,
                    signedUrl: "https://signed.example/diary.jpg",
                    error: null,
                  },
                ],
                error: null,
              };
          if (signer.holdBatch) {
            return new Promise((resolve) => {
              signer.releaseBatch = () => resolve(signed);
            });
          }
          return Promise.resolve(signed);
        },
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
  useDiaryEntries: () => {
    if (diaryRefetchFailedWithRows) {
      return {
        data: diary,
        status: "success" as const,
        fetchStatus: "idle" as const,
        isLoading: false,
        isPending: false,
        isError: true,
        isFetching: false,
        isPlaceholderData: false,
        error: new Error("diary refetch failed"),
        refetch: vi.fn(),
      };
    }
    return diaryFailed
      ? {
          data: undefined,
          status: "error" as const,
          fetchStatus: "idle" as const,
          isLoading: false,
          isPending: false,
          isError: true,
          isFetching: false,
          isPlaceholderData: false,
          error: new Error("diary refetch failed"),
          refetch: vi.fn(),
        }
      : settled(diary);
  },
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
  useLatestSensorSnapshot: () => ({ status: "idle", snapshot: { source: "unavailable", ts: null } }),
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

function plant(photoUrl: string | null): Plant {
  return mapPlantRow({
    id: "plant-1",
    user_id: USER_ID,
    name: "Gelonade",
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

function wrap(node: ReactNode) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {node}
    </QueryClientProvider>
  );
}

afterEach(() => {
  onlineManager.setOnline(true);
  signer.batchError = false;
  signer.profileError = false;
  signer.holdProfile = false;
  signer.holdBatch = false;
  signer.profileCalls = 0;
  signer.batchCalls = 0;
  signer.releaseBatch = null;
  diaryFailed = false;
  diaryRefetchFailedWithRows = false;
  plants = [];
  diary = [];
});

describe("photo review follow-ups (#3212)", () => {
  it("stays loading when the profile sign failed and the fallback is not known yet", () => {
    expect(
      PlantCardPhotoPresentation.resolve({
        profileDisplayUrl: null,
        profileLoading: false,
        profileError: true,
        fallbackDisplayUrl: null,
        fallbackPending: false,
        fallbackError: false,
        fallbackKnown: false,
      }).phase,
    ).toBe("loading");
  });

  it("prefers a resolved fallback over a profile URL that is still signing", () => {
    const decision = PlantCardPhotoPresentation.resolve({
      profileDisplayUrl: null,
      profileLoading: true,
      profileError: false,
      fallbackDisplayUrl: "https://example.invalid/diary.jpg",
      fallbackPending: false,
      fallbackError: false,
    });
    expect(decision).toEqual({ phase: "ready", src: "https://example.invalid/diary.jpg" });
  });

  it("shows the Plant Detail hero diary photo while the profile URL is signing", () => {
    signer.holdProfile = true;
    render(
      wrap(
        <PlantPhoto
          src={STORAGE_PHOTO}
          fallbackSrc="https://example.invalid/diary.jpg"
          caption="No plant photo yet"
          ctaLabel="Add photo"
        />,
      ),
    );
    expect(screen.getByTestId("plant-photo")).toHaveAttribute(
      "src",
      "https://example.invalid/diary.jpg",
    );
    expect(screen.queryByTestId("plant-photo-loading")).toBeNull();
  });

  it("treats a paused profile signing read as still loading", async () => {
    onlineManager.setOnline(false);
    const { result } = renderHook(() => usePlantProfilePhotoSource(STORAGE_PHOTO), {
      wrapper: ({ children }) => wrap(children),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(true));
    expect(result.current.displayUrl).toBeNull();
    expect(result.current.isError).toBe(false);
  });

  it("shows Photo unavailable and Add photo when profile signing fails", async () => {
    signer.profileError = true;
    render(
      wrap(<PlantPhoto src={STORAGE_PHOTO} caption="No plant photo yet" ctaLabel="Add photo" />),
    );
    expect(await screen.findByText(/photo unavailable/i, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText(/add photo/i)).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
  });

  it("shows Photo unavailable and Add photo when the image fails to decode", () => {
    render(
      wrap(
        <PlantPhoto
          src="https://example.invalid/already-signed.jpg"
          caption="No plant photo yet"
          ctaLabel="Add photo"
        />,
      ),
    );
    fireEvent.error(screen.getByTestId("plant-photo"));
    expect(screen.getByText(/photo unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/add photo/i)).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
  });

  it("shows Photo unavailable when the diary signing batch fails, not the empty caption", async () => {
    signer.batchError = true;
    plants = [plant(null)];
    diary = [
      {
        id: "entry-1",
        user_id: USER_ID,
        plant_id: "plant-1",
        entry_at: "2026-10-10T00:00:00Z",
        entry_type: "photo",
        photo_url: `${USER_ID}/diary/entry-1.jpg`,
      },
    ];
    render(
      wrap(
        <MemoryRouter initialEntries={["/plants"]}>
          <Plants />
        </MemoryRouter>,
      ),
    );
    expect(await screen.findByText(/photo unavailable/i, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
    expect(screen.getByText(/add photo/i)).toBeInTheDocument();
  });

  it("keeps the empty caption when a diary refetch fails over cached rows", () => {
    diaryRefetchFailedWithRows = true;
    plants = [plant(null)];
    diary = [];
    render(
      wrap(
        <MemoryRouter initialEntries={["/plants"]}>
          <Plants />
        </MemoryRouter>,
      ),
    );
    expect(screen.getByText(/no plant photo yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/photo unavailable/i)).toBeNull();
  });

  it("shows Photo unavailable and Add photo when the diary query failed for a photo-less plant", () => {
    diaryFailed = true;
    plants = [plant(null)];
    diary = [];
    render(
      wrap(
        <MemoryRouter initialEntries={["/plants"]}>
          <Plants />
        </MemoryRouter>,
      ),
    );
    expect(screen.getByText(/photo unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/add photo/i)).toBeInTheDocument();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
  });

  it("never shows Photo unavailable before the diary fallback is known", async () => {
    signer.profileError = true;
    signer.holdBatch = true;
    plants = [plant(STORAGE_PHOTO)];
    diary = [
      {
        id: "entry-1",
        user_id: USER_ID,
        plant_id: "plant-1",
        entry_at: "2026-10-10T00:00:00Z",
        entry_type: "photo",
        photo_url: `${USER_ID}/diary/entry-1.jpg`,
      },
    ];
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      seen.push(document.body.textContent ?? "");
    });
    observer.observe(document.body, { subtree: true, characterData: true, childList: true });
    render(
      wrap(
        <MemoryRouter initialEntries={["/plants"]}>
          <Plants />
        </MemoryRouter>,
      ),
    );
    await waitFor(() => expect(signer.batchCalls).toBeGreaterThan(0), { timeout: 4000 });
    observer.disconnect();
    expect(seen.some((text) => /photo unavailable/i.test(text))).toBe(false);
    expect(screen.queryByText(/photo unavailable/i)).toBeNull();
    expect(screen.getByTestId("plant-photo-loading")).toBeInTheDocument();
  });

  it("does not flash Photo unavailable while a deleted profile's diary fallback is still signing", async () => {
    signer.profileError = true;
    signer.holdBatch = true;
    plants = [plant(STORAGE_PHOTO)];
    diary = [
      {
        id: "entry-1",
        user_id: USER_ID,
        plant_id: "plant-1",
        entry_at: "2026-10-10T00:00:00Z",
        entry_type: "photo",
        photo_url: `${USER_ID}/diary/entry-1.jpg`,
      },
    ];
    render(
      wrap(
        <MemoryRouter initialEntries={["/plants"]}>
          <Plants />
        </MemoryRouter>,
      ),
    );
    await waitFor(
      () => {
        expect(signer.profileCalls).toBeGreaterThan(0);
        expect(signer.batchCalls).toBeGreaterThan(0);
      },
      { timeout: 4000 },
    );
    expect(screen.getByTestId("plant-photo-loading")).toBeInTheDocument();
    expect(screen.queryByText(/photo unavailable/i)).toBeNull();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();

    signer.releaseBatch?.();
    expect(await screen.findByTestId("plant-photo")).toHaveAttribute(
      "src",
      "https://signed.example/diary.jpg",
    );
    expect(screen.queryByText(/photo unavailable/i)).toBeNull();
    expect(screen.queryByText(/no plant photo yet/i)).toBeNull();
  });
});
