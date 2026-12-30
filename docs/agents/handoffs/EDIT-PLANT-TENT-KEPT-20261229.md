# EDIT-PLANT-TENT-KEPT-20261229

```text
TASK EDIT-PLANT-TENT-KEPT-20261229  priority: P1  status: OPEN
goal: Saving an unrelated edit in Edit Plant never takes the plant out of its tent because the tent list had not loaded.
why: The 2026-12-25 code audit reported it and it is present in the code at de932837d4490b715b834bed62f2882441a04dce. EditPlantDialog read useTents() with a default of [], so "still loading" and "failed" looked like "no tents": the picker normalised to "none" and every save wrote tent_id: null. Tents arriving late also reset the whole form.
branch: claude/project-thread-7vlztw
base: verdant-grow-diary at 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c (#3327), merged into this branch; first built on de932837d4490b715b834bed62f2882441a04dce (#3324)
checkout: git fetch origin claude/project-thread-7vlztw && git switch claude/project-thread-7vlztw
pr: #3326 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3326)
head_sha: read the remote branch head; this file is part of the branch
state: ready for review (out of draft since 2026-12-29 6:08 PM CT), not merged; live branch merged in after #3327 landed
current_step: conflict with #3327 in src/components/EditPlantDialog.tsx resolved, keeping this PR's tent approach; #3327's unloaded-list test now expects the same behaviour
next_action: follow the required checks at the new exact head; then a full Seat A review and a Seat C review at that head, Matthew's yes naming the PR and full SHA, and the mcheekostick-web approval at that head.
post_merge_check: after live /version.json reports the merge SHA, on a QA-SYNTH plant that is in a tent, block the tents request in the browser, open Edit Plant, rename the plant, save, unblock, reload, and confirm the plant is still in its tent. NOT_MEASURED until then.
active_writer: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
decisions: (1) tent_id is left out of the update until the tent list is known. (2) Once the list is known the save writes tent_id as before, including null for a stored tent the list does not contain, because an update that re-sends a stale tent_id is rejected by RLS. (3) "Known" means the query holds data; a failed background refresh with cached tents still counts as known. (4) Tents arriving after the dialog opens update only the picker, and keep a choice the grower already made. (5) The picker is disabled until tents are known, and a failed read shows one line saying the save keeps the current tent. (6) An empty value from the picker is ignored: it is never a grower's choice. (7) Over #3327's version, which re-sends the stored tent while tents are unknown, this PR's version stays: leaving tent_id out keeps whatever tent the database holds, cannot undo a move made in another tab, and cannot be rejected by RLS for a stale tent. #3327's rule that cached tents with a failed refetch count as known is the same rule as (3).
tried_and_rejected: leaving tent_id out whenever it is unchanged. plant-edit-health-preservation.test.tsx pins tent_id in the payload on an unrelated edit, and that behaviour is not the bug.
behavior_change: Edit Plant saved before tents load, or after the tent read fails, no longer changes the plant's tent. The tent picker is disabled in that state. Late tents no longer erase typed edits.
not_in_scope: a Try again button for the tent read; archived tents (a plant in an archived tent is still cleared on save, as before); AssignTentDialog.
scorer_lock: one existing test changed, with Matthew's unlock: src/test/edit-plant-tent-list-unloaded.test.tsx (from #3327). Unlocked by Matthew on 2026-12-29 9:08 PM CT for this PR and one change only: both cases now expect tent_id to be left out of the save instead of "tent-a". Relocked after the edit. No other existing test changed.
tests: new src/test/plant-edit-tent-update-rules.test.ts (6 cases) and src/test/plant-edit-tent-list-not-loaded.test.tsx (6 cases, rendered dialog); changed src/test/edit-plant-tent-list-unloaded.test.tsx (2 cases); unchanged src/test/edit-plant-cached-tent-refetch-error.test.tsx (2 cases).
environment: `bun install --frozen-lockfile` is BLOCKED here (bun.lock tarballs on a private registry return 403), so vitest did not run locally. The pure rules file ran under `bun test` with the import path rewritten: 6 pass, 0 fail. The rendered tests are measured by CI only.
commands: bunx vitest run src/test/plant-edit-tent-update-rules.test.ts src/test/plant-edit-tent-list-not-loaded.test.tsx src/test/edit-plant-tent-list-unloaded.test.tsx src/test/edit-plant-cached-tent-refetch-error.test.tsx src/test/plant-edit-save-rules.test.ts src/test/plant-edit-health-preservation.test.tsx src/test/plant-edit-type-preservation.test.tsx; bun run typecheck; bun run lint
files_touched: src/lib/plantEditSaveRules.ts; src/components/EditPlantDialog.tsx; the two new test files; src/test/edit-plant-tent-list-unloaded.test.tsx; this file
files_remaining: none for this slice
blockers: none for the build; merge needs an independent exact-head PASS and Matthew's yes naming the PR and full SHA.
open_questions: none
collision_audit: at the first push on 2026-12-29 none of the 12 open PRs touched these source files, and no open handoff named them. Overlap since then: PR #3327 (merged 2026-12-29 6:46 PM CT as 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c) also edited src/components/EditPlantDialog.tsx, in the tent loading code and the tent picker. This branch has merged it and resolved that conflict; see decisions (7) and scorer_lock.
links: audit row "Plants can lose their tent when tents are still loading"
reviewer_seat: Seat A (VReviewer) reviewed 331761e4395a14af6ecdc83b610813f666d068dd (review 6553292805) and 0d4ac4ab1fe406113aec0bc901b30716b00a0199 (review 6554190544): no code defects, handoff wording findings only. Any later head needs its own full review.
reviewer_sha: 0d4ac4ab1fe406113aec0bc901b30716b00a0199 (latest reviewed head; does not carry to a later head)
session_state: PR #3327 merged fixes for the same five audit bugs, so no further audit-fix PRs follow from this session. This PR still adds the late-tents form reset fix, which #3327 did not cover.
claimed_by: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c, 2026-12-29 20:02 UTC
owner: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
last_updated: 2026-12-29, by Claude thread session
```
