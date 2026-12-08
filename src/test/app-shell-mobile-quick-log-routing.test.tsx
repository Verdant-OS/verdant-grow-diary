import { useEffect, useState, type ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  Link,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "@/lib/react-router-compat";
import { beforeEach, describe, expect, it, vi } from "vitest";

const TENT_ID = "30000000-0000-4000-8000-000000000001";
const SECOND_TENT_ID = "30000000-0000-4000-8000-000000000002";
const PLANT_ID = "40000000-0000-4000-8000-000000000001";
const { tentTargetEvidenceMock } = vi.hoisted(() => ({ tentTargetEvidenceMock: vi.fn() }));

vi.mock("@/store/auth", () => ({
  useAuth: () => ({
    user: { id: "user-1", email: "grower@example.com", email_confirmed_at: "2026-07-01" },
    loading: false,
  }),
}));

vi.mock("@/hooks/useRequireAuth", () => ({
  useRequireAuth: () => ({ status: "authenticated" }),
}));
vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    loading: false,
    entitlement: { isActive: true, effectivePlanId: "pro_monthly" },
  }),
}));
vi.mock("@/hooks/useAlertsList", () => ({ useAlertsList: () => ({ alerts: [] }) }));
vi.mock("@/components/ui/sidebar", () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  SidebarTrigger: () => null,
}));
vi.mock("@/components/AppSidebar", () => ({ default: () => null }));
vi.mock("@/components/MobileNav", () => ({ default: () => null }));
vi.mock("@/components/GlobalFastAddButton", () => ({ default: () => null }));
vi.mock("@/components/AuthStatusIndicator", () => ({ default: () => null }));
vi.mock("@/components/SignOutConfirmDialog", () => ({ default: () => null }));
vi.mock("@/components/VerificationPendingBanner", () => ({ default: () => null }));
vi.mock("@/components/SubscriptionPastDueBanner", () => ({
  SubscriptionPastDueBanner: () => null,
}));
vi.mock("@/components/GlobalSearchDialog", () => ({ default: () => null }));
vi.mock("@/components/LegalFooterLinks", () => ({ default: () => null }));
vi.mock("@/components/QuickLog", () => ({
  default: ({
    open,
    prefill,
  }: {
    open: boolean;
    prefill?: {
      plantId?: string | null;
      tentId?: string | null;
      eventType?: string | null;
      note?: string | null;
      source?: string | null;
      suppressPlantDefault?: boolean | null;
    } | null;
  }) =>
    open ? (
      <div
        data-testid="legacy-quick-log"
        data-plant-id={prefill?.plantId ?? ""}
        data-tent-id={prefill?.tentId ?? ""}
        data-event-type={prefill?.eventType ?? ""}
        data-source={prefill?.source ?? ""}
        data-suppress-plant-default={String(prefill?.suppressPlantDefault ?? false)}
      >
        Legacy Quick Log
        {prefill?.note ? <span data-testid="legacy-quick-log-note">{prefill.note}</span> : null}
      </div>
    ) : null,
}));
vi.mock("@/components/QuickLogV2Sheet", () => ({
  default: function MockQuickLogV2Sheet({
    open,
    defaultTargetKey,
    defaultAction,
    seedNote,
    onOpenChange,
    growContextId,
  }: {
    open: boolean;
    defaultTargetKey: string | null;
    defaultAction?: string;
    seedNote?: string | null;
    growContextId?: string | null;
    onOpenChange: (open: boolean) => void;
  }) {
    const [draft, setDraft] = useState("");
    useEffect(() => setDraft(""), [defaultTargetKey]);

    return (
      <>
        <output
          data-testid="scoped-quick-log-state"
          data-open={String(open)}
          data-target-key={defaultTargetKey ?? ""}
          data-action={defaultAction ?? "note"}
          data-grow-context={growContextId ?? ""}
        />
        {open ? (
          <div
            data-testid="scoped-quick-log"
            data-target-key={defaultTargetKey ?? ""}
            data-action={defaultAction ?? "note"}
          >
            Scoped Quick Log
            {seedNote ? <span data-testid="scoped-quick-log-note">{seedNote}</span> : null}
            <input
              aria-label="Scoped Quick Log note"
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
            />
            <button
              type="button"
              data-testid="close-scoped-quick-log"
              onClick={() => onOpenChange(false)}
            >
              Close scoped Quick Log
            </button>
          </div>
        ) : null}
      </>
    );
  },
}));

import AppShell from "@/components/AppShell";
import { useTentQuickLogTargetEvidence } from "@/context/TentQuickLogTargetContext";
import { QUICK_LOG_V2_OPEN_EVENT } from "@/lib/quickLogV2OpenIntent";
import { PLANT_QUICKLOG_PREFILL_EVENT } from "@/lib/plantQuickLogPrefillRules";

function TestContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const [bump, setBump] = useState(0);
  const targetEvidence = tentTargetEvidenceMock() as {
    tentId: string;
    soleActivePlantId: string | null;
  } | null;
  useTentQuickLogTargetEvidence(
    targetEvidence?.tentId ?? null,
    targetEvidence?.soleActivePlantId ?? null,
  );
  return (
    <div>
      <span data-testid="current-path">{location.pathname}</span>
      <span data-testid="current-search">{location.search}</span>
      <span data-testid="current-hash">{location.hash}</span>
      <span data-testid="current-key">{location.key}</span>
      <span data-testid="evidence-bump">{bump}</span>
      <Link to="/settings">Leave tent</Link>
      <Link to="/dashboard">Open dashboard</Link>
      <Link to={`/tents/${SECOND_TENT_ID}`}>Open second tent</Link>
      <Link to="/daily-check?plantId=plant-b&growId=grow-1">Open plant B</Link>
      <button
        type="button"
        onClick={() => navigate("/daily-check?plantId=plant-c&growId=grow-1", { replace: true })}
      >
        Replace with plant C
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Go back
      </button>
      <button
        type="button"
        data-testid="refresh-tent-evidence"
        onClick={() => setBump((n) => n + 1)}
      >
        Refresh tent evidence
      </button>
    </div>
  );
}

function shellAt(pathname: string) {
  return (
    <MemoryRouter initialEntries={[pathname]}>
      <Routes>
        <Route
          path="*"
          element={
            <AppShell>
              <TestContent />
            </AppShell>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

function renderAt(pathname: string) {
  return render(shellAt(pathname));
}

function dispatchRuntimeEvent(event: Event) {
  act(() => {
    window.dispatchEvent(event);
  });
}

describe("AppShell Quick Log grow context", () => {
  const GROW = "6b95939b-08eb-41dd-b2c1-b124d899da49";

  it("passes the route growId to the sheet as ordering context only", () => {
    renderAt(`/timeline?growId=${GROW}`);
    const state = screen.getByTestId("scoped-quick-log-state");
    expect(state).toHaveAttribute("data-grow-context", GROW);
    expect(state).toHaveAttribute("data-target-key", "");
  });

  it("passes no grow context for a route without a valid growId", () => {
    renderAt("/timeline?growId=not-a-grow");
    expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-grow-context", "");
  });
});

describe("AppShell mobile Quick Log routing", () => {
  beforeEach(() => {
    tentTargetEvidenceMock.mockReset();
    tentTargetEvidenceMock.mockReturnValue(null);
  });

  it("closes legacy Quick Log before opening one global V2 sheet for a valid typed Water intent", async () => {
    renderAt("/settings");
    dispatchRuntimeEvent(
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: { plantId: "legacy-plant", eventType: "observation" },
      }),
    );
    const opened = await screen.findByTestId("scoped-quick-log");
    expect(opened).toHaveAttribute("data-target-key", "plant:legacy-plant");
    expect(opened).toHaveAttribute("data-action", "note");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();

    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:plant-1", action: "water" },
      }),
    );

    await waitFor(() => expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument());
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:plant-1",
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "water");
  });

  it("closes an already-open V2 sheet before a legacy prefill event opens Quick Log", async () => {
    renderAt("/settings");
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:typed-plant", action: "water" },
      }),
    );
    expect(screen.getByTestId("scoped-quick-log")).toBeInTheDocument();

    dispatchRuntimeEvent(
      new CustomEvent(PLANT_QUICKLOG_PREFILL_EVENT, {
        detail: { plantId: "legacy-plant", eventType: "observation" },
      }),
    );

    await waitFor(() =>
      expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
        "data-target-key",
        "plant:legacy-plant",
      ),
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "note");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("replaces a typed Water intent with the unscoped grower V2 entry from the mobile FAB", async () => {
    renderAt("/settings");
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:typed-plant", action: "water" },
      }),
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:typed-plant",
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "water");

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-target-key", "");
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "note");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("ignores invalid typed detail and does not open V2", () => {
    renderAt("/settings");
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:", action: "water" },
      }),
    );
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
  });

  it("replaces a typed Water intent with the tent-scoped grower V2 entry from the mobile FAB", async () => {
    renderAt(`/tents/${TENT_ID}`);
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:typed-plant", action: "water" },
      }),
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:typed-plant",
    );

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "note");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("clears a closed typed target before opening tent-scoped V2 from the mobile FAB", () => {
    renderAt(`/tents/${TENT_ID}`);
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:typed-plant", action: "water" },
      }),
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:typed-plant",
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "water");

    fireEvent.click(screen.getByTestId("close-scoped-quick-log"));
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "note");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("discards a typed Water intent when navigating between unscoped routes", async () => {
    renderAt("/settings");
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: "plant:typed-plant", action: "water" },
      }),
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:typed-plant",
    );
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "water");

    fireEvent.click(screen.getByRole("link", { name: "Open dashboard" }));

    await waitFor(() => expect(screen.getByTestId("current-path")).toHaveTextContent("/dashboard"));
    await waitFor(() => expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument());
    expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-open", "false");
    expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-target-key", "");
    expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-action", "note");

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-target-key", "");
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-action", "note");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("discards typed Water across same-path push, replace, and back navigations", async () => {
    renderAt("/daily-check?plantId=plant-a&growId=grow-1");
    const initialKey = screen.getByTestId("current-key").textContent;
    const openWater = (plantId: string) =>
      dispatchRuntimeEvent(
        new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
          detail: { targetKey: `plant:${plantId}`, action: "water" },
        }),
      );
    const expectFreshClosedState = async () => {
      await waitFor(() => expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument());
      expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-open", "false");
      expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-target-key", "");
      expect(screen.getByTestId("scoped-quick-log-state")).toHaveAttribute("data-action", "note");
    };

    openWater("plant-a");
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:plant-a",
    );

    fireEvent.click(screen.getByRole("link", { name: "Open plant B" }));
    await waitFor(() =>
      expect(screen.getByTestId("current-search")).toHaveTextContent(
        "?plantId=plant-b&growId=grow-1",
      ),
    );
    expect(screen.getByTestId("current-key").textContent).not.toBe(initialKey);
    await expectFreshClosedState();

    openWater("plant-b");
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:plant-b",
    );
    const plantBKey = screen.getByTestId("current-key").textContent;

    fireEvent.click(screen.getByRole("button", { name: "Replace with plant C" }));
    await waitFor(() =>
      expect(screen.getByTestId("current-search")).toHaveTextContent(
        "?plantId=plant-c&growId=grow-1",
      ),
    );
    expect(screen.getByTestId("current-key").textContent).not.toBe(plantBKey);
    await expectFreshClosedState();

    openWater("plant-c");
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      "plant:plant-c",
    );

    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    await waitFor(() =>
      expect(screen.getByTestId("current-search")).toHaveTextContent(
        "?plantId=plant-a&growId=grow-1",
      ),
    );
    expect(screen.getByTestId("current-key").textContent).toBe(initialKey);
    await expectFreshClosedState();
  });

  it("opens V2 with tent: target from a zero-plant Tent Detail route", () => {
    renderAt(`/tents/${TENT_ID}`);

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("opens V2 with plant: target when Tent Detail proves one active plant", () => {
    tentTargetEvidenceMock.mockReturnValue({
      tentId: TENT_ID,
      soleActivePlantId: PLANT_ID,
    });
    renderAt(`/tents/${TENT_ID}`);

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `plant:${PLANT_ID}`,
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("opens V2 with tent: target when Tent Detail reports multiple active plants", () => {
    tentTargetEvidenceMock.mockReturnValue({
      tentId: TENT_ID,
      soleActivePlantId: null,
    });
    renderAt(`/tents/${TENT_ID}`);

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("keeps the launched V2 target stable when sole-plant evidence settles later", () => {
    renderAt(`/tents/${TENT_ID}`);
    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );

    tentTargetEvidenceMock.mockReturnValue({
      tentId: TENT_ID,
      soleActivePlantId: PLANT_ID,
    });
    fireEvent.click(screen.getByTestId("refresh-tent-evidence"));

    // Launch target is frozen at open; late evidence must not rewrite the open sheet.
    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("preserves the unscoped V2 fallback away from Tent/Plant Detail", () => {
    renderAt("/settings");

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-target-key", "");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("binds the Plant Detail mobile FAB to plant:<uuid> for V2", () => {
    renderAt(`/plants/${PLANT_ID}`);

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `plant:${PLANT_ID}`,
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("fails closed to unscoped V2 for an invalid Plant Detail id", () => {
    renderAt("/plants/not-a-uuid");

    fireEvent.click(screen.getByTestId("mobile-quick-log-fab"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute("data-target-key", "");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("header Quick Log opens the same tent-scoped V2 target as the mobile FAB", () => {
    renderAt(`/tents/${TENT_ID}`);

    fireEvent.click(screen.getByTestId("header-quick-log-trigger"));

    expect(screen.getByTestId("scoped-quick-log")).toHaveAttribute(
      "data-target-key",
      `tent:${TENT_ID}`,
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("honors and consumes the saved Quick Log start-screen intent", async () => {
    renderAt("/dashboard?open=quick-log");

    const opened = await screen.findByTestId("scoped-quick-log");
    expect(opened).toHaveAttribute("data-action", "note");
    await waitFor(() => expect(screen.getByTestId("current-search").textContent).toBe(""));
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("binds a consumed Plant Detail Quick Log intent to the plant in the route", async () => {
    renderAt(`/plants/${PLANT_ID}?open=quick-log`);

    const dialog = await screen.findByTestId("scoped-quick-log");
    expect(dialog).toHaveAttribute("data-target-key", `plant:${PLANT_ID}`);
    await waitFor(() => expect(screen.getByTestId("current-search").textContent).toBe(""));
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("opens and consumes the comparison-guide phenotype prompt without selecting a plant", async () => {
    renderAt("/dashboard?open=quick-log&type=observation&prompt=oreoz-vs-gelonade&utm=guide");

    const dialog = await screen.findByTestId("scoped-quick-log");
    expect(dialog).toHaveAttribute("data-target-key", "");
    expect(dialog).toHaveAttribute("data-action", "note");
    expect(screen.getByTestId("scoped-quick-log-note")).toHaveTextContent(
      /phenotypic observation/i,
    );
    await waitFor(() =>
      expect(screen.getByTestId("current-search")).toHaveTextContent("?utm=guide"),
    );
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("opens Quick Log for an explicit watering intent and keeps that activity", async () => {
    renderAt("/dashboard?open=quick-log&type=watering");

    const dialog = await screen.findByTestId("scoped-quick-log");
    expect(dialog).toHaveAttribute("data-action", "water");
    await waitFor(() => expect(screen.getByTestId("current-search").textContent).toBe(""));
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
  });

  it("does not open Quick Log for an unrecognized query value", () => {
    renderAt("/dashboard?open=dashboard");
    expect(screen.queryByTestId("legacy-quick-log")).not.toBeInTheDocument();
    expect(screen.getByTestId("current-search")).toHaveTextContent("?open=dashboard");
  });

  it("closes event-driven scoped logging when the grower leaves or changes tents", async () => {
    renderAt(`/tents/${TENT_ID}`);
    dispatchRuntimeEvent(
      new CustomEvent(QUICK_LOG_V2_OPEN_EVENT, {
        detail: { targetKey: `plant:${PLANT_ID}`, action: "water" },
      }),
    );
    expect(screen.getByTestId("scoped-quick-log")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Leave tent" }));
    await waitFor(() => expect(screen.getByTestId("current-path")).toHaveTextContent("/settings"));
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Open second tent" }));
    await waitFor(() =>
      expect(screen.getByTestId("current-path")).toHaveTextContent(`/tents/${SECOND_TENT_ID}`),
    );
    expect(screen.queryByTestId("scoped-quick-log")).not.toBeInTheDocument();
  });
});
