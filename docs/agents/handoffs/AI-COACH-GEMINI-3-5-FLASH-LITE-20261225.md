# AI-COACH-GEMINI-3-5-FLASH-LITE-20261225

```text
TASK AI-COACH-GEMINI-3-5-FLASH-LITE-20261225  priority: other  status: OPEN
goal: Move AI Coach STANDARD_ROUTES.ai_coach off deprecated gemini-2.5-flash to gemini-3.5-flash-lite (wire) and google/gemini-3.5-flash-lite (recordedModelId), and renegotiate the matching Deno route-pin assertions.
why: Founder-assigned Sentinel slice 1. gemini-2.5-flash is deprecated. Founder card t2688s12774 (Matthew Cheek, 2026-12-25 9:09 AM CT) authorized writing supabase/functions/_shared/geminiDirectChat.ts and renegotiating the ai_coach pins in geminiDirectChat.test.ts. Existing stored receipts and historical records stay unchanged.
branch: cursor/ai-coach-gemini-35-flash-lite-4d37
base: verdant-grow-diary @ 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c
checkout: git fetch origin cursor/ai-coach-gemini-35-flash-lite-4d37 verdant-grow-diary && git switch cursor/ai-coach-gemini-35-flash-lite-4d37 && git merge --ff-only origin/cursor/ai-coach-gemini-35-flash-lite-4d37
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3302
head_sha: last observed remote SHA before this bring-current pass: c51be3537a06c27498b5eb1a456101583edc4fd4 (2026-12-30). After the merge and this handoff commit, confirm the new remote SHA on PR #3302 before resuming. A committed handoff cannot name its own commit SHA.
state: merged latest verdant-grow-diary into the branch; route pin kept; PR is open and not a draft
current_step: Local gates at merge commit 2b9479215d7d10864206376c7a84d28c97bc9406 plus this handoff: bun run typecheck PASS (exit 0); bun run lint PASS (0 errors, 2483 pre-existing warnings); geminiDirectChat Deno 9 passed / 0 failed; Deno bridge auth + handler E2E 60 passed / 0 failed. Push this branch, then wait for required CI. Do not mark ready, enqueue, merge, deploy, or call live Gemini.
next_action: Confirm required CI at the new head. Coordinator routes Seat A + Seat C exact-head review at that SHA. Matthew's exact-SHA yes, then matt816cheek-bit Approve.
post_merge_check: After a separately approved Edge deploy, one AI Coach call on the disposable fixture sends wire model gemini-3.5-flash-lite. AI Coach does not record a model id. Live Gemini conformance is NOT_MEASURED / HELD until that deploy. Reopen with the writer on failure.
active_writer: Grok implementer session on cursor/ai-coach-gemini-35-flash-lite-4d37
decisions: Keep ai_doctor_review at gemini-3-flash-preview / google/gemini-3-flash-preview. Leave ai-coach/index.ts untouched because it reads coachRoute.geminiModelId from STANDARD_ROUTES and never reads recordedModelId. The recordedModelId google/gemini-3.5-flash-lite is pinned on the route table and in geminiDirectChat.test.ts; no ai-coach runtime path records it. Append a dated 2026-12-25 model-table correction; do not rewrite the 2026-10-11 historical check. Do not rewrite stored receipts. Leave the request-builder fixture in geminiDirectChat.test.ts that passes geminiModelId explicitly; the founder approval named the route-pin assertions only. Unlock geminiDirectChat.test.ts with scorer-lock --unlock because that file is a locked scorer. 2026-12-30 bring-current: merge origin/verdant-grow-diary 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c with a normal merge commit; no conflicts; base still pinned ai_coach to gemini-2.5-flash, so the slice is not superseded.
tried_and_rejected: Editing docs/agents/roles/implementer.md (file does not exist; founder corrected the role file to docs/agents/roles/grok.md). Changing the request-builder fixture strings in the Deno test (out of the named pin renegotiation). Touching ai-coach/index.ts, src/test, e2e, receipts, credits, migrations, lockfiles, or workflows. Force-push. Dependency bumps for the non-required lockfile-policy job.
commands: bun run typecheck && bun run lint && bunx deno test --allow-env --allow-read --unstable-sloppy-imports supabase/functions/_shared/geminiDirectChat.test.ts && SUPABASE_URL=https://example.test SUPABASE_ANON_KEY=test-anon-key bunx deno test --no-lock --allow-env --allow-net=esm.sh,deno.land,jsr.io,npm.jsr.io supabase/functions/sensor-ingest-webhook/auth.test.ts supabase/functions/sensor-ingest-webhook/cors_e2e_test.ts supabase/functions/sensor-ingest-webhook/handler_e2e_test.ts supabase/functions/ecowitt-ingest/handler_e2e_test.ts supabase/functions/ecowitt-custom-upload/handler_e2e_test.ts supabase/functions/mint-bridge-token/handler_e2e_test.ts supabase/functions/revoke-bridge-token/handler_e2e_test.ts
files_touched: supabase/functions/_shared/geminiDirectChat.ts; supabase/functions/_shared/geminiDirectChat.test.ts; docs/agents/handoffs/AI-COACH-GEMINI-3-5-FLASH-LITE-20261225.md
files_remaining: none for this slice
blockers: Gated path — touches supabase/functions/_shared/. Seat A + Seat C + Matthew's exact-SHA yes + matt816cheek-bit Approve. Live Gemini conformance NOT_MEASURED / HELD. Prior Seat A FAIL and Seat C PASS-with-P2 at c51be353 are stale once the head moves. Non-required Lockfile policy job previously failed on dependency advisories; this slice does not change lockfiles except what the base merge already carried.
open_questions: Independent exact-head review and required CI at the new pushed head remain NOT_MEASURED until checks report. Aikido scan BLOCKED (Aikido MCP not signed in).
gotchas: Adjacent AI Coach PRs #3271 and #3289 were noted on 2026-12-25; re-check open PRs before further edits. This slice does not edit those branches. deno test may create an untracked deno.lock; it is outside the 3-file fence and is not committed. Do not run live Gemini. Do not deploy. Do not edit src/test. Do not change _shared files beyond the two already in this PR.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3302; founder card t2688s12774; prior head c51be3537a06c27498b5eb1a456101583edc4fd4; merged base 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c
artifacts: local synthetic logs under /opt/cursor/artifacts/; live Gemini NOT_MEASURED / HELD; UI screenshots N/A (backend route constant)
reviewer_seat: Seat A + Seat C; exclude this writer
reviewer_sha: prior verdicts cover c51be3537a06c27498b5eb1a456101583edc4fd4 only; new head needs a new exact-head review
session_state: Open PR #3302, not draft. No merge, auto-merge, ready, deploy, or live Gemini spend. Bring-current on 2026-12-30.
claimed_by: Grok implementer, 2026-12-25 15:18 UTC; bring-current Grok session 2026-12-30
owner: Grok implementer for this branch until explicit handoff
last_updated: 2026-12-30 05:25 UTC, by Grok implementer
```
