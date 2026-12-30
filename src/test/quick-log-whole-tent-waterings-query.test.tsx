import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useRecentWholeTentWaterings } from "@/hooks/useRecentWholeTentWaterings";
import { RECENT_WATERINGS_VOLUME_DEFAULTS_LIMIT } from "@/hooks/useRecentWateringsForVolumeDefaults";

const TENT = "55555555-5555-4555-8555-555555555555";

const calls = vi.hoisted(() => ({ current: [] as { table: string; method: string; args: unknown[] }[] }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const record = (method: string) => (...args: unknown[]) => {
        calls.current.push({ table, method, args });
        return chain;
      };
      for (const method of ["select", "eq", "is", "order", "limit"]) chain[method] = record(method);
      chain.then = (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null }).then(resolve);
      return chain;
    },
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function methods(table: string, method: string) {
  return calls.current.filter((call) => call.table === table && call.method === method);
}

describe("whole-tent watering query shape", () => {
  beforeEach(() => {
    calls.current = [];
  });

  it("filters deleted, retracted, tent, plant, and watering, newest first, with a limit", async () => {
    const { result } = renderHook(() => useRecentWholeTentWaterings(TENT), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(methods("grow_events", "eq")).toEqual([
      expect.objectContaining({ args: ["event_type", "watering"] }),
      expect.objectContaining({ args: ["is_deleted", false] }),
      expect.objectContaining({ args: ["tent_id", TENT] }),
    ]);
    expect(methods("grow_events", "is")).toEqual([
      expect.objectContaining({ args: ["plant_id", null] }),
    ]);
    expect(methods("grow_events", "order")).toEqual([
      expect.objectContaining({ args: ["occurred_at", { ascending: false }] }),
    ]);
    expect(methods("grow_events", "limit")).toEqual([
      expect.objectContaining({ args: [RECENT_WATERINGS_VOLUME_DEFAULTS_LIMIT] }),
    ]);

    expect(methods("diary_entries", "eq")).toEqual([
      expect.objectContaining({ args: ["tent_id", TENT] }),
    ]);
    expect(methods("diary_entries", "is")).toEqual([
      expect.objectContaining({ args: ["plant_id", null] }),
      expect.objectContaining({ args: ["retracted_at", null] }),
    ]);
    expect(methods("diary_entries", "order")).toEqual([
      expect.objectContaining({ args: ["entry_at", { ascending: false }] }),
    ]);
    expect(methods("diary_entries", "limit")).toEqual([
      expect.objectContaining({ args: [RECENT_WATERINGS_VOLUME_DEFAULTS_LIMIT] }),
    ]);
  });
});
