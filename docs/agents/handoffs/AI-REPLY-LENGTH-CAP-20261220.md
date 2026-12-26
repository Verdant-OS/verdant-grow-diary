# AI-REPLY-LENGTH-CAP-20261220

```text
TASK AI-REPLY-LENGTH-CAP-20261220  priority: other  status: OPEN
goal: Cap how long one Gemini reply can run for AI Plant Check (ai-doctor-review) and AI Coach (ai-coach), so a single call can no longer generate up to the model's full 65,536-token output limit, and refund a reply that hits the cap through the existing calm "parse" path.
why: Neither function set max_tokens on its Gemini request (verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b); ai-cultivar-qa already does (max_tokens: CULTIVAR_QA_MAX_OUTPUT_TOKENS). Matthew: "Draft the cap PR" (2026-12-20 03:15 UTC, timeline), in answer to the offer to cap reply length on both functions.
branch: claude/project-thread-1vhml7
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b (#3268)
pr: see the PR for this branch (draft)
head_sha: see the PR; this file is committed in the same commit it describes
state: draft PR, pushed
current_step: required CI at the PR head (ci.yml skips the 32 shards and the build job on drafts; dispatch ci.yml on the branch for full evidence)
next_action: (1) required checks green at the PR head; (2) Seat A or Seat C exact-head review (edge-function change; no _shared file touched); (3) Matthew's yes naming the PR and full head SHA; (4) Merge Steward queues; (5) Matthew deploys ai-doctor-review and ai-coach.
post_merge_check: after deploy, one AI Plant Check review and one AI Coach question on a signed-in Pro account each return a result, and the function logs show no "status=upstream_truncated". NOT_MEASURED until then.
active_writer: Claude thread session for the task "Cap reply length on AI Plant Check and AI Coach"
decisions: (1) Cap 32,768 tokens for both (24,576 thinking + 8,192 answer). Google counts thinking tokens toward max_output_tokens (ai.google.dev/gemini-api/docs/thinking, updated 2026-10-14); gemini-3-flash-preview defaults to thinking "high" and gemini-2.5-flash thinks by default; 24,576 is the 2.5 "high" budget on ai.google.dev/gemini-api/docs/openai; both models' output limit is 65,536 (model pages, updated 2026-10-29). (2) Sent as max_tokens, the OpenAI name. (3) finish_reason "length" or "max_tokens" (any case) is refunded with p_reason "upstream_truncated" and terminal reason "parse" (already handled by the client), before the reply is parsed, because a cut reply is incomplete even if it parses. Refund logic unchanged; only the ledger label is new. (4) No _shared change: each function sets its own body field and has its own 10-line finish_reason reader, beside its existing reply reader. (5) The AI Doctor HMAC signing frame and PROMPT_CONTRACT_VERSION (v2) are unchanged: the cap is a generation limit, not prompt content. A reviewer may prefer signing it; that would need a v3 contract version.
tried_and_rejected: a tight cap sized only to the visible answer (~2k tokens): thinking counts toward the cap, so it would cut normal replies and still bill the thinking; changing reasoning_effort: changes model behavior, out of scope.
not_in_scope: Cultivar Q&A (separate question whether to move it to Gemini direct), reasoning_effort, credits, Paddle, schema, RLS, auth, _shared files.
commands: bunx vitest run src/test/ai-reply-length-cap.test.ts src/test/gemini-direct-review-fixes.test.ts --reporter=dot ; bun run typecheck
red_proof_recipe: git stash push supabase/functions ; bunx vitest run src/test/ai-reply-length-cap.test.ts (8 failed, 4 passed) ; git stash pop (12 passed)
tests: new src/test/ai-reply-length-cap.test.ts (12 tests, runs both real handlers with injected fetch). Repo install BLOCKED (bun install --frozen-lockfile 403s on the Lovable registry mirror); scratch vitest 4.1.12 + typescript 5.8.3 from the public registry: without the fix 8 failed / 4 passed; with it 12 passed; the 26 test files that read either function: 427 passed, 16 skipped, 0 failed, same as before the change. scorer-lock --report --strict exit 0. prettier --check clean on the three changed source files. CI is the full evidence.
files_touched: supabase/functions/ai-doctor-review/index.ts; supabase/functions/ai-coach/index.ts; src/test/ai-reply-length-cap.test.ts (new); this file
files_remaining: none for this slice
blockers: local install BLOCKED as above; deploy is Matthew's.
open_questions: how many thinking tokens these models spend per review today (no $ai_generation events in PostHog project 545866 over the last 90 days, so NOT_MEASURED); whether Google's compatibility endpoint reports a cut reply as "length" (not documented on the page read).
gotchas: the Secret scan check (gitleaks generic-api-key rule) flagged the 32-character hex HMAC fixture copied from gemini-direct-review-fixes.test.ts, whose own copy is in the scan baseline; the new test now builds the fixture with "v".repeat(32), and no baseline or allowlist entry was added. No locked test is touched. src/test/gemini-direct-review-fixes.test.ts rebuilds the HMAC frame from the outbound body's model/messages/tools/tool_choice and still passes, which shows the frame did not change.
links: https://ai.google.dev/gemini-api/docs/thinking ; https://ai.google.dev/gemini-api/docs/openai ; https://ai.google.dev/gemini-api/docs/models/gemini-3-flash-preview ; https://ai.google.dev/gemini-api/docs/models/gemini-2.5-flash
artifacts: none
reviewer_seat: Seat A or Seat C (edge-function change); Matthew relays review asks to seats himself
reviewer_sha: none yet
session_state: no routines, no paused workflows. Pending human decisions: review routing, merge yes naming PR and SHA, deploy.
claimed_by: Claude thread session for the task "Cap reply length on AI Plant Check and AI Coach", 2026-12-20 03:16 UTC
owner: Claude thread session for the task "Cap reply length on AI Plant Check and AI Coach"
last_updated: 2026-12-20, by the Claude thread session for the task "Cap reply length on AI Plant Check and AI Coach"
```
