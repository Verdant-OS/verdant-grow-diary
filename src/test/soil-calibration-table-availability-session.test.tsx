import type { PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useSoilMoistureCalibrations } from "@/hooks/useSoilMoistureCalibrations";

const STORAGE_KEY = "verdant.soilCalibrationTableMissing";
const TTL_MS = 30 * 60 * 1000;

const GROW_ID = "11111111-1111-4111-8111-111111111111";
const TENT_ID = "22222222-2222-4222-8222-222222222222";
const TENT_B = "33333333-3333-4333-8333-333333333333";

const MISSING_TABLE = {
  code: "PGRST205",
  message: "Could not find the table 'public.soil_moisture_calibrations' in the schema cache",
};

const queryState = vi.hoisted(() => ({
  requests: 0,
  error: null as Record<string, unknown> | null,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      queryState.requests += 1;
      const query = {
        select: () => query,
        eq: () => query,
        order: () => Promise.resolve({ data: [], error: queryState.error }),
      };
      return query;
    },
  },
}));

function renderCalibrationHook(queryClient: QueryClient, tentId = TENT_ID) {
  // Same arguments as src/pages/Sensors.tsx: no enabled gate.
  return renderHook(() => useSoilMoistureCalibrations({ growId: GROW_ID, tentId }), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

function freshClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

describe("soil calibration missing-table marker across page loads", () => {
  beforeEach(() => {
    queryState.requests = 0;
    queryState.error = null;
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("keeps the marker across a fresh QueryClient and skips the request", async () => {
    queryState.error = MISSING_TABLE;
    const firstClient = freshClient();
    const first = renderCalibrationHook(firstClient);
    await waitFor(() => expect(first.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(1);
    first.unmount();

    const reloaded = renderCalibrationHook(freshClient());
    await waitFor(() => expect(reloaded.result.current.availability).toBe("schema_unavailable"));
    expect(reloaded.result.current.isError).toBe(false);
    expect(queryState.requests).toBe(1);
  });

  it("expires the in-memory QueryClient marker after 30 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const start = new Date("2026-12-08T12:00:00.000Z");
    vi.setSystemTime(start);
    queryState.error = MISSING_TABLE;
    const queryClient = freshClient();

    const first = renderCalibrationHook(queryClient, TENT_ID);
    await waitFor(() => expect(first.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(1);
    first.unmount();

    vi.setSystemTime(new Date(start.getTime() + TTL_MS));
    const second = renderCalibrationHook(queryClient, TENT_B);
    await waitFor(() => expect(second.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(2);
  });

  it("reads the table once the marker has expired", async () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ markedAt: Date.now() - TTL_MS - 1 }));
    queryState.error = null;

    const reloaded = renderCalibrationHook(freshClient());
    await waitFor(() => expect(reloaded.result.current.availability).toBe("available"));
    expect(queryState.requests).toBe(1);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("stores the session marker for a Postgres 42P01 missing table", async () => {
    queryState.error = {
      code: "42P01",
      message: 'relation "public.soil_moisture_calibrations" does not exist',
    };

    const first = renderCalibrationHook(freshClient());
    await waitFor(() => expect(first.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(1);
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it("expires the marker when the clock moves backwards", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const start = new Date("2026-12-08T12:00:00.000Z");
    vi.setSystemTime(start);
    queryState.error = MISSING_TABLE;
    const queryClient = freshClient();

    const first = renderCalibrationHook(queryClient, TENT_ID);
    await waitFor(() => expect(first.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(1);
    first.unmount();

    vi.setSystemTime(new Date(start.getTime() - 1));
    queryState.error = null;
    const second = renderCalibrationHook(queryClient, TENT_B);
    await waitFor(() => expect(second.result.current.availability).toBe("available"));
    expect(queryState.requests).toBe(2);
  });

  it("requests again after the marker TTL expires", async () => {
    const markedAt = Date.now() - TTL_MS - 1;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ markedAt }));
    queryState.error = MISSING_TABLE;

    const reloaded = renderCalibrationHook(freshClient());
    await waitFor(() => expect(reloaded.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(1);
  });

  it("gates the Sensors page call, which passes no enabled flag", async () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ markedAt: Date.now() }));
    queryState.error = MISSING_TABLE;

    const sensors = renderCalibrationHook(freshClient());
    await waitFor(() => expect(sensors.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(0);
  });

  it("falls back to the in-memory marker when sessionStorage throws", async () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("sessionStorage blocked");
      },
      setItem: () => {
        throw new Error("sessionStorage blocked");
      },
      removeItem: () => {
        throw new Error("sessionStorage blocked");
      },
      clear: () => {
        throw new Error("sessionStorage blocked");
      },
    });
    queryState.error = MISSING_TABLE;
    const queryClient = freshClient();

    const first = renderCalibrationHook(queryClient, TENT_ID);
    await waitFor(() => expect(first.result.current.availability).toBe("schema_unavailable"));
    expect(first.result.current.isError).toBe(false);
    expect(queryState.requests).toBe(1);
    first.unmount();

    const second = renderCalibrationHook(queryClient, TENT_B);
    await waitFor(() => expect(second.result.current.availability).toBe("schema_unavailable"));
    expect(queryState.requests).toBe(1);
  });

  it("does not store the marker for a non-missing-table error", async () => {
    queryState.error = {
      code: "PGRST301",
      message: "soil_moisture_calibrations could not be read because the JWT expired",
    };
    const first = renderCalibrationHook(freshClient());
    await waitFor(() => expect(first.result.current.isError).toBe(true));
    expect(queryState.requests).toBe(1);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    first.unmount();

    const second = renderCalibrationHook(freshClient());
    await waitFor(() => expect(second.result.current.isError).toBe(true));
    expect(queryState.requests).toBe(2);
  });
});
