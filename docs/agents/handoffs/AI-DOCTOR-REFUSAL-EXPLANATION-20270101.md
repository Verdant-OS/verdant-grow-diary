# AI-DOCTOR-REFUSAL-EXPLANATION-20270101

```text
TASK AI-DOCTOR-REFUSAL-EXPLANATION-20270101  priority: P2  status: OPEN
goal: When a plant-page AI Doctor review comes back with no review (HTTP 200, ok:false, or an unreadable success), the page names what happened and says only what the response proves about the AI credit.
why: PostHog inbox report 01a2d0e0 / Linear VER-569: a grower's AI Plant Check runs were refused with one generic sentence and no word on credits. The useAiDoctorLiveReview adapter folds most server reasons into "invalid" or the generic copy.
branch: posthog-self-driving/report-01a2d0e0-740747
base: verdant-grow-diary (started at 979571d)
pr: see the draft PR from the branch above
head_sha: see the PR; refresh after each push
state: pushed draft
current_step: draft PR open; CI on the draft skips the 32 shards until ready or dispatched
next_action: independent exact-head review by an eligible non-contributing session; then Matthew's yes naming the PR and full head SHA.
post_merge_check: once /version.json reports the merge SHA, signed in on https://verdantgrowdiary.com with the disposable test account, run AI Doctor on the fixture plant; a refusal shows its own sentence, a credit line, and "Reference for support: server_reason:<reason>". NOT_MEASURED until then (a refusal cannot be forced on demand).
active_writer: PostHog self-driving Claude session for report 01a2d0e0
decisions: (1) Client only; supabase/ untouched (no Edge changes without Matthew naming them). (2) Credit wording from wire evidence only: "No AI credit was used" only for a raw credit_denied scope denial; "same request on retry" only when the hook kept the idempotency key and the retry button is shown; otherwise "cannot tell". Never a refund claim, even though current Edge code only sends terminal reasons after a confirmed refund, because the deployed build is unverified and the cached-invalid path keeps the original spend. (3) Validation, retry identity and refunds unchanged. (4) config, credit limit and upstream capacity keep their existing notices.
tried_and_rejected: adding a PostHog/funnel failure event (funnel catalog and PostHog product-event list are closed allowlists; left as a follow-up).
commands: bunx vitest run src/test/ai-doctor-live-review-refusal-rules.test.ts src/test/plant-detail-ai-doctor-live-review.test.tsx --reporter=dot; bun run typecheck
files_touched: src/lib/aiDoctorLiveReviewRefusalRules.ts (new), src/hooks/useAiDoctorLiveReview.ts, src/components/PlantDetailAiDoctorLiveReview.tsx, src/test/ai-doctor-live-review-refusal-rules.test.ts (new), src/test/plant-detail-ai-doctor-live-review.test.tsx, this file
files_remaining: none in this slice
blockers: none for the client slice. An explicit server credit outcome on refusals needs an Edge change (coordinate with PR #3289).
open_questions: which reason the reported runs hit (NOT_MEASURED; correlate Edge status logs for the reported time)
gotchas: retrying after server "invalid" reuses the key, so the server sees the already-refunded spend and answers result_recording_failed.
links: https://linear.app/verdantgrowdiary/issue/VER-569 ; https://github.com/Verdant-OS/verdant-grow-diary/pull/3289
reviewer_seat: none yet
reviewer_sha: none
session_state: PostHog self-driving cloud run; no routines or paused workflows
claimed_by: PostHog self-driving Claude session, 2027-01-01 11:20 UTC
owner: PostHog self-driving Claude session
last_updated: 2027-01-01 05:20 CT, by Claude
```
