/**
 * Quick Log: Save stays in reach on a phone.
 *
 * Dec 12 friction pass item 1 and zero-defect board D17: on a phone the
 * sheet's Save sat one to two screens below the photo, video and sensor
 * sections, so every log needed a scroll before it could be saved.
 *
 * Contract pinned here:
 *  - the save area (helper, Cancel, target, Save) sits in one footer that
 *    sticks to the bottom of the sheet's own scroll region;
 *  - the footer stops above an unanswered consent banner (it reads the
 *    banner's published height) and is opaque, so fields scrolling under it
 *    never show through;
 *  - the fields themselves are not pinned, only the save area;
 *  - a save error with its Retry, and the saved card, appear in the footer,
 *    so feedback shows where the grower just tapped;
 *  - the consent-banner strip still ends the sheet after Save;
 *  - Save is still a focusable button and still sends exactly one
 *    quicklog_save_manual call.
 *
 * jsdom has no layout, so the browser-side sticky position is pinned through
 * the classes the footer renders; the 390 px phone check is a browser step.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpcMock = vi.fn();
const fromMock = vi.fn();
const selectMock = vi.fn();
const eqMock = vi.fn();
const readbackMock = vi.fn();
const NOTE = "Top leaves praying at lights-on.";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpcMock(...a),
    storage: { from: () => ({ upload: vi.fn(), remove: vi.fn() }) },
    from: (...a: unknown[]) => fromMock(...a),
  },
}));
vi.mock("@/hooks/use-plants", () => ({
  usePlants: () => ({
    data: [{ id: "plant-1", name: "Plant 1", tent_id: "tent-1", grow_id: "grow-1" }],
  }),
}));
vi.mock("@/hooks/use-tents", () => ({
  useTents: () => ({
    data: [{ id: "tent-1", name: "Tent 1", grow_id: "grow-1" }],
  }),
}));
vi.mock("@/store/grows", () => ({
  useGrows: () => ({ grows: [{ id: "grow-1", name: "Grow 1" }] }),
}));
vi.mock("@/hooks/useRecentFeedingsForDefaults", () => ({
  useRecentFeedingsForDefaults: () => ({ data: [] }),
}));
vi.mock("@/hooks/useRecentWateringsForVolumeDefaults", () => ({
  useRecentWateringsForVolumeDefaults: () => ({ data: [] }),
}));
vi.mock("@/store/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

import QuickLogV2Sheet from "@/components/QuickLogV2Sheet";
import { ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY } from "@/lib/analyticsConsentBannerLayout";
import {
  QUICK_LOG_V2_SAVE_FOOTER_CLASS,
  QUICK_LOG_V2_SAVE_FOOTER_TEST_ID,
  QUICK_LOG_V2_SHEET_CONTENT_CLASS,
} from "@/lib/quickLogV2SaveFooterLayout";

function renderSheet() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <QuickLogV2Sheet open={true} onOpenChange={vi.fn()} defaultTargetKey="plant:plant-1" />
    </QueryClientProvider>,
  );
}

function prepareNoteSave() {
  fireEvent.click(screen.getByRole("button", { name: "Note" }));
  fireEvent.change(screen.getByLabelText("Note (optional)"), { target: { value: NOTE } });
}

const footer = () => screen.getByTestId(QUICK_LOG_V2_SAVE_FOOTER_TEST_ID);
const saveCalls = () => rpcMock.mock.calls.filter(([name]) => name === "quicklog_save_manual");

beforeEach(() => {
  window.sessionStorage.clear();
  rpcMock.mockReset();
  fromMock.mockReset();
  selectMock.mockReset();
  eqMock.mockReset();
  readbackMock.mockReset();
  fromMock.mockReturnValue({ insert: vi.fn(), select: selectMock });
  selectMock.mockReturnValue({ eq: eqMock });
  eqMock.mockReturnValue({ maybeSingle: readbackMock });
  readbackMock.mockResolvedValue({ data: null, error: null });
});

describe("Quick Log save footer layout rules", () => {
  it("sticks to the bottom, above the consent banner's published height", () => {
    const classes = QUICK_LOG_V2_SAVE_FOOTER_CLASS.split(" ");
    expect(classes).toContain("sticky");
    expect(classes).toContain(`bottom-[var(${ANALYTICS_CONSENT_BANNER_OFFSET_PROPERTY},0px)]`);
    // Opaque and full width, so scrolling fields never show through beside Save.
    expect(classes).toContain("bg-background");
    expect(classes).toContain("-mx-6");
    expect(classes).toContain("px-6");
    // The bottom padding the scroller gave up lives on the footer.
    expect(classes).toContain("pb-6");
  });

  it("keeps the sheet's height cap and scroll, and drops only its bottom padding", () => {
    const classes = QUICK_LOG_V2_SHEET_CONTENT_CLASS.split(" ");
    expect(classes).toEqual(
      expect.arrayContaining(["max-h-[92vh]", "overflow-y-auto", "pb-0", "text-base"]),
    );
    expect(classes).toHaveLength(4);
  });
});

describe("Quick Log sheet with a pinned save area (D17)", () => {
  it("puts helper, Cancel, target and Save in the footer inside the sheet's scroller", async () => {
    renderSheet();
    const save = await screen.findByTestId("qlv2-save");

    expect(footer()).toHaveClass(...QUICK_LOG_V2_SAVE_FOOTER_CLASS.split(" "));
    expect(footer()).toContainElement(save);
    expect(footer()).toContainElement(screen.getByTestId("qlv2-save-helper"));
    expect(footer()).toContainElement(screen.getByTestId("qlv2-save-target"));
    expect(footer()).toContainElement(screen.getByRole("button", { name: "Cancel" }));

    const scroller = screen.getByRole("dialog");
    expect(scroller).toHaveClass(...QUICK_LOG_V2_SHEET_CONTENT_CLASS.split(" "));
    expect(scroller).toContainElement(footer());
  });

  it("pins only the save area, not the fields", async () => {
    renderSheet();
    await screen.findByTestId("qlv2-save");
    prepareNoteSave();

    expect(footer()).not.toContainElement(screen.getByLabelText("Note (optional)"));
    expect(footer()).not.toContainElement(screen.getByRole("button", { name: "Note" }));
  });

  it("still ends the sheet with the consent-banner strip after the footer", async () => {
    renderSheet();
    await screen.findByTestId("qlv2-save");

    const spacer = screen.getByTestId("qlv2-consent-banner-spacer");
    expect(footer()).not.toContainElement(spacer);
    expect(
      footer().compareDocumentPosition(spacer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps Save a focusable, enabled button once there is something to save", async () => {
    renderSheet();
    await screen.findByTestId("qlv2-save");
    prepareNoteSave();

    const save = screen.getByTestId("qlv2-save");
    expect(save.tagName).toBe("BUTTON");
    expect(save).toBeEnabled();
    expect(save.closest("[aria-hidden='true'],[inert]")).toBeNull();
    save.focus();
    expect(save).toHaveFocus();
  });

  it("shows a failed save's error and Retry in the footer, after one save call", async () => {
    rpcMock.mockResolvedValue({ data: { ok: false, reason: "save_failed" }, error: null });
    renderSheet();
    await screen.findByTestId("qlv2-save");
    prepareNoteSave();
    fireEvent.click(screen.getByTestId("qlv2-save"));

    await waitFor(() => expect(screen.getByTestId("qlv2-error")).toBeInTheDocument());
    expect(footer()).toContainElement(screen.getByTestId("qlv2-error"));
    expect(footer()).toContainElement(screen.getByTestId("qlv2-save-retry"));
    expect(saveCalls()).toHaveLength(1);
  });

  it("shows the saved card in the footer after a confirmed save", async () => {
    const eventId = "77777777-7777-4777-8777-0000000000d1";
    readbackMock.mockResolvedValueOnce({
      data: {
        id: eventId,
        note: NOTE,
        grow_id: "grow-1",
        plant_id: "plant-1",
        tent_id: "tent-1",
        event_type: "observation",
        source: "manual",
        is_deleted: false,
      },
      error: null,
    });
    rpcMock.mockResolvedValue({
      data: { ok: true, grow_event_id: eventId, environment_event_id: null },
      error: null,
    });
    renderSheet();
    await screen.findByTestId("qlv2-save");
    prepareNoteSave();
    fireEvent.click(screen.getByTestId("qlv2-save"));

    await waitFor(() => expect(screen.getByTestId("qlv2-post-save")).toBeInTheDocument());
    expect(footer()).toContainElement(screen.getByTestId("qlv2-post-save"));
    expect(footer()).toContainElement(screen.getByTestId("quick-log-post-save-another"));
    expect(saveCalls()).toHaveLength(1);
  });
});
