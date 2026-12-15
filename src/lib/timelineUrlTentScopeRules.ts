/**
 * Tent scope for Timeline while an in-app navigation is in flight.
 *
 * The compat location hooks keep the committed page until the navigation
 * resolves. Timeline can mount in that window and see the previous plant's
 * `tentId`. A one-shot seed from that read sticks after the timeline URL
 * commits, so the just-saved entry is fetched and then hidden.
 *
 * The URL tent applies only once the committed path is Timeline (or Logs).
 * A later committed tent id replaces it. The same URL tent does not, so a
 * grower's dropdown choice survives unrelated search updates.
 */

const TIMELINE_PATH = "/timeline";
const LOGS_PATH = "/logs";

export class TimelineUrlTentScope {
  static isTimelinePath(pathname: string | null | undefined): boolean {
    if (typeof pathname !== "string") return false;
    return (
      pathname === TIMELINE_PATH || pathname === LOGS_PATH || pathname.startsWith(`${LOGS_PATH}/`)
    );
  }

  static urlTentId(raw: string | null | undefined): string {
    if (typeof raw !== "string") return "";
    return raw.trim();
  }

  static resolve(input: {
    pathname: string | null | undefined;
    urlTentId: string | null | undefined;
    appliedUrlTentId: string | null;
    tentFilter: string;
  }): { tentFilter: string; appliedUrlTentId: string | null } {
    const urlTentId = TimelineUrlTentScope.urlTentId(input.urlTentId);
    if (!TimelineUrlTentScope.isTimelinePath(input.pathname)) {
      return {
        tentFilter: input.tentFilter,
        appliedUrlTentId: input.appliedUrlTentId,
      };
    }
    if (input.appliedUrlTentId === urlTentId) {
      return {
        tentFilter: input.tentFilter,
        appliedUrlTentId: input.appliedUrlTentId,
      };
    }
    return { tentFilter: urlTentId, appliedUrlTentId: urlTentId };
  }
}
