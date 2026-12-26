# QUICKLOG-WATERING-STAGE-D8-20261214

```text
TASK QUICKLOG-WATERING-STAGE-D8-20261214  priority: P2  status: OPEN
goal: a watering saved from Quick Log shows the plant's (or tent's) stage on the Timeline, like a note saved the same day, instead of "Stage not recorded".
why: zero-defect board D8 (Dec 12 bug pass on the live app; the board lives in the project's QA folder, defect-board-2026-12-12.md, not in this repo).
cause: Note saves send p_stage to quicklog_save_manual. Water saves build their own payload (buildWateringFormPayload) and go to quicklog_save_event, which has no stage parameter and writes no diary_entries.stage. It stores the caller's details on the companion diary row and adds event_type and quick_log_version = 2 itself. resolveTimelineDiaryEntryStage only falls back to details for guided symptom observations, so the watering resolved to null.
fix: (1) quickLogWateringFormViewModel.ts: optional input `stage`; a canonical stage (normalizeQuickLogStage) is written as details.stage (QUICK_LOG_WATERING_STAGE_DETAILS_KEY); missing or unknown is left out. (2) QuickLogV2Sheet.tsx: one line, passes the same `targetStage` a Note save uses. (3) growDiaryTimelineRules.ts: resolveTimelineDiaryEntryStage reads details.stage only when event type is watering and quick_log_version === 2 (both server-set); a recorded stage column still wins. Client only.
not_changed: schema, RLS, RPCs, edge functions, auth, billing; idempotency keys and the locked retry replay; timestamps; Correct/Retract; StructuredWateringEntry and the water save gate (they pass no stage, output unchanged); guided symptom stage rule; rows saved before this change (no backfill, they still read "Stage not recorded").
base: verdant-grow-diary at 22c15640c5b7d164bb1be952c48879df599a378b
branch: claude/quicklog-watering-stage
pr: draft; read the URL and head from GitHub
tests: new src/test/quick-log-watering-stage-stamp.test.ts: builder stamps canonical stage (value, label, padded), omits null/empty/unknown/non-string, keeps other details, leaves the rest of the payload unchanged; sheet passes targetStage; resolver reads raw and normalized (extras) v2 waterings, column wins, old rows and unknown values stay null, no read without the v2 marker, not for non-watering v2 rows, not for a string version. No existing test edited (scorer lock untouched).
red_green: local vitest, tsc and lint BLOCKED (bun install cannot reach the lockfile's pinned registry from this session, HTTP 403). Hosted CI is the gate. Prettier 3.9.6 from a scratch install on touched files only.
ownership_check: 2026-12-14 08:22 UTC, tip 22c15640. Open PRs touching QuickLogV2Sheet.tsx: #3240 (this session, Save pin) and #3242 (VReviewer, Save pin + repeat watering); both touch other lines; whichever merges later rebases. No open PR touches growDiaryTimelineRules.ts or quickLogWateringFormViewModel.ts. #3145 (start-room stage agreement) is stage-related but touches startYourRoomRules.ts only. The "latest reading" part 1 build and the AI Plant Check rename build had no PR at check time. No Quick Log freeze in force (see QUICKLOG-V2-PIN-SAVE-20261214). Re-check before merge.
post_merge_check: once live /version.json reports the merge SHA, on the test account's fixture plant: save one watering from Quick Log, open Timeline, confirm the row shows the plant's stage and the stage filter keeps it. NOT_MEASURED until then.
gate: not gated by file class (no locked test, no migration). Reviewer seat at the exact head, Cheek's yes, then the Merge Steward (UK Cheese) queues. Agents do not approve, mark ready, enqueue or merge.
reviewer_seat: any non-author Reviewer seat; this Claude session excluded
reviewer_sha: none yet
claimed_by: Claude (thread session cmsg_01GkR54RWXR95GABRF2oNsPJH3QBWgJGguuLFcjBNoZaqr), 2026-12-14 08:25 UTC
owner: Claude (thread session cmsg_01GkR54RWXR95GABRF2oNsPJH3QBWgJGguuLFcjBNoZaqr)
last_updated: 2026-12-14 08:25 UTC, by Claude (holder)
```
