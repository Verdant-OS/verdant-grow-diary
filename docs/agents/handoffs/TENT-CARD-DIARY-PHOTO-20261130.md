# TENT-CARD-DIARY-PHOTO-20261130

```text
TASK TENT-CARD-DIARY-PHOTO-20261130  priority: P2  status: OPEN
goal: Grow -> Tent (/tents/:id) plant cards show the plant's newest diary photo when the plant has no usable profile photo, the same fallback /plants got in #3121 (#2257 option A), instead of "No plant photo yet".
why: Cheek's signed-in walk at build d0a6ca96b752 (2026-11-30, phone and desktop): tent page cards said "NO PLANT PHOTO YET / ADD PHOTO" for plants with photos while the same page's roster said "Recent photo on file"; survived refresh. Cheek's "Fix" (2026-11-30 05:12 UTC).
branch: claude/project-thread-ulvj1m
base: verdant-grow-diary
pr: pending (draft)
head_sha: see PR
state: tests-first commit, then fix; draft PR; CI by workflow_dispatch (draft PRs skip ci.yml).
current_step: CI on the RED and GREEN commits.
next_action: Seat A (Sour Diesel) exact-head review, then Cheek's yes naming PR + SHA. Do not mark ready, merge or queue.
post_merge_check: signed in on the test fixture grow, open a tent whose plant has a diary photo and no profile photo; its card on /tents/:id shows that photo (not "No plant photo yet"). Until then NOT_MEASURED.
active_writer: Claude thread session on claude/project-thread-ulvj1m
decisions: reuse #3121's pure rules (plantListPhotoFallbackRules) and the owner-guarded signer (useDiaryPhotoDisplayRows) unchanged. Source rows are the per-plant diary rows the tent page already reads for the roster (useTentPlantRosterActivity, newest 10 per plant), now exposed as `rows`; no new query. The glue moved into a hook (usePlantCardPhotoFallback) so TentDetail stays a presenter. /plants keeps its own inline copy of the same glue (untouched; could adopt the hook later).
tried_and_rejected: bun install --frozen-lockfile in this sandbox (Lovable registry 403), so local vitest/tsc/lint are BLOCKED; CI is the gate. Prettier 3.9.6 (lockfile pin) run from a scratch install on touched files only.
commands: bunx vitest run src/test/tent-detail-plant-card-diary-photo-fallback.test.tsx src/test/use-tent-plant-roster-activity.test.tsx --reporter=dot
files_touched: src/hooks/useTentPlantRosterActivity.ts; src/hooks/usePlantCardPhotoFallback.ts (new); src/pages/TentDetail.tsx; src/test/tent-detail-plant-card-diary-photo-fallback.test.tsx (new); src/test/use-tent-plant-roster-activity.test.tsx; this file
files_remaining: none in scope.
blockers: none
open_questions: none
gotchas: a plant whose newest photo is older than its 10 newest diary entries keeps the placeholder, matching the roster's "Recent photo on file" signal from the same rows. No schema, RLS, edge, auth or billing change.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3121 ; https://github.com/Verdant-OS/verdant-grow-diary/issues/2257
artifacts: none
reviewer_seat: Seat A (Sour Diesel), requested via Cheek
reviewer_sha: none yet
session_state: no production access
claimed_by: Claude thread session, 2026-11-30 05:13 UTC
owner: Claude thread session on this branch
last_updated: 2026-11-30, by Claude
```
