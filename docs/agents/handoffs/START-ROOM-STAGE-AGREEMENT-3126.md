TASK START-ROOM-STAGE-AGREEMENT-3126  priority: other  status: OPEN
goal: /start-room writes the plant's chosen stage on the grow and tent so the grow badge, tent, and Timeline agree with the plant.
why: those payloads hardcoded seedling while the plant used the form stage (#3126).
branch: cursor/start-room-stage-agreement-b217
base: verdant-grow-diary
checkout: git fetch origin cursor/start-room-stage-agreement-b217 verdant-grow-diary && git switch cursor/start-room-stage-agreement-b217
pr: see the pull request for this branch
head_sha: 3c64b2544706a4964f12f0aef8e140b1d3efd10d plus the handoff SHA refresh commit
state: implemented
current_step: regression green locally; CI not yet measured
next_action: confirm required CI at the pushed head
post_merge_check: a /start-room plant created as Vegetative shows Vegetative on the grow badge, tent, and Timeline header
active_writer: Grok (this cloud agent)
decisions: StartRoomCreatedStage.resolve is the single stage for grow, tent, and plant inserts. Blank still falls back to seedling.
tried_and_rejected: a display-only badge override; it would hide the stored mismatch.
commands: bunx vitest run src/test/start-room-created-stage-agreement.test.ts src/test/start-your-room-rules.test.ts --reporter=dot
files_touched: src/lib/startYourRoomRules.ts; src/test/start-room-created-stage-agreement.test.ts; this file
files_remaining: none
blockers: none
open_questions: none
gotchas: do not edit alerts, Dashboard, or Timeline watering files owned by other PRs
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3126
artifacts: local vitest
reviewer_seat: unassigned
reviewer_sha: none
session_state: cloud agent fixing #3126
claimed_by: Grok, 2026-12-02 02:25 UTC
owner: Grok
last_updated: 2026-12-01 20:25 CT, by Grok
