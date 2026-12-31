/**
 * VER-561 review follow-up: stale activity reads, Retry focus, and the Retry
 * accessible name. Resolved hook and section behavior only — no source scans.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import {
  PHENO_HUNT_ACTIVITY_RETRY,
  PHENO_HUNT_ACTIVITY_RETRY_LABEL,
  PHENO_HUNT_ACTIVITY_RETRYING,
  PHENO_HUNT_ACTIVITY_UNAVAILABLE,
} from "@/constants/phenoHuntTimelineCopy";

const loadCandidates = vi.fn();
const listKeepers = vi.fn();
const listCrosses = vi.fn();
const listReversals = vi.fn();
const listSex = vi.fn();
const listDecisions = vi.fn();
const buildEntries = vi.fn();
const stateUpdates = vi.hoisted(() => ({ count: 0 }));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: ((initial: unknown) => {
      const [value, setValue] = actual.useState(initial);
      const setAndCount = (next: unknown) => {
        stateUpdates.count += 1;
        setValue(next as never);
      };
      return [value, setAndCount];
    }) as typeof actual.useState,
  };
});

vi.mock("@/lib/phenoHuntCandidatesService", () => ({
  loadPhenoHuntCandidates: (...a: unknown[]) => loadCandidates(...a),
}));
vi.mock("@/lib/phenoKeepersService", () => ({
  listKeepersForHunt: (...a: unknown[]) => listKeepers(...a),
  listCrossesForHunt: (...a: unknown[]) => listCrosses(...a),
}));
vi.mock("@/lib/phenoReversalsService", () => ({
  listReversalsForKeepers: (...a: unknown[]) => listReversals(...a),
}));
vi.mock("@/lib/phenoSexObservationService", () => ({
  listLatestSexObservationsForHunt: (...a: unknown[]) => listSex(...a),
}));
vi.mock("@/lib/phenoKeeperDecisionLogService", () => ({
  listKeeperDecisionHistoryForHunt: (...a: unknown[]) => listDecisions(...a),
}));
vi.mock("@/lib/phenoHuntActivityViewModel", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/phenoHuntActivityViewModel")>();
  return {
    ...actual,
    buildPhenoHuntActivityEntries: (...a: unknown[]) => {
      buildEntries(...a);
      return actual.buildPhenoHuntActivityEntries(
        ...(a as Parameters<typeof actual.buildPhenoHuntActivityEntries>),
      );
    },
  };
});

const { supabaseFrom } = vi.hoisted(() => ({ supabaseFrom: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (...a: unknown[]) => supabaseFrom(...a) },
}));

import { usePhenoHuntActivity } from "@/hooks/usePhenoHuntActivity";
import PhenoHuntTimelineSection from "@/components/PhenoHuntTimelineSection";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const CROSS_OLD = {
  id: "x-old",
  femaleKeeperId: "k1",
  maleKeeperId: null,
  crossType: "selfing_s1",
  crossedAt: "2026-07-01",
};
const CROSS_NEW = {
  id: "x-new",
  femaleKeeperId: "k1",
  maleKeeperId: null,
  crossType: "selfing_s1",
  crossedAt: "2026-07-05",
};
const CROSS_H2 = {
  id: "x-h2",
  femaleKeeperId: "k2",
  maleKeeperId: null,
  crossType: "selfing_s1",
  crossedAt: "2026-07-06",
};
const REVERSAL_OLD = {
  id: "r-old",
  keeperId: "k1",
  method: "colloidal_silver",
  appliedAt: "2026-07-04",
};

function okHunt(id: string) {
  return { ok: true, hunt: { id, name: id }, candidates: [] };
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  loadCandidates.mockReset();
  listKeepers.mockReset();
  listCrosses.mockReset();
  listReversals.mockReset();
  listSex.mockReset();
  listDecisions.mockReset();
  buildEntries.mockReset();
  supabaseFrom.mockReset();

  loadCandidates.mockImplementation(async (id: string) => okHunt(id));
  listKeepers.mockResolvedValue([{ id: "k1", keeperName: "Gas Keeper" }]);
  listCrosses.mockResolvedValue([]);
  listReversals.mockResolvedValue([]);
  listSex.mockResolvedValue({});
  listDecisions.mockResolvedValue({});

  supabaseFrom.mockImplementation((table: string) => {
    if (table === "pheno_hunts") {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [{ id: "h1", name: "Hunt A" }], error: null }),
          }),
        }),
      };
    }
    return {
      select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
    };
  });
});

describe("usePhenoHuntActivity stale responses", () => {
  it("drops a late Promise.all success after Retry (guard after the parallel reads)", async () => {
    const firstCrosses = deferred<(typeof CROSS_OLD)[]>();
    listCrosses.mockReturnValueOnce(firstCrosses.promise).mockResolvedValueOnce([CROSS_NEW]);

    const { result } = renderHook(() => usePhenoHuntActivity("h1"));
    await waitFor(() => expect(listCrosses).toHaveBeenCalledTimes(1));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-new"]));
    const reversalCalls = listReversals.mock.calls.length;

    firstCrosses.resolve([CROSS_OLD]);
    await flush();

    expect(result.current.status).toBe("ok");
    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-new"]);
    // The cancelled read must stop before the scoped reversal read.
    expect(listReversals).toHaveBeenCalledTimes(reversalCalls);
  });

  it("drops a late reversal success after Retry (guard after the reversal read)", async () => {
    const firstReversals = deferred<(typeof REVERSAL_OLD)[]>();
    listCrosses.mockResolvedValueOnce([CROSS_OLD]).mockResolvedValueOnce([CROSS_NEW]);
    listReversals.mockReturnValueOnce(firstReversals.promise).mockResolvedValue([]);

    const { result } = renderHook(() => usePhenoHuntActivity("h1"));
    await waitFor(() => expect(listReversals).toHaveBeenCalledTimes(1));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-new"]));

    firstReversals.resolve([REVERSAL_OLD]);
    await flush();

    expect(result.current.status).toBe("ok");
    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-new"]);
  });

  it("drops a late rejection after Retry (guard in the catch)", async () => {
    const firstCrosses = deferred<(typeof CROSS_OLD)[]>();
    listCrosses.mockReturnValueOnce(firstCrosses.promise).mockResolvedValueOnce([CROSS_NEW]);

    const { result } = renderHook(() => usePhenoHuntActivity("h1"));
    await waitFor(() => expect(listCrosses).toHaveBeenCalledTimes(1));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe("ok"));
    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-new"]);

    firstCrosses.reject(new Error("late failure"));
    await flush();

    expect(result.current.status).toBe("ok");
    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-new"]);
  });

  it("drops a late Promise.all success after a hunt switch", async () => {
    const firstCrosses = deferred<(typeof CROSS_OLD)[]>();
    listCrosses.mockImplementation((huntId: string) => {
      if (huntId === "h1") return firstCrosses.promise;
      return Promise.resolve([CROSS_H2]);
    });
    listKeepers.mockImplementation(async (huntId: string) =>
      huntId === "h2" ? [{ id: "k2", keeperName: "H2 Keeper" }] : [{ id: "k1", keeperName: "Gas" }],
    );

    const { result, rerender } = renderHook(({ h }) => usePhenoHuntActivity(h), {
      initialProps: { h: "h1" },
    });
    await waitFor(() => expect(listCrosses).toHaveBeenCalledWith("h1"));

    rerender({ h: "h2" });
    await waitFor(() => expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-h2"]));
    const reversalCalls = listReversals.mock.calls.length;

    firstCrosses.resolve([CROSS_OLD]);
    await flush();

    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-h2"]);
    expect(listReversals).toHaveBeenCalledTimes(reversalCalls);
  });

  it("drops a late reversal success after a hunt switch", async () => {
    const firstReversals = deferred<(typeof REVERSAL_OLD)[]>();
    listCrosses.mockImplementation(async (huntId: string) =>
      huntId === "h2" ? [CROSS_H2] : [CROSS_OLD],
    );
    listReversals.mockReturnValueOnce(firstReversals.promise).mockResolvedValue([]);
    listKeepers.mockImplementation(async (huntId: string) =>
      huntId === "h2" ? [{ id: "k2", keeperName: "H2 Keeper" }] : [{ id: "k1", keeperName: "Gas" }],
    );

    const { result, rerender } = renderHook(({ h }) => usePhenoHuntActivity(h), {
      initialProps: { h: "h1" },
    });
    await waitFor(() => expect(listReversals).toHaveBeenCalledTimes(1));

    rerender({ h: "h2" });
    await waitFor(() => expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-h2"]));

    firstReversals.resolve([REVERSAL_OLD]);
    await flush();

    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-h2"]);
  });

  it("drops a late rejection after a hunt switch", async () => {
    const firstCrosses = deferred<(typeof CROSS_OLD)[]>();
    listCrosses.mockImplementation((huntId: string) => {
      if (huntId === "h1") return firstCrosses.promise;
      return Promise.resolve([CROSS_H2]);
    });

    const { result, rerender } = renderHook(({ h }) => usePhenoHuntActivity(h), {
      initialProps: { h: "h1" },
    });
    await waitFor(() => expect(listCrosses).toHaveBeenCalledWith("h1"));

    rerender({ h: "h2" });
    await waitFor(() => expect(result.current.status).toBe("ok"));

    firstCrosses.reject(new Error("late h1 failure"));
    await flush();

    expect(result.current.status).toBe("ok");
    expect(result.current.entries.map((e) => e.id)).toEqual(["cross:x-h2"]);
  });

  it("does not continue a late Promise.all success after unmount", async () => {
    const firstCrosses = deferred<(typeof CROSS_OLD)[]>();
    listCrosses.mockReturnValueOnce(firstCrosses.promise);

    const { unmount } = renderHook(() => usePhenoHuntActivity("h1"));
    await waitFor(() => expect(listCrosses).toHaveBeenCalledTimes(1));
    unmount();

    firstCrosses.resolve([CROSS_OLD]);
    await flush();

    expect(listReversals).not.toHaveBeenCalled();
  });

  it("does not apply a late reversal success after unmount", async () => {
    const firstReversals = deferred<(typeof REVERSAL_OLD)[]>();
    listCrosses.mockResolvedValue([CROSS_OLD]);
    listReversals.mockReturnValueOnce(firstReversals.promise);

    const { unmount } = renderHook(() => usePhenoHuntActivity("h1"));
    await waitFor(() => expect(listReversals).toHaveBeenCalledTimes(1));
    const builds = buildEntries.mock.calls.length;
    unmount();

    firstReversals.resolve([REVERSAL_OLD]);
    await flush();

    expect(buildEntries).toHaveBeenCalledTimes(builds);
  });

  it("does not surface a late rejection after unmount", async () => {
    const firstCrosses = deferred<(typeof CROSS_OLD)[]>();
    listCrosses.mockReturnValueOnce(firstCrosses.promise);
    const rejections: unknown[] = [];
    const onReject = (reason: unknown) => {
      rejections.push(reason);
    };
    process.on("unhandledRejection", onReject);

    const { result, unmount } = renderHook(() => usePhenoHuntActivity("h1"));
    await waitFor(() => expect(listCrosses).toHaveBeenCalledTimes(1));
    expect(result.current.status).toBe("loading");
    unmount();
    const updatesAtUnmount = stateUpdates.count;

    firstCrosses.reject(new Error("late unmount failure"));
    await flush();
    process.off("unhandledRejection", onReject);

    expect(rejections).toEqual([]);
    expect(buildEntries).not.toHaveBeenCalled();
    // React 19 does not re-render an unmounted hook, so the committed status
    // cannot show a late setState. The catch guard must skip those updates.
    expect(stateUpdates.count).toBe(updatesAtUnmount);
  });
});

describe("Pheno Hunt activity Retry keeps the unavailable card", () => {
  it("keeps the message and a focused disabled Retrying button until the read settles", async () => {
    listCrosses.mockRejectedValueOnce(new Error("Could not load crosses."));
    render(
      <MemoryRouter>
        <PhenoHuntTimelineSection growId="grow-1" />
      </MemoryRouter>,
    );

    const block = await screen.findByTestId("pheno-hunt-activity-unavailable-h1");
    expect(block).toHaveTextContent(PHENO_HUNT_ACTIVITY_UNAVAILABLE);
    const button = screen.getByRole("button", { name: PHENO_HUNT_ACTIVITY_RETRY_LABEL });
    expect(button).toHaveAttribute("aria-label", PHENO_HUNT_ACTIVITY_RETRY_LABEL);
    expect(button).toHaveTextContent(PHENO_HUNT_ACTIVITY_RETRY);

    const retryCrosses = deferred<(typeof CROSS_NEW)[]>();
    listCrosses.mockReturnValueOnce(retryCrosses.promise);
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);

    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    expect(button).toBeEnabled();
    expect(screen.getByTestId("pheno-hunt-activity-unavailable-h1")).toHaveTextContent(
      PHENO_HUNT_ACTIVITY_UNAVAILABLE,
    );
    expect(button).toHaveTextContent(PHENO_HUNT_ACTIVITY_RETRYING);
    expect(document.activeElement).toBe(button);
    const readsWhileRetrying = listCrosses.mock.calls.length;
    fireEvent.click(button);
    expect(listCrosses.mock.calls.length).toBe(readsWhileRetrying);

    retryCrosses.resolve([CROSS_NEW]);
    await waitFor(() =>
      expect(screen.queryByTestId("pheno-hunt-activity-unavailable-h1")).toBeNull(),
    );
    expect(screen.getByTestId("pheno-timeline-entry-cross:x-new")).toBeInTheDocument();
  });

  it("re-enables Retry when the retried read fails again", async () => {
    listCrosses.mockRejectedValue(new Error("Could not load crosses."));
    render(
      <MemoryRouter>
        <PhenoHuntTimelineSection growId="grow-1" />
      </MemoryRouter>,
    );

    const button = await screen.findByRole("button", { name: PHENO_HUNT_ACTIVITY_RETRY_LABEL });
    const retryCrosses = deferred<never[]>();
    listCrosses.mockReturnValueOnce(retryCrosses.promise);
    button.focus();
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    expect(document.activeElement).toBe(button);

    retryCrosses.reject(new Error("still failing"));
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "false"));
    expect(button).toHaveTextContent(PHENO_HUNT_ACTIVITY_RETRY);
    expect(screen.getByTestId("pheno-hunt-activity-unavailable-h1")).toHaveTextContent(
      PHENO_HUNT_ACTIVITY_UNAVAILABLE,
    );
    expect(document.activeElement).toBe(button);
  });
});
