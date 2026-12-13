/**
 * useBlueprintServerAccess must tell a failed check apart from a "no plan"
 * verdict, so the plant page never upsells a Craft or Founder grower just
 * because the server check errored. A failure never unlocks.
 * use-blueprint-server-access.test.tsx (a locked scorer) covers allow/deny.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBlueprintServerAccess } from "@/hooks/useBlueprintServerAccess";

const io = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/blueprintAccess.functions", () => ({ getBlueprintAccess: io.fetch }));

let client: QueryClient;
function mount(enabled = true) {
  return renderHook(({ on }) => useBlueprintServerAccess(on, "founder_lifetime"), {
    initialProps: { on: enabled },
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  io.fetch.mockReset();
});
afterEach(() => {
  cleanup();
  client.clear();
});

describe("useBlueprintServerAccess — failed check", () => {
  it("reports failed, locked and not pending when the server call errors", async () => {
    io.fetch.mockRejectedValue(new Error("server function unavailable"));
    const { result } = mount();
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.allowed).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(typeof result.current.retry).toBe("function");
  });

  it("reports failed when the server could not read the plan", async () => {
    io.fetch.mockResolvedValue({ allowed: false, reason: "lookup_failed" });
    const { result } = mount();
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.allowed).toBe(false);
  });

  it("does not report failed on a real no-plan verdict", async () => {
    io.fetch.mockResolvedValue({ allowed: false, reason: "no_blueprint_plan" });
    const { result } = mount();
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.failed).toBeUndefined();
    expect(result.current.allowed).toBe(false);
  });

  it("never reports failed while the check is disabled", () => {
    const { result } = mount(false);
    expect(result.current.failed).toBeUndefined();
    expect(io.fetch).not.toHaveBeenCalled();
  });

  it("drops a cached failure when the same plan key is checked with enabled false", async () => {
    io.fetch.mockRejectedValue(new Error("server function unavailable"));
    const { result, rerender } = mount(true);
    await waitFor(() => expect(result.current.failed).toBe(true));

    rerender({ on: false });

    expect(result.current.allowed).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(result.current.failed).toBeUndefined();
    expect(result.current.retry).toBeUndefined();
  });

  it("retry asks the server again and unlocks only on a confirmed allow", async () => {
    io.fetch.mockRejectedValueOnce(new Error("timeout"));
    const { result } = mount();
    await waitFor(() => expect(result.current.failed).toBe(true));

    io.fetch.mockResolvedValueOnce({ allowed: true, reason: "allowed" });
    await act(async () => {
      result.current.retry?.();
    });

    await waitFor(() => expect(result.current.allowed).toBe(true));
    expect(result.current.failed).toBeUndefined();
    expect(io.fetch).toHaveBeenCalledTimes(2);
  });
});
