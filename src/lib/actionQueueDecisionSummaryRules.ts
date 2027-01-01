/**
 * Display lines for the Action Queue decision pop-ups.
 *
 * Pure: no React, no Supabase, no I/O, no clock. Turns one action record plus
 * already-read names into ordered label/value lines so a grower sees what they
 * are deciding. Missing values get plain words, an unknown risk never becomes
 * "Low risk", and raw ids and device names are never returned.
 */
import {
  ACTION_DECISION_LINE_LABEL,
  ACTION_DECISION_MISSING,
} from "@/constants/actionQueueDecisionCopy";
import {
  ALERT_TARGET_LOADING_TEXT,
  ALERT_TARGET_NAME_UNAVAILABLE_LABEL,
  buildAlertTargetPresenterInput,
  deriveAlertTargetContext,
  sanitizeAlertTargetLabel,
  type AlertTargetRecordState,
} from "@/lib/alertTargetContextRules";
import {
  getActionQueueSourceLabel,
  stripBackPointerTokens,
} from "@/lib/actionQueueProvenanceRules";
import {
  formatActionReasonForDisplay,
  formatActionTargetLabel,
  formatRiskLabel,
  sanitizeActionCopy,
} from "@/lib/actionQueueRowView";
import { looksLikeUuid } from "@/lib/growDisplayLabel";

export interface ActionDecisionRow {
  grow_id?: string | null;
  tent_id?: string | null;
  plant_id?: string | null;
  source?: string | null;
  suggested_change?: string | null;
  target_metric?: string | null;
  target_device?: string | null;
  risk_level?: string | null;
  reason?: string | null;
}

/** The subset of `useAlertTargetNames` these rules read. */
export interface ActionDecisionNames {
  tentNameById: ReadonlyMap<string, string>;
  plantNameById: ReadonlyMap<string, string>;
  tentStateById: ReadonlyMap<string, AlertTargetRecordState>;
  plantStateById: ReadonlyMap<string, AlertTargetRecordState>;
  status: "idle" | "loading" | "ok" | "unavailable";
  readComplete: boolean;
}

export type ActionDecisionLineKey = keyof typeof ACTION_DECISION_LINE_LABEL;

export interface ActionDecisionLine {
  key: ActionDecisionLineKey;
  label: string;
  value: string;
}

function subjectPart(
  label: "Plant" | "Tent",
  value: string | null,
  state: AlertTargetRecordState | null,
): string | null {
  if (value === null) return null;
  // "Plant removed" and "Archived plant: …" already name their field.
  return state === "missing" || state === "archived" ? value : `${label}: ${value}`;
}

function buildSubject(
  row: ActionDecisionRow,
  names: ActionDecisionNames,
  growName: string | null | undefined,
): string {
  // No grow id is passed: a sole-tent guess must not name a tent the action
  // itself does not record.
  const context = deriveAlertTargetContext(
    buildAlertTargetPresenterInput({
      tentId: row.tent_id,
      plantId: row.plant_id,
      tentNameById: names.tentNameById,
      plantNameById: names.plantNameById,
      tentStateById: names.tentStateById,
      plantStateById: names.plantStateById,
      namesReady: names.status === "ok" && names.readComplete,
      namesLoading: names.status === "idle" || names.status === "loading",
    }),
  );
  const parts: Array<string | null> =
    context.kind === "unavailable"
      ? [ACTION_DECISION_MISSING.subject]
      : context.kind === "loading"
        ? [ALERT_TARGET_LOADING_TEXT]
        : [
            subjectPart("Plant", context.plantValue, context.plantState),
            subjectPart("Tent", context.tentValue, context.tentState),
          ];
  if ((row.grow_id ?? "").trim()) {
    const grow = sanitizeAlertTargetLabel(growName) ?? ALERT_TARGET_NAME_UNAVAILABLE_LABEL;
    parts.push(`Grow: ${grow}`);
  }
  return parts.filter((part): part is string => part !== null).join(" · ");
}

export function buildActionDecisionSummary(
  row: ActionDecisionRow | null | undefined,
  context: { names: ActionDecisionNames; growName?: string | null },
): ActionDecisionLine[] {
  const source = row ?? {};
  const metric = looksLikeUuid(source.target_metric) ? null : source.target_metric;
  const values: Record<ActionDecisionLineKey, string> = {
    action:
      sanitizeActionCopy(stripBackPointerTokens(source.suggested_change)) ||
      ACTION_DECISION_MISSING.action,
    subject: buildSubject(source, context.names, context.growName),
    target: formatActionTargetLabel(metric, source.target_device),
    risk: formatRiskLabel(source.risk_level),
    reason: formatActionReasonForDisplay(source.reason) ?? ACTION_DECISION_MISSING.reason,
    source: getActionQueueSourceLabel(source),
  };
  const order: readonly ActionDecisionLineKey[] = [
    "action",
    "subject",
    "target",
    "risk",
    "reason",
    "source",
  ];
  return order.map((key) => ({
    key,
    label: ACTION_DECISION_LINE_LABEL[key],
    value: values[key],
  }));
}
