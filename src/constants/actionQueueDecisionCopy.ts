/**
 * Wording for the Action Queue decision pop-ups (approve, reject, simulate,
 * mark complete, cancel), shared by the list page and the action page.
 *
 * Copy only. Each effect line says what the decision records and that no
 * equipment command is sent. Each "after" line matches the transitions the
 * server allows: nothing returns to review, and rejected, completed and
 * cancelled actions are final.
 *
 * Approve has no effect line here: the pages start it with
 * APPROVE_DIALOG_REASSURANCE and add the next step below.
 */

const FINAL_LINE = "This is final. It can't be reopened.";

/** Follows APPROVE_DIALOG_REASSURANCE in the approve pop-up. */
export const ACTION_DECISION_APPROVE_NEXT_STEP = "You do the work yourself, then mark it complete.";

export const ACTION_DECISION_EFFECT = {
  reject: "This turns the suggestion down. No equipment command is sent.",
  simulate:
    "This marks the action as simulated. Nothing in your grow changes, and no equipment command is sent.",
  complete:
    "This records that you did the work yourself, outside Verdant. No equipment command is sent.",
  cancel: "This records that you decided not to go ahead. No equipment command is sent.",
} as const;

export const ACTION_DECISION_AFTER = {
  approve: "You can't move it back to review. You can still cancel it later.",
  reject: FINAL_LINE,
  simulate: "You can still approve, complete or cancel it later.",
  complete: FINAL_LINE,
  cancel: FINAL_LINE,
} as const;

/**
 * Dismiss button wording where "Cancel" would mislead. The cancel pop-up can't
 * offer "Cancel" beside "Cancel Action"; the others keep "Cancel".
 */
export const ACTION_DECISION_DISMISS: Partial<Record<keyof typeof ACTION_DECISION_AFTER, string>> =
  {
    cancel: "Keep action",
  };

export const ACTION_DECISION_SAVING_LABEL = "Saving…";

/**
 * The server refuses a second record for the same decision, so a retry after
 * a lost answer is safe. This never claims that nothing was saved.
 */
export const ACTION_DECISION_UNCONFIRMED_SAVE =
  "We couldn't confirm that this saved. Your note is still here. Try again. It won't be recorded twice.";

export const ACTION_DECISION_DETAILS_LABEL = "Action details";

export const ACTION_DECISION_LINE_LABEL = {
  action: "Action",
  subject: "For",
  target: "Target",
  risk: "Risk",
  reason: "Why",
  source: "Source",
} as const;

export const ACTION_DECISION_MISSING = {
  action: "No change was written for this action",
  subject: "No plant or tent recorded",
  reason: "No reason recorded",
} as const;
