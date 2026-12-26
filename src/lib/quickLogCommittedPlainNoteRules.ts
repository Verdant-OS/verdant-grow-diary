/**
 * Classify a committed Quick Log V2 note from the payload that was actually
 * saved. Live form state is empty after a restored retry, so it cannot tell a
 * structured, photo, or maturity note from a plain note.
 */

import { isPlainNoteSavePayload } from "@/lib/quickLogNoteSaveRules";

export class QuickLogCommittedPlainNoteRules {
  static isCommittedPlainNote(input: {
    payload: unknown;
    attachments?: { photo?: boolean; video?: boolean } | null;
    uploadedPath?: string | null;
  }): boolean {
    if (!isPlainNoteSavePayload(input.payload)) return false;
    if (input.attachments?.photo === true || input.attachments?.video === true) return false;
    if (typeof input.uploadedPath === "string" && input.uploadedPath.trim().length > 0) {
      return false;
    }
    const details = QuickLogCommittedPlainNoteRules.detailsOf(input.payload);
    if (!details) return true;
    if (QuickLogCommittedPlainNoteRules.hasPresentField(details, "photo_url")) return false;
    if (QuickLogCommittedPlainNoteRules.hasPresentField(details, "manual_sensor_snapshot")) {
      return false;
    }
    if (QuickLogCommittedPlainNoteRules.hasPresentField(details, "maturity_evidence")) {
      return false;
    }
    return true;
  }

  private static detailsOf(payload: unknown): Record<string, unknown> | null {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
    const details = (payload as { p_details?: unknown }).p_details;
    if (!details || typeof details !== "object" || Array.isArray(details)) return null;
    return details as Record<string, unknown>;
  }

  private static hasPresentField(details: Record<string, unknown>, key: string): boolean {
    const value = details[key];
    return value !== undefined && value !== null && value !== "";
  }
}
