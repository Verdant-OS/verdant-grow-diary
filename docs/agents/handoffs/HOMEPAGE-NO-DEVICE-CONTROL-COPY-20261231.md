# HOMEPAGE-NO-DEVICE-CONTROL-COPY-20261231

```text
TASK HOMEPAGE-NO-DEVICE-CONTROL-COPY-20261231  priority: other  status: OPEN
goal: the homepage trust card says plainly that Verdant does not control equipment
why: "No device control by default" reads like a setting a grower could switch on, and "does not blindly automate" leaves room for automation that is not blind. Verdant has no device control. Matthew picked "Fix the homepage first" on 2026-12-31 20:05 UTC
scope: two strings in VERDANT_TRUST (src/constants/verdantPositioningCopy.ts), one new test, this file, and one pin in a locked test once Matthew unlocks it. No layout, schema, auth, RLS, edge function, Action Queue or other copy change
branch: claude/homepage-no-device-control-wording-fwlgmx
base: verdant-grow-diary at cf8c941bf6f974df37f2fbd3bb8da1a8800cf2b8
checkout: git fetch origin claude/homepage-no-device-control-wording-fwlgmx && git switch claude/homepage-no-device-control-wording-fwlgmx
pr: see the pull request for this branch (draft)
head_sha: see the pull request head
state: BLOCKED on one locked test pin
current_step: the copy and the new test are in; src/test/verdant-positioning-copy.test.ts line 64 still pins the old bullet, so that one test fails at this head
next_action: after Matthew unlocks src/test/verdant-positioning-copy.test.ts in his own words, change line 64 to toContain("No device control") and nothing else in that file, push, dispatch ci.yml on the branch, then ask Seat A for an exact-head review
post_merge_check: once https://verdantgrowdiary.com/version.json reports the merge SHA, the signed-out homepage card "Built so the grower stays the decision-maker." shows "No device control" and "It does not control lights, fans, irrigation, humidifiers, or other equipment." at phone size
active_writer: Claude (project thread "Fix the homepage's device control wording")
decisions: the new body sentence matches section 3 of the Terms. "No blind automation" stays because it is pinned and true
tried_and_rejected: none
commands: bun test ./src/test/homepage-no-device-control-copy.test.ts ./src/test/verdant-positioning-copy.test.ts ./src/test/demo-entry-copy-safety.test.ts
files_touched: src/constants/verdantPositioningCopy.ts, src/test/homepage-no-device-control-copy.test.ts (new), docs/agents/handoffs/HOMEPAGE-NO-DEVICE-CONTROL-COPY-20261231.md (new)
files_remaining: src/test/verdant-positioning-copy.test.ts, line 64 only (scorer-locked)
blockers: the unlock above. Local vitest, tsc, eslint, prettier and a rendered look are NOT_MEASURED: node_modules is absent and the project's packages were not installed
open_questions: two other public lines have a similar problem and are left alone. src/pages/TermsOfService.tsx line 106 ("will not execute automated device actions without your explicit approval") and src/pages/HardwareIntegrations.tsx line 272 ("never automate their equipment without explicit approval")
gotchas: bun's own runner stands in for vitest here. The new test fails 3 of 3 on the old copy and passes 3 of 3 on the new
reviewer_seat: Seat A, not requested yet
reviewer_sha: none
session_state: no routines, no paused workflows
claimed_by: Claude, 2026-12-31 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-31, by Claude
```
