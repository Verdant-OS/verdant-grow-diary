import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  diaryResult: {
    data: [] as unknown[],
    error: null as { code?: string; message?: string } | null,
    count: 0 as number | null,
  },
  revisionResult: {
    data: [] as unknown[] | null,
    error: null as { code?: string } | null,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: supabaseMock.from,
    rpc: supabaseMock.rpc,
  },
}));

import { useQuickLogRevisionBadges } from "@/hooks/useQuickLogRevisionBadges";
import { useRetractedQuickLogEntries } from "@/hooks/useRetractedQuickLogEntries";
import {
  adaptQuickLogRevisionDatabaseRow,
  correctQuickLogEntry,
  decodeQuickLogRevisionDatabaseRows,
  retractQuickLogEntry,
} from "@/lib/quickLogRevisionService";

// The revision RPCs return Postgres UUIDs. Keep receipt fixtures valid apart from the field a
// test is about, so a stricter receipt parser cannot reject them for an unrelated reason.
const RECEIPT_REVISION_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const RECEIPT_DIARY_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function makeRevisionRow(overrides: Record<string, unknown> = {}) {
  return {
    actor_id: "actor-1",
    created_at: "2026-08-15T12:00:00.000Z",
    diary_entry_id: "diary-1",
    grow_event_id: null,
    id: "revision-1",
    kind: "retraction",
    new_state: null,
    previous_state: { note: "Before" },
    reason_code: "accidental",
    reason_note: null,
    revision_no: 1,
    root_id: "diary-1",
    user_id: "user-1",
    ...overrides,
  };
}

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function installQueryBuilders() {
  const diaryBuilder = {
    select: vi.fn(),
    eq: vi.fn(),
    not: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
  };
  diaryBuilder.select.mockReturnValue(diaryBuilder);
  diaryBuilder.eq.mockReturnValue(diaryBuilder);
  diaryBuilder.not.mockReturnValue(diaryBuilder);
  diaryBuilder.order.mockReturnValue(diaryBuilder);
  diaryBuilder.limit.mockImplementation(async () => supabaseMock.diaryResult);

  const revisionBuilder = {
    select: vi.fn(),
    in: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    or: vi.fn(),
  };
  revisionBuilder.select.mockReturnValue(revisionBuilder);
  revisionBuilder.in.mockReturnValue(revisionBuilder);
  revisionBuilder.eq.mockReturnValue(revisionBuilder);
  revisionBuilder.order.mockImplementation(async () => supabaseMock.revisionResult);
  revisionBuilder.or.mockImplementation(async () => supabaseMock.revisionResult);

  supabaseMock.from.mockImplementation((table: string) =>
    table === "diary_entries" ? diaryBuilder : revisionBuilder,
  );
}

describe("Quick Log revision client contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabaseMock.diaryResult = { data: [], error: null, count: 0 };
    supabaseMock.revisionResult = { data: [], error: null };
    installQueryBuilders();
  });

  it("contains no unchecked Supabase payload casts in the client seam", () => {
    const service = readFileSync(
      resolve(process.cwd(), "src/lib/quickLogRevisionService.ts"),
      "utf8",
    );
    const badgeHook = readFileSync(
      resolve(process.cwd(), "src/hooks/useQuickLogRevisionBadges.ts"),
      "utf8",
    );
    const retractedHook = readFileSync(
      resolve(process.cwd(), "src/hooks/useRetractedQuickLogEntries.ts"),
      "utf8",
    );

    expect(service).not.toMatch(/\bas\s+never\b/);
    expect(badgeHook).not.toMatch(/\bas\s+QuickLogRevisionRow\[\]/);
    expect(retractedHook).not.toMatch(/\bas\s+QuickLogRevisionRow\[\]/);
  });

  it("does not publicly export the deleted silent-filter batch adapter", async () => {
    const serviceExports = await import("@/lib/quickLogRevisionService");

    expect(serviceExports).not.toHaveProperty("adaptQuickLogRevisionDatabaseRows");
  });

  it("fails closed when an RPC claims success without its required result fields", async () => {
    supabaseMock.rpc.mockResolvedValue({ data: { ok: true }, error: null });

    await expect(retractQuickLogEntry({ diaryEntryId: "diary-1" }, "accidental")).resolves.toEqual({
      ok: false,
      reason: "rpc_error",
    });
  });

  it.each([
    ["PGRST202 schema-cache miss", { code: "PGRST202", message: "Could not find the function" }],
    ["42883 undefined function", { code: "42883", message: "function does not exist" }],
    ["42501 permission denied", { code: "42501", message: "permission denied for function" }],
  ] as const)(
    "maps transport failure %s to the classified revision reason",
    async (_label, error) => {
      supabaseMock.rpc.mockResolvedValue({ data: null, error });

      await expect(
        retractQuickLogEntry({ diaryEntryId: "diary-1" }, "accidental"),
      ).resolves.toEqual({
        ok: false,
        reason: error.code === "42501" ? "forbidden" : "rpc_unavailable",
      });
    },
  );

  it("fails closed when success payload carries an empty revision_id", async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: {
        ok: true,
        revision_id: "",
        revision_no: 1,
        grow_event_id: null,
        diary_entry_ids: [RECEIPT_DIARY_ID],
      },
      error: null,
    });

    await expect(
      retractQuickLogEntry({ diaryEntryId: RECEIPT_DIARY_ID }, "accidental"),
    ).resolves.toEqual({
      ok: false,
      reason: "rpc_error",
    });
  });

  it("calls the exact generated correction and retraction RPC names", async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: {
        ok: true,
        revision_id: RECEIPT_REVISION_ID,
        revision_no: 1,
        grow_event_id: null,
        diary_entry_ids: [RECEIPT_DIARY_ID],
      },
      error: null,
    });

    await expect(
      retractQuickLogEntry({ diaryEntryId: RECEIPT_DIARY_ID }, "accidental"),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      correctQuickLogEntry({ diaryEntryId: RECEIPT_DIARY_ID }, "typo", {
        note: "Corrected note",
      }),
    ).resolves.toMatchObject({ ok: true });

    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(1, "quicklog_retract_entry", {
      p_idempotency_key: expect.any(String),
      p_reason_code: "accidental",
      p_grow_event_id: undefined,
      p_diary_entry_id: RECEIPT_DIARY_ID,
      p_reason_note: undefined,
    });
    expect(supabaseMock.rpc).toHaveBeenNthCalledWith(2, "quicklog_correct_entry", {
      p_idempotency_key: expect.any(String),
      p_reason_code: "typo",
      p_changes: { note: "Corrected note" },
      p_grow_event_id: undefined,
      p_diary_entry_id: RECEIPT_DIARY_ID,
      p_reason_note: undefined,
    });
  });

  it("marks malformed physical revision rows unavailable before building badges", async () => {
    supabaseMock.revisionResult = {
      data: [makeRevisionRow({ actor_id: 42 })],
      error: null,
    };

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(supabaseMock.from).toHaveBeenCalledWith("quicklog_entry_revisions");
    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("unavailable");
  });

  it("marks a non-array revision payload unavailable", async () => {
    supabaseMock.revisionResult = { data: null, error: null };

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("unavailable");
  });

  it.each([
    ["unknown kind", { kind: "unknown" }],
    ["unknown reason", { reason_code: "unknown" }],
    ["zero revision number", { revision_no: 0 }],
    ["fractional revision number", { revision_no: 1.5 }],
    ["empty revision id", { id: "" }],
    ["empty root id", { root_id: "" }],
    ["empty creation timestamp", { created_at: "" }],
  ])("marks a row with %s unavailable", async (_label, overrides) => {
    supabaseMock.revisionResult = {
      data: [makeRevisionRow(overrides)],
      error: null,
    };

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("unavailable");
  });

  it("rejects a mixed semantic payload without exposing partial badges", async () => {
    supabaseMock.revisionResult = {
      data: [
        makeRevisionRow({ kind: "correction" }),
        makeRevisionRow({ id: "revision-2", kind: "unknown", revision_no: 2 }),
      ],
      error: null,
    };

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("unavailable");
  });

  it("strictly decodes valid revision-row arrays, including empty success", () => {
    const validRow = makeRevisionRow();

    expect(decodeQuickLogRevisionDatabaseRows([])).toEqual({ ok: true, rows: [] });
    expect(decodeQuickLogRevisionDatabaseRows([validRow])).toEqual({
      ok: true,
      rows: [validRow],
    });
  });

  it.each([
    ["non-array payload", null],
    [
      "partially malformed array",
      [makeRevisionRow(), makeRevisionRow({ id: "revision-2", actor_id: 42 })],
    ],
    ["semantically malformed array", [makeRevisionRow({ kind: "unknown" })]],
    [
      "partially semantic array",
      [
        makeRevisionRow({ kind: "correction" }),
        makeRevisionRow({ id: "revision-2", kind: "unknown", revision_no: 2 }),
      ],
    ],
  ])("strictly rejects a %s without exposing partial rows", (_label, payload) => {
    expect(decodeQuickLogRevisionDatabaseRows(payload)).toEqual({ ok: false });
  });

  it("marks empty-success badge reads as ok, not unavailable", async () => {
    supabaseMock.revisionResult = { data: [], error: null };

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("ok");
  });

  it("marks missing resolved data as pending, not ok", () => {
    const { result } = renderHook(() => useQuickLogRevisionBadges([]), {
      wrapper: makeWrapper(),
    });

    // Disabled query: no query.data yet — must not look like empty-success.
    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("pending");
  });

  it("marks hung/isLoading reads without data as pending, not ok", async () => {
    const revisionBuilder = {
      select: vi.fn(),
      in: vi.fn(),
      order: vi.fn(),
    };
    revisionBuilder.select.mockReturnValue(revisionBuilder);
    revisionBuilder.in.mockReturnValue(revisionBuilder);
    // Never resolve — hung network.
    revisionBuilder.order.mockReturnValue(new Promise(() => {}));
    supabaseMock.from.mockReturnValue(revisionBuilder);

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(true));

    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("pending");
  });

  it.each([
    ["undefined array entries", { new_state: [undefined] }],
    ["non-plain JSON objects", { previous_state: new Date("2026-08-15T12:00:00.000Z") }],
  ])("rejects %s in physical JSON fields", (_label, overrides) => {
    expect(adaptQuickLogRevisionDatabaseRow(makeRevisionRow(overrides))).toBeNull();
  });

  // `previous_state JSONB NOT NULL` forbids SQL NULL but still stores the JSON value
  // 'null'::jsonb, which PostgREST returns as JavaScript null. The rules layer reads it as {}.
  // Rejecting it here would make the whole revision response unreadable for one such row.
  it("accepts a JSON null previous_state and keeps the response readable", () => {
    const row = makeRevisionRow({ previous_state: null });

    expect(adaptQuickLogRevisionDatabaseRow(row)).not.toBeNull();
    const decoded = decodeQuickLogRevisionDatabaseRows([makeRevisionRow(), row]);
    expect(decoded.ok).toBe(true);
    expect(decoded.ok && decoded.rows).toHaveLength(2);
  });

  it("rejects malformed physical revision rows before retraction disclosure", async () => {
    supabaseMock.diaryResult = {
      data: [
        {
          id: "diary-1",
          note: "Retracted note",
          entry_at: "2026-08-15T11:00:00.000Z",
          retracted_at: "2026-08-15T12:00:00.000Z",
          plant_id: null,
          tent_id: "tent-1",
        },
      ],
      error: null,
      count: 1,
    };
    supabaseMock.revisionResult = {
      data: [
        makeRevisionRow(),
        makeRevisionRow({ id: "revision-2", diary_entry_id: 42, revision_no: 2 }),
      ],
      error: null,
    };

    const { result } = renderHook(() => useRetractedQuickLogEntries("grow-1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(supabaseMock.from).toHaveBeenNthCalledWith(1, "diary_entries");
    expect(supabaseMock.from).toHaveBeenNthCalledWith(2, "quicklog_entry_revisions");
    expect(result.current.entries).toHaveLength(1);
    expect(result.current.entries[0]?.retraction).toBeNull();
  });

  it("keeps revision badges empty when the revision table is unavailable", async () => {
    supabaseMock.revisionResult = {
      data: null,
      error: { code: "42P01" },
    };

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Fail-soft: never crash the timeline surface.
    expect(result.current.badges.size).toBe(0);
    // Honesty: unread ledger must not look like "truly no edits."
    expect(result.current.status).toBe("unavailable");
  });

  it("marks network/query throws as unavailable without throwing to the surface", async () => {
    const revisionBuilder = {
      select: vi.fn(),
      in: vi.fn(),
      order: vi.fn(),
    };
    revisionBuilder.select.mockReturnValue(revisionBuilder);
    revisionBuilder.in.mockReturnValue(revisionBuilder);
    revisionBuilder.order.mockRejectedValue(new Error("network down"));
    supabaseMock.from.mockReturnValue(revisionBuilder);

    const { result } = renderHook(() => useQuickLogRevisionBadges(["diary-1"]), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.badges.size).toBe(0);
    expect(result.current.status).toBe("unavailable");
  });

  it("keeps retained entries visible without revision metadata when that lookup fails", async () => {
    supabaseMock.diaryResult = {
      data: [
        {
          id: "diary-1",
          note: "Retracted note",
          entry_at: null,
          retracted_at: "2026-08-15T12:00:00.000Z",
          plant_id: null,
          tent_id: null,
        },
      ],
      error: null,
      count: 1,
    };
    supabaseMock.revisionResult = {
      data: null,
      error: { code: "42P01" },
    };

    const { result } = renderHook(() => useRetractedQuickLogEntries("grow-1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.entries).toHaveLength(1);
    expect(result.current.entries[0]?.retraction).toBeNull();
    expect(result.current.isError).toBe(false);
  });

  it("shows an empty disclosure without error when retracted_at is not deployed yet", async () => {
    supabaseMock.diaryResult = {
      data: [],
      error: { code: "42703", message: "column diary_entries.retracted_at does not exist" },
      count: null,
    };

    const { result } = renderHook(() => useRetractedQuickLogEntries("grow-1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.entries).toEqual([]);
    expect(result.current.totalCount).toBe(0);
    expect(result.current.isError).toBe(false);
    expect(supabaseMock.from).toHaveBeenCalledTimes(1);
  });

  it("preserves unrelated disclosure query failures", async () => {
    supabaseMock.diaryResult = {
      data: [],
      error: { code: "PGRST301", message: "JWT expired" },
      count: null,
    };

    const { result } = renderHook(() => useRetractedQuickLogEntries("grow-1"), {
      wrapper: makeWrapper(),
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isError).toBe(true);
  });
});
