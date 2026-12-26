# QUICK-LOG-TARGET-BUTTONS-20261225

```text
TASK QUICK-LOG-TARGET-BUTTONS-20261225  priority: other  status: OPEN
goal: in the Quick Log sheet, a grower switches the log between the whole tent and any plant in it with one tap. The typed entry stays, and the save goes to the button shown as pressed
why: the target was only in a dropdown, so logging several plants in one tent took at least two taps per plant. Matthew, 2026-12-25 13:36 UTC, on a ten-idea list: "trim Week 1 to just #1–#3 for a tighter first pass". #1 and #2 are already live; this is the part of #3 that is not
scope: one pure rules file, one presenter, the wiring in QuickLogV2Sheet.tsx, two new test files, this entry. No database, edge-function, schema, RLS, auth, billing or lockfile change. No locked test edited. The Timeline is not touched
branch: claude/quick-log-target-buttons
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333, with PR #3242 head 485818fbc8962b28c6efcb785cfee6da341412f3 merged in (merge commit e989357e7804aab730e803904553c7f7d54dcea4)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3294
head_sha: code head 83e9c4630bc7ce8d23ba7f247c04550c35d33fb2; this file is committed after it. Read the current head on GitHub (a file cannot name its own commit)
state: draft PR
next_action: read CI at the head; one independent exact-head review; Matthew's word to leave draft; #3242 lands first; Matthew's yes naming the PR and the full SHA; the Merge Steward queues
post_merge_check: after publish, once /version.json reports the merge SHA, with the fixture account on a phone-size window: open a tent with two or more plants, open Quick Log, tap a plant button, save a tagged [smoke <timestamp>] note, reload, and find it on that plant and not on the other one. NOT_MEASURED until then
active_writer: Claude (target buttons session), sole writer
decisions: (1) the buttons call the dropdown's own change handler, so a switch keeps and clears exactly what the dropdown does. (2) they list targets and never choose one; what is preselected is unchanged. (3) the row follows the selected target's tent, otherwise the tent the sheet was opened from; no tent, no row. (4) the row hides when there is nothing to switch between. (5) names wrap and are never cut, because two long names can share a start. (6) a full tent scrolls inside a box about three and a half rows tall, so the form below stays reachable. (7) buttons are off while a save runs or waits for its exact retry, like the dropdown, and absent while plants or tents load
tried_and_rejected: a single sideways-scrolling row (hides plants off screen, and the pressed one can be out of sight); cutting long names; removing the dropdown (it is the way to other tents and grows)
commands: bun test src/test/quick-log-target-buttons-rules.test.ts; bunx vitest run src/test/quick-log-target-buttons-rules.test.ts src/test/quick-log-target-buttons-sheet.test.tsx --reporter=dot
files_touched: src/components/QuickLogTargetButtons.tsx (new); src/components/QuickLogV2Sheet.tsx; src/lib/quickLogTargetButtonRules.ts (new); src/test/quick-log-target-buttons-rules.test.ts (new); src/test/quick-log-target-buttons-sheet.test.tsx (new); this file
files_remaining: none
blockers: dependencies are not installed in the authoring container, so vitest, the project typecheck, eslint and a browser did not run there; CI is the evidence. Phone-size look: NOT_MEASURED
open_questions: (a) a tent with exactly one active plant opens Quick Log on that plant, not on Whole tent (existing rule, unchanged here); the idea text asked for Whole tent first. Matthew decides. (b) in Water, the volume prefilled from plant A stays in the box after a switch to plant B (existing dropdown behaviour, unchanged here; easier to meet with one-tap switching). Not fixed in this slice
gotchas: until #3242 lands, the PR diff also shows its ten files; review the commits after e989357e. #3288 and #3279 also change QuickLogV2Sheet.tsx and merge cleanly with this branch. #3240 conflicts there with #3242 itself (sheet class and error block), not with these buttons
reviewer_seat: Reviewer A, or another eligible non-contributing reviewer under OWNERSHIP.md (excludes this session)
reviewer_sha: none yet
session_state: this session holds the branch. No routines. No paused workflows
claimed_by: Claude (target buttons session), 2026-12-25 13:40 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-25 07:47 CT, by Claude
```
