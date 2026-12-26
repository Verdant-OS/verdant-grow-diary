/**
 * Sidebar Access Parity v1 — sidebar/nav links must respect manifest access.
 *
 * Verifies:
 *  - Authenticated non-operator growers see grower-facing links
 *    (Lineage Repair, Harvest Archive, AI Grow Doctor, etc.).
 *  - Authenticated non-operator growers DO NOT see any link to an
 *    operator/internal/admin route — those entries must be gated behind
 *    the server-side `has_role('operator')` check.
 *  - Operator users additionally see the operator-gated "AI Doctor Results"
 *    deep link and the OperatorModeLink.
 *  - The static `groups` config never hard-codes an ungated link to a
 *    manifest path whose access is `operator` or `internal`.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "@/lib/react-router-compat";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { APP_ROUTES } from "@/lib/appRouteManifest";

const roleState: { status: "loading" | "granted" | "denied" | "unauthenticated" | "error" } = {
  status: "denied",
};

vi.mock("@/hooks/useHasRole", () => ({
  useHasRole: () => ({
    status: roleState.status,
    granted: roleState.status === "granted",
    error: null,
  }),
}));

import AppSidebar from "@/components/AppSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";

function wrap(children: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SidebarProvider>{children}</SidebarProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function hrefSet(): Set<string> {
  return new Set(
    Array.from(document.querySelectorAll("a[href]"))
      .map((a) => a.getAttribute("href") || "")
      .filter(Boolean),
  );
}

async function openLabsMenu(): Promise<void> {
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: "Open Labs" });
  await user.click(trigger);
}

const OPERATOR_OR_INTERNAL_PATHS = new Set(
  APP_ROUTES.filter((r) => r.access === "operator" || r.access === "internal").map((r) => r.path),
);

describe("AppSidebar — non-operator authenticated grower", () => {
  beforeEach(() => {
    roleState.status = "denied";
  });

  it("renders the Lineage Repair link to /grow-lineage inside Labs", async () => {
    render(wrap(<AppSidebar />));
    expect(screen.queryByText("Lineage Repair")).toBeNull();
    await openLabsMenu();
    const links = hrefSet();
    expect(links.has("/grow-lineage")).toBe(true);
    expect(screen.getByText("Lineage Repair")).toBeInTheDocument();
  });

  it("renders core grower-facing nav links and reveals advanced links only inside Labs", async () => {
    render(wrap(<AppSidebar />));
    let links = hrefSet();
    for (const path of [
      "/",
      "/tents",
      "/plants",
      "/sensors",
      "/timeline",
      "/alerts",
      "/actions",
      "/doctor",
      "/reports",
      "/grows",
      "/settings",
      "/invite",
    ]) {
      expect(links.has(path), `missing grower link ${path}`).toBe(true);
    }

    for (const path of [
      "/pheno-hunts",
      "/breeding",
      "/grow-lineage",
      "/settings/agent-integrations",
      "/doctor/sessions",
      "/genetics",
    ]) {
      expect(links.has(path), `Labs link ${path} must be hidden before disclosure`).toBe(false);
    }

    await openLabsMenu();
    links = hrefSet();
    for (const path of [
      "/pheno-hunts",
      "/breeding",
      "/grow-lineage",
      "/settings/agent-integrations",
      "/doctor/sessions",
      "/genetics",
    ]) {
      expect(links.has(path), `missing grower link ${path}`).toBe(true);
    }
  });

  it("renders NO operator/internal/admin links", () => {
    render(wrap(<AppSidebar />));
    const links = hrefSet();
    const forbidden = [
      "/operator/ai-doctor-phase1",
      "/operator/demo-preview",
      "/operator/ecowitt",
      "/operator/release-readiness",
      "/diagnostics",
      "/sensors/ecowitt-audit",
      "/sensors/ingest-normalizer",
      "/admin/leads",
      "/leads",
      "/pi-ingest-status",
      "/ingest-inspector",
      "/internal/ai-doctor-phase1-preview",
      "/internal/sensor-truth-audit",
      "/internal/ai-doctor-confidence-audit",
    ];
    for (const path of forbidden) {
      expect(links.has(path), `non-operator must not see ${path}`).toBe(false);
    }
  });

  it("renders no anchor pointing to any operator/internal manifest path", () => {
    render(wrap(<AppSidebar />));
    const links = hrefSet();
    const leaked = [...links].filter((href) => OPERATOR_OR_INTERNAL_PATHS.has(href));
    expect(leaked, `leaked operator/internal links: ${leaked.join(", ")}`).toEqual([]);
  });
});

describe("AppSidebar — operator user", () => {
  beforeEach(() => {
    roleState.status = "granted";
  });

  it("additionally exposes the operator-only AI Plant Check Results deep link", () => {
    render(wrap(<AppSidebar />));
    expect(hrefSet().has("/operator/ai-doctor-phase1")).toBe(true);
  });

  it("renders the Operator Mode link (server role-gated)", () => {
    render(wrap(<AppSidebar />));
    expect(screen.getByTestId("operator-mode-link-sidebar")).toBeInTheDocument();
  });

  it("still renders /grow-lineage inside Labs (operator role does not hide grower tools)", async () => {
    render(wrap(<AppSidebar />));
    await openLabsMenu();
    expect(hrefSet().has("/grow-lineage")).toBe(true);
  });

  it("exposes the operator-only Release Readiness deep link", () => {
    render(wrap(<AppSidebar />));
    expect(hrefSet().has("/operator/release-readiness")).toBe(true);
    expect(screen.getByText("Release Readiness")).toBeInTheDocument();
  });

  it("exposes the EcoWitt audit only after the operator role is granted", () => {
    render(wrap(<AppSidebar />));
    expect(hrefSet().has("/sensors/ecowitt-audit")).toBe(true);
    expect(screen.getByText("EcoWitt Audit")).toBeInTheDocument();
  });

  it("exposes the Operator Mode group label", () => {
    render(wrap(<AppSidebar />));
    const labels = Array.from(document.querySelectorAll('[data-sidebar="group-label"]')).map((el) =>
      el.textContent?.trim(),
    );
    expect(labels).toContain("Operator Mode");
  });
});

describe("UI Simplification Slice 1 — grower-facing group structure", () => {
  beforeEach(() => {
    roleState.status = "denied";
  });

  for (const label of ["Today", "Cultivation", "Daily", "Insight", "More", "Account"]) {
    it(`renders the "${label}" group label for non-operators`, () => {
      render(wrap(<AppSidebar />));
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  }

  it("does NOT render any operator group label (no empty-group leakage)", () => {
    render(wrap(<AppSidebar />));
    expect(screen.queryByText("Operator Mode")).toBeNull();
    expect(screen.queryByText("Operator")).toBeNull();
  });

  for (const status of ["loading", "denied", "error", "unauthenticated"] as const) {
    it(`hides the Operator Mode group while role status is "${status}"`, () => {
      roleState.status = status;
      render(wrap(<AppSidebar />));
      expect(screen.queryByText("Operator Mode")).toBeNull();
      expect(screen.queryByText("Operator")).toBeNull();
      expect(hrefSet().has("/operator/ai-doctor-phase1")).toBe(false);
      expect(hrefSet().has("/operator/release-readiness")).toBe(false);
    });
  }

  it("uses cleaned-up grower-facing labels (Timeline, AI Plant Check, Action Queue)", () => {
    render(wrap(<AppSidebar />));
    expect(screen.getByText("Timeline")).toBeInTheDocument();
    expect(screen.getByText("AI Plant Check")).toBeInTheDocument();
    expect(screen.getByText("Action Queue")).toBeInTheDocument();
    expect(screen.getByText("Sensors")).toBeInTheDocument();
    // Old labels should no longer appear in the grower sidebar.
    expect(screen.queryByText("Logs")).toBeNull();
    expect(screen.queryByText("AI Grow Doctor")).toBeNull();
    expect(screen.queryByText("Sensor Data")).toBeNull();
  });

  it("contains advanced authenticated tools behind a Labs disclosure inside More", async () => {
    render(wrap(<AppSidebar />));
    const moreHeading = screen.getByText("More");
    const group = moreHeading.closest('[data-sidebar="group"]');
    expect(group).not.toBeNull();
    const labsTrigger = within(group as HTMLElement).getByRole("button", { name: "Open Labs" });
    expect(screen.queryByText("Pheno Hunt")).toBeNull();
    const user = userEvent.setup();
    await user.click(labsTrigger);

    const menu = await screen.findByRole("menu", { name: /Labs/ });
    for (const label of [
      "Pheno Hunt",
      "Breeding Programs",
      "Lineage Repair",
      "Agent Integrations",
      "AI Sessions",
      "Genetics",
    ]) {
      expect(within(menu).getByRole("menuitem", { name: label })).toBeInTheDocument();
    }
    expect(group?.textContent ?? "").not.toContain("Reports");
    const cultivationHeading = screen.getByText("Cultivation");
    const cultivationGroup = cultivationHeading.closest('[data-sidebar="group"]');
    expect(cultivationGroup?.textContent ?? "").toContain("My Grows");
  });

  it("keeps Customer publishing out of normal grower navigation before Phase 4", async () => {
    render(wrap(<AppSidebar />));
    await openLabsMenu();
    expect(screen.queryByText(/customer publishing/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /customer/i })).toBeNull();
  });

  it("does NOT place AI Plant Check Results or Release Readiness in any grower group", () => {
    render(wrap(<AppSidebar />));
    for (const label of ["Today", "Cultivation", "Daily", "Insight", "More", "Account"]) {
      const heading = screen.getByText(label);
      const group = heading.closest('[data-sidebar="group"]');
      const text = group?.textContent ?? "";
      expect(text).not.toContain("AI Plant Check Results");
      expect(text).not.toContain("Release Readiness");
    }
  });
});

describe("UI Simplification Slice 1 — operator group placement", () => {
  beforeEach(() => {
    roleState.status = "granted";
  });

  it("places AI Plant Check Results, Release Readiness, and EcoWitt Audit inside the Operator Mode group", () => {
    render(wrap(<AppSidebar />));
    const heading = Array.from(document.querySelectorAll('[data-sidebar="group-label"]')).find(
      (el) => el.textContent?.trim() === "Operator Mode",
    );
    expect(heading, "Operator Mode group label not rendered").toBeTruthy();
    const group = heading?.closest('[data-sidebar="group"]');
    expect(group).not.toBeNull();
    const text = group?.textContent ?? "";
    expect(text).toContain("AI Plant Check Results");
    expect(text).toContain("Release Readiness");
    expect(text).toContain("EcoWitt Audit");
  });
});

describe("Mobile More sheet — manifest access parity", () => {
  it("primary tabs and More entries point at auth routes or the session-aware apex", async () => {
    const { primary, more } = await import("@/components/MobileNav");
    const allowedAuthOrRedirect = new Set(
      APP_ROUTES.filter((r) => r.access === "auth" || r.access === "redirect").map((r) => r.path),
    );
    // `/` is intentionally session-aware: signed-out visitors receive the
    // public landing page while authenticated MobileNav users receive the
    // Dashboard through RootEntry. It is the sole public route allowed in
    // authenticated grower navigation.
    const root = APP_ROUTES.find((route) => route.path === "/");
    expect(root).toMatchObject({ access: "public" });
    allowedAuthOrRedirect.add("/");
    for (const item of [...primary, ...more]) {
      expect(
        allowedAuthOrRedirect.has(item.to),
        `MobileNav link ${item.to} is not a grower-facing auth route in the manifest`,
      ).toBe(true);
      expect(OPERATOR_OR_INTERNAL_PATHS.has(item.to)).toBe(false);
    }
  });
});
