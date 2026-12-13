# QUICKLOG-MEMORY-PHOTO-THUMBNAIL-20261213

```text
TASK QUICKLOG-MEMORY-PHOTO-THUMBNAIL-20261213  priority: P2  status: OPEN
goal: a Quick Log Note or Water saved with a photo shows a thumbnail on its QuickLog memory card (tent page /tents/:id and the plant page, which share the section); tapping it opens the full image. Entries without a photo look as before.
why: Cheek's report, 2026-12-13 12:05 UTC (his words): on the tent page, "Quick Log Notes saved with a photo render caption-only" in "QuickLog memory": zero <img> in div[data-testid="quick-log-grouped-card"], no failed requests, while the same entries show their image on /timeline through signed diary-photos URLs. Confirmed by him on Dec 4 and Dec 13, 2026 entries. His constraints: reuse the Timeline's photo-URL resolution; do not make the diary-photos bucket public or change storage policies; do not change how entries are saved, their timestamps, or Correct/Retract; small scoped change; add a test (photo entry renders an <img> in quick-log-grouped-card, an entry without one renders none); check desktop and about 390px.
branch: claude/project-thread-93po4k
base: verdant-grow-diary at 7d5c55f5ab61baff1757ad75c18b8ad352535e86 (read 2026-12-13 12:07 UTC, git ls-remote)
checkout: git fetch origin claude/project-thread-93po4k verdant-grow-diary && git switch claude/project-thread-93po4k
pr: #3238 (draft), https://github.com/Verdant-OS/verdant-grow-diary/pull/3238
head_sha: the exact head is on PR #3238 and in its newest `resume here` comment (this file is committed on the branch, so it cannot name its own commit)
state: pushed draft; CI is the test gate (see blockers)
current_step: RED is recorded (below). ci.yml is dispatched on the PR head; its results and the exact SHA go in the `resume here` comment on #3238.
next_action: read the ci.yml run on the PR head; when the 35 ci.yml contexts are green there, route one Reviewer seat (A, C or D) exact-head review. Agents do not mark ready, approve, enqueue or merge. ci.yml's `Lint, typecheck, test, build` job refuses a dispatch on a branch with no open PR, so dispatch only after the PR exists.
post_merge_check: on https://verdantgrowdiary.com, signed in on the test fixture grow, open a tent that has a Quick Log Note saved with a photo; its QuickLog memory card shows the thumbnail, a tap opens the full image, and a photo-less note beside it is unchanged, at desktop width and at about 390px. Until then NOT_MEASURED.
active_writer: Claude thread session (task u4b0ceeafd8128ebba7e3cb9c1815e7f3) on claude/project-thread-93po4k
decisions:
  - Where the photo is. `quicklog_save_manual` writes the photo path into the mirror diary row's `details.photo_url` and tags that row with `details.linked_grow_event_id` (supabase/migrations/20260723000000_quicklog_manual_always_mirror_diary.sql:195-213); the older `quicklog_save_event` path wrote the top-level `photo_url`. The Timeline renders that diary row. QuickLog memory renders the grow_events action row, which has no photo column, so the card had nothing to show.
  - Where the Timeline resolves the link. src/pages/Timeline.tsx:367-394 classifies each row with `parseDiaryPhotoDisplayReferenceFromRow` (owner guard, src/lib/diaryPhotoDisplayRules.ts) and src/pages/Timeline.tsx:1198-1232 exchanges owned paths with `supabase.storage.from("diary-photos").createSignedUrls`. The shared form of exactly that pair is `useDiaryPhotoDisplayRows` (src/hooks/useDiaryPhotoDisplayRows.ts), already used by the plant relative timeline, /plants and the tent page's plant cards. The card reuses that hook unchanged. Bucket and storage policies untouched.
  - No new request for rows. `useQuickLogGroupedTimeline` already reads the companion diary rows (`fetchQuickLogCompanionRows`, which already selects `photo_url, details`) inside the primary query. `attachQuickLogMemoryPhotos` joins them to actions by the saved action id only, on the same plant and tent, and attaches the stored reference as optional `action.photo`. Entries without a photo row keep object identity.
  - Presenter. `ActionDetails` renders the photo under the caption: a 112px (128px from the `sm` breakpoint) lazy-loaded thumbnail button, same classes as the plant relative timeline's thumbnail; alt is the caption ("Quick Log photo" when the caption is blank). Tap opens the existing `TimelinePhotoLightbox`; prev/next follows the cards as rendered under the current filter.
  - Honest failure states. While signing: a placeholder. When signing fails, the object is gone, the path is not the viewer's, or the <img> errors: "Photo couldn't be loaded right now." and the caption stays. A failed load is keyed by diary row id plus URL, so a re-signed URL gets a fresh attempt.
  - Signing covers every photo-bearing entry the section loaded (bounded by the existing 200-row read), not only the filtered ones, so changing the filter does not re-request links.
tried_and_rejected:
  - A separate hook with its own diary query for photos: one more round trip for rows the primary query already has.
  - Putting the photo on the AI Doctor evidence and Pheno receipt card variants: they do not render ActionDetails and were not in the report; left as they are.
  - Adding the Timeline's "Visual record · no AI analysis" line under the thumbnail: not asked for; the card already carries the Manual source badge. Left out to keep the slice small.
commands: bunx vitest run src/test/quick-log-memory-photo-thumbnail.test.tsx src/test/quick-log-memory-photo-rules.test.ts --reporter=dot ; bun run typecheck ; bun run lint
files_touched: src/lib/quickLogMemoryPhotoRules.ts (new); src/lib/quickLogTimelineGroupingViewModel.ts (optional `photo` field and its type); src/hooks/useQuickLogGroupedTimeline.ts (attach call); src/components/QuickLogGroupedTimelineSection.tsx; src/test/quick-log-memory-photo-rules.test.ts (new); src/test/quick-log-memory-photo-thumbnail.test.tsx (new); this file.
files_remaining: none in scope.
blockers: local vitest, tsc, lint and a rendered desktop/390px check are BLOCKED in this sandbox: there is no node_modules, and bun.lock pins 975 tarball URLs on europe-west4-npm.pkg.dev/lovable-core-prod, which CLAUDE.md and TENT-CARD-DIARY-PHOTO-20261130 record as 403 outside Lovable's sandbox (source claim; not re-measured here, the install was not attempted). CI is the gate. The two widths are NOT_MEASURED until the post_merge_check.
open_questions: none
gotchas: existing section tests stub Supabase with `from` only; the signing hook stays disabled there because no row carries a photo reference. The presenter and hook are covered by static-safety tests that forbid `.delete(`, `.update(`, `.insert(` and the words live/synced/connected/imported in those files; the new code builds its Set with a spread for that reason. No schema, RLS, storage policy, edge function, auth, billing or save-path change.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3238
artifacts: CI run 49108700387 at tests-only commit 5044ac4e44ad1ca3ad4604e64d3351e5eeb2c55a (RED): quick-log-memory-photo-thumbnail.test.tsx 11 failed, 1 passed of 12 (shard 31/32); quick-log-memory-photo-rules.test.ts failed to load, 0 tests ran (missing module, shard 16/32). The 1 pass at RED is the negative tent/plant mismatch test, which cannot fail before the feature exists. `Typecheck (tsgo) + build` failed at 98e7834e86c97a2f16439bca73d452090d26a1bd on one type error in the rules test (run 49108809493) and passed at eaeb0382182debe7bc0ce6c933e9da9deef80ddd (run 49109124933). Mutation checks on the attach guard and the owner-folder guard: NOT_MEASURED (no local test run).
reviewer_seat: none yet
reviewer_sha: none
session_state: no production access used; no production writes; no test notes created
claimed_by: Claude thread session (task u4b0ceeafd8128ebba7e3cb9c1815e7f3), 2026-12-13 12:07 UTC
owner: Claude thread session on this branch
last_updated: 2026-12-13 12:27 UTC, by Claude thread session (holder)
```
