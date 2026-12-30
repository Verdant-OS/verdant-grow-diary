# QUICK-LOG-TARGET-BUTTONS-20261225

```text
TASK QUICK-LOG-TARGET-BUTTONS-20261225  priority: other  status: OPEN
goal: in the Quick Log sheet, a grower switches the log between the whole tent and any plant in it with one tap. The typed entry stays, the save goes to the button shown as pressed, and a water amount filled in from one target's last watering never follows to another target
why: the target was only in a dropdown, so logging several plants in one tent took at least two taps per plant. Matthew, 2026-12-25 13:36 UTC, on a ten-idea list: "trim Week 1 to just #1–#3 for a tighter first pass". #1 and #2 are already live; this is the part of #3 that is not
scope: two pure rules files, one presenter, the wiring in QuickLogV2Sheet.tsx, one optional field in the unsaved-entry rules, four new test files, this entry. No database, edge-function, schema, RLS, auth, billing or lockfile change. No locked test edited. The Timeline is not touched
branch: claude/quick-log-target-buttons
base: verdant-grow-diary at 0d30789da92956a4c8d1e36cdb4d68a185c6c9e7, merged in by db8f539b90c64dd01e7b300fe5a544659c02ed48. It holds #3242 and #3317
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3294
head_sha: fix head 0e0891f05f6ae65c8e47e258f7783afbded320e2; this file is committed after it. Read the current head on GitHub (a file cannot name its own commit)
state: open, out of draft. The review and the approval at 2d211f40fd1eeafd7288687c167cc49cb0f97f7b are for the old version and do not carry over
next_action: hosted CI green at the PR head; one fresh independent exact-head review (Seat A); Matthew's approval at that head; Matthew's yes naming the PR and the full SHA; the Merge Steward queues
post_merge_check: after publish, once /version.json reports the merge SHA, with the fixture account on a phone-size window: (1) open a tent with two or more plants, open Quick Log, tap a plant button, save a tagged [smoke <timestamp>] note, reload, and find it on that plant and not on the other one; (2) on a plant that was watered before, choose Water, see its last amount filled in, tap a plant that was never watered, and see an empty box. NOT_MEASURED until then
active_writer: Claude (target buttons session), sole writer
decisions: (1) the buttons call the dropdown's own change handler, so a switch keeps and clears exactly what the dropdown does. (2) they list targets and never choose one; what is preselected is unchanged. (3) the row follows the selected target's tent, otherwise the tent the sheet was opened from; no tent, no row. (4) the row hides when there is nothing to switch between. (5) names wrap and are never cut, because two long names can share a start. (6) a full tent scrolls inside a box about three and a half rows tall, so the form below stays reachable. (7) buttons are off while a save runs or waits for its exact retry, like the dropdown, and absent while plants or tents load. (8) Matthew, 2026-12-27 17:27 UTC, on the carried-over water amount: "Fix it first". The sheet remembers which target a filled-in amount came from. On a target change an untouched copy is cleared, and the new target's own last amount applies if it has one. A typed amount stays, and so does a filled-in amount the grower changed; the changed one loses the "Prefilled from last watering" label on the new target. pH, EC, runoff and the other water fields stay, as before. (9) the same holds for an unsaved entry restored after a close, and for a Repeat last watering amount that is waiting for its large-amount check
tried_and_rejected: a single sideways-scrolling row (hides plants off screen, and the pressed one can be out of sight); cutting long names; removing the dropdown (it is the way to other tents and grows)
commands: bun test src/test/quick-log-target-buttons-rules.test.ts src/test/quick-log-water-prefill-target-rules.test.ts; bunx vitest run src/test/quick-log-target-buttons-rules.test.ts src/test/quick-log-target-buttons-sheet.test.tsx src/test/quick-log-water-prefill-target-rules.test.ts src/test/quick-log-water-prefill-target-switch.test.tsx --reporter=dot
files_touched: src/components/QuickLogTargetButtons.tsx (new); src/components/QuickLogV2Sheet.tsx; src/lib/quickLogTargetButtonRules.ts (new); src/lib/quickLogWaterPrefillTargetRules.ts (new); src/lib/quickLogObservationDraftRules.ts; src/test/quick-log-target-buttons-rules.test.ts (new); src/test/quick-log-target-buttons-sheet.test.tsx (new); src/test/quick-log-water-prefill-target-rules.test.ts (new); src/test/quick-log-water-prefill-target-switch.test.tsx (new); this file
red_green: the water amount tests without the fix are at c7acf2b2547acf39967c755ad5b800703e77e4a5 (branch claude/quick-log-water-prefill-red-proof, kept only as proof, never merge it), CI run 52148002691; read which cases fail there. GREEN is the PR's own CI at the head; results are on the PR
files_remaining: none
blockers: dependencies are not installed in the authoring container, so vitest, the project typecheck, eslint and a browser did not run there; CI is the evidence. Phone-size look: NOT_MEASURED
open_questions: (a) a tent with exactly one active plant opens Quick Log on that plant, not on Whole tent (existing rule, unchanged here); the idea text asked for Whole tent first. Matthew decides. (b) closed by decision (8)
gotchas: #3317 (Repeat last watering refresh) is in the base; it changes no file this PR changes. #3316 also edits QuickLogV2Sheet.tsx, one condition in the plain-note check, far from these lines
reviewer_seat: Reviewer A, or another eligible non-contributing reviewer under OWNERSHIP.md (excludes this session)
reviewer_sha: none yet
session_state: this session holds the branch. No routines. No paused workflows
claimed_by: Claude (target buttons session), 2026-12-25 13:40 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-27 11:52 CT, by Claude
```
