/**
 * One-tap target buttons for Quick Log: Whole tent, then each plant in it.
 *
 * Hard rules:
 *   - Pure. No React, no Supabase, no I/O, no time, no randomness.
 *   - Lists targets. Never chooses, remembers or changes one.
 *   - Offers only targets the dropdown already offers, so archived, merged
 *     and unlinked records stay out.
 *   - At most one button is marked selected, and only for the exact target
 *     the save would use.
 */
import { QUICK_LOG_TARGET_WHOLE_TENT_LABEL } from "@/lib/quickLogTargetPanelViewModel";
import { resolveSelectableTentId, type QuickLogV2TargetOption } from "@/lib/quickLogV2Rules";

/** With fewer buttons than this there is nothing to switch between. */
const MIN_BUTTONS = 2;
const UNNAMED_PLANT_LABEL = "Unnamed plant";
const UNKNOWN_TENT_HEADING = "In this tent";

export interface QuickLogTargetButton {
  /** `tent:<id>` or `plant:<id>`, the same key the dropdown uses. */
  key: string;
  label: string;
  selected: boolean;
}

export interface QuickLogTargetButtonRow {
  tentId: string;
  heading: string;
  buttons: QuickLogTargetButton[];
}

export interface QuickLogTargetButtonRowInput {
  /** The dropdown's options, in the dropdown's order. */
  options: readonly QuickLogV2TargetOption[] | null | undefined;
  selectedKey: string | null | undefined;
  /** The tent Quick Log was opened from, when there is one. */
  openTentId: string | null | undefined;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * The row follows the selected target's tent. Without a selected target, or
 * with one that has no tent, it stays on the open tent.
 */
export function buildQuickLogTargetButtonRow(
  input: QuickLogTargetButtonRowInput,
): QuickLogTargetButtonRow | null {
  const options = (input.options ?? []).filter((option) => text(option?.id).length > 0);
  const selectedKey = text(input.selectedKey);
  const selected = options.find((option) => `${option.type}:${option.id}` === selectedKey);
  const tentId = text(selected?.tentId) || text(input.openTentId);
  if (!tentId) return null;

  const buttons: QuickLogTargetButton[] = [];
  if (resolveSelectableTentId(tentId, options)) {
    const key = `tent:${tentId}`;
    buttons.push({
      key,
      label: QUICK_LOG_TARGET_WHOLE_TENT_LABEL,
      selected: key === selectedKey,
    });
  }
  for (const option of options) {
    if (option.type !== "plant" || text(option.tentId) !== tentId) continue;
    const key = `plant:${option.id}`;
    buttons.push({
      key,
      label: text(option.label) || UNNAMED_PLANT_LABEL,
      selected: key === selectedKey,
    });
  }
  if (buttons.length < MIN_BUTTONS) return null;

  const tentName = text(
    options.find((option) => option.type === "tent" && option.id === tentId)?.label,
  );
  return {
    tentId,
    heading: tentName ? `In ${tentName}` : UNKNOWN_TENT_HEADING,
    buttons,
  };
}

/** Smallest scroll that brings one button fully into the row's own box. */
export function quickLogTargetButtonScrollTop(input: {
  scrollTop: number;
  viewHeight: number;
  itemTop: number;
  itemHeight: number;
}): number {
  const { scrollTop, viewHeight, itemTop, itemHeight } = input;
  if (!Number.isFinite(scrollTop)) return 0;
  if (![viewHeight, itemTop, itemHeight].every((value) => Number.isFinite(value))) return scrollTop;
  if (viewHeight <= 0 || itemHeight <= 0) return scrollTop;
  if (itemTop < scrollTop) return Math.max(0, itemTop);
  const itemBottom = itemTop + itemHeight;
  if (itemBottom > scrollTop + viewHeight) return Math.max(0, itemBottom - viewHeight);
  return scrollTop;
}
