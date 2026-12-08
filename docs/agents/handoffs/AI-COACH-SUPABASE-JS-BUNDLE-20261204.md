# AI-COACH-SUPABASE-JS-BUNDLE-20261204

```text
TASK AI-COACH-SUPABASE-JS-BUNDLE-20261204  priority: P2  status: OPEN
goal: ai-coach loads supabase-js through an import the Supabase deploy bundler includes, the same fix as AI-DOCTOR-SUPABASE-JS-BUNDLE-20261204 (#3183).
why: supabase/functions/ai-coach/index.ts:318-320 (verdant-grow-diary d9ddad6bc; ai-coach unchanged since da1e759b2) built its clients with import(supabaseSpecifier), a computed specifier. ai-doctor-review used the same pattern and its deployed function logged "status=unexpected stage=auth error=TypeError" on 2026-12-04. Matthew: "Fix the AI coach too" (2026-12-04 16:47 UTC, timeline), as its own draft PR, no deploy, no merge.
root_cause: inference, same as #3183: Supabase loads every module from the deploy eszip; Deno leaves computed dynamic imports out of it; an unprepared npm import throws TypeError ("Loading unprepared module"). Not measured live for ai-coach.
branch: claude/ai-coach-supabase-js-bundle (own branch, separate PR at Matthew's ask)
base: verdant-grow-diary at d9ddad6bc (#3179 merge)
pr: #3184 (open, not a draft; marked ready for review 2026-12-04 17:07 UTC)
head_sha: see the PR; this file is committed in the same commit it describes
state: open PR #3184 (not a draft). Code head 72a72178f3ea7d5392f35f20e89edd72986f9006 reviewed: Seat C FAIL 1/1/1 (P1 gate-only, pending Matthew's yes; code-only PASS), Seat A P3-1; both asked only for this handoff and the PR body to change. This docs-only commit addresses Seat C P2-1, Seat A P3-1 and Seat C P3-1; supabase/functions and tests unchanged.
current_step: required CI and fresh Seat A and Seat C passes at the new head
next_action: (1) required checks green at the PR head (ci.yml dispatch on this branch); (2) clean Seat A and Seat C passes at that exact head; (3) Matthew's yes naming the PR and the full head SHA; (4) after that yes, the VReviewer APPROVE at that head (a clean gated review stays COMMENT until then; AGENTS.md section 13); (5) UK Cheese merges; (6) Matthew deploys ai-coach; (7) one AI Coach question on a signed-in account.
post_merge_check: after deploy, one AI Coach question returns an answer, or the function log shows no unexpected failure before the credit step. NOT_MEASURED until then.
active_writer: Claude thread session for the "Get AI credits working end to end with Paddle" task
decisions: (1) Mirror #3183: supabase/functions/ai-coach/supabaseClientFactory.ts re-exports createClient from a static npm import; index.ts loads it with the literal import("./supabaseClientFactory.ts"). (2) Both clients built from that createClient (user client and service-role credit client) are covered. (3) Separate branch so #3183 and this PR review and ship independently; no shared files.
tried_and_rejected: a literal npm: import inside index.ts (vitest would have to resolve npm: when it transforms the handler); a static import in index.ts (breaks every vitest test that loads the handler).
not_in_scope: other edge functions, responses, copy, credits, Paddle, schema, RLS, auth.
commands: bunx vitest run src/test/ai-coach-supabase-client-bundling.test.ts src/test/ai-coach-security.test.ts src/test/ai-coach-credit-recovery.test.ts --reporter=dot ; bun run typecheck
red_proof_recipe: git diff origin/verdant-grow-diary -- supabase/functions/ai-coach/index.ts > x.patch && git apply -R x.patch && mv supabase/functions/ai-coach/supabaseClientFactory.ts /tmp/ ; run the new test, expect 3 failures ; restore with git apply x.patch and move the file back
tests: new src/test/ai-coach-supabase-client-bundling.test.ts (3 tests, TypeScript-compiler parse). Repo install BLOCKED (frozen lockfile 403s on the Lovable registry mirror); scratch vitest 3 + typescript 5.8.3: fix set aside 3 failed / 3; with the fix, the new test plus every ai-coach*, coach-*, ai-credit replay/transport/billing, gemini, posthog-consent and related static tests: 21 files, 256 passed, 16 skipped, 0 failed. prettier: the changed lines are clean; index.ts:127 is flagged on the base too (untouched). CI is the full evidence.
files_touched: supabase/functions/ai-coach/index.ts; supabase/functions/ai-coach/supabaseClientFactory.ts (new); src/test/ai-coach-supabase-client-bundling.test.ts (new); this file
files_remaining: none for this slice
blockers: local install BLOCKED as above; deploy is Matthew's (Lovable).
open_questions: whether ai-coach fails live today (not measured).
gotchas: none of the src/test files pin the old supabaseSpecifier text (checked).
links: task thread notes /mnt/project-files/.task-notes/cmsg_01P7pGxx3V5wxVuLXvJUxaGsTf2z49tQ4uiMmojFvUnMgM/working-notes.md (project folder, not repo)
artifacts: none
reviewer_seat: Seat A and Seat C (gated edge PR), both required; Matthew relays review asks to seats himself
reviewer_sha: 72a72178f3ea7d5392f35f20e89edd72986f9006 (Seat C FAIL 1/1/1, code-only PASS; Seat A P3-1 docs) and b8fd307a1161e659da8a97f863d98922c6600737 (Seat C FAIL 1/2/0, code-only PASS: P2-1 gate order, P2-2 draft status, both fixed in this commit; P1 is Matthew's yes). Superseded by this commit; new passes owed at the new head.
session_state: no routines, no paused workflows. Pending human decisions: merge yes naming PR and SHA, then the VReviewer APPROVE, then Lovable deploy.
claimed_by: Claude thread session for the "Get AI credits working end to end with Paddle" task, 2026-12-04 16:48 UTC
owner: Claude thread session for the "Get AI credits working end to end with Paddle" task
last_updated: 2026-12-04 17:27 UTC, by the Claude thread session for the "Get AI credits working end to end with Paddle" task
```
