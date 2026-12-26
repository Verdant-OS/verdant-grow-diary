// useRequireAuth: calls supabase.auth.getUser on mount, redirects on
// unauthenticated, reports authenticated otherwise.
import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import type { ReactNode } from "react";

import { getAuthSignOutOperation } from "@/lib/authSignOutOperationService";

const authClient = vi.hoisted(() => ({
  auth: {} as { getUser: () => ReturnType<typeof getUserMock> },
}));
const getUserMock = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    get auth() {
      authClient.auth.getUser = () => getUserMock();
      return authClient.auth;
    },
  },
}));
const navMock = vi.fn();
vi.mock("@/lib/react-router-compat", async () => {
  const actual = await vi.importActual<typeof import("@/lib/react-router-compat")>(
    "@/lib/react-router-compat",
  );
  return { ...actual, useNavigate: () => navMock };
});

import { useRequireAuth } from "@/hooks/useRequireAuth";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

describe("useRequireAuth", () => {
  it("redirects unauthenticated user to /auth", async () => {
    navMock.mockClear();
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    const { result } = renderHook(() => useRequireAuth("/auth"), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
    expect(navMock).toHaveBeenCalledWith("/auth", { replace: true });
  });

  it("reports authenticated when getUser returns a user", async () => {
    navMock.mockClear();
    getUserMock.mockResolvedValue({
      data: { user: { id: "u-1" } },
      error: null,
    });
    const { result } = renderHook(() => useRequireAuth("/auth"), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    expect(navMock).not.toHaveBeenCalled();
  });

  it("does not redirect on getUser error (revalidation_failed, not signed-out)", async () => {
    navMock.mockClear();
    getUserMock.mockResolvedValue({
      data: { user: null },
      error: { message: "bad jwt" },
    });
    const { result } = renderHook(() => useRequireAuth("/auth"), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("revalidation_failed"));
    expect(navMock).not.toHaveBeenCalled();
  });

  it("fails closed without a marketing bounce when getUser rejects", async () => {
    navMock.mockClear();
    getUserMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const { result } = renderHook(() => useRequireAuth("/auth"), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("revalidation_failed"));
    expect(navMock).not.toHaveBeenCalled();
  });

  it("surfaces revalidation_failed when sign-out cleanup previously failed", async () => {
    navMock.mockClear();
    getUserMock.mockClear();
    // Hook consults getAuthSignOutOperation(supabase.auth), not the root client.
    const operation = getAuthSignOutOperation(authClient.auth);
    operation.clearFailedCleanup();
    await expect(
      operation.runSdkSignOut(() => Promise.reject(new Error("fixture cleanup failed"))),
    ).rejects.toThrow("fixture cleanup failed");
    expect(operation.hasFailedCleanup()).toBe(true);

    const { result } = renderHook(() => useRequireAuth("/auth"), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("revalidation_failed"));
    expect(getUserMock).not.toHaveBeenCalled();
    expect(navMock).not.toHaveBeenCalled();
    operation.clearFailedCleanup();
  });

  it("does not redirect to /auth while an explicit sign-out is still pending", async () => {
    navMock.mockClear();
    getUserMock.mockResolvedValue({
      data: { user: null },
      error: { name: "AuthSessionMissingError" },
    });
    const operation = getAuthSignOutOperation(authClient.auth);
    operation.clearFailedCleanup();
    const exitGate = deferred<void>();
    const pendingExit = operation.runSdkSignOut(() => exitGate.promise);
    expect(operation.getSnapshot()).toBe("pending");

    const { result } = renderHook(() => useRequireAuth("/auth"), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
    expect(navMock).not.toHaveBeenCalled();

    exitGate.resolve();
    await pendingExit;
    operation.clearFailedCleanup();
  });

  it("keeps a confirmed session while an in-app navigation re-checks it", async () => {
    // AppShell passes the current page as the return path, so every in-app
    // navigation re-runs the check. Dropping back to "loading" put the whole
    // shell behind "Loading…", unmounting the page and aborting its reads.
    navMock.mockClear();
    getUserMock.mockReset();
    getUserMock.mockResolvedValueOnce({ data: { user: { id: "u-1" } }, error: null });
    const { result, rerender } = renderHook(({ to }) => useRequireAuth(to), {
      wrapper,
      initialProps: { to: "/auth?redirectTo=%2Fplants%2Fp-1" },
    });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    const recheck = deferred<{ data: { user: { id: string } }; error: null }>();
    getUserMock.mockReturnValueOnce(recheck.promise);
    rerender({ to: "/auth?redirectTo=%2Fdaily-check" });

    expect(getUserMock).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("authenticated");
    recheck.resolve({ data: { user: { id: "u-1" } }, error: null });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    expect(navMock).not.toHaveBeenCalled();
  });

  it("still leaves the page when a navigation re-check finds the session gone", async () => {
    navMock.mockClear();
    getUserMock.mockReset();
    getUserMock.mockResolvedValueOnce({ data: { user: { id: "u-1" } }, error: null });
    const { result, rerender } = renderHook(({ to }) => useRequireAuth(to), {
      wrapper,
      initialProps: { to: "/auth?redirectTo=%2Fplants%2Fp-1" },
    });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    getUserMock.mockResolvedValueOnce({ data: { user: null }, error: null });
    rerender({ to: "/auth?redirectTo=%2Fdaily-check" });

    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
    expect(navMock).toHaveBeenCalledWith("/auth?redirectTo=%2Fdaily-check", { replace: true });
  });

  it("redirects to the newest return path when the session check fails after a navigation", async () => {
    navMock.mockClear();
    getUserMock.mockReset();
    const answer = deferred<{ data: { user: null }; error: null }>();
    getUserMock.mockReturnValue(answer.promise);
    const { result, rerender } = renderHook(({ to }) => useRequireAuth(to), {
      wrapper,
      initialProps: { to: "/auth?redirectTo=%2Fplants%2Fp-1" },
    });

    rerender({ to: "/auth?redirectTo=%2Fdaily-check" });
    answer.resolve({ data: { user: null }, error: null });

    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
    expect(navMock).toHaveBeenCalledTimes(1);
    expect(navMock).toHaveBeenCalledWith("/auth?redirectTo=%2Fdaily-check", { replace: true });
  });
});
