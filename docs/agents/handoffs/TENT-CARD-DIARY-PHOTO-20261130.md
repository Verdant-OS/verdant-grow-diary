# TENT-CARD-DIARY-PHOTO-20261130

```text
TASK TENT-CARD-DIARY-PHOTO-20261130  priority: P2  status: OPEN
goal: Grow -> Tent (/tents/:id) plant cards show the plant's newest diary photo when the plant has no usable profile photo, the same fallback /plants got in #3121 (#2257 option A), instead of "No plant photo yet".
why: Cheek's signed-in walk at build d0a6ca96b752 (2026-11-30, phone and desktop): tent page cards said "NO PLANT PHOTO YET / ADD PHOTO" for plants with photos while the same page's roster said "Recent photo on file"; survived refresh. Cheek's "Fix" (2026-11-30 05:12 UTC).
branch: claude/project-thread-ulvj1m
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3141 (#3141)
head_sha: see #3141 (the fix-forward commit after Seat A's 6fab3ddcf496ec7e653ecc9dd25aa90f97f5a61d review)
state: Seat A PASS-with-P2 (0 P1 / 3 P2 / 2 P3) at 6fab3ddcf496ec7e653ecc9dd25aa90f97f5a61d; fix-forward pushed in one commit; marked ready on Cheek's 2026-11-30 06:28 UTC word.
current_step: CI on the fix-forward head (P2-1 locked test restored and its 2 cases moved to use-tent-plant-roster-activity-rows.test.tsx; P2-3 this file; P3-1 onProfileUnavailable pinned in the page test).
next_action: Seat A (Sour Diesel) exact-head re-check at the new head; then every remaining review gate in docs/agents/OWNERSHIP.md and the roster at that same SHA (the counting approval after Cheek's yes naming #3141 + SHA); then the Merge Steward / UK Cheese queues. Agents do not approve, enqueue or merge.
post_merge_check: signed in on the test fixture grow, open a tent whose plant has a diary photo and no profile photo; its card on /tents/:id shows that photo (not "No plant photo yet"). Until then NOT_MEASURED.
active_writer: Claude thread session on claude/project-thread-ulvj1m
decisions: reuse #3121's pure rules (plantListPhotoFallbackRules) and the owner-guarded signer (useDiaryPhotoDisplayRows) unchanged. Source rows are the per-plant diary rows the tent page already reads for the roster (useTentPlantRosterActivity, newest 10 per plant), now exposed as `rows`; no new query. The glue moved into a hook (usePlantCardPhotoFallback) so TentDetail stays a presenter. /plants keeps its own inline copy of the same glue at src/pages/Plants.tsx:301-336 (Seat A P3-2: duplicate of usePlantCardPhotoFallback, left untouched; a follow-up can switch /plants to the hook with no behavior change).
tried_and_rejected: bun install --frozen-lockfile in this sandbox (Lovable registry 403), so local vitest/tsc/lint are BLOCKED; CI is the gate. Prettier 3.9.6 (lockfile pin) run from a scratch install on touched files only.
commands: bunx vitest run src/test/tent-detail-plant-card-diary-photo-fallback.test.tsx src/test/use-tent-plant-roster-activity-rows.test.tsx --reporter=dot
files_touched: src/hooks/useTentPlantRosterActivity.ts; src/hooks/usePlantCardPhotoFallback.ts (new); src/pages/TentDetail.tsx; src/test/tent-detail-plant-card-diary-photo-fallback.test.tsx (new); src/test/use-tent-plant-roster-activity-rows.test.tsx (new); this file. src/test/use-tent-plant-roster-activity.test.tsx is scorer-locked and matches base.
files_remaining: none in scope.
blockers: none
open_questions: none
gotchas: a plant whose newest photo is older than its 10 newest diary entries keeps the placeholder, matching the roster's "Recent photo on file" signal from the same rows. No schema, RLS, edge, auth or billing change.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3121 ; https://github.com/Verdant-OS/verdant-grow-diary/issues/2257
artifacts: none
reviewer_seat: Seat A (Sour Diesel): PASS-with-P2 at 6fab3ddc; re-check at the new head requested via Cheek
reviewer_sha: 6fab3ddcf496ec7e653ecc9dd25aa90f97f5a61d (superseded by the fix-forward head)
session_state: no production access
claimed_by: Claude thread session, 2026-11-30 05:13 UTC
owner: Claude thread session on this branch
last_updated: 2026-11-30 06:30 UTC, by Claude (Seat A fix-forward)
```
