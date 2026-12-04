# AI-DOCTOR-UNEXPECTED-STAGE-LOG-20261203

```text
TASK AI-DOCTOR-UNEXPECTED-STAGE-LOG-20261203  priority: P2  status: CLOSED
goal: When ai-doctor-review's outer catch fires, its log line names the last handler stage reached, the thrown value's class name and whether a credit spend may exist, never the error message, so one live press names the broken step.
why: Live checks 2026-12-03 (Blue Dream on the Free QA account and Matthew's Pro account, build ae38d8d1fbbb7071933d6f0c707495ddd53c19aa, plant page "Run cautious AI Doctor review"): two POSTs to ai-doctor-review at 11:57:43 and 11:58:20 UTC returned HTTP 200 and logged only "ai-doctor-review status=unexpected" (Lovable function logs, read by Matthew's browser agent). The page showed the generic "could not be safely displayed" copy. The catch swallowed the error, so no fix could be named. Matthew said "Yes" to building this logging change (2026-12-03 12:12 UTC, task thread).
branch: claude/project-thread-9nwy6i
base: verdant-grow-diary at ae38d8d1fbbb7071933d6f0c707495ddd53c19aa
pr: see the PR for this branch (draft)
head_sha: see the PR; this file is committed in the same commit it describes
state: pushed as a draft PR; no independent review yet
current_step: waiting on required CI at the PR head
next_action: (1) 35/35 required checks green at the PR head; (2) independent exact-head review by a session that did not write this (edge change with a `_shared` file: both a Seat A and a Seat C pass); (3) Matthew's per-item yes naming the PR and full head SHA, then the Merge Steward queues it; (4) Matthew deploys ai-doctor-review through Lovable; (5) one signed-in press, then read the new "status=unexpected stage=..." line in Lovable function logs.
post_merge_check: after the function is deployed, one AI Doctor press on a Pro plant; Lovable More -> Settings -> Logs, source Function logs, shows "ai-doctor-review status=unexpected stage=<stage> error=<Name> spend_may_exist=<yes|no>" (or the review succeeds). NOT_MEASURED until then.
active_writer: Claude thread session for the "Get AI credits working end to end with Paddle" task
decisions: (1) Log only a fixed stage word, an identifier-shaped class name and a yes/no, so no URL, key, user id or grower text can reach logs. (2) Response to the grower unchanged (still calmFailure http / result_pending), so client copy, retry and idempotency behavior do not move. (3) Pure helper lives in supabase/functions/_shared (edge-only, not the src/lib mirror). (4) Stage checkpoints are plain assignments at existing phase boundaries; no control flow changed.
tried_and_rejected: logging error.message or stack (can carry URLs, keys or grower text); returning the stage to the browser (exposes server internals; the log is enough for diagnosis).
not_in_scope: the root-cause fix (unknown until the new line is read), client copy, credit packs, Paddle, schema, RLS, auth.
commands: bunx vitest run src/test/ai-doctor-review-unexpected-failure-log.test.ts src/test/ai-credit-replay-provider-boundary.test.ts src/test/ai-doctor-review-auth-config-diagnostics.test.ts src/test/gemini-direct-review-fixes.test.ts --reporter=dot ; bun run typecheck
red_proof_recipe: git diff origin/verdant-grow-diary -- supabase/functions/ai-doctor-review/index.ts > x.patch && git apply -R x.patch ; run the new test, expect the two handler log-line tests to fail (log reads only "ai-doctor-review status=unexpected") ; git apply x.patch
tests: new src/test/ai-doctor-review-unexpected-failure-log.test.ts (7 tests). Local vitest BLOCKED (bun install --frozen-lockfile 403s on the Lovable registry mirror; no npm fallback per AGENTS.md section 16). A bun mirror calling the real handler ran 10 pass / 0 fail with the fix and 8 pass / 2 fail with the handler change set aside (the two log-line checks). prettier 3.7.3 --check PASS on all three code files; strict tsc on the new module alone PASS. CI is the full evidence.
files_touched: supabase/functions/ai-doctor-review/index.ts; supabase/functions/_shared/aiDoctorUnexpectedFailureLogRules.ts (new); src/test/ai-doctor-review-unexpected-failure-log.test.ts (new); this file
files_remaining: none for this slice
blockers: local install BLOCKED as above; deploy is Matthew's (Lovable).
open_questions: which stage throws live (answered by the post-merge check). The two POSTs are explained: Blue Dream pressed once at 11:57:42 UTC on the Free QA account (plant "QA Test"), and Matthew's browser agent pressed once at 11:58:20 UTC on his Pro account. Same status=unexpected on Free and Pro, so the failure is not plan-specific.
gotchas: src/test/ai-credit-replay-provider-boundary.test.ts pins `return calmFailure(creditSpendMayExist ? "result_pending" : "http")` after the spend RPC; kept unchanged. src/test/ai-doctor-review-grounding-edge-static.test.ts pins two literal status logs; unchanged.
links: task thread notes /mnt/project-files/.task-notes/cmsg_01P7pGxx3V5wxVuLXvJUxaGsTf2z49tQ4uiMmojFvUnMgM/working-notes.md (project folder, not repo)
artifacts: none
reviewer_seat: Seat A and Seat C both required (`_shared` file); not yet requested; Matthew relays review asks to seats himself
reviewer_sha: none
session_state: no routines, no paused workflows. Pending human decisions: review routing, merge yes, Lovable deploy.
claimed_by: Claude thread session for the "Get AI credits working end to end with Paddle" task, 2026-12-03 12:20 UTC
owner: Claude thread session for the "Get AI credits working end to end with Paddle" task
closed: 2026-12-04, merged as #3163, final SHA 9d04022a (squash). Post-merge check measured 2026-12-04 10:31 CT after Matthew deployed ai-doctor-review through Lovable (deployed source 1d5be03c99ec5947153d77155da20c69d8c67bbf, whose supabase/functions tree matches verdant-grow-diary da1e759b2): one Pro press logged "ai-doctor-review status=unexpected stage=auth error=TypeError spend_may_exist=no". Root cause and fix continue in AI-DOCTOR-SUPABASE-JS-BUNDLE-20261204.
last_updated: 2026-12-04 16:45 UTC, by the Claude thread session for the "Get AI credits working end to end with Paddle" task
```
