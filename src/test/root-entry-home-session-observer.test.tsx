import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RootEntrySignedInSessionMarkerRules } from "@/lib/rootEntrySignedInSessionMarkerRules";

const AUTH_TOKEN_KEY = "sb-knkwiiywfkbqznbxwqfh-auth-token";

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState({}, "", "/");
  document.documentElement.removeAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
  );
});

afterEach(() => {
  window.sessionStorage.clear();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute(
    RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
  );
});

describe("homepage session observer", () => {
  it("disconnects after the landing surface leaves the document", async () => {
    window.sessionStorage.setItem(
      AUTH_TOKEN_KEY,
      JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
    );
    const landing = document.createElement("div");
    landing.setAttribute(
      RootEntrySignedInSessionMarkerRules.LANDING_SURFACE_ATTRIBUTE,
      RootEntrySignedInSessionMarkerRules.LANDING_SURFACE_VALUE,
    );
    document.body.appendChild(landing);

    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    new Function(RootEntrySignedInSessionMarkerRules.earlyGuardScript())();
    new Function(RootEntrySignedInSessionMarkerRules.bodyPendingScript())();
    expect(disconnect).not.toHaveBeenCalled();

    landing.remove();
    await Promise.resolve();

    expect(disconnect).toHaveBeenCalled();
    expect(
      document.documentElement.getAttribute(
        RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
      ),
    ).toBeNull();
    disconnect.mockRestore();
  });

  it("disconnects when the pending flag is cleared while landing stays", async () => {
    window.sessionStorage.setItem(
      AUTH_TOKEN_KEY,
      JSON.stringify({ access_token: "persisted-session-token", user: { id: "grower-1" } }),
    );
    const landing = document.createElement("div");
    landing.setAttribute(
      RootEntrySignedInSessionMarkerRules.LANDING_SURFACE_ATTRIBUTE,
      RootEntrySignedInSessionMarkerRules.LANDING_SURFACE_VALUE,
    );
    document.body.appendChild(landing);

    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    new Function(RootEntrySignedInSessionMarkerRules.earlyGuardScript())();
    new Function(RootEntrySignedInSessionMarkerRules.bodyPendingScript())();

    document.documentElement.removeAttribute(
      RootEntrySignedInSessionMarkerRules.DOCUMENT_FLAG_ATTRIBUTE,
    );
    await Promise.resolve();

    expect(disconnect).toHaveBeenCalled();
    expect(landing.isConnected).toBe(true);
    disconnect.mockRestore();
  });
});
