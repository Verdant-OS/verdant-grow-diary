/**
 * Retry presentation for a failed Pheno Hunt activity read.
 * Pure: no React, no I/O. The hook keeps status "error" while a retry is in
 * flight so the unavailable card and its Retry button stay mounted.
 */
import {
  PHENO_HUNT_ACTIVITY_RETRY,
  PHENO_HUNT_ACTIVITY_RETRYING,
} from "@/constants/phenoHuntTimelineCopy";

export class PhenoHuntActivityRetryRules {
  /** Same hunt, already failed, and this effect run is a reload rather than the first read. */
  static keepUnavailableDuringReload(
    huntId: string,
    activeHuntId: string | null,
    status: string,
    reloadTick: number,
  ): boolean {
    return activeHuntId === huntId && status === "error" && reloadTick > 0;
  }

  static buttonLabel(retrying: boolean): string {
    return retrying ? PHENO_HUNT_ACTIVITY_RETRYING : PHENO_HUNT_ACTIVITY_RETRY;
  }
}
