# VER-561-PHENO-ACTIVITY-UNAVAILABLE

```text
TASK VER-561-PHENO-ACTIVITY-UNAVAILABLE  priority: P2  status: OPEN
goal: On the Timeline, a Pheno Hunt card whose activity read fails says the activity is unavailable and offers Retry, instead of rendering nothing.
why: VER-561. PhenoHuntTimelineSection rendered the activity block only when entries existed and ignored the hook's error status. A failed keepers or crosses read (both throw, fail closed) left the card looking like a hunt with no history. The missing-channel 400 itself is already handled by the #1134 legacy-column retry in listCrossesForHunt, so it does not prove lost crosses.
branch: posthog-self-driving/report-01a2c693-dd7a98 (name pre-assigned by the PostHog run that opened it; not the usual <agent>/<slug> form)
base: verdant-grow-diary at 06c66de
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3343 (draft)
head_sha: code at 2394cc5936a740463ee36602732d8b78710a2024 (observed on the remote 2026-12-30); later commits are this handoff only. Read the current head from the PR.
state: pushed draft; targeted tests, typecheck and lint pass locally; local mocked-browser visual check PASS
current_step: draft PR open, waiting on CI (drafts skip the 32 shards and the lint/typecheck/build job; dispatch ci.yml or mark ready to run them)
next_action: independent exact-head review of the PR head
post_merge_check: after release, an authorized signed-in check of a Timeline with a Pheno Hunt: activity shows normally; with the crosses read blocked in devtools, the card shows the unavailable message and Retry restores it. NOT_MEASURED until then.
active_writer: the PostHog self-driving Claude session that opened the PR
decisions: (1) Presentation fix only. No change to any service or to the #1134 fallback. (2) reload() follows the usePhenoKeepers reload-tick pattern. (3) Loading still renders nothing, so there is no new flash; only status "error" shows the message. (4) Copy lives in src/constants/phenoHuntTimelineCopy.ts.
visual_check: local only, not production. A throwaway chromium-mocked spec (fake session, every Supabase request intercepted, not committed) opened /timeline?growId=<grow> with pheno_crosses returning 400: the card showed the unavailable message and Retry; after Retry with a succeeding read, the cross entry rendered and the message cleared. The section mounts only when growId is in the URL.
tried_and_rejected: changing listCrossesForHunt or adding a migration (out of scope; the fallback already works and migrations need Matthew).
commands: bunx vitest run src/test/pheno-hunt-timeline-activity-unavailable.test.tsx src/test/pheno-hunt-timeline-section.test.tsx src/test/use-pheno-hunt-activity.test.tsx --reporter=dot
files_touched: src/components/PhenoHuntTimelineSection.tsx; src/hooks/usePhenoHuntActivity.ts; src/constants/phenoHuntTimelineCopy.ts (new); src/test/pheno-hunt-timeline-section.test.tsx; src/test/use-pheno-hunt-activity.test.tsx; src/test/pheno-hunt-timeline-activity-unavailable.test.tsx (new); this file
files_remaining: none for this slice
blockers: none in code. The unnamed 404 table and the production schema state stay unverified; they need an authorized read-only check.
open_questions: which table returned the 404 in the VER-561 trace; whether the taxonomy migration is applied in production (Matthew).
gotchas: this sandbox had no node_modules; bun install --frozen-lockfile worked against the public registry here. Port 8080 was taken, so the dev server came up on 8081. The sex-observation, decision-log and reversal reads return empty on error rather than throwing, so a failure there still reads as no activity. Left as is for this slice.
links: VER-561; #1134; #3300 (unrelated Timeline filters, touches src/pages/Timeline.tsx, which this slice does not)
reviewer_seat: none yet
reviewer_sha: none
session_state: no routines, no paused workflows; pending human decisions: review routing and the per-item merge yes
claimed_by: PostHog self-driving Claude session, 2026-12-30 UTC
owner: PostHog self-driving Claude session
last_updated: 2026-12-30, by PostHog self-driving Claude session
```

## Correction 2026-12-31

The block above is the 2026-12-30 record and is left unchanged. Current facts:

- PR https://github.com/Verdant-OS/verdant-grow-diary/pull/3343 is ready for review, not a draft.
- CI status for the current head: https://github.com/Verdant-OS/verdant-grow-diary/pull/3343/checks
- `src/lib/phenoSexObservationService.ts` throws `PhenoEvidenceReadError` when the view read and the legacy read both fail (`phenoSexObservationService.ts` line 97). That rejection reaches the hook and the card shows unavailable. The decision-log read (`phenoKeeperDecisionLogService.ts` line 108) and the reversal read (`phenoReversalsService.ts` line 112) return empty on error.
- Owner unlock, Matthew's words on the PR (2026-12-31): unlock `src/test/pheno-hunt-timeline-section.test.tsx` and `src/test/use-pheno-hunt-activity.test.tsx` for #3343 only. This follow-up adds coverage in `src/test/use-pheno-hunt-activity-stale-response-20261231.test.tsx` and does not edit those two files.
- Retry of a failed read keeps status `error` and the Retry button mounted, `aria-disabled`, labeled `Retrying…`, and focused until the read settles. A native `disabled` attribute drops focus in the browser, so the button stays focusable and ignores a second click while the read is in flight.
- Read the current head SHA from the PR. This correction does not record a CI tally.

