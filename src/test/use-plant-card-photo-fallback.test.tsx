// Which diary photos the Tent page signs, and who gets one first. The real
// selection, owner guard and signing hook run here; only the storage call is
// stubbed, so every asserted path is one the app would have asked for.
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { auth, createSignedUrls } = vi.hoisted(() => ({
  auth: { current: { user: { id: "owner-1" } } as { user: { id: string } | null } },
  createSignedUrls: vi.fn(),
}));

vi.mock("@/store/auth", () => ({ useAuth: () => auth.current }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ createSignedUrls }) } },
}));

import { usePlantCardPhotoFallback } from "@/hooks/usePlantCardPhotoFallback";
import { PLANT_LIST_PHOTO_FALLBACK_LIMIT } from "@/lib/plantListPhotoFallbackRules";

const CAP = PLANT_LIST_PHOTO_FALLBACK_LIMIT;

const plantId = (n: number) => `plant-${String(n).padStart(2, "0")}`;
const profile = (n: number, owner = "owner-1") =>
  `storage://diary-photos/${owner}/grow-1/plant-profiles/${plantId(n)}/profile.jpg`;
const diaryPath = (n: number, owner = "owner-1") => `${owner}/diary/${plantId(n)}.jpg`;
const signedUrl = (n: number) => `https://signed.example/${diaryPath(n)}`;

interface Plant {
  id: string;
  photo: string | null;
}

const plantsUpTo = (count: number): Plant[] =>
  Array.from({ length: count }, (_, i) => ({ id: plantId(i + 1), photo: profile(i + 1) }));

const photoRow = (n: number, owner = "owner-1") => ({
  id: `row-${owner}-${n}`,
  user_id: owner,
  plant_id: plantId(n),
  entry_at: "2026-12-24T10:00:00Z",
  created_at: "2026-12-24T10:00:00Z",
  entry_type: "photo",
  photo_url: diaryPath(n, owner),
});
const rowsUpTo = (count: number) => Array.from({ length: count }, (_, i) => photoRow(i + 1));

/** Every batch of paths sent to storage, in order. */
const batches = () => createSignedUrls.mock.calls.map(([paths]) => paths as string[]);
const lastBatch = () => batches().at(-1) ?? [];

function mount(plants: Plant[], diaryRows: unknown[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client }, children);
  return renderHook((props) => usePlantCardPhotoFallback(props), {
    initialProps: { plants, diaryRows },
    wrapper,
  });
}

beforeEach(() => {
  auth.current = { user: { id: "owner-1" } };
  createSignedUrls.mockReset();
  createSignedUrls.mockImplementation(async (paths: string[]) => ({
    data: paths.map((path) => ({
      path,
      signedUrl: `https://signed.example/${path}`,
      error: null,
    })),
    error: null,
  }));
});
afterEach(cleanup);

describe("usePlantCardPhotoFallback", () => {
  it("gives rows the newest log photo and keeps cards on a healthy profile photo", async () => {
    const { result } = mount(plantsUpTo(2), rowsUpTo(2));
    await waitFor(() => expect(result.current.newestByPlantId.size).toBe(2));
    expect(result.current.newestByPlantId.get(plantId(1))).toBe(signedUrl(1));
    expect(result.current.fallbackByPlantId.size).toBe(0);
  });

  it("covers a failed last profile among 48 plants without signing again", async () => {
    const plants = plantsUpTo(CAP);
    const { result } = mount(plants, rowsUpTo(CAP));
    await waitFor(() => expect(result.current.newestByPlantId.size).toBe(CAP));

    act(() => result.current.noteProfileUnavailable(profile(CAP)));

    expect([...result.current.fallbackByPlantId]).toEqual([[plantId(CAP), signedUrl(CAP)]]);
    expect(batches()).toHaveLength(1);
    expect(lastBatch()).toHaveLength(CAP);
  });

  it("gives a failed last profile among 49 plants a place inside the cap", async () => {
    const last = CAP + 1;
    const { result } = mount(plantsUpTo(last), rowsUpTo(last));
    await waitFor(() => expect(result.current.newestByPlantId.size).toBe(CAP));
    // Healthy profiles fill the batch in plant order until one is known to fail.
    expect(lastBatch()).not.toContain(diaryPath(last));

    act(() => result.current.noteProfileUnavailable(profile(last)));

    await waitFor(() =>
      expect([...result.current.fallbackByPlantId]).toEqual([[plantId(last), signedUrl(last)]]),
    );
    expect(lastBatch()).toContain(diaryPath(last));
    // One healthy plant gave up its place. Its card still has its profile photo.
    expect(lastBatch()).not.toContain(diaryPath(CAP));
    expect(result.current.newestByPlantId.get(plantId(1))).toBe(signedUrl(1));
    expect(batches().map((paths) => paths.length)).toEqual([CAP, CAP]);
  });

  it("puts missing, invalid and failed profiles ahead of healthy ones", async () => {
    const count = CAP + 3;
    const plants = plantsUpTo(count);
    plants[CAP] = { id: plantId(CAP + 1), photo: null };
    plants[CAP + 1] = { id: plantId(CAP + 2), photo: "storage://other-bucket/owner-1/x.jpg" };
    const { result } = mount(plants, rowsUpTo(count));
    await waitFor(() => expect(result.current.fallbackByPlantId.size).toBe(2));

    act(() => result.current.noteProfileUnavailable(profile(count)));

    await waitFor(() =>
      expect([...result.current.fallbackByPlantId.keys()]).toEqual([
        plantId(CAP + 1),
        plantId(CAP + 2),
        plantId(CAP + 3),
      ]),
    );
    expect(batches().every((paths) => paths.length === CAP)).toBe(true);
  });

  it("drops the priority when the failed profile photo is replaced", async () => {
    const last = CAP + 1;
    const plants = plantsUpTo(last);
    const diaryRows = rowsUpTo(last);
    const { result, rerender } = mount(plants, diaryRows);
    act(() => result.current.noteProfileUnavailable(profile(last)));
    await waitFor(() => expect(result.current.fallbackByPlantId.size).toBe(1));

    const replaced = plants.map((plant) =>
      plant.id === plantId(last) ? { ...plant, photo: "https://cdn.example/new.jpg" } : plant,
    );
    rerender({ plants: replaced, diaryRows });

    await waitFor(() => expect(result.current.newestByPlantId.has(plantId(CAP))).toBe(true));
    expect(result.current.fallbackByPlantId.size).toBe(0);
    expect(result.current.newestByPlantId.has(plantId(last))).toBe(false);
  });

  it("does not carry one viewer's failure over to the next viewer", async () => {
    const last = CAP + 1;
    // Profile photos anyone signed in can open, and log photos from both owners.
    const plants = plantsUpTo(last).map((plant) => ({
      ...plant,
      photo: `https://cdn.example/${plant.id}.jpg`,
    }));
    const diaryRows = [
      ...rowsUpTo(last),
      ...Array.from({ length: last }, (_, i) => photoRow(i + 1, "owner-2")),
    ];
    const { result, rerender } = mount(plants, diaryRows);
    act(() => result.current.noteProfileUnavailable(`https://cdn.example/${plantId(last)}.jpg`));
    await waitFor(() => expect(result.current.fallbackByPlantId.size).toBe(1));

    auth.current = { user: { id: "owner-2" } };
    rerender({ plants, diaryRows });

    await waitFor(() =>
      expect(result.current.newestByPlantId.get(plantId(1))).toBe(
        `https://signed.example/${diaryPath(1, "owner-2")}`,
      ),
    );
    expect(result.current.fallbackByPlantId.size).toBe(0);
    expect(lastBatch()).not.toContain(diaryPath(last, "owner-2"));
  });

  it("signs only the viewer's own photos, at most 48 in a batch, and none signed out", async () => {
    const count = CAP + 2;
    const plants = plantsUpTo(count);
    // Plant 1 has only another owner's photo.
    const diaryRows = [photoRow(1, "owner-2"), ...rowsUpTo(count).slice(1)];
    const { result, rerender } = mount(plants, diaryRows);
    await waitFor(() => expect(result.current.newestByPlantId.size).toBe(CAP));
    act(() => result.current.noteProfileUnavailable(profile(1)));
    act(() => result.current.noteProfileUnavailable(profile(count)));
    await waitFor(() => expect(result.current.fallbackByPlantId.has(plantId(count))).toBe(true));

    expect(result.current.newestByPlantId.has(plantId(1))).toBe(false);
    for (const paths of batches()) {
      expect(paths.length).toBeLessThanOrEqual(CAP);
      expect(paths.every((path) => path.startsWith("owner-1/"))).toBe(true);
    }

    const signedSoFar = batches().length;
    auth.current = { user: null };
    rerender({ plants, diaryRows });
    expect(result.current.newestByPlantId.size).toBe(0);
    expect(batches()).toHaveLength(signedSoFar);
  });
});
