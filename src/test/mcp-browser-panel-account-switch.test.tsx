/**
 * The connect panel and the tool explorer stay mounted when one person replaces
 * another in the same tab. Neither may keep showing, or later receive, what the
 * earlier person's pass returned.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BrowserConnectPanel from "@/components/mcp/BrowserConnectPanel";
import McpToolExplorer from "@/components/mcp/McpToolExplorer";
import { clearMcpBrowserAuth } from "@/lib/mcp/browserOAuthSession";
import { loadLastValidInputs } from "@/lib/mcp/lastValidInputs";
import { MemoryRouter } from "@/lib/react-router-compat";
import { clearLocalStorageForTest } from "@/test/helpers/localStorageTestHelper";

const PASS_KEY = "verdant.mcp.oauth.token.v1";
const FIRST_PERSON_GROW = "FIRST_PERSON_GROW";

function seedPass() {
  window.sessionStorage.setItem(
    PASS_KEY,
    JSON.stringify({ access_token: "TEST_ONLY_PASS", obtained_at: Date.now(), expires_in: 3600 }),
  );
}

/** Answers every MCP request; `hold` keeps the first one open until released. */
function stubServer({ hold = false } = {}) {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchMock = vi.fn(async (_url: string, init: { body: string }) => {
    const { method } = JSON.parse(init.body) as { method: string };
    if (hold && fetchMock.mock.calls.length === 1) await held;
    const result =
      method === "tools/list"
        ? { tools: [{ name: "list_grows" }] }
        : method === "tools/call"
          ? { structuredContent: { grows: [{ id: FIRST_PERSON_GROW }] } }
          : { protocolVersion: "2025-06-18" };
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, release: () => release() };
}

/** Let every answer already on its way arrive. */
async function settle() {
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
}

function mount(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

beforeEach(() => {
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  seedPass();
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  clearLocalStorageForTest();
});

describe("connect panel when the signed-in person changes", () => {
  it("says Not connected as soon as the pass is cleared", async () => {
    mount(<BrowserConnectPanel />);
    const badge = () => screen.getByTestId("browser-oauth-status");
    await waitFor(() => expect(badge()).toHaveTextContent("Connected in this browser"));
    act(() => clearMcpBrowserAuth());
    expect(badge()).toHaveTextContent("Not connected");
    expect(screen.queryByTestId("browser-connect-probe")).not.toBeInTheDocument();
  });

  it("drops a finished probe result", async () => {
    stubServer();
    mount(<BrowserConnectPanel />);
    fireEvent.click(await screen.findByTestId("browser-connect-probe"));
    const result = () => screen.getByTestId("browser-connect-result");
    await waitFor(() => expect(result()).toHaveTextContent("list_grows returned 1 grow(s)"));
    act(() => clearMcpBrowserAuth());
    expect(result()).toHaveAttribute("data-status", "idle_disconnected");
    expect(result()).not.toHaveTextContent("grow(s)");
  });

  it("never shows a probe that was still running, and stops using the pass", async () => {
    const { fetchMock, release } = stubServer({ hold: true });
    mount(<BrowserConnectPanel />);
    fireEvent.click(await screen.findByTestId("browser-connect-probe"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    act(() => clearMcpBrowserAuth());
    release();
    await settle();
    const result = screen.getByTestId("browser-connect-result");
    expect(result).toHaveAttribute("data-status", "idle_disconnected");
    expect(result).not.toHaveTextContent("grow(s)");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("tool explorer when the signed-in person changes", () => {
  const status = () => screen.getByTestId("tool-explorer-status");

  it("drops a finished tool result and says Not connected", async () => {
    stubServer();
    mount(<McpToolExplorer />);
    await waitFor(() => expect(status()).toHaveTextContent("Connected"));
    fireEvent.click(screen.getByTestId("tool-explorer-run-list_grows"));
    const card = () => screen.getByTestId("tool-explorer-list_grows");
    await waitFor(() => expect(card()).toHaveTextContent(FIRST_PERSON_GROW));
    act(() => clearMcpBrowserAuth());
    expect(card()).not.toHaveTextContent(FIRST_PERSON_GROW);
    expect(status()).toHaveTextContent("Not connected");
    expect(screen.getByTestId("tool-explorer-run-list_grows")).toBeDisabled();
  });

  it("never shows or remembers a tool call that was still running", async () => {
    const { fetchMock, release } = stubServer({ hold: true });
    mount(<McpToolExplorer />);
    await waitFor(() => expect(status()).toHaveTextContent("Connected"));
    fireEvent.click(screen.getByTestId("tool-explorer-run-list_grows"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    act(() => clearMcpBrowserAuth());
    release();
    await settle();
    expect(screen.getByTestId("tool-explorer-list_grows")).not.toHaveTextContent(
      FIRST_PERSON_GROW,
    );
    expect(loadLastValidInputs("list_grows")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
