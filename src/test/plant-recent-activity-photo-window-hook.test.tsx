/**
 * The photo window is a real diary read. Cards that opt in must receive
 * photoRows from this hook. A caller that does not opt in does not issue it.
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { createElement } from "react";

const harness = vi.hoisted(() => ({
  calls: [] as Array<{ table: string; op: string; column?: string; value?: unknown }>,
  diary: [] as Array<Record<string, unknown>>,
  diaryError: null as { message: string } | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      const chain = (op: string) => (column?: string, value?: unknown) => {
        harness.calls.push({ table, op, column, value });
        return q;
      };
      q.select = chain("select");
      q.eq = chain("eq");
      q.gte = chain("gte");
      q.is = chain("is");
      q.in = chain("in");
      q.order = chain("order");
      q.limit = () => {
        harness.calls.push({ table, op: "limit" });
        if (harness.diaryError) return Promise.resolve({ data: null, error: harness.diaryError });
        return Promise.resolve({ data: harness.diary, error: null });
      };
      return q;
    },
  },
}));

import { fetchPlantReadinessDiaryWindow } from "@/hooks/usePlantReadinessDiaryWindow";
import { usePlantRecentActivity } from "@/hooks/usePlantRecentActivity";

function wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client }, children);
}

describe("usePlantRecentActivity photo window", () => {
  it("returns the window rows only when the caller opts in, and hides retracted rows", async () => {
    harness.calls = [];
    harness.diaryError = null;
    harness.diary = [
      {
        id: "photo-old",
        plant_id: "plant-a",
        entry_at: "2026-06-10T12:00:00.000Z",
        photo_url: "owner/leaf.jpg",
      },
    ];
    const opted = renderHook(() => usePlantRecentActivity("plant-a", { photoWindow: true }), {
      wrapper,
    });
    await waitFor(() => expect(opted.result.current.photoRows).toEqual(harness.diary));
    expect(opted.result.current.photoEvidenceKnown).toBe(true);
    expect(harness.calls.some((call) => call.op === "gte" && call.column === "entry_at")).toBe(
      true,
    );
    expect(
      harness.calls.some(
        (call) => call.op === "is" && call.column === "retracted_at" && call.value === null,
      ),
    ).toBe(true);

    harness.calls = [];
    const plain = renderHook(() => usePlantRecentActivity("plant-a"), { wrapper });
    await waitFor(() => expect(plain.result.current.data).toEqual(harness.diary));
    expect(plain.result.current.photoRows).toBeUndefined();
    expect(harness.calls.some((call) => call.op === "gte")).toBe(false);
  });

  it("keeps the photo unknown when the window query fails", async () => {
    harness.calls = [];
    harness.diary = [];
    harness.diaryError = { message: "unavailable" };
    const { result } = renderHook(() => usePlantRecentActivity("plant-a", { photoWindow: true }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.photoEvidenceKnown).toBe(false));
    expect(result.current.photoRows).toBeNull();
  });

  it("asks the window query to hide retracted rows", async () => {
    harness.calls = [];
    harness.diaryError = null;
    harness.diary = [];
    await fetchPlantReadinessDiaryWindow("plant-a", "2026-06-08T12:00:00.000Z");
    expect(
      harness.calls.some(
        (call) => call.op === "is" && call.column === "retracted_at" && call.value === null,
      ),
    ).toBe(true);
  });
});
