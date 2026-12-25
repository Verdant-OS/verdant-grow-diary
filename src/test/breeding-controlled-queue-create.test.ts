import { describe, expect, it, vi } from "vitest";
import { createBreedingQueueItems } from "../../supabase/functions/create-breeding-suggestions/createBreedingQueueItems";
import { buildBreedingActionQueuePayloads } from "../../supabase/functions/_shared/genetics/breedingActionQueue";

const payloads = buildBreedingActionQueuePayloads(
  {
    id: "event-1",
    type: "reversal_application",
    occurred_at: "2026-12-01T12:00:00Z",
    details: { method: "sts_spray" },
  },
  "grow-1",
  "plant-1",
  "tent-1",
);

describe("breeding follow-ups use controlled Action Queue creation", () => {
  it("preserves scope, evidence and readable due dates without sending identity, decision fields or timestamps", async () => {
    expect(payloads.length).toBeGreaterThan(0);
    const create = vi.fn(
      async (_args: Parameters<Parameters<typeof createBreedingQueueItems>[1]>[0]) => ({
        data: { ok: true, action_queue_id: "action-1", event_id: "audit-1" },
        error: null,
      }),
    );
    const result = await createBreedingQueueItems(payloads, create);
    expect(result).toEqual({
      ok: true,
      actionIds: payloads.map(() => ({ id: "action-1", plantId: "plant-1" })),
    });
    expect(create).toHaveBeenCalledTimes(payloads.length);
    const args = create.mock.calls[0]?.[0];
    expect(args).toMatchObject({
      p_grow_id: "grow-1",
      p_plant_id: "plant-1",
      p_tent_id: "tent-1",
      p_source: "manual",
      p_target_metric: "breeding_workflow",
      p_originating_timeline_events: payloads[0]?.originating_timeline_events,
    });
    for (const field of [
      "created_at",
      "updated_at",
      "user_id",
      "status",
      "approved_at",
      "target_device",
    ]) {
      expect(args).not.toHaveProperty(field);
    }
  });

  it("uses the same dedupe key after a partial failure or retry", async () => {
    const calls: unknown[] = [];
    const create = async (args: unknown) => {
      calls.push(args);
      return { data: { ok: true, action_queue_id: "action-1", event_id: "audit-1" }, error: null };
    };
    await createBreedingQueueItems(payloads, create);
    await createBreedingQueueItems(payloads, create);
    expect(calls.slice(0, payloads.length)).toEqual(calls.slice(payloads.length));
  });

  it.each([
    null,
    { ok: false, reason: "grow_not_found" },
    { ok: true, action_queue_id: "a" },
    { ok: true, action_queue_id: "", event_id: "e" },
  ])("does not report an unconfirmed item as saved (%j)", async (data) => {
    expect(await createBreedingQueueItems(payloads, async () => ({ data, error: null }))).toEqual({
      ok: false,
    });
  });

  it("stops on a transport failure instead of falling back to a direct insert", async () => {
    const create = vi.fn(async () => ({ data: null, error: { message: "failed" } }));
    expect(await createBreedingQueueItems(payloads, create)).toEqual({ ok: false });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("does not write when there are no follow-ups", async () => {
    const create = vi.fn();
    expect(await createBreedingQueueItems([], create)).toEqual({ ok: true, actionIds: [] });
    expect(create).not.toHaveBeenCalled();
  });
});
