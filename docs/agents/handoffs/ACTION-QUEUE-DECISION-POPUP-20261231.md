# ACTION-QUEUE-DECISION-POPUP-20261231

```text
TASK ACTION-QUEUE-DECISION-POPUP-20261231  priority: other  status: OPEN
goal: every Action Queue decision pop-up (approve, reject, simulate, mark complete, cancel) shows what is being decided, and a save that is not confirmed keeps the pop-up and its note
why: the pop-up asked for a decision without naming the action, plant, tent, target, risk or reason, and both pages closed it before the save, so a failed save threw the grower's note away. Matthew picked "Build with note fix" on 2027-01-01 03:03 UTC
scope: the pop-up on src/pages/ActionQueue.tsx and src/pages/ActionDetail.tsx, one shared summary, its wording, one hook, new tests, one mocked phone-size lane, this file. No schema, auth, RLS, edge function, RPC, dependency, lockfile, entitlement or device change. src/components/ui/dialog.tsx is untouched
branch: claude/project-thread-c0o0lz
base: verdant-grow-diary at 6a14b8818ffc7a7c5750880f673be84f7995b32a
checkout: git fetch origin claude/project-thread-c0o0lz && git switch claude/project-thread-c0o0lz
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3355 (draft)
head_sha: the commit that carries this update
state: draft. Commit 571eecc6 is the new tests alone: 4 of 4 phone tests failed on the old pages and every test in action-queue-decision-dialog.test.tsx that checks new behavior failed. The change follows it. Check counts for the current head are in the PR body
current_step: waiting on the Seat A and Seat C requests
next_action: gated (Action Queue). Needs Seat A and Seat C passes at the exact head, then Matthew's GitHub approval at that head and a merge yes naming the PR and full SHA. Only then does the Merge Steward queue it. Nobody but Matthew takes it out of draft
post_merge_check: once https://verdantgrowdiary.com/version.json reports the merge SHA, open one pending action at phone size on a real iPhone and a real Android phone, tap Approve, and check the summary, that the confirm button stays above the keyboard, and that Cancel changes nothing
active_writer: Claude (project thread "Plan the Approve pop-up fix")
decisions: note fix ships in the same PR (Matthew). Closing the pop-up while a save waits does not stop the save; the result still shows as a toast. A conflict or a missing action reloads, closes the pop-up and keeps the existing message. First focus is the title, so a phone keyboard does not cover the summary. The cancel pop-up says "Keep action" because its buttons read "Cancel" and "Cancel Action" before
tried_and_rejected: adding the phone spec to the e2e:mocked-closure script, because package.json is scorer-locked and no unlock was given. It has its own small workflow instead, like mobile-horizontal-overflow-2203-smoke.yml
commands: bunx vitest run src/test/action-queue-decision-summary-rules.test.ts src/test/action-queue-decision-dialog.test.tsx ; E2E_BASE_URL=http://127.0.0.1:8080 bunx playwright test --project=chromium-mocked e2e/action-queue-decision-dialog.spec.ts ; node scripts/scorer-lock.mjs --report --strict
files_touched: src/pages/ActionQueue.tsx, src/pages/ActionDetail.tsx, src/components/ActionDecisionSummary.tsx (new), src/hooks/useActionDecisionDialog.ts (new), src/lib/actionQueueDecisionSummaryRules.ts (new), src/lib/actionDecisionDialogFrameRules.ts (new), src/constants/actionQueueDecisionCopy.ts (new), src/test/action-queue-decision-summary-rules.test.ts (new), src/test/action-queue-decision-dialog.test.tsx (new), e2e/action-queue-decision-dialog.spec.ts (new), .github/workflows/action-queue-decision-dialog-smoke.yml (new)
files_remaining: none
blockers: none known. node_modules is absent in the writer's container, so vitest, typecheck, lint, build and the browser run only in CI
open_questions: none for this change. Left alone: approving from the list writes a Timeline entry and approving from the action page does not; the database stores "low" when an action is saved with no risk
gotchas: the shared pop-up sets duration-200, which also animates size changes, so the frame class turns transitions off; without that the note stays hidden when a keyboard opens. ci.yml skips its main jobs on a draft, so dispatch it on the branch. e2e specs may name action_queue only inside strings (quicklog-e2e-harness-safety.test.ts). locked tests read both page files as text. Keep the titles, note labels, function names, APPROVE_DIALOG_REASSURANCE, and "Cancel" within 40 characters of onClick={cancelNoteDialog}. To roll back, revert the merge commit
reviewer_seat: Seat A and Seat C, requests go through Matthew
reviewer_sha: none
session_state: no routines, no paused workflows
claimed_by: Claude, 2026-12-31 (assigned by Matthew)
owner: Claude
last_updated: 2027-01-01, by Claude
```
