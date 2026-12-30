import { describe, it, expect } from "vitest";
import type { ReactNode } from "react";
import { render, screen, act, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MobileNav, { moreGroups, more } from "@/components/MobileNav";

function wrap(children: ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe("MobileNav primary tabs", () => {
  it("labels the primary navigation landmark", () => {
    render(wrap(<MobileNav />));
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeInTheDocument();
  });

  it("renders the canonical primary tabs", () => {
    render(wrap(<MobileNav />));
    expect(screen.getByText("Grow")).toBeInTheDocument();
    expect(screen.getByText("Timeline")).toBeInTheDocument();
    expect(screen.getByText("Library")).toBeInTheDocument();
    expect(screen.queryByText("Home")).toBeNull();
    expect(screen.queryByText("Logs")).toBeNull();
  });
});

describe("MobileNav More sheet — Slice 4 grouping", () => {
  it("keeps destinations scrollable inside a viewport-bounded sheet on short mobile screens", async () => {
    render(wrap(<MobileNav />));

    await act(async () => {
      screen.getByText("Library").click();
    });

    const sheet = await screen.findByTestId("mobile-more-sheet");
    const scrollRegion = screen.getByRole("region", {
      name: "More navigation destinations",
    });

    expect(sheet).toHaveClass(
      "flex",
      "max-h-[calc(100dvh-0.75rem)]",
      "flex-col",
      "overflow-hidden",
    );
    expect(scrollRegion).toHaveClass(
      "mt-4",
      "min-h-0",
      "flex-1",
      "overflow-y-auto",
      "overscroll-contain",
      "pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
    );
    expect(scrollRegion).toHaveAttribute("tabindex", "0");
    expect(screen.getByText("Choose a Verdant destination.")).toHaveClass("sr-only");
    expect(within(scrollRegion).getByText("Invite a Grower")).toBeInTheDocument();
  });

  it("renders core destinations before a dedicated Labs group with canonical labels and routes", async () => {
    render(wrap(<MobileNav />));

    await act(async () => {
      screen.getByText("Library").click();
    });

    await waitFor(() => {
      expect(screen.getByText("Action Queue")).toBeInTheDocument();
    });

    // Group order
    const groupHeadings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(groupHeadings).toEqual(["Cultivation", "Daily", "Insight", "Labs", "Account"]);

    // Each group contains the expected labels + route targets
    const expectations: Record<string, Array<[string, string]>> = {
      Daily: [
        ["Log", "/daily-check"],
        ["Action Queue", "/actions"],
      ],
      Insight: [
        ["Alerts", "/alerts"],
        ["Sensors", "/sensors"],
        ["AI Plant Check", "/doctor"],
        ["Reports", "/reports"],
      ],
      Cultivation: [
        ["My Grows", "/grows"],
        ["Tents", "/tents"],
        ["Plants", "/plants"],
      ],
      Labs: [
        ["Pheno Hunt", "/pheno-hunts"],
        ["Breeding Programs", "/breeding"],
        ["Lineage Repair", "/grow-lineage"],
        ["Agent Integrations", "/settings/agent-integrations"],
        ["AI Sessions", "/doctor/sessions"],
        ["Genetics", "/genetics"],
      ],
      Account: [
        ["Settings", "/settings"],
        ["Invite a Grower", "/invite"],
      ],
    };

    for (const [heading, items] of Object.entries(expectations)) {
      const section = screen.getByTestId(`mobile-more-group-${heading.toLowerCase()}`);
      for (const [label, href] of items) {
        const link = within(section).getByText(label).closest("a");
        expect(link).toHaveAttribute("href", href);
      }
    }
  });

  it("does not publicly link Customer publishing before its Phase 4 proof gate", async () => {
    render(wrap(<MobileNav />));
    await act(async () => {
      screen.getByText("Library").click();
    });

    const region = await screen.findByRole("region", {
      name: "More navigation destinations",
    });
    expect(within(region).queryByText(/customer publishing/i)).toBeNull();
    expect(within(region).queryByRole("link", { name: /customer/i })).toBeNull();
  });

  it("does not expose old labels in the More sheet", async () => {
    render(wrap(<MobileNav />));
    await act(async () => {
      screen.getByText("Library").click();
    });
    await waitFor(() => expect(screen.getByText("Action Queue")).toBeInTheDocument());

    for (const banned of [
      "Logs",
      "Daily Grow Check",
      "Sensor Data",
      "AI Grow Doctor",
      "Actions",
      "Grow Learning Hub",
    ]) {
      expect(screen.queryByText(banned)).toBeNull();
    }
  });

  it("does not expose operator/internal/demo/release/proof/diagnostic routes in normal mobile nav", () => {
    const banned = ["/operator/", "/internal/", "/demo/", "/release", "/proof", "/diagnostic"];
    for (const item of more) {
      for (const prefix of banned) {
        expect(item.to.startsWith(prefix)).toBe(false);
      }
    }
    for (const banned of [
      "Release Readiness",
      "Demo Preview",
      "AI Plant Check Results",
      "Diagnostics",
    ]) {
      // operator-mode link is role-gated and renders nothing here; these labels must not leak.
      const { container } = render(wrap(<MobileNav />));
      expect(container.textContent || "").not.toContain(banned);
    }
  });

  it("uses /timeline (not /logs) for Timeline", () => {
    const timelineHrefs = more.map((m) => m.to).filter((t) => t === "/logs");
    expect(timelineHrefs.length).toBe(0);
  });

  it("flat `more` export matches the grouped source of truth", () => {
    const flatFromGroups = moreGroups.flatMap((g) => g.items.map((i) => i.to));
    expect(more.map((m) => m.to)).toEqual(flatFromGroups);
  });
});

describe("MobileNav More sheet — a way back to the Dashboard", () => {
  // Once a grower has a tent, the Tent tab opens that tent, so the phone had
  // no route back to the Dashboard ("/"). More now lists it first.
  function renderAt(path: string) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[path]}>
          <MobileNav />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  async function openMore() {
    await act(async () => {
      screen.getByText("Library").click();
    });
    return screen.findByRole("region", { name: "More navigation destinations" });
  }

  it("lists Dashboard first, linking to /", async () => {
    renderAt("/plants");
    const region = await openMore();
    const links = within(region).getAllByRole("link");
    expect(links[0]).toHaveTextContent("Dashboard");
    expect(links[0]).toHaveAttribute("href", "/");
  });

  it("marks Dashboard current only on the Dashboard itself", async () => {
    renderAt("/plants");
    const region = await openMore();
    expect(within(region).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("marks Dashboard current on /", async () => {
    renderAt("/");
    const region = await openMore();
    expect(within(region).getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("MobileNav safety language", () => {
  it("does not expose automation or device-control language", () => {
    const { container } = render(wrap(<MobileNav />));
    const text = (container.textContent || "").toLowerCase();
    for (const phrase of [
      "auto-execute",
      "auto-run",
      "blind automation",
      "device control",
      "execute action",
      "run now",
      "one-click run",
    ]) {
      expect(text).not.toContain(phrase);
    }
  });
});
