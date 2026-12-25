import type { BreedingActionQueuePayload } from "../_shared/genetics/breedingActionQueue.ts";

interface BreedingQueueCreateArgs {
  p_grow_id: string;
  p_plant_id: string | null;
  p_tent_id: string | null;
  p_action_type: string;
  p_suggested_change: string;
  p_reason: string;
  p_risk_level: string;
  p_source: string;
  p_target_metric: string;
  p_originating_timeline_events: NonNullable<
    BreedingActionQueuePayload["originating_timeline_events"]
  >;
  p_audit_note: string;
  p_dedupe_key: string;
}

interface CreatedBreedingAction {
  id: string;
  plantId: string | null;
}

type CreateResult = { ok: true; actionIds: CreatedBreedingAction[] } | { ok: false };

/** Caller passes the authenticated client's RPC, never a direct table writer. */
export async function createBreedingQueueItems(
  payloads: readonly BreedingActionQueuePayload[],
  create: (args: BreedingQueueCreateArgs) => Promise<{ data: unknown; error: unknown }>,
): Promise<CreateResult> {
  const actionIds: CreatedBreedingAction[] = [];
  for (const payload of payloads) {
    const { data, error } = await create({
      p_grow_id: payload.grow_id,
      p_plant_id: payload.plant_id ?? null,
      p_tent_id: payload.tent_id ?? null,
      p_action_type: payload.action_type,
      p_suggested_change: payload.suggested_change,
      p_reason: payload.reason,
      p_risk_level: payload.risk_level,
      p_source: payload.source,
      p_target_metric: payload.target_metric,
      p_originating_timeline_events: payload.originating_timeline_events ?? [],
      p_audit_note: "Breeding follow-up suggested",
      // Deterministic retries reuse non-terminal suggestions already created.
      p_dedupe_key: `breeding:${payload.grow_id}:${payload.plant_id ?? ""}:${payload.reason}:${payload.suggested_change}`,
    });
    if (
      error ||
      !data ||
      typeof data !== "object" ||
      !("ok" in data) ||
      data.ok !== true ||
      !("action_queue_id" in data) ||
      typeof data.action_queue_id !== "string" ||
      !data.action_queue_id ||
      !("event_id" in data) ||
      typeof data.event_id !== "string" ||
      !data.event_id
    ) {
      return { ok: false };
    }
    actionIds.push({ id: data.action_queue_id, plantId: payload.plant_id ?? null });
  }
  return { ok: true, actionIds };
}
