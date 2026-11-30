/**
 * AI Doctor live review — the page names where a review stopped when it got no
 * usable server answer, instead of one generic failure line.
 *
 * Regression: on 2026-11-29 a signed-in grower pressed AI Doctor and the page
 * sent no request, yet showed only the generic copy, because the hook dropped
 * the typed envelope/identity reason and every invoke error. These tests fail
 * without the stop plumbing in useAiDoctorLiveReview and the page.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render as rtlRender,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "@/lib/react-router-compat";
import type { ReactElement } from "react";
import type { TimelineMemoryItem } from "@/lib/timelineFilterRules";
import type { ManualSnapshotTimelineCard } from "@/lib/manualSensorSnapshotViewModel";
import type { AiDoctorReviewRequestPacket } from "@/lib/aiDoctorReviewRequestPacket";
import type { AiDoctorReviewEvidenceAcceptance } from "@/lib/aiDoctorReviewEvidenceReceiptRules";

const trackFunnelEvent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/funnelAnalytics", () => ({ trackFunnelEvent }));

vi.mock("@/hooks/useMyEntitlements", () => ({
  useMyEntitlements: () => ({
    loading: false,
    entitlement: {
      displayPlanId: "free",
      effectivePlanId: "free",
      status: "active",
      isActive: true,
      capabilities: {},
      degraded: false,
      degradedReason: "null_row_free",
      isStaff: false,
      source: "free",
    },
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ data: [], error: null }) }) }),
    functions: { invoke: vi.fn() },
  },
}));

const itemsRef: { current: TimelineMemoryItem[] } = { current: [] };
vi.mock("@/hooks/useTimelineMemory", () => ({
  useTimelineMemory: () => ({ items: itemsRef.current, isLoading: false }),
  TIMELINE_MEMORY_DEFAULT_LIMIT: 100,
}));

import { useAiDoctorLiveReview } from "@/hooks/useAiDoctorLiveReview";
import PlantDetailAiDoctorLiveReview, {
  AI_DOCTOR_LIVE_REVIEW_FAILURE_COPY,
} from "@/components/PlantDetailAiDoctorLiveReview";
import {
  AI_DOCTOR_LIVE_REVIEW_STOP_COPY,
  aiDoctorLiveReviewStopSentNothing,
  classifyAiDoctorLiveReviewInvokeError,
  classifyAiDoctorLiveReviewThrown,
  formatAiDoctorLiveReviewStopReference,
} from "@/lib/aiDoctorLiveReviewStopRules";

/** Shape supabase-js gives a rejected fetch: named error, original error in context. */
function functionsFetchError(cause: Error) {
  return Object.assign(new Error("Failed to send a request to the Edge Function"), {
    name: "FunctionsFetchError",
    context: cause,
  });
}

function functionsHttpError(status: number) {
  return Object.assign(new Error("Edge Function returned a non-2xx status code"), {
    name: "FunctionsHttpError",
    context: { status },
  });
}

const packet: AiDoctorReviewRequestPacket = {
  schemaVersion: 1,
  plant: { strain: "x", stage: "veg", medium: "soil", potSize: "5L" },
  readiness: { state: "strong", evidence: [], missing: [] },
  recentEvents: [],
  recentSensorSnapshot: null,
};
const REQUEST_ID = "33333333-3333-4333-8333-333333333333";

describe("aiDoctorLiveReviewStopRules", () => {
  it("names a rejected fetch as no server answer, with the cause class only", () => {
    const stop = classifyAiDoctorLiveReviewInvokeError(
      functionsFetchError(new TypeError("Failed to fetch https://example.invalid/secret")),
    );
    expect(stop).toEqual({ stage: "no_server_answer", detail: "TypeError" });
    expect(formatAiDoctorLiveReviewStopReference(stop!)).toBe("no_server_answer:TypeError");
  });

  it("keeps only the status number from a server error", () => {
    expect(classifyAiDoctorLiveReviewInvokeError(functionsHttpError(503))).toEqual({
      stage: "server_error_status",
      detail: "status_503",
    });
    expect(
      classifyAiDoctorLiveReviewInvokeError({ name: "FunctionsRelayError", context: {} }),
    ).toEqual({ stage: "server_error_status", detail: "FunctionsRelayError" });
  });

  it("returns null for errors it cannot name, so the generic copy stays", () => {
    expect(classifyAiDoctorLiveReviewInvokeError({ message: "boom" })).toBeNull();
    expect(classifyAiDoctorLiveReviewInvokeError(null)).toBeNull();
    expect(classifyAiDoctorLiveReviewInvokeError("FunctionsFetchError")).toBeNull();
  });

  it("drops names that are not plain identifiers", () => {
    expect(classifyAiDoctorLiveReviewThrown({ name: "x y <script>" })).toEqual({
      stage: "browser_exception",
      detail: null,
    });
    expect(formatAiDoctorLiveReviewStopReference({ stage: "browser_exception", detail: null })).toBe(
      "browser_exception",
    );
  });

  it("claims nothing was sent only for the pre-send stages", () => {
    expect(aiDoctorLiveReviewStopSentNothing({ stage: "request_envelope", detail: null })).toBe(
      true,
    );
    expect(aiDoctorLiveReviewStopSentNothing({ stage: "request_identity", detail: null })).toBe(
      true,
    );
    expect(aiDoctorLiveReviewStopSentNothing({ stage: "no_server_answer", detail: null })).toBe(
      false,
    );
    expect(AI_DOCTOR_LIVE_REVIEW_STOP_COPY.no_server_answer).not.toMatch(/no AI credit/i);
    expect(AI_DOCTOR_LIVE_REVIEW_STOP_COPY.request_envelope).toMatch(/no AI credit was used/);
  });
});

describe("useAiDoctorLiveReview — stop reason", () => {
  it("keeps the envelope reason and never calls the server", async () => {
    const invoke = vi.fn();
    const { result } = renderHook(() =>
      useAiDoctorLiveReview({
        enabled: true,
        packet,
        invoke,
        createRequestIdempotencyKey: () => REQUEST_ID,
        evidenceAcceptance: {
          reviewMode: "standard",
          importedHistory: { state: "included", scope: "not_scoped" },
          rootZoneHistory: { state: "not_scoped", scope: "not_scoped" },
        } as AiDoctorReviewEvidenceAcceptance,
      }),
    );
    act(() => result.current.start());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(invoke).not.toHaveBeenCalled();
    expect(result.current.reason).toBe("invalid");
    expect(result.current.stop).toEqual({
      stage: "request_envelope",
      detail: "invalid_evidence_acceptance",
    });
  });

  it("keeps the request identity reason when the key is not a UUID", async () => {
    const invoke = vi.fn();
    const { result } = renderHook(() =>
      useAiDoctorLiveReview({
        enabled: true,
        packet,
        invoke,
        createRequestIdempotencyKey: () => "not-a-uuid",
      }),
    );
    act(() => result.current.start());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(invoke).not.toHaveBeenCalled();
    expect(result.current.stop).toEqual({
      stage: "request_identity",
      detail: "invalid_idempotency_key",
    });
  });

  it("names a rejected fetch and keeps reason http for retry", async () => {
    const invoke = vi.fn().mockResolvedValue({
      data: null,
      error: functionsFetchError(new TypeError("Failed to fetch")),
    });
    const { result } = renderHook(() =>
      useAiDoctorLiveReview({
        enabled: true,
        packet,
        invoke,
        createRequestIdempotencyKey: () => REQUEST_ID,
      }),
    );
    act(() => result.current.start());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.reason).toBe("http");
    expect(result.current.stop).toEqual({ stage: "no_server_answer", detail: "TypeError" });
  });

  it("names a thrown invoke", async () => {
    const invoke = vi.fn().mockRejectedValue(new RangeError("x"));
    const { result } = renderHook(() => useAiDoctorLiveReview({ enabled: true, packet, invoke }));
    act(() => result.current.start());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.reason).toBe("http");
    expect(result.current.stop).toEqual({ stage: "browser_exception", detail: "RangeError" });
  });

  it("clears the stop when a retry starts", async () => {
    const invoke = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: functionsHttpError(500) })
      .mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useAiDoctorLiveReview({ enabled: true, packet, invoke }));
    act(() => result.current.start());
    await waitFor(() => expect(result.current.stop?.stage).toBe("server_error_status"));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe("loading"));
    expect(result.current.stop).toBeUndefined();
  });
});

const strongPlant = {
  id: "p1",
  name: "Alpha",
  strain: "Northern Lights Auto",
  stage: "flower",
  medium: "coco",
  photo: "https://x/y.jpg",
};

function strongTimeline(): TimelineMemoryItem[] {
  const now = Date.now();
  const recent = (offsetMs: number) => new Date(now - offsetMs).toISOString();
  return [
    {
      kind: "manual_sensor_snapshot",
      key: "snap-1",
      occurredAt: recent(2 * 3600_000),
      card: {
        id: "snap-1",
        title: "Manual sensor snapshot",
        capturedAt: recent(2 * 3600_000),
        sourceLabel: "Manual",
        source: "manual",
        tentId: "t-1",
        plantId: "p-1",
        isTentLevel: false,
        notes: null,
        readings: [],
        severity: "ok",
        warnings: [],
      } as unknown as ManualSnapshotTimelineCard,
    },
    {
      kind: "diary",
      key: "d-1",
      occurredAt: recent(3 * 3600_000),
      eventType: "watering",
      hasPhoto: false,
      note: "Watered today",
    },
    {
      kind: "diary",
      key: "d-2",
      occurredAt: recent(6 * 3600_000),
      eventType: "feeding",
      hasPhoto: true,
      note: "Light feed",
    },
  ];
}

function render(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return rtlRender(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("PlantDetailAiDoctorLiveReview — stop reason on the page", () => {
  beforeEach(() => {
    cleanup();
    itemsRef.current = strongTimeline();
    trackFunnelEvent.mockClear();
  });

  it("tells the grower no server answer came back, with a reference", async () => {
    const invoke = vi.fn().mockResolvedValue({
      data: null,
      error: functionsFetchError(new TypeError("Failed to fetch")),
    });
    render(<PlantDetailAiDoctorLiveReview plantId="p1" plant={strongPlant} invoke={invoke} />);
    fireEvent.click(await screen.findByTestId("plant-ai-doctor-live-review-start"));
    const failure = await screen.findByTestId("plant-ai-doctor-live-review-failure");
    expect(failure.textContent).toBe(AI_DOCTOR_LIVE_REVIEW_STOP_COPY.no_server_answer);
    expect(failure).toHaveAttribute("data-stop-stage", "no_server_answer");
    expect(screen.getByTestId("plant-ai-doctor-live-review-stop-reference").textContent).toBe(
      "Reference for support: no_server_answer:TypeError",
    );
    expect(screen.getByTestId("plant-ai-doctor-live-review-retry")).toBeTruthy();
  });

  it("keeps the generic copy and no reference for an error it cannot name", async () => {
    const invoke = vi.fn().mockResolvedValue({ data: null, error: { message: "boom" } });
    render(<PlantDetailAiDoctorLiveReview plantId="p1" plant={strongPlant} invoke={invoke} />);
    fireEvent.click(await screen.findByTestId("plant-ai-doctor-live-review-start"));
    const failure = await screen.findByTestId("plant-ai-doctor-live-review-failure");
    expect(failure.textContent).toBe(AI_DOCTOR_LIVE_REVIEW_FAILURE_COPY);
    expect(failure).not.toHaveAttribute("data-stop-stage");
    expect(screen.queryByTestId("plant-ai-doctor-live-review-stop-reference")).toBeNull();
  });
});
