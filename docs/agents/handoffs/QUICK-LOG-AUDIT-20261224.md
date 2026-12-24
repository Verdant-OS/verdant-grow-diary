# QUICK-LOG-AUDIT-20261224

```text
TASK QUICK-LOG-AUDIT-20261224  priority: P2  status: OPEN
goal: Fix the three Dec 24 2026 Quick Log audit findings in one draft PR: keep a committed watering plus failed photo attachment visible without duplicating the watering; reconcile a lost-reply reading on Plant Detail and Daily Grow Check reload+resubmit; keep repeated plain-note protection when history is delayed or failed, including backdated rows and a plain-note session cache.
why: The Dec 24 audit found the sheet closing over a partial water+photo warning, duplicate readings after a lost reply and reload, and #3105 failing open when Recent Activity history had not loaded.
branch: cursor/quick-log-audit-20261224-d302
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin cursor/quick-log-audit-20261224-d302 verdant-grow-diary && git switch cursor/quick-log-audit-20261224-d302 && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA" && git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3279 (draft)
head_sha: see the latest dated correction on this file
state: draft PR pushed
current_step: draft hold; wait for Seat A + Seat C exact-head review
next_action: keep the PR draft; do not mark ready, queue, or merge
post_merge_check: After merge and publish, a signed-in grower watering with a photo whose attachment fails still sees the warning, and a lost-reply reading resubmit does not write a second reading. Live production check is NOT_MEASURED from this session.
active_writer: Cursor cloud agent bc-6c968fad-7f13-57fc-ad8a-4cc9409fd302
decisions:
  - Keep the Quick Log sheet open only when a post-commit mediaFailure is set, so the locked watering partial-success test still sees post-save UI.
  - Attachment recovery uses handleAttachmentRetry and qlv2-attachment-retry, not qlv2-save-retry.
  - Reading lost-reply recovery stores the original idempotency key in sessionStorage for 10 minutes and reuses it on matching plant+reading resubmit.
  - Daily Grow Check hardware readings skip the plain-note repeat block so a reading resubmit can reconcile.
  - Plain-note session cache is consulted only when diary history is not yet an array and the diary lookup client is queryable.
  - use-diary-entries.ts and useOptionalDiaryEntries.ts stay unchanged; the created_at lookup lives in src/lib/quickLogPlainNoteHistoryLookup.ts.
tried_and_rejected:
  - Consulting the session cache whenever history was unavailable blocked later saves in plant-quick-log-save-failure-messages.test.tsx, whose mock has no select. Cache now requires a queryable lookup.
  - Do not edit existing src/test or e2e files. Do not touch #3240 or #3242.
commands:
  - bunx vitest run src/test/quick-log-audit-20261224-water-photo.test.tsx src/test/quick-log-audit-20261224-readings-lost-reply.test.tsx src/test/quick-log-audit-20261224-note-repeat-recovery.test.tsx --reporter=dot
  - bun run typecheck
  - node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched:
  - src/components/QuickLogV2Sheet.tsx
  - src/components/PlantQuickLog.tsx
  - src/components/QuickLog.tsx
  - src/components/QuickLogAllActivitiesSection.tsx
  - src/lib/quickLogPlainNoteHistoryLookup.ts
  - src/lib/quickLogPlainNoteRepeatGuard.ts
  - src/lib/quickLogPlainNoteSessionCache.ts
  - src/lib/quickLogReadingLostReplyRecovery.ts
  - src/test/quick-log-audit-20261224-water-photo.test.tsx
  - src/test/quick-log-audit-20261224-readings-lost-reply.test.tsx
  - src/test/quick-log-audit-20261224-note-repeat-recovery.test.tsx
  - docs/agents/handoffs/QUICK-LOG-AUDIT-20261224.md
files_remaining: none for this slice
blockers: Aikido scan BLOCKED — aikido_login required. Live UI screenshots NOT_MEASURED — no production access and no signed-in local fixture session.
open_questions: none
gotchas:
  - HOLD #3240 at 3836adcc76c92499c1ccdadf0ac60f15844eba5e and #3242 at 485818fbc8962b28c6efcb785cfee6da341412f3. Both still touch QuickLogV2Sheet.tsx. Do not merge or cherry-pick them.
  - Locked watering test expects post-save UI after a rejected photo insert.
  - src/test/setup.ts does not clear the new session cache key.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3279 https://github.com/Verdant-OS/verdant-grow-diary/pull/3240 https://github.com/Verdant-OS/verdant-grow-diary/pull/3242
artifacts: local vitest and typecheck logs in this session
reviewer_seat: Seat A + Seat C exact-head, then owner Antigravity recheck
reviewer_sha: Seat A FAIL at 69c2a46a6ffd87b8fd40925f26780eb0a0c4d3f9; successor review not yet recorded
session_state: cloud agent bc-6c968fad-7f13-57fc-ad8a-4cc9409fd302; draft PR only; no merge
claimed_by: Cursor cloud agent, 2026-12-24
owner: Cursor cloud agent for this draft slice
last_updated: 2026-12-24 16:28 UTC, Cursor cloud agent
```

## Correction 2026-12-24 14:44 UTC

The first commit `38abf798d05e59ec68efe42cfb12cd68a1a7864b` awaited the plain-note lookup inside Quick Log V2 save. That broke the locked same-tick recovery check in `src/test/quick-log-v2-exact-recovery.test.tsx` (2 failed). Quick Log V2 now prefetches the created_at lookup and decides the repeat synchronously. The new note-repeat test waits one microtask before the V2 save so the prefetch can land. Unlock reason recorded in `.claude/scorer-unlock.json` (gitignored). Head SHA and draft PR URL are recorded after the follow-up push.

## Correction 2026-12-24 14:55 UTC

Draft PR: https://github.com/Verdant-OS/verdant-grow-diary/pull/3279
Head before this handoff note: `3462fef0ee88b71233470286e1afccd8ab37488d`
Draft state: draft. `gh pr checks 3279 -R Verdant-OS/verdant-grow-diary --required` returned `no required checks reported` while the PR stayed draft, because `ci.yml` skips the lint/typecheck/build job and the 32 shards on drafts.

## Correction 2026-12-24 16:28 UTC

Seat A exact-head review FAIL at `69c2a46a6ffd87b8fd40925f26780eb0a0c4d3f9` (review 6498641478, P1:1 P2:1). This correction does not rewrite the earlier notes.

P1-1: the draft reset returns early while `recoveryStorageFence` is set, so the open and close clears inside that effect did not run. Quick Log V2 now clears `pendingAttachmentRef` and `attachmentRetryPending` in an effect keyed only on `open`, which still runs when the fence skips the reset.

RED before that effect, command `bunx vitest run src/test/quick-log-audit-20261224-water-photo.test.tsx -t "watering cleanup is fenced" --reporter=dot`: Tests 1 failed | 6 skipped (7). After close and reopen, `qlv2-attachment-retry` was still present.

P2-1 is the pull request CI section. It is updated only after the new head's non-skipped checks settle.

Code commit for this correction: `1c2899faeb09e6eb265c44ef6408e6e0b19cbafe`. A docs-only handoff commit may follow. The pull request body records the pushed head.

## Correction 2026-12-24 15:44 UTC

Seat A exact-head review FAIL at `d44d0796e6804bc28b37808d1b1548804c972399` (P1:3 P2:1). This correction does not rewrite the earlier notes.

Verified and fixed:

- P1-1 PlantQuickLog now takes the save lock, busy flag, and submission revision before the plain-note lookup, rechecks continuation after the await, and releases the lock on an early exit.
- P1-2 All Activities takes the in-flight lock before the plain-note lookup. The existing `finally` releases it when the repeat guard returns.
- P1-3 Quick Log V2 clears `pendingAttachmentRef` and `attachmentRetryPending` on open reset and on close.
- P2-1 Plant Detail lost-reply test now waits for a second save call (`toBeGreaterThan(1)`).

P3-1 and P3-2 were left unchanged, as the review asked.

RED before the fix, command `bunx vitest run src/test/quick-log-audit-20261224-note-repeat-recovery.test.tsx src/test/quick-log-audit-20261224-water-photo.test.tsx src/test/quick-log-audit-20261224-readings-lost-reply.test.tsx --reporter=dot`: Test Files 2 failed | 1 passed (3); Tests 3 failed | 17 passed (20). Failures: Plant Detail double tap during lookup, All Activities double click during lookup, stale attachment retry after close and reopen.

GREEN after the fix, same three files plus related Quick Log files, 11 files, 267 passed. `bun run typecheck` passed. Mutation results are in the session artifact `quick-log-audit-review-mutations.log`. Removing either attachment clear alone still passed, because the other clear remained; removing both failed the reopen test.

Code commit for this correction: `6fd2624be4dd84a092345493533de02eda16b078`. A docs-only handoff commit may follow. The pull request body records the pushed head and the required-check tally.

## Correction 2026-12-24 15:02 UTC

Head after the resume-field update: `e1032746437c803d519487ca6079f3e27d2e0dbc`. A later docs-only commit may follow this note; the pull request body records the pushed head. At `bebf96658011e901e346692ca5c1eebbafbe4ea5`, `gh pr checks 3279 -R Verdant-OS/verdant-grow-diary --required` again returned `no required checks reported`. Related Quick Log tests at that head: 7 files, 155 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` reported no tracked scorer modified. Aikido scan stayed `BLOCKED` because Aikido is not signed in.
