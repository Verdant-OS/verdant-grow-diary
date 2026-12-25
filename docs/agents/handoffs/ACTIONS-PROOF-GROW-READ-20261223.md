# ACTIONS-PROOF-GROW-READ-20261223

```text
TASK ACTIONS-PROOF-GROW-READ-20261223  priority: P2  status: OPEN
goal: Make the "Actions read-only production proof" recognize the grows request the app sends today, so the proof can measure something. It stays read-only and as strict as before.
why: Run 523 (51272911244, 2026-12-23 07:09 UTC, SHA 1574825666f05f436c4bf0935c8f1ed68ed3ab4b) signed in, then stopped after 20 s with actions_readonly_BLOCKED:fixture_scope_unproved:fixture-account-and-grow. isActionsGrowRead waited for is_archived=eq.false. #1947 (2574b187b, 2026-10-09) removed that filter from src/store/grows.tsx so archived grows can be listed too. The cause is an inference from code: the run's receipt was not read (artifact host blocked in this container).
branch: claude/project-thread-t90gq2
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/project-thread-t90gq2 verdant-grow-diary && git switch claude/project-thread-t90gq2
pr: #3273 (ready)
head_sha: a commit cannot name its own SHA; the PR head and its body carry it
state: pushed, ready for review
current_step: independent review
next_action: Seat A reviews the exact PR head
post_merge_check: the next "Actions read-only production proof" run after deploy gets past fixture-account-and-grow. A later step can still fail; everything after that step is NOT_MEASURED today.
active_writer: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs1WLpTYKBqfHuR6mSr2ZHUU
decisions: (1) match only the unfiltered request, since a filtered one is no longer the app's list read; (2) every row, archived ones included, must still be valid, unique and owned by the fixture account, or the whole answer is refused; (3) an archived grow is skipped and never chosen; (4) one test mounts the real GrowsProvider on a real client with a recording fetch, so the next change to that request fails a test instead of a production run.
tried_and_rejected: accepting both the filtered and the unfiltered request (would hide the next drift); dropping foreign rows and keeping the rest (weakens the ownership proof).
commands: bun run test --run src/test/actions-production-readonly-proof.test.ts src/test/signed-in-readonly-proof.test.ts src/test/production-quicklog-fixture.test.ts
files_touched: e2e/lib/actionsReadonlyProofRules.ts, src/test/actions-production-readonly-proof.test.ts, this file
files_remaining: none
scorer_lock: two locked files modified, both unlocked for this task on Matthew's "Write the PR" (2026-12-23 07:13 UTC), given to a fix limited to this check and its own test.
blockers: none
open_questions: none
gotchas: no node_modules in this container and none installed, so Vitest evidence comes from the "actions-readonly-proof-safety-regressions" CI job. Do not dispatch the production proof without Matthew's yes.
links: production run 523 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51272911244 ; tests without the fix, 4 failed and 331 passed, https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51274351866/job/158386488820 ; results with the fix are in the PR body
reviewer_seat: Seat A, not requested by this session
reviewer_sha: none
session_state: Merge, ready-for-review and another production run each need Matthew's own yes.
claimed_by: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs1WLpTYKBqfHuR6mSr2ZHUU, 2026-12-23 07:13 UTC
owner: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs1WLpTYKBqfHuR6mSr2ZHUU
last_updated: 2026-12-23 01:18 CT, by Claude
```
