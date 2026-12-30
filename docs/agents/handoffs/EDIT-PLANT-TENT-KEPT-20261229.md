# EDIT-PLANT-TENT-KEPT-20261229

```text
TASK EDIT-PLANT-TENT-KEPT-20261229  priority: P1  status: OPEN
goal: Saving an unrelated edit in Edit Plant never takes the plant out of its tent because the tent list had not loaded.
why: The 2026-12-25 code audit reported it and it is present in the code at de932837d4490b715b834bed62f2882441a04dce. EditPlantDialog read useTents() with a default of [], so "still loading" and "failed" looked like "no tents": the picker normalised to "none" and every save wrote tent_id: null. Tents arriving late also reset the whole form.
branch: claude/project-thread-7vlztw
base: verdant-grow-diary at de932837d4490b715b834bed62f2882441a04dce (#3324)
checkout: git fetch origin claude/project-thread-7vlztw && git switch claude/project-thread-7vlztw
pr: NOT_MEASURED (opened after the first push; see the branch)
head_sha: read the remote branch head; this file is part of the branch
state: pushed; PR #3326 is ready for review (out of draft since 2026-12-29 6:08 PM CT), not merged
current_step: fix and tests written
next_action: read the CI run dispatched on this branch; when green, request one eligible independent review at the exact head. Keep draft until Matthew's word.
post_merge_check: after live /version.json reports the merge SHA, on a QA-SYNTH plant that is in a tent, block the tents request in the browser, open Edit Plant, rename the plant, save, unblock, reload, and confirm the plant is still in its tent. NOT_MEASURED until then.
active_writer: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
decisions: (1) tent_id is left out of the update until the tent list is known. (2) Once the list is known the save writes tent_id as before, including null for a stored tent the list does not contain, because an update that re-sends a stale tent_id is rejected by RLS. (3) "Known" means the query holds data; a failed background refresh with cached tents still counts as known. (4) Tents arriving after the dialog opens update only the picker, and keep a choice the grower already made. (5) The picker is disabled until tents are known, and a failed read shows one line saying the save keeps the current tent. (6) An empty value from the picker is ignored: it is never a grower's choice.
tried_and_rejected: leaving tent_id out whenever it is unchanged. plant-edit-health-preservation.test.tsx pins tent_id in the payload on an unrelated edit, and that behaviour is not the bug.
behavior_change: Edit Plant saved before tents load, or after the tent read fails, no longer changes the plant's tent. The tent picker is disabled in that state. Late tents no longer erase typed edits.
not_in_scope: a Try again button for the tent read; archived tents (a plant in an archived tent is still cleared on save, as before); AssignTentDialog.
scorer_lock: no existing test changed.
tests: new src/test/plant-edit-tent-update-rules.test.ts (6 cases) and src/test/plant-edit-tent-list-not-loaded.test.tsx (6 cases, rendered dialog).
environment: `bun install --frozen-lockfile` is BLOCKED here (bun.lock tarballs on a private registry return 403), so vitest did not run locally. The pure rules file ran under `bun test` with the import path rewritten: 6 pass, 0 fail. The rendered tests are measured by CI only.
commands: bunx vitest run src/test/plant-edit-tent-update-rules.test.ts src/test/plant-edit-tent-list-not-loaded.test.tsx src/test/plant-edit-save-rules.test.ts src/test/plant-edit-health-preservation.test.tsx src/test/plant-edit-type-preservation.test.tsx; bun run typecheck; bun run lint
files_touched: src/lib/plantEditSaveRules.ts; src/components/EditPlantDialog.tsx; the two test files; this file
files_remaining: none for this slice
blockers: none for the build; merge needs an independent exact-head PASS and Matthew's yes naming the PR and full SHA.
open_questions: none
collision_audit: at the first push on 2026-12-29 none of the 12 open PRs touched these source files, and no open handoff named them. Overlap since then: PR #3327 (open, https://github.com/Verdant-OS/verdant-grow-diary/pull/3327, head 463ed8bc2c92aad20b8a0623f8d7e7119ea88d0d) also edits src/components/EditPlantDialog.tsx, in the tent loading code and the tent picker. Whichever merges second needs a manual conflict resolution, and the two PRs' tests disagree on whether tent_id is sent while tents are unknown.
links: audit row "Plants can lose their tent when tents are still loading"
reviewer_seat: none requested
reviewer_sha: NOT_MEASURED
session_state: four more audit fixes follow, one PR each: GrowTargetsEditor failed load, EntryEditDialog detail types, csvParser unit guess, PhenoStressTestingSection failed save.
claimed_by: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c, 2026-12-29 20:02 UTC
owner: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
last_updated: 2026-12-29, by Claude thread session
```
