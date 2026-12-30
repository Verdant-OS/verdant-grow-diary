# QUICK-LOG-AUDIT-20261224

```text
TASK QUICK-LOG-AUDIT-20261224  priority: P2  status: OPEN
goal: Fix the three Dec 24 2026 Quick Log audit findings in one draft PR: keep a committed watering plus failed photo attachment visible without duplicating the watering; reconcile a lost-reply reading on Plant Detail and Daily Grow Check reload+resubmit; keep repeated plain-note protection when history is delayed or failed, including backdated rows and a plain-note session cache.
why: The Dec 24 audit found the sheet closing over a partial water+photo warning, duplicate readings after a lost reply and reload, and #3105 failing open when Recent Activity history had not loaded.
branch: cursor/quick-log-audit-followup-d302
base: verdant-grow-diary at dcbe4ef8686eb119cdfb2834d44634f40bb80ea3
checkout: git fetch origin cursor/quick-log-audit-followup-d302 verdant-grow-diary && git switch cursor/quick-log-audit-followup-d302 && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA"
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3316 (ready for review); merged predecessor https://github.com/Verdant-OS/verdant-grow-diary/pull/3279
head_sha: see the latest dated correction on this file
state: follow-up ready for review; #3279 merged 2026-12-25 as f58b723aa746b3541b4d11905cb1ad4112a0b972
current_step: Seat C P2 and P3 addressed on the working tree; push the new head, then wait for CI and a new exact-head review
next_action: do not change draft/ready state; do not approve, queue, merge, or request reviews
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
  - src/lib/quickLogCommittedPlainNoteRules.ts
  - src/lib/quickLogNoteSaveRules.ts
  - src/lib/quickLogReadingSignatureRules.ts
  - src/test/quick-log-audit-20261224-water-photo.test.tsx
  - src/test/quick-log-audit-20261224-readings-lost-reply.test.tsx
  - src/test/quick-log-audit-20261224-note-repeat-recovery.test.tsx
  - src/test/quick-log-audit-followup-video-plain-note.test.tsx
  - src/test/quick-log-audit-followup-water-photo-23505.test.tsx
  - src/test/quick-log-audit-followup-cleanup-copy.test.tsx
  - docs/agents/handoffs/QUICK-LOG-AUDIT-20261224.md
files_remaining: none for this slice
blockers: Aikido scan BLOCKED — aikido_login required. Live UI screenshots NOT_MEASURED — no production access and no signed-in local fixture session.
open_questions: none
gotchas:
  - Do not touch #3240 or #3242. #3240 closed unmerged on 2026-12-26 at head 3836adcc76c92499c1ccdadf0ac60f15844eba5e. #3242 merged on 2026-12-25.
  - Locked watering test expects post-save UI after a rejected photo insert.
  - src/test/setup.ts does not clear the new session cache key.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3279 https://github.com/Verdant-OS/verdant-grow-diary/pull/3240 https://github.com/Verdant-OS/verdant-grow-diary/pull/3242
artifacts: local vitest and typecheck logs in this session
reviewer_seat: Seat A + Seat C exact-head, then owner Antigravity recheck
reviewer_sha: Seats A and C passed #3279 at 7bbb449538ea8891311d8507d743885598bb487b; Seat C commented PASS-with-P2 on #3316 at fb255a4823b4eb75c06971c303e3fb7f9e65cb0b; that verdict does not carry to a later head
session_state: cloud agent bc-6c968fad-7f13-57fc-ad8a-4cc9409fd302; follow-up PR ready for review; no merge
claimed_by: Cursor cloud agent, 2026-12-24
owner: Cursor cloud agent for this follow-up slice
last_updated: 2026-12-26 23:24 UTC, Cursor cloud agent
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

## Correction 2026-12-24 23:46 UTC

The owner marked PR #3279 ready. Full CI run `51683736009` at `fc1f4a997e8c410c202265f4c08057b743865985` failed 5 of 32 shards. Codex review `6501920215` and Copilot review `6501943171` posted 12 inline comments. This correction does not rewrite the earlier notes. The PR stays ready. This agent does not approve, queue, or merge.

Code commit for this correction: `b171dafe2f901b039a54a08b94f16387d427a760`. A docs-only handoff commit follows. The pull request body records the pushed head and the required-check tally.

Production fixes, without editing any pre-existing `src/test` or `e2e` file:

- Quick Log and All Activities prefetch the created_at lookup and decide a settled repeat before the first await, so the locked same-tick RPC checks still see one call. An unsettled lookup still awaits.
- All Activities prefetches only after the note activity is selected, so locked photo tests that count `diary_entries` selects stay unchanged.
- The session cache is consulted when the lookup is queryable and failed, including when React Query still holds a stale empty diary array. A successful empty lookup does not use a leftover cache entry. Cache rows are scoped to the signed-in owner.
- Reading lost-reply recovery matches the full submission signature, keeps one pending record per signature, and clears only the confirmed signature.
- Quick Log V2 caches only a committed plain note, preserves storage-recovery and video-failure warnings after a photo retry, and ignores a stale attachment retry after the pending draft is replaced.
- `src/lib/quickLogPlainNoteHistoryLookup.ts` applies `retracted_at` through `selectWithRetractionCompat`.
- `handleAttachmentRetry` sits below the save writers so the locked timeline source-order check still sees the first dispatch after the first save.

Copilot `5050910522` is only partly closed. Quick Log V2 still decides the repeat synchronously, because the locked same-tick check in `src/test/quick-log-v2-exact-recovery.test.tsx` asserts the first RPC before any await. While the prefetch is unsettled, the session cache stays on, so a note confirmed in this session is blocked. A note that exists only in the still-pending lookup can still save on that first click. After the lookup settles, a later repeat is blocked. Awaiting that lookup would fail the locked same-tick check.

Local proof before this handoff commit, on the code commit above plus the working tree that became this note: the five previously failing files and the three audit files passed inside a 12-file run, 240 passed. `bun run typecheck` passed. `node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary` reported no tracked scorer modified. Mutation proof is in `/opt/cursor/artifacts/quick-log-audit-ci-review-mutations.log`. Aikido scan stayed `BLOCKED` because Aikido is not signed in. Required CI at the pushed head is recorded on the pull request after it settles. Live production behavior is `NOT_MEASURED`.

## Correction 2026-12-25 00:04 UTC

This note appends to the 23:46 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

Head `f175f1330950517b3821e4932c9859c5d23cdd3f` was pushed. `gh pr checks 3279 -R Verdant-OS/verdant-grow-diary --required` still returned `no required checks reported` at that head. The 39 named required contexts on that head were 38 pass and 1 skip (`Claude locked paths`). CI run `51688853769` succeeded, including shards 5, 12, 16, 25, and 27.

After that push, Copilot posted two more inline comments. `5051099277` was a real bug: the close-only cleanup cleared the pending photo retry and left `videoAttachmentFailureRef` set, so a later photo retry showed the closed draft's video error. The close-only effect now clears that ref. The new audit test `does not revive a closed draft's video failure after a later photo retry` failed before the fix (1 failed | 10 skipped) and passed after it. Removing that clear made the same test fail again.

`5051099263` repeats the partial close of `5050910522`. Quick Log V2 still decides the first note save without awaiting the lookup, because the locked same-tick check asserts the first RPC before any await. The session cache covers a note confirmed in this session while the prefetch is unsettled. A note that exists only in the pending lookup, or a note saved in another tab after the prefetch settled, can still be missed. Awaiting the lookup would fail the locked same-tick check.

Local proof on the working tree for this correction, before the commit: five previously failing files, 5 files, 49 passed. Three audit files, 3 files, 37 passed. Related 12-file run, 241 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Aikido scan stayed `BLOCKED` because Aikido is not signed in. The pull request body records the pushed head and the required-check tally after CI settles. Live production behavior is `NOT_MEASURED`.

## Correction 2026-12-25 00:18 UTC

This note appends to the 00:04 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

After `59cca83c28aa268cb76c99b58c18ae2377d6e133`, Copilot posted three more inline comments. All three were real and are fixed in production code:

- `5051200939`: All Activities compared only the live owner and target after the lookup, so a plant change from A to B and back to A could still save the discarded note. The save now captures a lifetime counter that advances on every target or owner change, and the post-lookup check requires that counter to be unchanged.
- `5051200900`: Plant Detail reading recovery reused the idempotency key and then uploaded a new timestamped photo path, so the recovered key met a different `details.photo_url`. The pending reading record now stores the uploaded path, and a matching recovery reuses that path.
- `5051200965`: clearing a confirmed reading recovery record swallowed storage write failures, so a fresh identical reading could reuse the confirmed key. A confirmed save now marks the record confirmed and clears it. If both writes fail, the sheet stays open with an error and the next identical save is fenced.

New audit tests: `does not save an All Activities note after the plant changes away and back during the lookup`, `reuses the uploaded photo path when a Plant Detail reading reply is lost`, `does not reuse a confirmed Plant Detail reading key when cleanup cannot write`, and `does not reuse a confirmed Daily Grow Check reading key when cleanup cannot write`.

Local proof on the working tree for this correction, before the commit: related 12-file run, 245 passed. Three audit files, 3 files, 41 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Mutation proof is in `/opt/cursor/artifacts/quick-log-audit-later-review-mutations.log`. Aikido scan stayed `BLOCKED` because Aikido is not signed in. The pull request body records the pushed head and the required-check tally after CI settles. Live production behavior is `NOT_MEASURED`. `5050910522` and `5051099263` stay partly closed for the locked same-tick reason already recorded.

## Correction 2026-12-25 00:33 UTC

This note appends to the 00:18 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

Head `0d1a3de0d7a3544b1b87ca1976025ad9a868932a` settled the 39 named required contexts at 38 pass and 1 skip (`Claude locked paths`). `gh pr checks 3279 -R Verdant-OS/verdant-grow-diary --required` still returned `no required checks reported`. The non-required check `Lockfile policy, dependency audit, typecheck, build, tests` failed on existing `axios`, `domutils`, `hono`, and `parse5` advisories. Lockfiles were not changed.

After that head, Copilot posted five more inline comments. All five were real and are fixed in production code:

- `5051272002`: a recovered Plant Detail reading replay treated the original photo as a fresh upload, so a definitive rejection could delete it. A recovered reading now keeps photo cleanup closed.
- `5051272020`: a definitive rejection deleted the uploaded photo and left that path on the retry record. The stored photo path is now cleared after a safe delete, so the next attempt uploads again.
- `5051272034`: the cleanup fence was one flag, so saving a different reading cleared the fence for the earlier confirmed reading. The fence is now a set of submission signatures, and a successful cleanup clears only that signature.
- `5051272057`: a failed retry-record write was ignored and the reading RPC still ran. Both Plant Detail and Daily Grow Check now stop before the RPC when the record cannot be stored.
- `5051272078`: a confirmed reading whose cleanup failed returned before cache refresh and `verdant:entry-created`. Both surfaces now refresh and notify, then keep the warning and the signature fence.

New audit tests: `does not delete a recovered Plant Detail photo when the replay is rejected`, `uploads a new Plant Detail photo after a definitive rejection deleted the first`, `keeps a failed Plant Detail cleanup fence after a different reading saves`, `does not save a Plant Detail reading when the retry record cannot be stored`, `does not save a Daily Grow Check reading when the retry record cannot be stored`, `refreshes a confirmed Plant Detail reading when cleanup cannot write`, and `refreshes a confirmed Daily Grow Check reading when cleanup cannot write`.

Local proof on the working tree for this correction, before the commit: related 12-file run, 252 passed. Three audit files, 3 files, 48 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Mutation proof is in `/opt/cursor/artifacts/quick-log-audit-recovery-review-mutations.log`. The pull request body records the pushed head and the required-check tally after CI settles. Live production behavior is `NOT_MEASURED`. `5050910522` and `5051099263` stay partly closed for the locked same-tick reason already recorded.

## Correction 2026-12-25 00:43 UTC

This note appends to the 00:33 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge. The original `session_state` line that says `draft PR only` is historical and is not rewritten; the PR line above and this correction are the current state.

Code head `2a233fdac16f706262bd97d96585ce542474009f` settled the 39 named required contexts at 38 pass and 1 skip (`Claude locked paths`). `gh pr checks 3279 -R Verdant-OS/verdant-grow-diary --required` returned `no required checks reported`. The latest EcoWitt job on that head is `https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51695969241/job/159805595187`. The non-required check `Lockfile policy, dependency audit, typecheck, build, tests` failed on `axios`, `domutils`, `hono`, and `parse5` advisories. Lockfiles were not changed. This session did not re-run `bun run check:deps`.

Copilot `5051334143` is a false positive. `settleConfirmed` returns success when `markConfirmed` succeeds even if `clear` fails, because `matchingRecord` ignores a confirmed row. The next identical reading then mints a new key, which is the intended result after a confirmed save. Requiring both writes would fence a legitimate second reading. The earlier fence still applies when both writes fail.

This handoff note is the only change after `2a233fdac16f706262bd97d96585ce542474009f`. The pull request body records the head that includes this note. Live production behavior is `NOT_MEASURED`.

## Correction 2026-12-25 01:13 UTC

This note appends to the 00:43 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

Seat C review `6502714348` found two P2s. A Quick Log V2 note saved with structured soil or light readings and a caption was cached as a plain note, so a later plain note with the same text was blocked. `committedPlainNote` and `plainNoteForm` now require `!structuredHasContent`. Daily Grow Check looked up recent diary rows on every save, including non-note saves, when the mount prefetch was unsettled. That lookup now runs only when `plainNoteSave` is true.

New audit tests: `does not cache a Quick Log V2 soil-reading caption as a plain note`, `does not block a Quick Log V2 soil-reading note as a repeat of the same caption`, and `saves a Daily Grow Check environment reading while the note lookup is still held`.

Local proof on the working tree for this correction, before the commit: required 8-file run, 8 files, 100 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Removing `committedPlainNote`'s `!structuredHasContent` failed the soil-reading caption test. Removing `plainNoteForm`'s `!structuredHasContent` failed the soil-reading repeat test. Removing the `plainNoteSave` gate failed the held-lookup environment test. Mutation log: `/opt/cursor/artifacts/quick-log-audit-polish-mutations.log`. The pull request body records the pushed head. Required CI at that head is recorded only in the pull request `## CI` section. Live production behavior is `NOT_MEASURED`. Seat A review `6502665127` asked that the pull request summary stay accurate to the whole diff and that CI status stay out of the summary header.

## Correction 2026-12-25 01:33 UTC

This note appends to the 01:13 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

Seat A review `6502860088` and Seat C review `6502862826` found that `committedPlainNote` still classified from live form state. A restored retry of a committed structured, photo, or maturity note leaves that form empty, so the confirmed caption could still be cached as a plain note. `committedPlainNote` now classifies from `exactManualSubmission.payload` plus the recovery attachments and uploaded path. Seat C and Copilot `5051554178` also required Daily Grow Check to abort after `await QuickLogPlainNoteRepeatGuard.recentEntries(...)` when `QuickLog` unmounts on a target switch. The save now captures a lifetime and returns after that await, after the RPC, and before `onCreated` when the lifetime has ended. `canContinueNote` is not passed into `saveViaRpc`, because the locked `QuickLog.test.tsx` pins the save options to `{ telemetryIntent: "observation" }`.

New audit tests: `does not cache a restored Quick Log V2 structured-note retry as a plain note` and `does not save a Daily Grow Check note after QuickLog unmounts during the lookup`.

Local proof on the working tree for this correction, before the commit: required 8-file run, 8 files, 102 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Restoring the live-form `committedPlainNote` checks failed the restored-retry test. Removing the post-await `canContinueNote` return failed the Daily Grow Check unmount test. Mutation log: `/opt/cursor/artifacts/quick-log-audit-final-p2-mutations.log`. The pull request body records the pushed head. Required CI at that head is recorded only in the pull request `## CI` section. Live production behavior is `NOT_MEASURED`. Aikido scan is `BLOCKED` because this session is not signed in to Aikido.

## Correction 2026-12-25 02:05 UTC

This note appends to the 01:33 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

Seat A review `6502997644` and Seat C review `6502987598` required five fixes on head `e0c488155294961055a647a57e56d463d388b5e9`. Plant Detail and Daily Grow Check now key lost-reply reading recovery from canonical parsed numbers, so a retyped `55.0` or `6.20` matches the pending record. Plant Detail clears `saveKeyRef` on the confirmed-reading cleanup-failure return; Daily Grow Check already rotates `saveIdempotencyKeyRef` before that return. `remember` prunes expired and confirmed rows and keeps every unexpired unconfirmed reading. Daily Grow Check still returns before the write when the lifetime has ended, and it still skips `onCreated` after unmount, but it no longer returns after the RPC, so confirmed-save bookkeeping, refresh, and `verdant:entry-created` still run. Quick Log V2 `plainNoteForm` excludes maturity evidence, and `STRUCTURED_DETAIL_KEYS` includes `maturity_evidence`.

New audit tests: `reconciles a Plant Detail lost reply when the retyped humidity is 55.0`, `reconciles a Daily Grow Check lost reply when the retyped pH is 6.20`, `mints a new Plant Detail key after cleanup failure once the window expires`, `mints a new Daily Grow Check key after cleanup failure once the window expires`, `keeps unexpired unconfirmed readings when a new reading is remembered`, `keeps Daily Grow Check bookkeeping after QuickLog unmounts once the write commits`, `does not block a Quick Log V2 maturity-evidence note as a repeat of the same caption`, and `does not treat a saved maturity-evidence row as a plain-note repeat`.

Local proof on the working tree for this correction, before the commit: required 9-file run, 9 files, 121 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Restoring Plant Detail's raw sensor signature failed the `55.0` test. Restoring Daily Grow Check's `attemptSig` recovery key failed the `6.20` test. Removing Plant Detail's cleanup-failure key clear failed the post-window key test. Restoring `slice(0, 20)` failed the 21-record remember test. Restoring the post-RPC lifetime return failed the unmount bookkeeping test. Removing the `plainNoteForm` maturity exclusion failed the same-caption maturity test. Removing `maturity_evidence` from `STRUCTURED_DETAIL_KEYS` failed the saved-row maturity test after that test waited for the lookup to settle. Mutation log: `/opt/cursor/artifacts/quick-log-audit-seat-ac-union-mutations.log`. The pull request body records the pushed head. Required CI at that head is recorded only in the pull request `## CI` section. Live production behavior is `NOT_MEASURED`. Aikido scan is `BLOCKED` because this session is not signed in to Aikido.

## Correction 2026-12-25 02:28 UTC

This note appends to the 02:05 UTC correction. It does not rewrite it. PR #3279 stays ready. This agent does not approve, queue, or merge.

Seat A review `6503200730` and Seat C review `6503222558` required three Daily Grow Check reading-recovery fixes on head `f749bc4bc2d4f27ff015fcaca8c1542f8d1a4665`. The recovery signature now strips volatile `p_details.sensor` and `p_details.sensor_context` and keys attach identity from `attach_retry_identity`, matching `attemptSig`, so a lost-reply hardware reading still matches its pending key after sensor age, freshness, status, or badge drift and after the 60-minute `sensor` to `sensor_context` flip. The signature no longer wipes `p_note`. It keeps legacy EC, EC unit, nutrients, and training text and canonicalizes only the hardware-readings block, so editing those legacy fields after a lost reply mints a fresh key. The pending recovery record stores the original `p_note`, and a recovered Daily Grow Check replay restores that note so `event.note === payload.p_note` confirms the receipt after a retyped `6.20`.

Updated audit test: `reconciles a Daily Grow Check lost reply when the retyped pH is 6.20` now compares the saved note to the replayed `p_note` and returns `receipt_mismatch` when they differ. New audit tests: `matches a Daily Grow Check pending key after sensor time-drift and the 60m sensor_context flip` and `mints a fresh Daily Grow Check key when EC, EC unit, nutrients, or training change after a lost reply`.

Local proof on the working tree for this correction, before the commit: required 9-file run, 9 files, 123 passed. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` and against `1574825666f05f436c4bf0935c8f1ed68ed3ab4b` reported no tracked scorer modified. Leaving `sensor` and `sensor_context` in the signature failed the time-drift test. Wiping `p_note` failed the EC / EC unit / nutrients / training key test. Removing the recovered `p_note` replay failed the `6.20` receipt test. Mutation log: `/opt/cursor/artifacts/quick-log-audit-seat-ac-recovery-mutations.log`. The pull request body records the pushed head. Required CI at that head is recorded only in the pull request `## CI` section. Live production behavior is `NOT_MEASURED`. Aikido scan is `BLOCKED` because this session is not signed in to Aikido.

## Correction 2026-12-26 22:15 UTC

This note appends to the 2026-12-25 02:28 UTC correction. It does not rewrite it. PR #3279 merged on 2026-12-25 as `f58b723aa746b3541b4d11905cb1ad4112a0b972`. Matthew approved one follow-up repair. This agent does not approve, queue, merge, or request reviews.

The follow-up branch is `cursor/quick-log-audit-followup-d302`, cut from `origin/verdant-grow-diary` at `dcbe4ef8686eb119cdfb2834d44634f40bb80ea3`. The merged branch `cursor/quick-log-audit-20261224-d302` was not pushed. Quick Log V2 `plainNoteForm` now requires `!videoFile`, so a video whose caption matches a recent plain note saves as a new non-plain entry. A repeated plain note stays blocked. Plant Detail and Daily Grow Check cleanup-failure copy no longer tells the grower to refresh. The new copy says the reading was saved, to check Timeline, and not to save the same reading again for 10 minutes.

`files_touched` now includes the three files omitted from #3279: `src/lib/quickLogCommittedPlainNoteRules.ts`, `src/lib/quickLogNoteSaveRules.ts`, and `src/lib/quickLogReadingSignatureRules.ts`, plus the two new follow-up tests. Seats A and C passed #3279 at `7bbb449538ea8891311d8507d743885598bb487b`. The follow-up still needs its own reviews. UK Cheese routes Seats A and C once the new head is green.

New tests: `saves a video with the same caption as a recent plain note`, `still blocks a repeated plain note with that caption`, `recovers one owner photo after a lost reply and a 23505 retry`, and `does not accept another owner's row after a 23505 retry`. Before `!videoFile`, `bunx vitest run src/test/quick-log-audit-followup-video-plain-note.test.tsx --reporter=dot` failed the video-caption case: save was called 1 time, expected 2. The water+photo 23505 cases already passed on the deploy tip. After the fix, `bunx vitest run src/test/quick-log-audit-followup-video-plain-note.test.tsx src/test/quick-log-audit-followup-water-photo-23505.test.tsx --reporter=dot` reported 2 files, 4 passed. Removing `!videoFile` failed the video-caption test again. Mutation log: `/opt/cursor/artifacts/quick-log-followup-video-mutation.log`. `bun run typecheck` passed. Scorer-lock strict against `origin/verdant-grow-diary` reported no tracked scorer modified. Open PR #3294 and open PR #3240 also edit `QuickLogV2Sheet.tsx`; #3294 also edits `QuickLog.tsx`. This follow-up stays a one-line `plainNoteForm` change and the cleanup-copy replacements. Live production behavior is `NOT_MEASURED`. Aikido scan is `BLOCKED` because this session is not signed in to Aikido. Follow-up draft PR: https://github.com/Verdant-OS/verdant-grow-diary/pull/3316. Head before this handoff note: `7f4497ed1a151001429d66250673c1af697225a2`.

## Correction 2026-12-26 23:15 UTC

This note appends to the 2026-12-26 22:15 UTC correction. It does not rewrite it. The 22:15 note recorded the follow-up as a draft and called #3240 open, which matched the pull request at that time. `cheekhimself` marked #3316 ready for review at 2026-12-26 22:18:41 UTC. #3240 closed unmerged at 2026-12-26 22:19:29 UTC. #3242 had already merged on 2026-12-25. This agent does not approve, queue, merge, or request reviews.

Seat C review on #3316 at `fb255a4823b4eb75c06971c303e3fb7f9e65cb0b` was COMMENT, PASS-with-P2, P1 0, P2 2, P3 1. The issue comment recorded FAIL 0/2/1. P2-1 was the stale draft claim in the pull request body and this handoff. P2-2 was the stale "open #3240" claim. P3-1 was that no test asserted the new cleanup-failure copy. The header now records #3316 as ready for review. #3240 is closed, not open. A new test file, `src/test/quick-log-audit-followup-cleanup-copy.test.tsx`, asserts the Timeline and 10-minute copy on Plant Detail and Daily Grow Check, including the repeat save that hits the in-memory fence, and asserts the old refresh sentence is absent. Existing locked tests were not edited. The do-not-merge hold relayed on #3316 remains. Live production behavior is `NOT_MEASURED`.

## Correction 2026-12-26 23:22 UTC

This note appends to the 23:15 UTC correction. It does not rewrite it. The new cleanup-copy test restores `Storage.prototype` in `afterEach`, so a failed assertion cannot leave the next case unable to store the retry record.

`bunx vitest run src/test/quick-log-audit-followup-cleanup-copy.test.tsx --reporter=dot` passed: 1 file, 2 tests. Replacing the four cleanup-failure strings with the old refresh sentence made both tests fail. Each received `Your reading was saved, but Verdant could not clear the retry record. Refresh before saving the same reading again.` The components were restored with `git checkout`. The restored run passed again: 1 file, 2 tests. `bunx vitest run src/test/quick-log-audit-followup-cleanup-copy.test.tsx src/test/quick-log-audit-followup-video-plain-note.test.tsx src/test/quick-log-audit-followup-water-photo-23505.test.tsx src/test/quick-log-audit-20261224-readings-lost-reply.test.tsx --reporter=dot` passed: 4 files, 30 tests. `bun run typecheck` passed.

`origin/verdant-grow-diary` moved from the cut base `dcbe4ef8686eb119cdfb2834d44634f40bb80ea3` to `12a269c6355873f456df9ed984d9ab1d288c7cc3`. Scorer-lock strict against the cut base reported no tracked scorer modified. Scorer-lock strict against the live deploy tip reported three locked tests present on deploy and absent here, because those files landed after the cut: `src/test/ai-reply-length-cap.test.ts`, `src/test/tent-detail-environment-source-flagged.test.tsx`, and `src/test/tent-environment-source-rules.test.ts`. This slice did not edit those files. The next step is to merge `origin/verdant-grow-diary` into this branch, then re-run scorer-lock against the live tip. Aikido scan is `BLOCKED` because this session is not signed in to Aikido. New-head CI is `NOT_MEASURED` until it runs. The Seat C verdict at `fb255a4823b4eb75c06971c303e3fb7f9e65cb0b` does not carry.

## Correction 2026-12-26 23:24 UTC

This note appends to the 23:22 UTC correction. It does not rewrite it. `origin/verdant-grow-diary` at `12a269c6355873f456df9ed984d9ab1d288c7cc3` was merged into `cursor/quick-log-audit-followup-d302` with the ort strategy and no conflicts. After that merge, `node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary` reported no tracked scorer modified. `bunx vitest run src/test/quick-log-audit-followup-cleanup-copy.test.tsx --reporter=dot` passed: 1 file, 2 tests. `bun run typecheck` passed. The cleanup-failure copy and the `!videoFile` guard are still present. New-head CI remains `NOT_MEASURED` until it runs.
