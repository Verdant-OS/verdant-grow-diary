/**
 * Copy for the plant page Blueprint card when the server plan check could not
 * finish. Pinned here so tests assert exact strings.
 *
 * Shown only to a grower the client already believes is on Craft or Founder,
 * when the server check errored or could not read the plan. A real "no plan"
 * verdict still shows the upgrade card.
 */
export const BLUEPRINT_ACCESS_CHECK_FAILED_COPY = {
  title: "We couldn't confirm your plan",
  body: "Blueprint stays hidden until we can check your plan. Your plan has not changed.",
  retry: "Retry",
} as const;
