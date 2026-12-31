/**
 * Copy for the Pheno Hunt section on the Timeline. A failed activity read is
 * unavailable history, never "no activity", so it gets its own message.
 */
export const PHENO_HUNT_ACTIVITY_HEADING = "Pheno activity" as const;

export const PHENO_HUNT_ACTIVITY_UNAVAILABLE =
  "Pheno activity couldn't load right now. Your hunt history is not lost." as const;

export const PHENO_HUNT_ACTIVITY_RETRY = "Retry" as const;

export const PHENO_HUNT_ACTIVITY_RETRYING = "Retrying…" as const;

export const PHENO_HUNT_ACTIVITY_RETRY_LABEL = "Retry loading pheno activity" as const;
