# QUICKLOG-REPEAT-WATERING-REFRESH-20261226

```text
TASK QUICKLOG-REPEAT-WATERING-REFRESH-20261226  priority: P2  status: OPEN
goal: after a watering is saved, "Repeat last watering" (and the Water volume prefill) never offers the amount from before that save.
why: Codex P2 on #3294 (review comment 6509565332): the refresh after a save leaves out both watering lists. The deploy branch has the same gap. Matthew asked for the fix on 2026-12-26 ("Fix the watering bug").
cause: quickLogV2RefreshRules.ts never names quicklog_v2_water_volume_defaults (plant) or quicklog_v2_whole_tent_waterings (tent). Both are cached for 30 s and stay mounted while the sheet is open, so "Log another" reuses the old rows, and a first watering shows no button.
fix: the refresh plan adds the saved target's own list only (plant save: that plant's list; tent save: that tent's whole-tent list; unknown target: neither). applyQuickLogV2Refresh drops those two with resetQueries, which refetches mounted readers. invalidateQueries is not enough: it keeps offering the old rows until the read lands or when it fails, and it joins a first read that started before the save.
not_changed: schema, RLS, RPCs, edge functions, auth, billing, _shared, QuickLogV2Sheet.tsx, both hooks, every other refreshed key, every existing test.
branch: claude/quick-log-refresh-repeat-watering-npujj8
base: verdant-grow-diary at dcbe4ef8686eb119cdfb2834d44634f40bb80ea3
checkout: git fetch origin claude/quick-log-refresh-repeat-watering-npujj8 && git checkout claude/quick-log-refresh-repeat-watering-npujj8
pr: #3317, https://github.com/Verdant-OS/verdant-grow-diary/pull/3317. GitHub account mcheekostick-web marked it ready for review on 2026-12-26 22:52 UTC
head_sha: read from GitHub (this file cannot name its own commit)
state: code complete, waiting for independent review
current_step: fix pushed at 20050cc164145c34d12d55240891079a12397a34; the only later commit updates this file
next_action: hosted CI green at the PR head, then UK Cheese routes one independent Seat A review of the full diff at that exact head
files_touched: src/lib/quickLogV2RefreshRules.ts; src/test/quick-log-repeat-after-save-refresh.test.tsx (new); this file (new)
files_remaining: none
commands: bunx vitest run src/test/quick-log-repeat-after-save-refresh.test.tsx --reporter=dot; bun run typecheck; bun run lint; gh api -X POST repos/Verdant-OS/verdant-grow-diary/actions/workflows/ci.yml/dispatches -f ref=<branch> (ci.yml skips the shards on drafts)
tried_and_rejected: plain invalidateQueries (see fix); setQueryData in the sheet (pinned out by a locked test); editing an existing test (none unlocked)
red_green: RED at 77362fc262526fc6a64ba6b5ce5d565cb13e7789 (tests only), CI run 52017911815 shard 12/32: 13 of the 17 new tests fail, the button offers 1500 ml after 750 ml is saved. The rest of that run was cancelled to free runners. GREEN at 20050cc164145c34d12d55240891079a12397a34, CI run 52017952723 shard 12/32: 17 of 17 pass; "Lint, typecheck, test, build" passed there too. Results at the PR head are on the PR.
decisions: a target that is not known refreshes neither list; resetQueries is optional on the client type so the existing typed stubs keep compiling, with invalidateQueries as the fallback
open_questions: not fixed here, read in code only: (a) quickLogRevisionInvalidationRules.ts also leaves out both lists, so a corrected or removed watering can still be offered for up to 30 s; (b) closing the sheet while a save is finishing skips the refresh on purpose
gotchas: #3294 changes QuickLogV2Sheet.tsx, not this rules file; do not touch its branch. #3316 also edits the sheet. No local node_modules: component tests, typecheck, lint and build are BLOCKED locally, hosted CI is the evidence
blockers: none
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3294
post_merge_check: once live /version.json reports the merge SHA, on the test account's fixture plant and tent: save a watering with a different amount, tap Log another, confirm Repeat last watering shows the new amount. NOT_MEASURED until then.
gate: not gated by file class (no locked test, no migration). Reviewer A at the exact head, Matthew's yes for merge, then the Merge Steward (UK Cheese) queues.
reviewer_seat: Reviewer A; this Claude session is excluded (author)
reviewer_sha: none yet
session_state: pending human decision: Matthew's yes naming the PR and full SHA, for merge
active_writer: Claude (thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGsHahA4bisGCi7hRNpybztwW)
claimed_by: Claude (same session), 2026-12-26
owner: Claude (same session)
last_updated: 2026-12-26 23:20 UTC, by Claude (holder)
```
