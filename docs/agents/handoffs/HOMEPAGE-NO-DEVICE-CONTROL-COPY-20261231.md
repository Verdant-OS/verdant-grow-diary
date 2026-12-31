# HOMEPAGE-NO-DEVICE-CONTROL-COPY-20261231

```text
TASK HOMEPAGE-NO-DEVICE-CONTROL-COPY-20261231  priority: other  status: OPEN
goal: the homepage trust card says plainly that Verdant does not control equipment
why: "No device control by default" reads like a setting a grower could switch on, and "does not blindly automate" leaves room for automation that is not blind. Verdant has no device control. Matthew picked "Fix the homepage first" on 2026-12-31 20:05 UTC
scope: two strings in VERDANT_TRUST (src/constants/verdantPositioningCopy.ts), one new test, this file, and one pin in a locked test under Matthew's unlock. No layout, schema, auth, RLS, edge function, Action Queue or other copy change
branch: claude/homepage-no-device-control-wording-fwlgmx
base: verdant-grow-diary at cf8c941bf6f974df37f2fbd3bb8da1a8800cf2b8
checkout: git fetch origin claude/homepage-no-device-control-wording-fwlgmx && git switch claude/homepage-no-device-control-wording-fwlgmx
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3352 (draft)
head_sha: the commit that carries this update; the one before it is f4450e55d3f2d8d9dda432c0d55e6fab5c06285f
state: Copy, new test and the unlocked pin are in. Stays a draft
current_step: ci.yml dispatched on the branch after this push; read the required checks on the pull request head
next_action: independent exact-head review by Seat A, then Matthew's approval and his yes naming the PR and full SHA. No ready, queue or merge before that
post_merge_check: once https://verdantgrowdiary.com/version.json reports the merge SHA, the signed-out homepage card "Built so the grower stays the decision-maker." shows "No device control" and "It does not control lights, fans, irrigation, humidifiers, or other equipment." at phone size
active_writer: Claude (project thread "Fix the homepage's device control wording")
decisions: the new body sentence matches section 3 of the Terms. "No blind automation" stays because it is pinned and true. Scorer unlock: src/test/verdant-positioning-copy.test.ts, line 64 only, on Matthew's words of 2026-12-31 20:33 UTC in the main chat, "Unlock src/test/verdant-positioning-copy.test.ts for PR #3352 only."
tried_and_rejected: none
commands: bun test ./src/test/homepage-no-device-control-copy.test.ts ./src/test/verdant-positioning-copy.test.ts ./src/test/demo-entry-copy-safety.test.ts
files_touched: src/constants/verdantPositioningCopy.ts, src/test/verdant-positioning-copy.test.ts (unlocked, line 64), src/test/homepage-no-device-control-copy.test.ts (new), docs/agents/handoffs/HOMEPAGE-NO-DEVICE-CONTROL-COPY-20261231.md (new)
files_remaining: none
blockers: none for the change. Local vitest, tsc, eslint, prettier and a rendered look at 393 by 852 are NOT_MEASURED: node_modules is absent and the project's packages were not installed
open_questions: two other public lines have a similar problem and are left alone. src/pages/TermsOfService.tsx line 106 ("will not execute automated device actions without your explicit approval") and src/pages/HardwareIntegrations.tsx line 272 ("never automate their equipment without explicit approval")
gotchas: bun's own runner stands in for vitest here. The new test fails 3 of 3 on the old copy and passes 3 of 3 on the new
reviewer_seat: Seat A, request goes through Matthew
reviewer_sha: none
session_state: no routines, no paused workflows
claimed_by: Claude, 2026-12-31 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-31, by Claude
```
