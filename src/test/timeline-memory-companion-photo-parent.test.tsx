/**
 * A Quick Log companion photo stays on its verified parent diary item.
 * An unverified link, another plant, and an 8-day-old row do not count.
 */
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { createElement } from "react";
import { AI_DOCTOR_RECENT_WINDOW_MS } from "@/lib/aiDoctorContextRules";
import { plantPhotoCountsForReadiness } from "@/lib/aiDoctorReadinessEffectiveSensorRules";
import { timelineItemsToAiDoctorContextSources } from "@/lib/aiDoctorContextViewModel";

const NOW = new Date("2026-06-15T12:00:00.000Z");
const FRESH = new Date(NOW.getTime() - 60 * 60 * 1000).toISOString();
const EIGHT_DAYS = new Date(NOW.getTime() - 8 * 24 * 60 * 60 * 1000).toISOString();

const harness = vi.hoisted(() => ({
  events: [] as Array<Record<string, unknown>>,
  companions: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const read = { table, companion: false };
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        in: () => q,
        or: () => q,
        gte: () => q,
        order: () => q,
        not: () => {
          read.companion = true;
          return q;
        },
        limit: async () => {
          if (table === "grow_events") return { data: harness.events, error: null };
          if (table === "diary_entries" && read.companion) {
            return { data: harness.companions, error: null };
          }
          return { data: [], error: null };
        },
      };
      return q;
    },
  },
}));

import { useTimelineMemory } from "@/hooks/useTimelineMemory";

function wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return createElement(QueryClientProvider, { client }, children);
}

function companion(overrides: Record<string, unknown>) {
  return {
    id: "c-1",
    plant_id: "plant-a",
    tent_id: "tent-a",
    entry_at: FRESH,
    note: null,
    photo_url: null,
    details: {
      photo_url: "owner/leaf.jpg",
      linked_grow_event_id: "evt-1",
      quick_log_version: 1,
    },
    ...overrides,
  };
}

describe("timeline companion photos", () => {
  it("marks the verified parent and does not add a second photos event", async () => {
    harness.events = [
      {
        id: "evt-1",
        plant_id: "plant-a",
        tent_id: "tent-a",
        occurred_at: FRESH,
        event_type: "watering",
        source: "manual",
        note: "water",
        is_deleted: false,
      },
    ];
    harness.companions = [companion({})];
    const { result } = renderHook(
      () => useTimelineMemory({ kind: "plant", plantId: "plant-a", tentId: "tent-a" }),
      { wrapper },
    );
    await waitFor(() => {
      if (result.current.error) throw result.current.error;
      expect(result.current.items.length).toBeGreaterThan(0);
    });
    const items = result.current.items;
    const photos = items.filter((item) => item.kind === "diary" && item.hasPhoto);
    expect(photos).toHaveLength(1);
    expect(photos[0]?.key).toBe("quicklog-parent-evt-1");
    expect((photos[0] as { plantId?: string | null }).plantId).toBe("plant-a");
    expect(items.some((item) => item.key.startsWith("quicklog-companion-photo-"))).toBe(false);
    const sources = timelineItemsToAiDoctorContextSources(items);
    expect(sources.events).toHaveLength(1);
  });

  it("does not count an unverified, other-plant, or 8-day companion photo", async () => {
    harness.events = [
      {
        id: "evt-1",
        plant_id: "plant-a",
        tent_id: "tent-a",
        occurred_at: FRESH,
        event_type: "watering",
        source: "manual",
        note: "water",
        is_deleted: false,
      },
    ];
    harness.companions = [
      companion({
        id: "floating",
        details: {
          photo_url: "owner/floating.jpg",
          linked_grow_event_id: "missing-parent",
          quick_log_version: 1,
        },
      }),
      companion({
        id: "other",
        plant_id: "plant-b",
        details: {
          photo_url: "owner/other.jpg",
          linked_grow_event_id: "evt-1",
          quick_log_version: 1,
        },
      }),
      companion({
        id: "old",
        entry_at: EIGHT_DAYS,
        details: {
          photo_url: "owner/old.jpg",
          linked_grow_event_id: "evt-1",
          quick_log_version: 1,
        },
      }),
    ];
    const { result } = renderHook(
      () => useTimelineMemory({ kind: "plant", plantId: "plant-a", tentId: null }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const items = result.current.items;
    const counted = plantPhotoCountsForReadiness({
      hasProfilePhoto: false,
      plantId: "plant-a",
      nowMs: NOW.getTime(),
      photos: items
        .filter((item) => item.kind === "diary")
        .map((item) => ({
          plantId: (item as { plantId?: string | null }).plantId ?? null,
          hasPhoto: item.hasPhoto,
          occurredAt: item.occurredAt,
        })),
    });
    expect(counted).toBe(false);
    expect(items.some((item) => item.key.startsWith("quicklog-companion-photo-"))).toBe(false);
    expect(AI_DOCTOR_RECENT_WINDOW_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
