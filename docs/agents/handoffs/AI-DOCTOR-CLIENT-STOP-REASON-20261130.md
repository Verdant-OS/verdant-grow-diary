# AI-DOCTOR-CLIENT-STOP-REASON-20261130

```text
TASK AI-DOCTOR-CLIENT-STOP-REASON-20261130  priority: P2  status: OPEN
goal: When the plant-page AI Doctor review stops without a usable server answer, the page names where it stopped (request identity, request envelope, no server answer, server error status, browser exception) with a short reference line, instead of the one generic failure copy.
why: On 2026-11-30 ~00:47 UTC (6:47 PM CT Nov 29) in Cheek's Chrome, Pro account, pressing "Run cautious AI Doctor review" sent no request to ai-doctor-review (browser network log showed only PostHog posts) and the page showed only the generic copy, because useAiDoctorLiveReview dropped the typed envelope/identity reason and every invoke error. Cheek: "Start the fix task" (2026-11-30 00:49 UTC).
branch: claude/project-thread-rswgv9
base: verdant-grow-diary (started at 0ab8c041c)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3139
head_sha: see the PR; red test commit 89585074b993aeb6e731555fe80a414c72c02833, fix commit follows
state: pushed, ready for review
current_step: fix pushed after the red CI run; required CI on the fix head
next_action: independent exact-head review by an eligible non-contributing session (Seat A or C); then Cheek's yes naming PR #3139 and the full head SHA. After merge and live, one signed-in AI Doctor press on the plant that failed reads the reference line; that names the real stop.
post_merge_check: once /version.json reports the merge SHA, signed in on https://verdantgrowdiary.com, press AI Doctor once on the plant that failed on 2026-11-29 and read "Reference for support: ...". NOT_MEASURED until then.
active_writer: Claude thread session for Cheek's task "Fix AI Doctor page dropping the request before it sends"
decisions: (1) Show the reason first; the real root cause is NOT_MEASURED because three client paths can stop before fetch (identity key, envelope validation, invoke error such as supabase-js FunctionsFetchError) and the page hid which. Fixing a guessed cause was rejected. (2) reason values ("invalid"/"http"), retry and idempotency-key reuse unchanged; stop is an extra optional field. (3) Classification by supabase-js error name (FunctionsFetchError, FunctionsHttpError, FunctionsRelayError) and status number only; messages, URLs, packets and bodies never read; no console logging (static-safety test forbids it). (4) Only identity/envelope stops claim "no AI credit was used"; a rejected fetch makes no credit claim because a CORS-blocked response can still run server-side. (5) Unnamed errors keep the existing generic copy so existing pinned tests stay as they are.
tried_and_rejected: logging the stop to the console (forbidden by ai-doctor-live-review-static-safety); reading error.message into the reference (could carry URLs).
commands: bunx vitest run src/test/ai-doctor-live-review-client-stop.test.tsx src/test/ai-doctor-live-review-hook.test.tsx src/test/plant-detail-ai-doctor-live-review.test.tsx src/test/ai-doctor-live-review-static-safety.test.ts --reporter=dot
files_touched: src/lib/aiDoctorLiveReviewStopRules.ts (new), src/hooks/useAiDoctorLiveReview.ts, src/components/PlantDetailAiDoctorLiveReview.tsx, src/test/ai-doctor-live-review-client-stop.test.tsx (new), this file
files_remaining: none planned
blockers: local install BLOCKED (bun install --frozen-lockfile 403 on the Lovable package mirror); CI is the test evidence. GEMINI_API_KEY is still needed server-side once requests get through.
open_questions: which client stop fired on 2026-11-29 (answered by the post-merge check)
gotchas: CI cancels in-progress PR runs on a new push; the red run was allowed to finish before the fix push.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3139
reviewer_seat: none yet
reviewer_sha: none
session_state: Claude thread session; PR activity subscription on #3139
claimed_by: Claude thread session, 2026-11-30 00:55 UTC
owner: Claude thread session
last_updated: 2026-11-30, by Claude
```
