/**
 * #3212 P2: a storage reference with leading whitespace is still a storage
 * reference. parsePlantProfilePhotoReference trims before the scheme check.
 * The card must do the same, or the failed-sign frame is fallbackKnown and
 * flashes "Photo unavailable" before the diary fallback is recorded.
 */
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";
import { mapPlantRow } from "@/lib/growAdapters";
import type { PlantRow } from "@/lib/db";
import type { Plant } from "@/mock";

const USER_ID = "owner-1";
const STORAGE_PHOTO = ` storage://diary-photos/${USER_ID}/unassigned/plant-profiles/plant-1/hero.jpg`;

const signer = vi.hoisted(() => ({
  profileError: false,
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

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        createSignedUrl: () => {
          signer.profileCalls += 1;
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
          const signed = {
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
  useDiaryEntries: () => settled(diary),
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

function plant(photoUrl: string): Plant {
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
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {node}
    </QueryClientProvider>
  );
}

afterEach(() => {
  signer.profileError = false;
  signer.holdBatch = false;
  signer.profileCalls = 0;
  signer.batchCalls = 0;
  signer.releaseBatch = null;
  plants = [];
  diary = [];
});

describe("plants card photo leading whitespace (#3212)", () => {
  it("does not flash Photo unavailable when a storage ref has leading whitespace", async () => {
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
    await waitFor(() => expect(signer.profileCalls).toBeGreaterThan(0), { timeout: 4000 });
    await waitFor(() => expect(signer.batchCalls).toBeGreaterThan(0), { timeout: 4000 });
    observer.disconnect();
    expect(seen.some((text) => /photo unavailable/i.test(text))).toBe(false);
    expect(screen.queryByText(/photo unavailable/i)).toBeNull();
    expect(screen.getByTestId("plant-photo-loading")).toBeInTheDocument();

    signer.releaseBatch?.();
    expect(await screen.findByTestId("plant-photo")).toHaveAttribute(
      "src",
      "https://signed.example/diary.jpg",
    );
    expect(screen.queryByText(/photo unavailable/i)).toBeNull();
  });
});
