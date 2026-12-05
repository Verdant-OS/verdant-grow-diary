```text
TASK TIMELINE-OPENED-GROW-2926  priority: P2  status: OPEN
goal: Timeline opens on the grow the grower was viewing or just logged to, instead of a stored other grow.
why: Issue #2926. Cheek's Pro walk on build 4f576bfd opened Timeline on Toad Venom Run. Bare /timeline used the stored active grow, then the newest created grow.
branch: cursor/timeline-opened-grow-2926-8424
base: verdant-grow-diary
checkout: git fetch origin cursor/timeline-opened-grow-2926-8424 verdant-grow-diary && git switch cursor/timeline-opened-grow-2926-8424
pr: see the pull request for this branch
head_sha: 9488e36b232cf4c6e738f899553468fc5f0687e4
state: implemented
current_step: required CI is one shard short
next_action: shard 15 failed in src/lib/fieldNotebookOwnerAndResend.test.tsx because finishSave ran before the second onSave call, so the button stayed Saving. The file is scorer-locked. Local run of that file passed 8/8. This note retriggers CI. Do not edit that test.
post_merge_check: on the live build, open a plant in one grow, then open /timeline with no growId, and confirm the header is that grow. NOT_MEASURED until merge.
active_writer: cursor agent on cursor/timeline-opened-grow-2926-8424
decisions: URL grow stays first. A session visit (route or confirmed log) beats the stored active grow. Fallback is newest created_at, then smaller id. An unknown URL grow does not fall through.
tried_and_rejected: changing sidebar hrefs away from /timeline. Those strings are pinned by existing tests, and those tests are scorer-locked.
commands: bunx vitest run src/test/timeline-opened-grow-selection.test.ts --reporter=dot ; NODE_OPTIONS=--max-old-space-size=6144 bunx tsc -p tsconfig.json --noEmit ; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/lib/timelineOpenedGrow.ts src/components/TimelineGrowVisitRecorder.tsx src/pages/Timeline.tsx src/pages/PlantDetail.tsx src/pages/TentDetail.tsx src/pages/GrowDetail.tsx src/pages/Dashboard.tsx src/components/QuickLog.tsx src/components/QuickLogV2Sheet.tsx src/test/timeline-opened-grow-selection.test.ts docs/agents/handoffs/TIMELINE-OPENED-GROW-2926.md
files_remaining: none
blockers: none
open_questions: none
gotchas: visit records live in sessionStorage per owner. A new tab still uses the stored active grow, then the newest created grow.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2926
artifacts: /opt/cursor/artifacts/timeline-before-toad-venom.png /opt/cursor/artifacts/timeline-after-skunk-gas.png
reviewer_seat:
reviewer_sha:
session_state: local dev server on 127.0.0.1:8081 because 8080 was already in use
claimed_by:
owner: cursor agent
last_updated: 2026-12-05 06:20 UTC, cursor agent
```
