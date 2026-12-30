/**
 * Mounted "Add note" path (VFA-20261230-N01/T01): the real Daily Check page and
 * the real inline activity section, with only data hooks and the RPC mocked.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useNavigate } from "@/lib/react-router-compat";
import { buildRecentTargetStorageKey } from "@/lib/quickLogRecentTargetSuggestion";
import {
  clearLocalStorageForTest,
  getLocalStorageItemForTest,
} from "./helpers/localStorageTestHelper";

const EVENT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_EVENT_ID = "22222222-2222-4222-8222-222222222222";
const SECTION = "daily-check-all-activities";
const NOTE_LINK = "/daily-check?plantId=plant-alpha&from=plants&method=note";

const { rpcMock, emptyQuery } = vi.hoisted(() => {
  // Any read chain (select/eq/order/limit) resolves to no rows.
  const chain: object = new Proxy(
    {},
    {
      get: (_target, key) =>
        key === "then"
          ? (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null })
          : () => chain,
    },
  );
  return { rpcMock: vi.fn(), emptyQuery: () => chain };
});

const plants = [
  {
    id: "plant-alpha",
    name: "Alpha",
    strain: null,
    grow_id: "grow-one",
    tent_id: "tent-alpha",
    stage: "veg",
    is_archived: false,
  },
  {
    id: "plant-beta",
    name: "Beta",
    strain: null,
    grow_id: "grow-one",
    tent_id: "tent-beta",
    stage: "veg",
    is_archived: false,
  },
  {
    id: "plant-gamma",
    name: "Gamma",
    strain: null,
    grow_id: "grow-one",
    tent_id: "tent-alpha",
    stage: "veg",
    is_archived: false,
  },
];
const tents = [
  { id: "tent-alpha", name: "Tent one", grow_id: "grow-one" },
  { id: "tent-beta", name: "Tent two", grow_id: "grow-one" },
];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: emptyQuery,
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
  },
}));
vi.mock("@/lib/quickLogSuccessTelemetry", () => ({ trackQuickLogSuccess: vi.fn() }));
vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "user-one" }, loading: false }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({
    grows: [{ id: "grow-one", name: "Grow one", stage: "veg" }],
    activeGrow: { id: "grow-one", name: "Grow one", stage: "veg" },
    activeGrowId: "grow-one",
    setActiveGrowId: vi.fn(),
    loading: false,
  }),
}));
vi.mock("@/hooks/use-plants", () => ({ usePlants: () => ({ data: plants, isLoading: false }) }));
vi.mock("@/hooks/use-tents", () => ({ useTents: () => ({ data: tents, isLoading: false }) }));
vi.mock("@/hooks/use-sensor-readings", () => ({ useSensorReadings: () => ({ data: [] }) }));
vi.mock("@/hooks/use-diary-entries", () => ({ useDiaryEntries: () => ({ data: [] }) }));
vi.mock("@/components/QuickLog", () => ({
  default: ({ open, prefill }: { open?: boolean; prefill?: { activityId?: string | null } }) => (
    <div
      data-testid="mock-quicklog"
      data-open={open ? "1" : "0"}
      data-activity={prefill?.activityId ?? ""}
    />
  ),
}));

import DailyCheck from "@/pages/DailyCheck";

let navigateInTest: ((path: string) => void) | null = null;

function NavigationCapture() {
  const navigate = useNavigate();
  useEffect(() => {
    navigateInTest = (path) => navigate(path);
    return () => {
      navigateInTest = null;
    };
  }, [navigate]);
  return null;
}

function renderRoute(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <NavigationCapture />
        <DailyCheck />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function dispatchSaved(detail: Record<string, unknown>) {
  act(() => {
    window.dispatchEvent(
      new CustomEvent("verdant:entry-created", {
        detail: { createdAt: new Date().toISOString(), ...detail },
      }),
    );
  });
}

async function timelineHref() {
  const link = await screen.findByTestId("daily-grow-check-post-submit-timeline");
  return link.getAttribute("href") ?? "";
}

const originalScrollIntoView = Element.prototype.scrollIntoView;
const scrollMock = vi.fn();

beforeEach(() => {
  window.sessionStorage.clear();
  clearLocalStorageForTest();
  rpcMock.mockReset();
  scrollMock.mockReset();
  Element.prototype.scrollIntoView = scrollMock;
});

afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

describe("Add note opens the note for that plant", () => {
  it("shows the Note editor with the plant's name, in view and focused, and saves nothing", async () => {
    renderRoute(NOTE_LINK);

    const form = await screen.findByTestId(`${SECTION}-form`);
    expect(form).toHaveAttribute("data-activity-id", "note");
    expect(screen.getByTestId(`${SECTION}-note-target`)).toHaveTextContent("for Alpha");
    await waitFor(() => expect(screen.getByTestId(`${SECTION}-note`)).toHaveFocus());
    expect(scrollMock.mock.contexts).toContain(form);

    // The Quick Log dialog still waits for its own button.
    expect(screen.getByTestId("mock-quicklog")).toHaveAttribute("data-open", "0");
    expect(screen.getByTestId("mock-quicklog")).toHaveAttribute("data-activity", "");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("moves to the next plant's empty note when the link's plant changes", async () => {
    renderRoute(NOTE_LINK);
    fireEvent.change(await screen.findByTestId(`${SECTION}-note`), {
      target: { value: "Alpha only" },
    });

    await act(async () => {
      navigateInTest?.("/daily-check?plantId=plant-beta&from=plants&method=note");
    });

    await waitFor(() =>
      expect(screen.getByTestId(`${SECTION}-note-target`)).toHaveTextContent("for Beta"),
    );
    expect(screen.getByTestId(`${SECTION}-note`)).toHaveValue("");
  });

  it.each([
    ["no method", "/daily-check?plantId=plant-alpha"],
    ["an unknown plant", "/daily-check?plantId=missing&method=note"],
  ])("keeps the chooser with %s", async (_label, path) => {
    renderRoute(path);
    expect(await screen.findByTestId(SECTION)).toBeInTheDocument();
    expect(screen.queryByTestId(`${SECTION}-form`)).not.toBeInTheDocument();
    expect(scrollMock).not.toHaveBeenCalled();
  });
});

async function saveNoteInline(note: string) {
  rpcMock.mockResolvedValue({ data: { ok: true, grow_event_id: EVENT_ID }, error: null });
  fireEvent.change(await screen.findByTestId(`${SECTION}-note`), { target: { value: note } });
  fireEvent.click(screen.getByTestId(`${SECTION}-save`));
  await waitFor(async () =>
    expect(await timelineHref()).toMatch(
      new RegExp(`plantId=plant-alpha.*#timeline-entry-${EVENT_ID}$`),
    ),
  );
}

describe("View on Timeline opens at the saved entry", () => {
  it("links to the note that was just saved, for the plant it was saved to", async () => {
    renderRoute(NOTE_LINK);
    await saveNoteInline("New growth looks fine");

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith(
      "quicklog_save_manual",
      expect.objectContaining({
        p_target_type: "plant",
        p_target_id: "plant-alpha",
        p_note: "New growth looks fine",
      }),
    );
  });

  // The global Quick Log can save to another plant while Daily Check still
  // shows this one, and its event does not say which.
  it("does not link to an entry whose plant is unknown, even after a known one", async () => {
    renderRoute(NOTE_LINK);
    await saveNoteInline("Saved to Alpha");

    dispatchSaved({ growEventId: OTHER_EVENT_ID });
    const href = await timelineHref();
    expect(href).toContain("plantId=plant-alpha");
    expect(href).not.toContain("#");
  });

  it("drops the entry when the page moves to another plant", async () => {
    renderRoute(NOTE_LINK);
    await saveNoteInline("Saved to Alpha");

    await act(async () => {
      navigateInTest?.("/daily-check?plantId=plant-beta&from=plants&method=note");
    });
    await waitFor(() =>
      expect(screen.getByTestId(`${SECTION}-note-target`)).toHaveTextContent("for Beta"),
    );
    const link = screen.queryByTestId("daily-grow-check-post-submit-timeline");
    expect(link?.getAttribute("href") ?? "").not.toContain("#");
  });

  // Same tent on purpose: only the plant tells the two apart.
  it("does not link to a save that finishes after moving to another plant in the tent", async () => {
    let finishSave: (value: unknown) => void = () => {};
    rpcMock.mockReturnValue(
      new Promise((resolve) => {
        finishSave = resolve;
      }),
    );
    renderRoute(NOTE_LINK);
    fireEvent.change(await screen.findByTestId(`${SECTION}-note`), {
      target: { value: "Saved to Alpha" },
    });
    fireEvent.click(screen.getByTestId(`${SECTION}-save`));
    await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(1));

    await act(async () => {
      navigateInTest?.("/daily-check?plantId=plant-gamma&from=plants&method=note");
    });
    await act(async () => {
      finishSave({ data: { ok: true, grow_event_id: EVENT_ID }, error: null });
    });

    // The confirmed save has reached the page, and it named Alpha.
    await waitFor(() =>
      expect(getLocalStorageItemForTest(buildRecentTargetStorageKey("user-one") ?? "")).toContain(
        '"plantId":"plant-alpha"',
      ),
    );
    await act(async () => {}); // let that save's last state update render
    const href = await timelineHref();
    expect(href).toContain("plantId=plant-gamma");
    expect(href).not.toContain("#");
  });

  it("drops the earlier entry when a sensor reading is saved after it", async () => {
    renderRoute(NOTE_LINK);
    await saveNoteInline("Saved to Alpha");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("verdant:sensor-reading-created", {
          detail: { createdAt: new Date().toISOString() },
        }),
      );
    });
    expect(await timelineHref()).not.toContain("#");
  });
});
