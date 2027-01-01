/**
 * Action Queue decision pop-ups on both pages that open them.
 *
 * Real pages, mocked Supabase. Covers what the grower sees before confirming,
 * and when the pop-up may close: only after the server confirms, never on a
 * failed save.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "@/lib/react-router-compat";
import ActionDetail from "@/pages/ActionDetail";
import ActionQueue from "@/pages/ActionQueue";

const GROW_ID = "11111111-1111-4111-8111-111111111111";
const TENT_ID = "22222222-2222-4222-8222-222222222222";
const PLANT_ID = "33333333-3333-4333-8333-333333333333";
const ACTION_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_ACTION_ID = "55555555-5555-4555-8555-555555555555";
const EVENT_ID = "66666666-6666-4666-8666-666666666666";

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Array<Record<string, unknown>>>,
  rpc: vi.fn(),
  insert: vi.fn(),
}));
const toast = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  message: vi.fn(),
  dismiss: vi.fn(),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (fn: string, args: unknown) => db.rpc(fn, args),
    from: (table: string) => {
      let rows = db.tables[table] ?? [];
      const chain: Record<string, unknown> = {
        select: () => chain,
        order: () => chain,
        limit: () => chain,
        in: () => chain,
        contains: () => chain,
        eq: (column: string, value: unknown) => {
          if (column === "id") rows = rows.filter((row) => row.id === value);
          return chain;
        },
        maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
        insert: (payload: unknown) => {
          db.insert(table, payload);
          return Promise.resolve({ data: null, error: null });
        },
        then: (resolve: (value: unknown) => unknown) =>
          resolve({ data: rows, count: rows.length, error: null }),
      };
      return chain;
    },
  },
}));

vi.mock("@/store/auth", () => {
  const auth = { user: { id: "77777777-7777-4777-8777-777777777777" } };
  return { useAuth: () => auth };
});
vi.mock("@/store/grows", () => {
  const grow = { id: "11111111-1111-4111-8111-111111111111", name: "Winter run" };
  const grows = { grows: [grow], activeGrowId: grow.id, activeGrow: grow };
  return { useGrows: () => grows };
});
vi.mock("@/hooks/useScopedGrow", () => ({
  useScopedGrow: () => ({
    urlGrowId: null,
    scopedGrowName: null,
    backHref: "/actions",
    isValidScopedGrow: true,
  }),
}));

type Kind = "approve" | "reject" | "simulate" | "complete" | "cancel";

const FINAL = "This is final. It can't be reopened.";
const KINDS: Record<
  Kind,
  {
    status: string;
    newStatus: string;
    opener: string;
    title: string;
    effect: string;
    after: string;
    dismiss: string;
    confirm: string;
  }
> = {
  approve: {
    status: "pending_approval",
    newStatus: "approved",
    opener: "Approve action: Raise Light",
    title: "Approve Action",
    effect:
      "Approving this records your decision. Verdant will not send equipment commands automatically. You do the work yourself, then mark it complete.",
    after: "You can't move it back to review. You can still cancel it later.",
    dismiss: "Cancel",
    confirm: "Approve",
  },
  reject: {
    status: "pending_approval",
    newStatus: "rejected",
    opener: "Reject action: Raise Light",
    title: "Reject Action",
    effect: "This turns the suggestion down. No equipment command is sent.",
    after: FINAL,
    dismiss: "Cancel",
    confirm: "Reject",
  },
  simulate: {
    status: "pending_approval",
    newStatus: "simulated",
    opener: "Simulate action: Raise Light",
    title: "Simulate Action",
    effect:
      "This marks the action as simulated. Nothing in your grow changes, and no equipment command is sent.",
    after: "You can still approve, complete or cancel it later.",
    dismiss: "Cancel",
    confirm: "Simulate",
  },
  complete: {
    status: "approved",
    newStatus: "completed",
    opener: "Mark action complete: Raise Light",
    title: "Mark Action Complete",
    effect:
      "This records that you did the work yourself, outside Verdant. No equipment command is sent.",
    after: FINAL,
    dismiss: "Cancel",
    confirm: "Mark Complete",
  },
  cancel: {
    status: "pending_approval",
    newStatus: "cancelled",
    opener: "Cancel action: Raise Light",
    title: "Cancel Action",
    effect: "This records that you decided not to go ahead. No equipment command is sent.",
    after: FINAL,
    dismiss: "Keep action",
    confirm: "Cancel Action",
  },
};
const KIND_NAMES = Object.keys(KINDS) as Kind[];

function actionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ACTION_ID,
    grow_id: GROW_ID,
    tent_id: TENT_ID,
    plant_id: PLANT_ID,
    source: "ai_doctor",
    action_type: "raise_light",
    target_metric: "Light height",
    target_device: "relay_2",
    suggested_change: "Raise the light 2 inches",
    reason: "Leaf edges are curling near the light",
    risk_level: "medium",
    status: "pending_approval",
    approved_at: null,
    rejected_at: null,
    completed_at: null,
    created_at: "2026-12-30T10:00:00Z",
    updated_at: "2026-12-30T10:00:00Z",
    originating_timeline_events: [],
    ...overrides,
  };
}

const OTHER_ROW = actionRow({
  id: OTHER_ACTION_ID,
  tent_id: null,
  plant_id: null,
  action_type: "lower_humidity",
  suggested_change: "Lower the humidity",
  reason: "Humidity is high",
  risk_level: "high",
  created_at: "2026-12-31T10:00:00Z",
});

function saved(kind: Kind) {
  return {
    data: {
      ok: true,
      action_queue_id: ACTION_ID,
      previous_status: KINDS[kind].status,
      new_status: KINDS[kind].newStatus,
      event_id: EVENT_ID,
      transitioned_at: "2026-12-31T12:00:00Z",
      reused: false,
    },
    error: null,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const PAGES = {
  list: (
    <MemoryRouter initialEntries={["/actions?status=all"]}>
      <Routes>
        <Route path="/actions" element={<ActionQueue />} />
      </Routes>
    </MemoryRouter>
  ),
  detail: (
    <MemoryRouter initialEntries={[`/actions/${ACTION_ID}`]}>
      <Routes>
        <Route path="/actions/:actionId" element={<ActionDetail />} />
      </Routes>
    </MemoryRouter>
  ),
};

async function openPopup(page: keyof typeof PAGES, kind: Kind, overrides = {}) {
  db.tables.action_queue = [OTHER_ROW, actionRow({ status: KINDS[kind].status, ...overrides })];
  render(PAGES[page]);
  const opener = await screen.findByRole("button", { name: KINDS[kind].opener });
  opener.focus();
  fireEvent.click(opener);
  const popup = await screen.findByRole("dialog", { name: KINDS[kind].title });
  return { opener, popup };
}

function typeNote(popup: HTMLElement, note: string) {
  fireEvent.change(within(popup).getByRole("textbox"), { target: { value: note } });
}

beforeEach(() => {
  vi.clearAllMocks();
  db.tables = {
    tents: [{ id: TENT_ID, name: "Flower 5x5", grow_id: GROW_ID, is_archived: false }],
    plants: [{ id: PLANT_ID, name: "Blue Dream 2", is_archived: false }],
  };
  Element.prototype.scrollIntoView = vi.fn();
});

describe.each(Object.keys(PAGES) as Array<keyof typeof PAGES>)(
  "Action Queue decision pop-up, %s page",
  (page) => {
    it.each(KIND_NAMES)("shows what the grower is deciding for %s", async (kind) => {
      const expected = KINDS[kind];
      const { popup } = await openPopup(page, kind);
      const scope = within(popup);

      await waitFor(() =>
        expect(popup).toHaveTextContent(
          "Plant: Blue Dream 2 · Tent: Flower 5x5 · Grow: Winter run",
        ),
      );
      expect(scope.getByTestId("action-decision-action")).toHaveTextContent(
        "Raise the light 2 inches",
      );
      expect(scope.getByTestId("action-decision-target")).toHaveTextContent("Light height");
      expect(scope.getByTestId("action-decision-risk")).toHaveTextContent("Medium risk");
      expect(scope.getByTestId("action-decision-reason")).toHaveTextContent(
        "Leaf edges are curling near the light",
      );
      expect(scope.getByTestId("action-decision-source")).toHaveTextContent("AI Doctor");
      expect(popup).toHaveAccessibleDescription(`${expected.effect} ${expected.after}`);
      expect(scope.getByRole("button", { name: expected.dismiss })).toBeEnabled();
      expect(scope.getByRole("button", { name: expected.confirm })).toBeEnabled();
      expect(popup).not.toHaveTextContent(/relay_2|controlled execution|Lower the humidity/);
      expect(popup.textContent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/i);
    });

    it("uses plain words for a bare record", async () => {
      const { popup } = await openPopup(page, "approve", {
        tent_id: null,
        plant_id: null,
        source: null,
        target_metric: null,
        target_device: null,
        suggested_change: "",
        reason: "",
        risk_level: null,
      });
      expect(popup).toHaveTextContent("No change was written for this action");
      expect(popup).toHaveTextContent("No plant or tent recorded");
      expect(popup).toHaveTextContent("Unknown risk");
      expect(popup).toHaveTextContent("No reason recorded");
      expect(popup).not.toHaveTextContent("Low risk");
    });

    it("sends one request on a double tap and closes only after the server confirms", async () => {
      const answer = deferred<unknown>();
      db.rpc.mockReturnValue(answer.promise);
      const { popup } = await openPopup(page, "approve");
      typeNote(popup, "  Light meter agrees  ");
      const confirm = within(popup).getByRole("button", { name: "Approve" });
      act(() => {
        confirm.click();
        confirm.click();
      });

      expect(db.rpc).toHaveBeenCalledTimes(1);
      expect(db.rpc).toHaveBeenCalledWith("action_queue_transition", {
        p_action_queue_id: ACTION_ID,
        p_transition: "approve",
        p_expected_status: "pending_approval",
        p_note: "Light meter agrees",
      });
      expect(screen.getByRole("dialog", { name: "Approve Action" })).toBeInTheDocument();
      expect(within(popup).getByRole("button", { name: "Saving…" })).toBeDisabled();

      await act(async () => answer.resolve(saved("approve")));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(toast.error).not.toHaveBeenCalled();
      expect(db.rpc).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["returns an error", () => Promise.resolve({ data: null, error: { message: "timeout" } })],
      ["throws", () => Promise.reject(new TypeError("Failed to fetch"))],
      ["returns something unreadable", () => Promise.resolve({ data: { ok: true }, error: null })],
    ])(
      "keeps the pop-up and the note when the save %s, then lets it retry",
      async (_name, fail) => {
        db.rpc.mockImplementationOnce(fail).mockResolvedValueOnce(saved("reject"));
        const { popup } = await openPopup(page, "reject");
        typeNote(popup, "Already raised it");
        fireEvent.click(within(popup).getByRole("button", { name: "Reject" }));

        expect(await within(popup).findByRole("alert")).toHaveTextContent(
          "We couldn't confirm that this saved. Your note is still here. Try again. It won't be recorded twice.",
        );
        expect(within(popup).getByRole("textbox")).toHaveValue("Already raised it");
        expect(popup).not.toHaveTextContent(/timeout|Failed to fetch/);
        expect(toast.error).not.toHaveBeenCalled();

        fireEvent.click(within(popup).getByRole("button", { name: "Reject" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(db.rpc).toHaveBeenCalledTimes(2);
        expect(db.rpc.mock.calls[1]).toEqual(db.rpc.mock.calls[0]);
      },
    );

    it("keeps the note and blocks the button when updates are unavailable", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      db.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "missing" } });
      const { popup } = await openPopup(page, "approve");
      typeNote(popup, "Keep me");
      fireEvent.click(within(popup).getByRole("button", { name: "Approve" }));

      expect(await within(popup).findByRole("alert")).toHaveTextContent(
        "That decision was not saved.",
      );
      expect(within(popup).getByRole("textbox")).toHaveValue("Keep me");
      expect(within(popup).getByRole("button", { name: "Approve" })).toBeDisabled();
    });

    it("closes and explains when the action changed elsewhere", async () => {
      const answer = deferred<unknown>();
      db.rpc.mockReturnValue(answer.promise);
      const { popup } = await openPopup(page, "approve");
      fireEvent.click(within(popup).getByRole("button", { name: "Approve" }));
      expect(screen.getByRole("dialog", { name: "Approve Action" })).toBeInTheDocument();

      await act(async () =>
        answer.resolve({ data: { ok: false, reason: "status_conflict" }, error: null }),
      );
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "This action changed elsewhere. The latest status has been reloaded.",
        ),
      );
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("sends nothing on Keep action or Escape, and returns focus to the opener", async () => {
      const { opener, popup } = await openPopup(page, "cancel");
      fireEvent.click(within(popup).getByRole("button", { name: "Keep action" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(opener).toHaveFocus());

      fireEvent.click(opener);
      const again = await screen.findByRole("dialog", { name: "Cancel Action" });
      fireEvent.keyDown(again, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(opener).toHaveFocus());
      expect(db.rpc).not.toHaveBeenCalled();
      expect(db.insert).not.toHaveBeenCalled();
    });

    it("puts first focus on the title, not the note", async () => {
      const { popup } = await openPopup(page, "approve");
      await waitFor(() =>
        expect(within(popup).getByRole("heading", { name: "Approve Action" })).toHaveFocus(),
      );
    });

    it("still reports a failed save after the pop-up was closed", async () => {
      const answer = deferred<unknown>();
      db.rpc.mockReturnValue(answer.promise);
      const { popup } = await openPopup(page, "approve");
      fireEvent.click(within(popup).getByRole("button", { name: "Approve" }));
      fireEvent.click(within(popup).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

      await act(async () => answer.resolve({ data: null, error: { message: "timeout" } }));
      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "Action status couldn't be saved. Nothing was changed. Try again.",
        ),
      );
    });
  },
);

describe("Action Queue decision pop-up, late answers", () => {
  it.each([
    ["saved", () => saved("approve")],
    ["failed", () => ({ data: null, error: { message: "timeout" } })],
  ])("a late %s answer leaves a newer pop-up and its note alone", async (_name, late) => {
    const answer = deferred<unknown>();
    db.rpc.mockReturnValue(answer.promise);
    const { popup } = await openPopup("list", "approve");
    fireEvent.click(within(popup).getByRole("button", { name: "Approve" }));
    fireEvent.click(within(popup).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Reject action: Lower Humidity" }));
    const newer = await screen.findByRole("dialog", { name: "Reject Action" });
    expect(newer).toHaveTextContent("Lower the humidity");
    typeNote(newer, "For the second action");

    await act(async () => answer.resolve(late()));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("dialog", { name: "Reject Action" })).toBeInTheDocument();
    expect(within(newer).getByRole("textbox")).toHaveValue("For the second action");
    expect(within(newer).queryByRole("alert")).toBeNull();
    expect(within(newer).getByRole("button", { name: "Reject" })).toBeEnabled();
  });
});
