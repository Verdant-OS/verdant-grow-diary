# QUICKLOG-CONSENT-BANNER-SHEET-VER543-20261205

```text
TASK QUICKLOG-CONSENT-BANNER-SHEET-VER543-20261205  priority: P2  status: OPEN
goal: on a phone, with the analytics consent banner unanswered, Save in the Quick Log sheet can be scrolled above the banner, and tapping the banner's Accept or Decline answers it without closing the sheet or dropping the typed note. Quick Log only: every other dialog keeps today's banner behaviour.
why: VER-543 / GitHub #3203, simulated first-time-user phone audit FA-20261204-N3 (build ff464222, 393x852 emulation): banner covers Save; Decline closed the sheet, note lost, banner stayed up. Cheek, 2026-12-05 02:31 UTC: "Build it, Quick Log only".
cause: #3172 lifted the phone nav and FAB above the banner but QuickLogV2Sheet (Radix Dialog, side=bottom, max-h-[92vh] overflow-y-auto) got no banner-height room, so its last control sits under the fixed z-[100] banner. A modal Radix sheet sets body pointer-events:none; the banner is outside the sheet's layer, so its buttons cannot be tapped while the sheet is open and a tap falls through (inference: onto the backdrop, which dismisses).
fix: (1) src/lib/analyticsConsentBannerLayout.ts: ANALYTICS_CONSENT_BANNER_ATTRIBUTE + pure isInsideAnalyticsConsentBanner(target). (2) src/hooks/useAnalyticsConsentBannerReachable.ts: ref-counted store; only an open Quick Log sheet holds it. (3) AnalyticsConsentBanner.tsx: data attribute on the root; inline pointer-events:auto only while held. (4) QuickLogV2Sheet.tsx: holds reach while open and topmost (released when another modal, e.g. Ctrl/Cmd+K search, opens above it); onInteractOutside ignores banner-origin taps; ends with the existing banner-height spacer after Save.
branch: claude/project-thread-1eqlbm
base: verdant-grow-diary at ff464222acb7592cfcfc333dff04996323ae7626 (#3184)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3205 (#3205, draft)
commits: RED 7f62ff1d9b40074f4d2b50966d739176692f546c (helper, hook, tests; components unwired), fix 456d75a8a7b7412a8c2a9bf27a1e4306567005ac, then the review-fix commit (Copilot review 6199913043: topmost-layer release, reactive consent mock, this checkpoint).
head_observed: the review-fix commit; the PR body records its full SHA. Confirm with git rev-parse origin/claude/project-thread-1eqlbm before reviewing.
tests: new src/test/analytics-consent-banner-sheet-reach-rules.test.tsx (helper null-safety, ref-counted reach); new src/test/quick-log-v2-consent-banner-clash.test.tsx (Decline/Accept keep sheet + note, save nothing; backdrop still closes; banner reachable only while the sheet is open; spacer after Save; double-tap Save sends one save; note returns after reload; answered consent shows no banner and no strip; another Dialog keeps today's behaviour). No existing test edited.
red_green: RED measured in hosted CI, workflow_dispatch run 47468426688 at 7f62ff1d: shard 8 `Tests 4 failed | 193 passed (197)`, only the four new Decline/Accept/reach/spacer cases. GREEN: draft PRs skip the full suite, so GREEN is a workflow_dispatch run at the review-fix head (recorded in the PR body). The non-required dependency audit is red on this head and on #3200/#3201 (cross-spawn advisory 1251581; fix is draft #3202). Local vitest, tsc, lint BLOCKED (bun install --frozen-lockfile 403 on the pinned private registry; node_modules absent). Hosted CI is the gate. Prettier 3.9.6 (lockfile pin) from a scratch install on touched files only.
not_changed: banner copy, z-index, consent storage, useAnalyticsConsent, Quick Log save path and idempotency keys, #3105 repeat-note block, draft rules, ui/sheet.tsx, ui/dialog.tsx, MobileNav, FAB, other dialogs, schema/RLS/auth/edge/billing.
follow_ups: onboarding Quick Log jumping to the Dashboard (audit run 1) is separate. MOBILE-NAV-CONSENT-BANNER-CLEARANCE-20261204 still reads OPEN after #3172 merged, and the roster vs #3172 note on who merges disagree; both left out of this PR on purpose.
post_merge_check: once live /version.json reports the merged SHA, on a real phone in a private window (banner unanswered), signed in to the disposable test account on the fixture plant: open Quick Log, type a note, scroll to Save above the banner, tap Decline (banner goes, sheet and note stay), Save once (one entry, saved message shows). NOT_MEASURED until then.
gate: GATED (new src/test files): Seat A PASS + Seat C PASS at the exact head, Cheek's own-words yes naming the PR and SHA, then the Merge Steward queues. Agents do not approve, mark ready, enqueue or merge.
reviewer_seat: Seat A and Seat C; this Claude session (author), VReviewer and matt816cheek-bit excluded
reviewer_sha: none yet
session_state: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs9ozSf6ag2iiJMQ58MqErJy; no routines, no paused workflows, no production access
claimed_by: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs9ozSf6ag2iiJMQ58MqErJy), 2026-12-05 02:40 UTC
owner: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs9ozSf6ag2iiJMQ58MqErJy)
open_questions: keyboard access to the banner while Quick Log is open (Copilot thread on AnalyticsConsentBanner.tsx): the sheet's focus trap excludes the banner; pre-existing, not in this slice; proposal sent to Cheek.
last_updated: 2026-12-05 02:55 UTC, by Claude (holder)
```
