import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TimelineOpenedGrow } from "@/lib/timelineOpenedGrow";
import { clearLocalStorageForTest } from "./helpers/localStorageTestHelper";

const providerState = vi.hoisted(() => ({
  ownerId: "owner-a" as string | null,
  rows: [] as Array<{ id: string; name: string; created_at: string; archived_at: null }>,
}));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: providerState.ownerId ? { id: providerState.ownerId } : null,
    session: null,
    loading: false,
    signOut: vi.fn(),
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  function createBuilder() {
    const builder = {
      select: () => builder,
      eq: () => builder,
      order: () => builder,
      then: (onFulfilled: (value: { data: unknown; error: null }) => unknown) =>
        Promise.resolve({ data: providerState.rows, error: null }).then(onFulfilled),
    };
    return builder;
  }
  return { supabase: { from: () => createBuilder() } };
});

import { GrowsProvider, useGrows } from "@/store/grows";

function ActiveProbe() {
  const { setActiveGrowId, activeGrowId } = useGrows();
  return (
    <>
      <output data-testid="active-grow">{activeGrowId ?? "none"}</output>
      <button type="button" onClick={() => setActiveGrowId("grow-b")}>
        Set active
      </button>
    </>
  );
}

describe("active-grow setter records the explicit choice", () => {
  beforeEach(() => {
    providerState.ownerId = "owner-a";
    providerState.rows = [
      { id: "grow-a", name: "A", created_at: "2024-01-01T00:00:00.000Z", archived_at: null },
      { id: "grow-b", name: "B", created_at: "2025-06-01T00:00:00.000Z", archived_at: null },
    ];
    clearLocalStorageForTest();
    window.sessionStorage.clear();
  });

  it("records Set active and leaves the automatic first-grow selection unmarked", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <GrowsProvider>
          <ActiveProbe />
        </GrowsProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("active-grow").textContent).toBe("grow-a"));
    expect(TimelineOpenedGrow.read(window.sessionStorage, "owner-a")).toEqual([]);

    TimelineOpenedGrow.record({
      storage: window.sessionStorage,
      ownerId: "owner-a",
      growId: "grow-a",
      reason: "route",
      atMs: Date.now() - 1000,
    });
    await act(async () => {
      screen.getByRole("button", { name: "Set active" }).click();
    });
    const marks = TimelineOpenedGrow.read(window.sessionStorage, "owner-a");
    const choice = marks.find((mark) => mark.reason === "choice");
    const route = marks.find((mark) => mark.reason === "route");
    expect(choice?.growId).toBe("grow-b");
    expect(route?.growId).toBe("grow-a");
    expect((choice?.atMs ?? 0) > (route?.atMs ?? 0)).toBe(true);
  });
});
