// useRequireAuth keeps a confirmed session on screen while an in-app
// navigation re-checks it (#3225). These tests pin how long that grace lasts:
// every re-check outcome that proves the session is gone or unverifiable
// still leaves the page or shows revalidation_failed, and a re-check (or the
// local sign-out after a rejected bearer) that never settles stops at the
// bound instead of keeping the confirmed page up indefinitely.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import type { ReactNode } from "react";

import { getAuthSignOutOperation } from "@/lib/authSignOutOperationService";

type GetUserResult = {
  data: { user: { id: string } | null };
  error: { name?: string; status?: number; message?: string } | null;
};
type SignOutResult = { error: { message: string } | null };

// A fresh auth object per test: the sign-out operation is keyed by the auth
// client, and a hung sign-out would otherwise queue every later test's
// sign-out behind it.
const authClient = vi.hoisted(() => ({
  auth: {} as {
    getUser: () => Promise<GetUserResult>;
    signOut: (options: { scope: string }) => Promise<SignOutResult>;
  },
}));
const getUserMock = vi.fn<() => Promise<GetUserResult>>();
const signOutMock = vi.fn<(options: { scope: string }) => Promise<SignOutResult>>();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    get auth() {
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
  const promise = new Promise<T>((accept) => {
    resolve = accept;
  });
  return { promise, resolve };
}

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

const FIRST_PAGE = "/auth?redirectTo=%2Fplants%2Fp-1";
const NEXT_PAGE = "/auth?redirectTo=%2Ftents%2Ft-1";
// Long enough that "still authenticated right after the navigation" is not a
// race, short enough to keep the suite fast. Production uses 15 s.
const BOUND_MS = 250;

const confirmed: GetUserResult = { data: { user: { id: "u-1" } }, error: null };

beforeEach(() => {
  navMock.mockReset();
  getUserMock.mockReset();
  signOutMock.mockReset();
  authClient.auth = {
    getUser: () => getUserMock(),
    signOut: (options) => signOutMock(options),
  };
});

/** Mount on the first page, confirm the session, then navigate to the next page. */
async function confirmThenNavigate(recheck: Promise<GetUserResult>) {
  getUserMock.mockResolvedValueOnce(confirmed);
  const hook = renderHook(({ to }) => useRequireAuth(to, { timeoutMs: BOUND_MS }), {
    wrapper,
    initialProps: { to: FIRST_PAGE },
  });
  await waitFor(() => expect(hook.result.current.status).toBe("authenticated"));
  getUserMock.mockReturnValueOnce(recheck);
  hook.rerender({ to: NEXT_PAGE });
  expect(getUserMock).toHaveBeenCalledTimes(2);
  // The grace this PR adds: the confirmed page stays while the re-check runs.
  expect(hook.result.current.status).toBe("authenticated");
  return hook;
}

describe("useRequireAuth navigation re-check", () => {
  it.each([401, 403])(
    "leaves the page when the re-check finds the bearer rejected (%i) and local sign-out succeeds",
    async (status) => {
      signOutMock.mockResolvedValue({ error: null });
      const { result } = await confirmThenNavigate(
        Promise.resolve({ data: { user: null }, error: { status, message: "rejected" } }),
      );

      await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
      expect(signOutMock).toHaveBeenCalledWith({ scope: "local" });
      expect(navMock).toHaveBeenCalledTimes(1);
      expect(navMock).toHaveBeenCalledWith(NEXT_PAGE, { replace: true });
    },
  );

  it.each([401, 403])(
    "shows revalidation_failed, not the page, when local sign-out after a rejected bearer (%i) returns an error",
    async (status) => {
      signOutMock.mockResolvedValue({ error: { message: "storage locked" } });
      const { result } = await confirmThenNavigate(
        Promise.resolve({ data: { user: null }, error: { status, message: "rejected" } }),
      );

      await waitFor(() => expect(result.current.status).toBe("revalidation_failed"));
      expect(signOutMock).toHaveBeenCalledWith({ scope: "local" });
      expect(navMock).not.toHaveBeenCalled();
    },
  );

  it.each([401, 403])(
    "shows revalidation_failed, not the page, when local sign-out after a rejected bearer (%i) rejects",
    async (status) => {
      signOutMock.mockRejectedValue(new TypeError("Failed to fetch"));
      const { result } = await confirmThenNavigate(
        Promise.resolve({ data: { user: null }, error: { status, message: "rejected" } }),
      );

      await waitFor(() => expect(result.current.status).toBe("revalidation_failed"));
      expect(navMock).not.toHaveBeenCalled();
    },
  );

  it("leaves the page when the re-check finds no session (AuthSessionMissingError)", async () => {
    const { result } = await confirmThenNavigate(
      Promise.resolve({
        data: { user: null },
        error: { name: "AuthSessionMissingError", message: "Auth session missing!" },
      }),
    );

    await waitFor(() => expect(result.current.status).toBe("unauthenticated"));
    expect(signOutMock).not.toHaveBeenCalled();
    expect(navMock).toHaveBeenCalledTimes(1);
    expect(navMock).toHaveBeenCalledWith(NEXT_PAGE, { replace: true });
  });

  it("stops showing the confirmed page once a hung re-check passes the bound", async () => {
    const hung = deferred<GetUserResult>();
    const { result } = await confirmThenNavigate(hung.promise);

    await waitFor(() => expect(result.current.status).toBe("revalidation_failed"), {
      timeout: BOUND_MS * 8,
    });
    expect(navMock).not.toHaveBeenCalled();

    // A late answer still applies once the bound has elapsed.
    hung.resolve(confirmed);
    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    expect(navMock).not.toHaveBeenCalled();
  });

  it("stops showing the confirmed page once a hung local sign-out after a 401 passes the bound", async () => {
    const hungSignOut = deferred<SignOutResult>();
    signOutMock.mockReturnValue(hungSignOut.promise);
    const { result } = await confirmThenNavigate(
      Promise.resolve({ data: { user: null }, error: { status: 401, message: "rejected" } }),
    );

    await waitFor(() => expect(signOutMock).toHaveBeenCalledWith({ scope: "local" }));
    await waitFor(() => expect(result.current.status).toBe("revalidation_failed"), {
      timeout: BOUND_MS * 8,
    });
    expect(navMock).not.toHaveBeenCalled();

    // Settle the hung sign-out so no SDK call is left pending on this client.
    hungSignOut.resolve({ error: null });
    await waitFor(() =>
      expect(getAuthSignOutOperation(authClient.auth).getSnapshot()).toBe("idle"),
    );
  });
});
