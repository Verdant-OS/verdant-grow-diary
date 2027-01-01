/**
 * spiderFarmerHaWebhookParser — mock-first parser for the proposed Verdant
 * Home Assistant webhook body that a grower's own Home Assistant would
 * construct from standard Spider Farmer GGS controller entities.
 *
 * This is not a claim about what Home Assistant or Spider Farmer sends
 * today. Slice 1 uses synthetic demo data only. Hardware in scope is the
 * standard Spider Farmer GGS controller. The future grower-side path is
 * Spider Farmer Bridge in Bluetooth-only mode on the grower's PC, feeding
 * Home Assistant. This module does not contact hardware, Home Assistant,
 * or any network.
 *
 * Hard constraints:
 *  - Pure. No I/O, no React, no Supabase, no fetch, no timers.
 *  - Never throws. Malformed input returns a typed rejection.
 *  - Empty, `unknown`, and `unavailable` states are missing, never zero.
 *  - Units are preserved as reported. This parser does not guess a unit
 *    and does not convert a value; conversion belongs to the mapper,
 *    which knows the trusted metric.
 *  - The original `last_updated` string is kept. Receive time is never
 *    substituted.
 *  - A repeated `entity_id` is rejected. The parser does not keep the last
 *    copy and drop the earlier one.
 */

export const SPIDER_FARMER_HA_MAX_BODY_BYTES = 64 * 1024;
export const SPIDER_FARMER_HA_MAX_ENTITIES = 32;
export const SPIDER_FARMER_HA_MAX_ENTITY_ID_LENGTH = 128;
export const SPIDER_FARMER_HA_MAX_STATE_LENGTH = 64;
export const SPIDER_FARMER_HA_MAX_UNIT_LENGTH = 32;
export const SPIDER_FARMER_HA_MAX_TIMESTAMP_LENGTH = 40;
export const SPIDER_FARMER_HA_MAX_TENT_ID_LENGTH = 64;

const KNOWN_ROOT_KEYS = new Set(["entities", "tent_id"]);
const KNOWN_ENTITY_KEYS = new Set(["entity_id", "state", "unit_of_measurement", "last_updated"]);

const MISSING_STATES = new Set(["", "unknown", "unavailable"]);

export type SpiderFarmerHaParsedState =
  { kind: "missing" } | { kind: "number"; value: number } | { kind: "rejected"; reason: string };

export interface SpiderFarmerHaParsedEntity {
  entityId: string;
  state: SpiderFarmerHaParsedState;
  unit: string | null;
  lastUpdated: string | null;
}

export interface SpiderFarmerHaParsedPayload {
  entities: SpiderFarmerHaParsedEntity[];
  /** Present only when the body included a string tent_id. Never used as the output tent. */
  claimedTentId: string | null;
}

export interface SpiderFarmerHaParseSuccess {
  ok: true;
  payload: SpiderFarmerHaParsedPayload;
  warnings: string[];
}

export interface SpiderFarmerHaParseFailure {
  ok: false;
  errors: string[];
  warnings: string[];
}

export type SpiderFarmerHaParseResult = SpiderFarmerHaParseSuccess | SpiderFarmerHaParseFailure;

export class SpiderFarmerHaWebhookParser {
  /**
   * Parse one JSON body. Never throws. Oversized bodies, non-object roots,
   * and non-object entities are rejected. Unknown keys are reported.
   */
  static parseSpiderFarmerHaPayload(raw: unknown): SpiderFarmerHaParseResult {
    try {
      return SpiderFarmerHaWebhookParser.parseUnsafe(raw);
    } catch {
      return {
        ok: false,
        errors: ["payload could not be parsed"],
        warnings: [],
      };
    }
  }

  private static parseUnsafe(raw: unknown): SpiderFarmerHaParseResult {
    const warnings: string[] = [];

    if (typeof raw !== "string") {
      return { ok: false, errors: ["payload must be a JSON string"], warnings };
    }

    const byteLength = SpiderFarmerHaWebhookParser.utf8ByteLength(raw);
    if (byteLength > SPIDER_FARMER_HA_MAX_BODY_BYTES) {
      return { ok: false, errors: ["payload exceeds size bound"], warnings };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      return { ok: false, errors: ["malformed JSON"], warnings };
    }

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, errors: ["payload root must be an object"], warnings };
    }

    const root = parsed as Record<string, unknown>;
    for (const key of Object.keys(root)) {
      if (!KNOWN_ROOT_KEYS.has(key)) {
        warnings.push(`unknown key: ${key}`);
      }
    }

    let claimedTentId: string | null = null;
    if ("tent_id" in root) {
      if (typeof root.tent_id !== "string" || root.tent_id.length === 0) {
        return { ok: false, errors: ["tent_id must be a non-empty string"], warnings };
      }
      if (root.tent_id.length > SPIDER_FARMER_HA_MAX_TENT_ID_LENGTH) {
        return { ok: false, errors: ["tent_id exceeds length bound"], warnings };
      }
      claimedTentId = root.tent_id;
    }

    if (!Array.isArray(root.entities)) {
      return { ok: false, errors: ["entities must be an array"], warnings };
    }
    if (root.entities.length > SPIDER_FARMER_HA_MAX_ENTITIES) {
      return { ok: false, errors: ["entity count exceeds bound"], warnings };
    }

    const entities: SpiderFarmerHaParsedEntity[] = [];
    const seenEntityIds = new Set<string>();
    for (let index = 0; index < root.entities.length; index += 1) {
      const item = root.entities[index];
      if (item === null || typeof item !== "object" || Array.isArray(item)) {
        return { ok: false, errors: [`entity ${index} must be an object`], warnings };
      }
      const entity = item as Record<string, unknown>;
      for (const key of Object.keys(entity)) {
        if (!KNOWN_ENTITY_KEYS.has(key)) {
          warnings.push(`unknown entity key: ${key}`);
        }
      }

      if (typeof entity.entity_id !== "string" || entity.entity_id.length === 0) {
        return { ok: false, errors: [`entity ${index} entity_id required`], warnings };
      }
      if (entity.entity_id.length > SPIDER_FARMER_HA_MAX_ENTITY_ID_LENGTH) {
        return { ok: false, errors: [`entity ${index} entity_id exceeds length bound`], warnings };
      }
      if (seenEntityIds.has(entity.entity_id)) {
        return {
          ok: false,
          errors: [`duplicate entity_id: ${entity.entity_id}`],
          warnings,
        };
      }
      seenEntityIds.add(entity.entity_id);

      const state = SpiderFarmerHaWebhookParser.parseState(entity.state, index);
      if (state.kind === "bound") {
        return { ok: false, errors: [state.reason], warnings };
      }

      let unit: string | null = null;
      if ("unit_of_measurement" in entity && entity.unit_of_measurement !== null) {
        if (typeof entity.unit_of_measurement !== "string") {
          warnings.push(`entity ${entity.entity_id}: unit_of_measurement ignored`);
        } else if (entity.unit_of_measurement.length > SPIDER_FARMER_HA_MAX_UNIT_LENGTH) {
          return {
            ok: false,
            errors: [`entity ${index} unit_of_measurement exceeds length bound`],
            warnings,
          };
        } else if (entity.unit_of_measurement.trim().length === 0) {
          unit = null;
        } else {
          unit = entity.unit_of_measurement;
        }
      }

      let lastUpdated: string | null = null;
      if (
        "last_updated" in entity &&
        entity.last_updated !== null &&
        entity.last_updated !== undefined
      ) {
        if (typeof entity.last_updated !== "string") {
          warnings.push(`entity ${entity.entity_id}: last_updated ignored`);
        } else if (entity.last_updated.length > SPIDER_FARMER_HA_MAX_TIMESTAMP_LENGTH) {
          return {
            ok: false,
            errors: [`entity ${index} last_updated exceeds length bound`],
            warnings,
          };
        } else {
          lastUpdated = entity.last_updated;
        }
      }

      entities.push({
        entityId: entity.entity_id,
        state,
        unit,
        lastUpdated,
      });
    }

    return {
      ok: true,
      payload: { entities, claimedTentId },
      warnings,
    };
  }

  private static parseState(
    state: unknown,
    index: number,
  ): SpiderFarmerHaParsedState | { kind: "bound"; reason: string } {
    if (state === null || state === undefined) {
      return { kind: "missing" };
    }
    if (typeof state === "boolean" || Array.isArray(state) || typeof state === "object") {
      return { kind: "rejected", reason: "state is not a bare number" };
    }
    if (typeof state === "number") {
      if (!Number.isFinite(state)) {
        return { kind: "rejected", reason: "state is not a finite number" };
      }
      return { kind: "number", value: state };
    }
    if (typeof state !== "string") {
      return { kind: "rejected", reason: "state is not a bare number" };
    }
    if (state.length > SPIDER_FARMER_HA_MAX_STATE_LENGTH) {
      return { kind: "bound", reason: `entity ${index} state exceeds length bound` };
    }
    const trimmed = state.trim();
    if (MISSING_STATES.has(trimmed.toLowerCase())) {
      return { kind: "missing" };
    }
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) {
      return { kind: "rejected", reason: "state is not a bare number" };
    }
    const value = Number(trimmed);
    if (!Number.isFinite(value)) {
      return { kind: "rejected", reason: "state is not a finite number" };
    }
    return { kind: "number", value };
  }

  private static utf8ByteLength(value: string): number {
    return new TextEncoder().encode(value).length;
  }
}
