import { describe, expect, it, vi } from "vitest";

// quickLogRevisionService imports the Supabase client at module load. These cases only
// exercise the pure decoders, so the client is a stub that must never be called.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));

import {
  adaptQuickLogRevisionDatabaseRow,
  decodeQuickLogRevisionDatabaseRows,
} from "@/lib/quickLogRevisionService";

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

describe("Quick Log revision rows with a JSON null previous_state", () => {
  // `previous_state JSONB NOT NULL DEFAULT '{}'` forbids SQL NULL but still stores the JSON
  // value 'null'::jsonb, which PostgREST returns as JavaScript null. The rules layer reads it
  // as {}. Rejecting it in the adapter would make the whole revision response unreadable for
  // one such row, hiding the grower's correction history.
  it("accepts the row and keeps the whole response readable", () => {
    const row = makeRevisionRow({ id: "revision-2", revision_no: 2, previous_state: null });

    const adapted = adaptQuickLogRevisionDatabaseRow(row);
    expect(adapted).not.toBeNull();
    expect(adapted?.previous_state).toEqual({});
    const decoded = decodeQuickLogRevisionDatabaseRows([makeRevisionRow(), row]);
    expect(decoded.ok).toBe(true);
    expect(decoded.ok && decoded.rows).toHaveLength(2);
  });
});
