import type { QuickLogV2Action } from "@/lib/quickLogV2Rules";

/**
 * Pure routing for the two AppShell entries that used to open the legacy
 * Quick Log dialog. Both now open the existing Quick Log V2 sheet.
 */
export class AppShellQuickLogV2Entry {
  static plantTargetKey(plantId: unknown): string | null {
    return AppShellQuickLogV2Entry.scopedTargetKey("plant", plantId);
  }

  /** A tent with no plant stays a tent target. V2 already selects `tent:<id>`. */
  static tentTargetKey(tentId: unknown): string | null {
    return AppShellQuickLogV2Entry.scopedTargetKey("tent", tentId);
  }

  static scopedTargetKey(kind: "plant" | "tent", id: unknown): string | null {
    if (typeof id !== "string") return null;
    const trimmed = id.trim();
    if (!trimmed || trimmed !== id || trimmed.includes(":") || /\s/.test(trimmed)) return null;
    return `${kind}:${trimmed}`;
  }

  /**
   * Identity of the marker-stripping replace. The close-on-navigate effect
   * exempts only a location that matches this string.
   */
  static markerStripLocation(pathname: string, search: string, hash: string): string {
    const searchPart =
      !search || search === "?" ? "" : search.startsWith("?") ? search : `?${search}`;
    const hashPart = !hash || hash === "#" ? "" : hash.startsWith("#") ? hash : `#${hash}`;
    return `${pathname}${searchPart}${hashPart}`;
  }

  static actionForEventType(eventType: unknown): QuickLogV2Action {
    if (eventType === "watering") return "water";
    if (eventType === "feeding") return "feed";
    return "note";
  }

  /**
   * Activities with no V2 action stay on the legacy Quick Log so the
   * activity id is kept. Water, note, and feed stay on V2.
   */
  static legacyHandoffActivity(args: {
    activityId?: unknown;
    eventType?: unknown;
  }):
    | "harvest"
    | "photo"
    | "training"
    | "defoliation"
    | "environment_check"
    | "issue_observation"
    | "manual_sensor_snapshot"
    | null {
    if (
      args.activityId === "harvest" ||
      args.activityId === "photo" ||
      args.activityId === "training" ||
      args.activityId === "defoliation" ||
      args.activityId === "environment_check" ||
      args.activityId === "issue_observation" ||
      args.activityId === "manual_sensor_snapshot"
    ) {
      return args.activityId;
    }
    if (
      args.eventType === "harvest" ||
      args.eventType === "photo" ||
      args.eventType === "training"
    ) {
      return args.eventType;
    }
    return null;
  }

  static eventTypeFromDetail(detail: unknown): string | null {
    if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
    const eventType = (detail as { eventType?: unknown }).eventType;
    return typeof eventType === "string" ? eventType : null;
  }

  static plantIdFromDetail(detail: unknown): unknown {
    return AppShellQuickLogV2Entry.fieldFromDetail(detail, "plantId");
  }

  static tentIdFromDetail(detail: unknown): unknown {
    return AppShellQuickLogV2Entry.fieldFromDetail(detail, "tentId");
  }

  /**
   * Plant wins when both are present. A tent id with no plant stays `tent:`.
   * Anything else (an environment reading with neither id) is not a V2 target.
   */
  static targetKeyFromDetail(detail: unknown): string | null {
    return (
      AppShellQuickLogV2Entry.plantTargetKey(AppShellQuickLogV2Entry.plantIdFromDetail(detail)) ??
      AppShellQuickLogV2Entry.tentTargetKey(AppShellQuickLogV2Entry.tentIdFromDetail(detail))
    );
  }

  private static fieldFromDetail(detail: unknown, field: "plantId" | "tentId"): unknown {
    if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
    return (detail as { plantId?: unknown; tentId?: unknown })[field];
  }
}
