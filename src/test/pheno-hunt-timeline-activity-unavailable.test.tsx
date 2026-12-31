/**
 * Timeline Pheno Hunt activity — a failed read is shown as unavailable with a
 * Retry, while the legacy-column fallback for crosses (#1134) still renders
 * crosses when the taxonomy columns are not applied. Runs the real hook and
 * the real keepers/crosses service over a mocked phenoDb.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "@/lib/react-router-compat";

const { supabaseFrom, phenoFrom } = vi.hoisted(() => ({
  supabaseFrom: vi.fn(),
  phenoFrom: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...a: unknown[]) => supabaseFrom(...a),
    auth: { getUser: () => Promise.resolve({ data: { user: null } }) },
  },
}));
vi.mock("@/integrations/supabase/phenoTables", () => ({
  phenoDb: { from: (...a: unknown[]) => phenoFrom(...a) },
}));
vi.mock("@/lib/phenoHuntCandidatesService", () => ({
  loadPhenoHuntCandidates: async () => ({
    ok: true,
    hunt: { id: "h1", name: "Hunt A" },
    candidates: [],
  }),
}));
vi.mock("@/lib/phenoReversalsService", () => ({
  listReversalsForKeepers: async () => [],
}));
vi.mock("@/lib/phenoSexObservationService", () => ({
  listLatestSexObservationsForHunt: async () => ({}),
}));
vi.mock("@/lib/phenoKeeperDecisionLogService", () => ({
  listKeeperDecisionHistoryForHunt: async () => ({}),
}));

import PhenoHuntTimelineSection from "@/components/PhenoHuntTimelineSection";

type QueryResult = { data: unknown; error: unknown };

const crossesResults: QueryResult[] = [];
const crossSelects: string[] = [];
let keepersResult: QueryResult = { data: [], error: null };

const LEGACY_CROSS = {
  id: "x1",
  female_keeper_id: "k1",
  male_keeper_id: null,
  cross_type: "selfing_s1",
  cross_name: "GasCake S1",
  note: null,
  crossed_at: "2026-07-06T00:00:00Z",
  created_at: "2026-07-06T00:00:00Z",
};

const MISSING_CHANNEL = {
  code: "42703",
  message: "column pheno_crosses.channel does not exist",
};

beforeEach(() => {
  crossesResults.length = 0;
  crossSelects.length = 0;
  keepersResult = { data: [], error: null };

  supabaseFrom.mockReset();
  supabaseFrom.mockImplementation((table: string) => {
    if (table === "pheno_hunts") {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [{ id: "h1", name: "Hunt A" }], error: null }),
          }),
        }),
      };
    }
    return {
      select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
    };
  });

  phenoFrom.mockReset();
  phenoFrom.mockImplementation((table: string) => {
    if (table === "pheno_keepers") {
      return { select: () => ({ eq: () => ({ order: async () => keepersResult }) }) };
    }
    if (table === "pheno_crosses") {
      return {
        select: (columns: string) => {
          crossSelects.push(columns);
          return {
            eq: () => ({
              order: () => ({
                limit: async () => crossesResults.shift() ?? { data: [], error: null },
              }),
            }),
          };
        },
      };
    }
    throw new Error(`unexpected table ${table}`);
  });
});

function renderSection() {
  return render(
    <MemoryRouter>
      <PhenoHuntTimelineSection growId="grow-1" />
    </MemoryRouter>,
  );
}

describe("Timeline Pheno Hunt activity read states", () => {
  it("keeps crosses visible through the missing-channel legacy fallback", async () => {
    crossesResults.push(
      { data: null, error: MISSING_CHANNEL },
      { data: [LEGACY_CROSS], error: null },
    );
    renderSection();
    expect(await screen.findByTestId("pheno-timeline-entry-cross:x1")).toBeInTheDocument();
    expect(crossSelects).toHaveLength(2);
    expect(crossSelects[1]).not.toMatch(/\bchannel\b/);
    expect(screen.queryByTestId("pheno-hunt-activity-unavailable-h1")).toBeNull();
  });

  it("shows unavailable (not empty) when the crosses read fails, and Retry restores it", async () => {
    crossesResults.push({ data: null, error: { code: "PGRST301", message: "boom" } });
    renderSection();
    expect(await screen.findByTestId("pheno-hunt-activity-unavailable-h1")).toBeInTheDocument();
    expect(screen.queryByTestId("pheno-hunt-activity-h1")).toBeNull();

    crossesResults.push({ data: [LEGACY_CROSS], error: null });
    fireEvent.click(screen.getByTestId("pheno-hunt-activity-retry-h1"));
    expect(await screen.findByTestId("pheno-timeline-entry-cross:x1")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByTestId("pheno-hunt-activity-unavailable-h1")).toBeNull(),
    );
  });

  it("shows unavailable when the keepers read fails", async () => {
    keepersResult = { data: null, error: { code: "PGRST301", message: "boom" } };
    renderSection();
    expect(await screen.findByTestId("pheno-hunt-activity-unavailable-h1")).toBeInTheDocument();
  });

  it("keeps the ordinary empty state when every read succeeds with no activity", async () => {
    renderSection();
    await screen.findByTestId("pheno-hunt-timeline-hunt-h1");
    await waitFor(() => expect(crossSelects).toHaveLength(1));
    expect(screen.queryByTestId("pheno-hunt-activity-h1")).toBeNull();
    expect(screen.queryByTestId("pheno-hunt-activity-unavailable-h1")).toBeNull();
  });
});
