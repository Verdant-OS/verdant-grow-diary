# MOBILE-NAV-CONSENT-BANNER-CLEARANCE-20261204

```text
TASK MOBILE-NAV-CONSENT-BANNER-CLEARANCE-20261204  priority: P2  status: CLOSED
closed: merged to verdant-grow-diary 2026-12-04 17:28 UTC as f355d557c05fcd0db6af96408bdc1d045fa517d0 (final PR head 26743aba1d1f05905be5efc855bd43f7735f7ea2), merged by the shared cheekhimself account. Closed 2026-12-05 on Cheek's request in the VER-543 thread. post_merge_check below is still NOT_MEASURED.
goal: on a phone, the bottom nav (Tent, Log, Timeline, More), the Quick Log FAB and the More sheet stay tappable while the analytics consent banner is showing, without hiding or weakening the consent choice.
why: Cheek's browser agent, read-only phone pass on his own account (2026-12-04 ~10:02 UTC): the cookie banner covers the bottom menu, so More, Timeline and Log could not be tapped without answering it first. Desktop pass (10:08 UTC): desktop sidebar is fine; phone only.
cause: AnalyticsConsentBanner is fixed bottom-0 z-[100]; MobileNav is fixed bottom-2 z-30 and the FAB fixed bottom 5rem z-40. The banner already publishes its measured height as --analytics-consent-banner-offset, but only body padding used it; fixed elements ignore body padding.
fix: src/lib/analyticsConsentBannerLayout.ts gains ANALYTICS_CONSENT_BANNER_LIFT_CLASS (mb-[var(--analytics-consent-banner-offset,0px)]) and ANALYTICS_CONSENT_BANNER_SPACER_CLASS. MobileNav and the AppShell mobile FAB add the lift class (margin moves a bottom-anchored fixed box up by the banner's height; 0px when the banner is gone). The More sheet's scroll region ends with an aria-hidden banner-height spacer so its last row can scroll above the banner. Banner markup, copy, z-index, buttons and consent storage are unchanged. All three elements are md:hidden or phone-only.
branch: claude/project-thread-3g8wps
base: verdant-grow-diary at 440e075d (feat(guides) #3168)
pr: #3172 (open, marked ready by Cheek 2026-12-04 10:33 UTC). Commits: 42230e61 (RED: constants + tests), 84ea5309 (fix), then this docs-only commit. Head = the PR's head on GitHub.
tests: new src/test/mobile-shell-consent-banner-clearance.test.tsx (class contract vs the published property; nav carries the lift; More region ends with the spacer); new src/test/mobile-quick-log-fab-consent-banner-lift.test.tsx (FAB keeps bottom 5rem and adds the lift). No locked scorer modified (scorer-lock --report clean); the More sheet's pinned max-h and pb classes are untouched on purpose.
red_green: local vitest BLOCKED: bun install --frozen-lockfile gets 403 from the agent proxy on the pinned private registry (europe-west4-npm.pkg.dev), node_modules absent. RED measured in hosted CI: workflow_dispatch run 47317141624 on 42230e61, only shards 12 and 30 red, only the 3 new component tests (2 failed | 131 passed; 1 failed | 287 passed). GREEN at 84ea5309: 32/32 shards, 35/35 pinned required checks; Seat A counted 38 success + 1 skipped of 39 live contexts. Non-required dependency audit red on this head and base 440e075d (dompurify advisory 1251537); no dependency changed here.
browser_proof: NOT_MEASURED. No Chromium in this container. Post-merge check below.
collision_check: open PR #3153 (AI Plant Check labels) edits MobileNav.tsx lines ~35 and ~119 and mobile-nav.test.tsx; this change touches other hunks. No other open PR touches MobileNav, AppShell or the banner.
not_changed: schema, RLS, auth, edge functions, billing, analytics loading, consent storage, banner copy, desktop layout, toast offsets.
follow_ups (not in this PR): phone toasts sit at 9.5rem and can overlap the banner while it shows; desktop QuickLogV2Fab at md:bottom-6 may sit under the shorter desktop banner (desktop pass reported no problem).
commands: bunx vitest run src/test/mobile-shell-consent-banner-clearance.test.tsx src/test/mobile-quick-log-fab-consent-banner-lift.test.tsx src/test/mobile-nav.test.tsx src/test/mobile-quick-log-fab-clearance-2205.test.tsx src/test/mobile-quick-log-single-fab.test.ts src/test/app-shell-accessibility.test.ts src/test/analytics-consent-banner-layout.test.tsx --reporter=dot ; bun run typecheck ; bun run lint
post_merge_check: once live /version.json reports the merged SHA, on a 375px phone in a private window (banner unanswered), signed in to the test account: tap More, Timeline and Log without answering the banner; open More and scroll to Invite a Grower above the banner. NOT_MEASURED until then.
gate: GATED (two new src/test files): Seat A PASS + Seat C PASS + Cheek's own-words yes naming #3172 and the exact head SHA, then UK Cheese merges. Not the routine single-seat path. Confirmed 2026-12-05 (Cheek: "UK Cheese merges"); the roster now names UK Cheese as Merge Steward to match.
reviewer_seat: Seat A (Sour Diesel) and Seat C (Durban Poison), not this session; this Claude session (author), VReviewer and matt816cheek-bit excluded
reviewer_sha: Seat A FAIL 0/1/2 at 84ea53092d2a937d7d5a59bc301545c802bbbe58 (review 6188021976; docs findings only, fixed in the next commit, which voids that verdict). Seat C: none yet.
session_state: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs9s3ovGGCq9X6hXLRnKqMSM; no routines, no paused workflows
claimed_by: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs9s3ovGGCq9X6hXLRnKqMSM)
owner: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs9s3ovGGCq9X6hXLRnKqMSM)
last_updated: 2026-12-05 03:00 UTC, by Claude (VER-543 thread session, closing on Cheek's request; not the original holder)
```
