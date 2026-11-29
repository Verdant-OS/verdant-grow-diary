```text
TASK QUICKLOG-V2-CLIENT-NAV-3136  priority: P1  status: OPEN
goal: Fix #3136 client navigation into ?open=quick-log and the V2 handoff fields that already have a V2 home.
why: The arrival navigation consumed keepScopedLogOpenRef, so the marker-stripping replace closed the sheet. Prefill set the same ref with no navigation.
branch: cursor/quick-log-v2-open-handoff-ae8e
base: verdant-grow-diary
pr: see the pull request opened from this branch
head_sha: 2f0b8649acd9337f88aee9b530508481c0fd4e44
state: implemented
current_step: tests passed locally; push and open the PR
next_action: independent exact-head review; do not merge from this seat
post_merge_check: client Link from /dashboard to /plants/:id?open=quick-log leaves Quick Log V2 open on the live SHA
active_writer: Grok (this cloud agent)
decisions: Exempt only the marker-strip location identity. Prefill clears that exemption. Tent-only prefills use tent:. Starter volume seeds an empty Water form. Confirmed water save clears a matching public-starter revision. Harvest, photo, and training stay unmapped because V2 actions are water|note|feed. Environment targets with neither plant nor tent stay unmapped because V2 targets are plant|tent.
tried_and_rejected: A boolean ref is consumed by the arrival key change, which is the bug.
commands: bunx vitest run src/test/app-shell-quick-log-client-nav-3136.test.tsx src/test/quick-log-v2-sheet-draft-prefill-precedence-3136.test.tsx src/test/app-shell-mobile-quick-log-routing.test.tsx --reporter=dot
files_touched: src/components/AppShell.tsx, src/components/QuickLogV2Sheet.tsx, src/lib/appShellQuickLogV2Entry.ts, src/test/app-shell-quick-log-client-nav-3136.test.tsx, src/test/quick-log-v2-sheet-draft-prefill-precedence-3136.test.tsx, this file
files_remaining: none in this slice
blockers: none
open_questions: product choice for harvest/photo/training actions and environment-only targets
gotchas: scorer-locked tests and the two red e2e specs were not edited
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3136
artifacts: none
reviewer_seat:
reviewer_sha:
session_state: cloud agent on this branch
claimed_by: Grok, 2026-11-29 16:22 UTC
owner: Grok
last_updated: 2026-11-29 11:22 CT, by Grok
```
