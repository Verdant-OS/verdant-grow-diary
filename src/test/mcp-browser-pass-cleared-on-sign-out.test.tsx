/**
 * The "Connect this browser" MCP pass belongs to the signed-in person.
 *
 * It must be gone, and stay gone, after every way out: the sign-out button, a
 * sign-out that failed, an expired session, and one person replacing another.
 * A same-person reload must keep it, because the OAuth redirect depends on it.
 */
import { QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
  authListener: undefined as (() => void) | undefined,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: () => mocks.getSession(),
      signOut: () => mocks.signOut(),
      onAuthStateChange: (listener: () => void) => {
        mocks.authListener = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
    rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
  },
}));

import BrowserConnectPanel from "@/components/mcp/BrowserConnectPanel";
import { clearPrivateClientStateBeforeAuthIdentityChange } from "@/lib/authIdentityTransitionFence";
import { MemoryRouter } from "@/lib/react-router-compat";
import { AUTH_LAST_RESOLVED_IDENTITY_STORAGE_KEY, AuthProvider, useAuth } from "@/store/auth";

const TOKEN_KEY = "verdant.mcp.oauth.token.v1";
const PKCE_KEY = "verdant.mcp.oauth.pkce.v1";
const CLIENT_KEY = "verdant.mcp.oauth.clientRegistration.v1";
const START_SCREEN_KEY = "verdant:startScreen:owner-a";

function seedPass() {
  window.sessionStorage.setItem(
    TOKEN_KEY,
    JSON.stringify({ access_token: "TEST_ONLY_PASS", obtained_at: Date.now(), expires_in: 3600 }),
  );
  window.sessionStorage.setItem(PKCE_KEY, JSON.stringify({ state: "TEST_ONLY_STATE" }));
  window.sessionStorage.setItem(CLIENT_KEY, JSON.stringify({ client_id: "TEST_ONLY_CLIENT" }));
  window.sessionStorage.setItem(START_SCREEN_KEY, "quickLog");
}

function passKeys() {
  return [TOKEN_KEY, PKCE_KEY, CLIENT_KEY].filter(
    (key) => window.sessionStorage.getItem(key) !== null,
  );
}

function hold(userId: string | null) {
  mocks.getSession.mockResolvedValue({
    data: {
      session: userId
        ? { access_token: "TEST_ONLY_BEARER", user: { id: userId, email: null } }
        : null,
    },
    error: null,
  });
}

let auth: ReturnType<typeof useAuth>;
function Probe() {
  auth = useAuth();
  return <div>{auth.loading ? "loading" : (auth.user?.id ?? "signed-out")}</div>;
}

function mount(children?: React.ReactNode) {
  const client = new QueryClient();
  return render(
    <AuthProvider
      onBeforeAuthIdentityChange={() => clearPrivateClientStateBeforeAuthIdentityChange(client)}
    >
      <Probe />
      {children}
    </AuthProvider>,
  );
}

async function signedInWithPass() {
  hold("owner-a");
  mount();
  await screen.findByText("owner-a");
  seedPass();
}

beforeEach(() => {
  window.sessionStorage.clear();
  mocks.getSession.mockReset();
  mocks.signOut.mockReset();
  mocks.signOut.mockResolvedValue({ error: null });
});

afterEach(() => window.sessionStorage.clear());

describe("MCP browser pass and the signed-in person", () => {
  it("is gone after a sign-out, and the start-screen preference is kept", async () => {
    await signedInWithPass();
    mocks.signOut.mockImplementation(async () => {
      hold(null);
      mocks.authListener?.();
      return { error: null };
    });
    await act(() => auth.signOut());
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(passKeys()).toEqual([]);
    expect(window.sessionStorage.getItem(START_SCREEN_KEY)).toBe("quickLog");
  });

  it("is gone when the sign-out fails and the session is still held", async () => {
    await signedInWithPass();
    mocks.signOut.mockResolvedValue({ error: { message: "TEST_ONLY_NETWORK" } });
    await act(async () => {
      await expect(auth.signOut()).rejects.toThrow("sign_out_failed");
    });
    expect(passKeys()).toEqual([]);
  });

  it("is gone when the session expires without a sign-out", async () => {
    await signedInWithPass();
    hold(null);
    act(() => mocks.authListener?.());
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
    expect(passKeys()).toEqual([]);
  });

  it("is gone when another person replaces the first without a sign-out", async () => {
    await signedInWithPass();
    hold("owner-b");
    act(() => mocks.authListener?.());
    expect(await screen.findByText("owner-b")).toBeInTheDocument();
    expect(passKeys()).toEqual([]);
  });

  it("is kept when the same person reloads or comes back from the consent page", async () => {
    window.sessionStorage.setItem(AUTH_LAST_RESOLVED_IDENTITY_STORAGE_KEY, "owner-a");
    seedPass();
    hold("owner-a");
    mount();
    expect(await screen.findByText("owner-a")).toBeInTheDocument();
    expect(passKeys()).toEqual([TOKEN_KEY, PKCE_KEY, CLIENT_KEY]);
  });

  it("is kept when another tab's sign-in is relayed and this tab still holds its own person", async () => {
    await signedInWithPass();
    const readsBefore = mocks.getSession.mock.calls.length;
    await act(async () => mocks.authListener?.());
    expect(mocks.getSession.mock.calls.length).toBeGreaterThan(readsBefore);
    expect(screen.getByText("owner-a")).toBeInTheDocument();
    expect(passKeys()).toEqual([TOKEN_KEY, PKCE_KEY, CLIENT_KEY]);
  });

  it("tells the next person Not connected in a panel that stayed open", async () => {
    window.sessionStorage.setItem(AUTH_LAST_RESOLVED_IDENTITY_STORAGE_KEY, "owner-a");
    seedPass();
    hold("owner-a");
    mount(
      <MemoryRouter>
        <BrowserConnectPanel />
      </MemoryRouter>,
    );
    const badge = () => screen.getByTestId("browser-oauth-status");
    expect(await screen.findByText("owner-a")).toBeInTheDocument();
    await waitFor(() => expect(badge()).toHaveTextContent("Connected in this browser"));
    hold("owner-b");
    act(() => mocks.authListener?.());
    expect(await screen.findByText("owner-b")).toBeInTheDocument();
    expect(badge()).toHaveTextContent("Not connected");
  });
});
