# AI-COACH-GEMINI-3-5-FLASH-LITE-20261225

```text
TASK AI-COACH-GEMINI-3-5-FLASH-LITE-20261225  priority: other  status: OPEN
goal: Move AI Coach STANDARD_ROUTES.ai_coach off deprecated gemini-2.5-flash to gemini-3.5-flash-lite (wire) and google/gemini-3.5-flash-lite (recordedModelId), and renegotiate the matching Deno route-pin assertions.
why: Founder-assigned Sentinel slice 1. gemini-2.5-flash is deprecated. Founder card t2688s12774 (Matthew Cheek, 2026-12-25 9:09 AM CT) authorized writing supabase/functions/_shared/geminiDirectChat.ts and renegotiating the ai_coach pins in geminiDirectChat.test.ts. Existing stored receipts and historical records stay unchanged.
branch: cursor/ai-coach-gemini-35-flash-lite-4d37
base: verdant-grow-diary @ c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin cursor/ai-coach-gemini-35-flash-lite-4d37 verdant-grow-diary && git switch cursor/ai-coach-gemini-35-flash-lite-4d37 && git merge --ff-only origin/cursor/ai-coach-gemini-35-flash-lite-4d37
pr: draft PR against verdant-grow-diary; URL recorded on the pull request after the first push
head_sha: recorded on the draft PR after the first push; confirm the remote SHA before resuming
state: local implementation and synthetic verification; draft PR only
current_step: Push once, open one draft PR, freeze. Do not mark ready, enqueue, merge, deploy, or call live Gemini.
next_action: Coordinator routes Seat A + Seat C exact-head review. Matthew's exact-SHA yes, then matt816cheek-bit Approve. Stay draft.
post_merge_check: After a separately approved Edge deploy, one AI Coach call on the disposable fixture records google/gemini-3.5-flash-lite and the outbound wire model is gemini-3.5-flash-lite. Live Gemini conformance is NOT_MEASURED / HELD until that deploy. Reopen with the writer on failure.
active_writer: Grok implementer session on cursor/ai-coach-gemini-35-flash-lite-4d37
decisions: Keep ai_doctor_review at gemini-3-flash-preview / google/gemini-3-flash-preview. Leave ai-coach/index.ts untouched because it already reads coachRoute.geminiModelId and coachRoute.recordedModelId from STANDARD_ROUTES. Append a dated 2026-12-25 model-table correction; do not rewrite the 2026-10-11 historical check. Do not rewrite stored receipts. Leave the request-builder fixture in geminiDirectChat.test.ts that passes geminiModelId explicitly; the founder approval named the route-pin assertions only. Unlock geminiDirectChat.test.ts with scorer-lock --unlock because that file is a locked scorer.
tried_and_rejected: Editing docs/agents/roles/implementer.md (file does not exist; founder corrected the role file to docs/agents/roles/grok.md). Changing the request-builder fixture strings in the Deno test (out of the named pin renegotiation). Touching ai-coach/index.ts, src/test, e2e, receipts, credits, migrations, lockfiles, or workflows.
commands: deno test --allow-env --allow-read --unstable-sloppy-imports supabase/functions/_shared/geminiDirectChat.test.ts && bunx vitest run src/test/ai-coach-output-safety.test.ts src/test/gemini-direct-review-fixes.test.ts && bunx tsc -p tsconfig.app.json && node scripts/scorer-lock.mjs --report --strict --base c981bbcb4156ca15e73e664894a001db76910333
files_touched: supabase/functions/_shared/geminiDirectChat.ts; supabase/functions/_shared/geminiDirectChat.test.ts; docs/agents/handoffs/AI-COACH-GEMINI-3-5-FLASH-LITE-20261225.md
files_remaining: none for this slice
blockers: Gated path — touches supabase/functions/_shared/. Seat A + Seat C + Matthew's exact-SHA yes + matt816cheek-bit Approve. Live Gemini conformance NOT_MEASURED / HELD. bunx tsc -p tsconfig.app.json fails because tsconfig.app.json is absent on this deploy branch (CLAUDE.md: that file exists only on main).
open_questions: Independent exact-head review and required CI at the pushed head remain NOT_MEASURED until the draft PR exists and checks report.
gotchas: Adjacent open AI Coach PRs #3271 and #3289 edit supabase/functions/ai-coach/index.ts, not geminiDirectChat.ts. This slice does not edit those branches. deno test created an untracked deno.lock; it is outside the 3-file fence and is not committed. Do not run live Gemini. Do not deploy.
links: founder card t2688s12774; base c981bbcb4156ca15e73e664894a001db76910333
artifacts: local synthetic logs under the session artifacts directory; live Gemini NOT_MEASURED / HELD; UI screenshots N/A (backend route constant)
reviewer_seat: Seat A + Seat C; exclude this writer
reviewer_sha: NOT_MEASURED
session_state: Draft PR only. No merge, auto-merge, ready, deploy, or live Gemini spend.
claimed_by: Grok implementer, 2026-12-25 15:18 UTC
owner: Grok implementer for this branch until explicit handoff
last_updated: 2026-12-25 09:18 CT, by Grok implementer
```
