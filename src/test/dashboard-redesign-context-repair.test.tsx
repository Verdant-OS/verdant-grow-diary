import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "@/lib/react-router-compat";
import DashboardRedesignSurface, {
  type DashboardRedesignAlertItem,
  type DashboardRedesignAttentionReads,
  type DashboardRedesignPendingItem,
  type DashboardRedesignSurfaceProps,
} from "@/components/DashboardRedesignSurface";
import { DASHBOARD_REDESIGN_COPY } from "@/constants/dashboardRedesignCopy";
import {
  dashboardAlertContext,
  dashboardAttentionCoverage,
  dashboardRecentDetail,
} from "@/lib/dashboardRedesignRules";

const TENTS = [
  { id: "tent-a", name: "Tent A", growId: "grow-a", growName: "Grow A", stage: "veg" },
  { id: "tent-b", name: "Tent B", growId: "grow-b", growName: "Grow B", stage: "flower" },
];

const PLANTS = [{ id: "plant-a", name: "Maple", tentId: "tent-a", lastNote: "", stage: "veg" }];

const COMPLETE_A: DashboardRedesignAttentionReads = {
  alertsKnown: true,
  alertsGrowId: null,
  pendingKnown: true,
  pendingGrowId: "grow-a",
};

function renderSurface(
  overrides: {
    alerts?: DashboardRedesignAlertItem[];
    pending?: DashboardRedesignPendingItem[];
    attentionReads?: DashboardRedesignAttentionReads;
    confirmation?: string | null;
    onOpenExistingLog?: DashboardRedesignSurfaceProps["onOpenExistingLog"];
    onDismissConfirmation?: () => void;
  } = {},
) {
  const onOpenExistingLog =
    overrides.onOpenExistingLog ?? vi.fn<DashboardRedesignSurfaceProps["onOpenExistingLog"]>();
  render(
    <MemoryRouter>
      <DashboardRedesignSurface
        tents={TENTS}
        changeTents={TENTS}
        plants={PLANTS}
        readingsByTent={{}}
        recent={[{ id: "r1", title: "Quick log (Note)", detail: "Leaves look even" }]}
        alerts={overrides.alerts ?? []}
        pending={overrides.pending ?? []}
        weekLabel="week 5"
        growName="Grow A"
        timelineHref="/timeline"
        sensorsHref="/sensors"
        manualHref="/sensors#manual-reading"
        csvHref="/sensors#csv-import"
        alertsHref="/alerts"
        actionsHref="/actions"
        doctorHref="/doctor"
        attentionReads={overrides.attentionReads ?? COMPLETE_A}
        confirmation={overrides.confirmation ?? null}
        onDismissConfirmation={overrides.onDismissConfirmation}
        onSave={vi.fn(async () => true)}
        onOpenFeed={vi.fn()}
        onOpenExistingLog={onOpenExistingLog}
      />
    </MemoryRouter>,
  );
  return { onOpenExistingLog };
}

describe("VER-562 plant-required actions from the whole-tent log bar", () => {
  it("asks for a plant before Photo opens, keeping the tent and grow", () => {
    const { onOpenExistingLog } = renderSurface();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.photo }));
    expect(onOpenExistingLog).not.toHaveBeenCalled();
    const prompt = screen.getByTestId("dashboard-redesign-plant-prompt");
    expect(prompt).toHaveTextContent(
      DASHBOARD_REDESIGN_COPY.plantRequired(DASHBOARD_REDESIGN_COPY.photo, "Tent A"),
    );
    fireEvent.click(
      within(prompt).getByRole("button", { name: DASHBOARD_REDESIGN_COPY.pickPlant("Maple") }),
    );
    expect(onOpenExistingLog).toHaveBeenCalledWith({
      tentId: "tent-a",
      growId: "grow-a",
      plantId: "plant-a",
      activityId: "photo",
    });
    expect(screen.queryByTestId("dashboard-redesign-plant-prompt")).toBeNull();
  });

  it("opens Photo straight away once a plant is the target", () => {
    const { onOpenExistingLog } = renderSurface();
    fireEvent.click(
      screen.getByRole("button", { name: `${DASHBOARD_REDESIGN_COPY.notePlant} Maple` }),
    );
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.photo }));
    expect(onOpenExistingLog).toHaveBeenCalledWith({
      tentId: "tent-a",
      growId: "grow-a",
      plantId: "plant-a",
      activityId: "photo",
    });
  });

  it("says so when the tent has no plants and opens nothing", () => {
    const { onOpenExistingLog } = renderSurface();
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.more }));
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.moreProblem }));
    expect(screen.getByTestId("dashboard-redesign-plant-prompt")).toHaveTextContent(
      DASHBOARD_REDESIGN_COPY.plantRequiredEmpty(DASHBOARD_REDESIGN_COPY.moreProblem, "Tent B"),
    );
    expect(onOpenExistingLog).not.toHaveBeenCalled();
  });

  it("drops the plant prompt when the grower switches tents", () => {
    renderSurface();
    fireEvent.click(screen.getByRole("button", { name: DASHBOARD_REDESIGN_COPY.photo }));
    expect(screen.getByTestId("dashboard-redesign-plant-prompt")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Tent B" }));
    expect(screen.queryByTestId("dashboard-redesign-plant-prompt")).toBeNull();
  });
});

describe("VER-567 save feedback beside the log bar", () => {
  it.each([
    DASHBOARD_REDESIGN_COPY.savedNote("Tent A"),
    DASHBOARD_REDESIGN_COPY.saveFailed,
    DASHBOARD_REDESIGN_COPY.saveUncertain,
  ])("renders %s inside the log bar", (message) => {
    const onDismiss = vi.fn();
    renderSurface({ confirmation: message, onDismissConfirmation: onDismiss });
    const bar = screen.getByTestId("dashboard-redesign-log-bar");
    const status = within(bar).getByRole("status");
    expect(status).toHaveTextContent(message);
    expect(screen.getByRole("tablist")).not.toContainElement(status);
    fireEvent.click(within(bar).getByRole("button", { name: DASHBOARD_REDESIGN_COPY.dismiss }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("VER-566 alert dates and ranges", () => {
  const format = (date: Date) => date.toISOString().slice(0, 10);

  it("reads the first-seen date and the configured target range", () => {
    expect(
      dashboardAlertContext(
        {
          firstSeenAt: "2026-12-20T08:00:00.000Z",
          reason: "RH is above the configured maximum. Observed 71% (configured target 40–60%).",
        },
        format,
      ),
    ).toEqual({ firstSeen: "First seen 2026-12-20", range: "Configured target 40–60%" });
  });

  it("reads a stage range in the grower's temperature unit", () => {
    expect(
      dashboardAlertContext(
        {
          firstSeenAt: "2026-12-20T08:00:00.000Z",
          reason: "Temperature is high. Observed 31.4°C (flower range 20°C–26°C).",
        },
        format,
        "fahrenheit",
      ).range,
    ).toBe("Flower range 68°F–78.8°F");
  });

  it("reads a range-only sentence with decimals", () => {
    expect(
      dashboardAlertContext(
        {
          firstSeenAt: "2026-12-20T08:00:00.000Z",
          reason: "VPD is below the configured minimum. Configured target 0.8–1.2 kPa.",
        },
        format,
      ).range,
    ).toBe("Configured target 0.8–1.2 kPa");
  });

  it("says when the date or range was not recorded", () => {
    expect(
      dashboardAlertContext({ firstSeenAt: "not a date", reason: "Humidity is high." }, format),
    ).toEqual({
      firstSeen: DASHBOARD_REDESIGN_COPY.alertFirstSeenMissing,
      range: DASHBOARD_REDESIGN_COPY.alertRangeMissing,
    });
    expect(dashboardAlertContext({ firstSeenAt: null, reason: null }, format).firstSeen).toBe(
      DASHBOARD_REDESIGN_COPY.alertFirstSeenMissing,
    );
  });

  it("shows both lines on the alert row", () => {
    renderSurface({
      alerts: [
        {
          id: "alert-1",
          title: "Humidity high",
          tentId: "tent-a",
          growId: "grow-a",
          firstSeen: "First seen Dec 20, 2026, 8:00 AM",
          range: "Configured target 40–60%",
        },
      ],
    });
    expect(screen.getByText("First seen Dec 20, 2026, 8:00 AM")).toBeInTheDocument();
    expect(screen.getByText("Configured target 40–60%")).toBeInTheDocument();
  });
});

describe("VER-563 attention reads match the grow on screen", () => {
  it("classifies each read by the tent's grow", () => {
    const base = {
      tentGrowId: "grow-a",
      alertsKnown: true,
      alertsGrowId: null,
      pendingKnown: true,
      pendingGrowId: "grow-a",
    };
    expect(dashboardAttentionCoverage(base)).toBe("complete");
    expect(dashboardAttentionCoverage({ ...base, pendingGrowId: "grow-b" })).toBe(
      "partial-suggestions",
    );
    expect(dashboardAttentionCoverage({ ...base, pendingKnown: false })).toBe(
      "partial-suggestions",
    );
    expect(dashboardAttentionCoverage({ ...base, alertsGrowId: "grow-b" })).toBe("partial-alerts");
    expect(dashboardAttentionCoverage({ ...base, alertsKnown: false, pendingKnown: false })).toBe(
      "unknown",
    );
  });

  it("never shows the unavailable line next to loaded alerts", () => {
    renderSurface({
      alerts: [{ id: "alert-1", title: "Humidity high", tentId: "tent-a", growId: "grow-a" }],
      attentionReads: { ...COMPLETE_A, pendingKnown: false },
    });
    expect(screen.getByText("Humidity high")).toBeInTheDocument();
    expect(screen.queryByText(DASHBOARD_REDESIGN_COPY.needsAttentionUnknown)).toBeNull();
    expect(screen.getByTestId("dashboard-redesign-attention-note")).toHaveTextContent(
      DASHBOARD_REDESIGN_COPY.needsAttentionPartialSuggestions,
    );
  });

  it("shows no caveat when both reads are complete", () => {
    renderSurface({
      alerts: [{ id: "alert-1", title: "Humidity high", tentId: "tent-a", growId: "grow-a" }],
    });
    expect(screen.queryByTestId("dashboard-redesign-attention-note")).toBeNull();
  });

  it("does not count another grow's alerts or suggestions, and follows a grow switch", () => {
    renderSurface({
      alerts: [{ id: "alert-b", title: "Grow B alert", tentId: null, growId: "grow-b" }],
      pending: [{ id: "p-b", suggestedChange: "Raise RH", tentId: null, growId: "grow-b" }],
    });
    expect(screen.queryByText("Grow B alert")).toBeNull();
    expect(screen.queryByText("Raise RH")).toBeNull();
    expect(screen.getByText(DASHBOARD_REDESIGN_COPY.needsAttentionEmpty)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Tent B/ }));
    expect(screen.getByText("Grow B alert")).toBeInTheDocument();
    // Suggestions were read for grow A, so grow B's list is marked incomplete.
    expect(screen.getByTestId("dashboard-redesign-attention-note")).toHaveTextContent(
      DASHBOARD_REDESIGN_COPY.needsAttentionPartialSuggestions,
    );
  });

  it("reports unknown, not empty, when no read covers the grow", () => {
    renderSurface({
      attentionReads: {
        alertsKnown: false,
        alertsGrowId: "grow-a",
        pendingKnown: false,
        pendingGrowId: "grow-a",
      },
    });
    expect(screen.getByText(DASHBOARD_REDESIGN_COPY.needsAttentionUnknown)).toBeInTheDocument();
    expect(screen.queryByText(DASHBOARD_REDESIGN_COPY.needsAttentionEmpty)).toBeNull();
  });
});

describe("VER-565 readable system notes in Recent logs", () => {
  it("translates generated audit notes that carry internal ids", () => {
    expect(
      dashboardRecentDetail({
        kind: "action_event",
        detail: "Created from persisted alert 0f8c2a6e-1b2d-4c3e-9f00-1234567890ab",
      }),
    ).toBe(DASHBOARD_REDESIGN_COPY.auditFromAlert);
    expect(
      dashboardRecentDetail({
        kind: "action_event",
        detail: "Created from AI Doctor session 7d4e1c9a-2b3f-4a5d-8e6f-abcdefabcdef",
      }),
    ).toBe(DASHBOARD_REDESIGN_COPY.auditFromPlantCheck);
  });

  it("leaves grower notes and other action notes unchanged", () => {
    const growerText = "Created from persisted alert 0f8c2a6e-1b2d-4c3e-9f00-1234567890ab";
    expect(dashboardRecentDetail({ kind: "diary", detail: growerText })).toBe(growerText);
    expect(
      dashboardRecentDetail({ kind: "action_event", detail: "Approved after checking roots" }),
    ).toBe("Approved after checking roots");
    expect(dashboardRecentDetail({ kind: "action_event", detail: null })).toBeNull();
  });
});
