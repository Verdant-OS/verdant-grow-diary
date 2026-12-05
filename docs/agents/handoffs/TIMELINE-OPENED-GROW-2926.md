```text
TASK TIMELINE-OPENED-GROW-2926  priority: P2  status: OPEN
goal: Timeline opens on the grow the grower was viewing or just logged to, instead of a stored other grow. An explicit Set active choice beats an older visit.
why: Issue #2926. Cheek's Pro walk on build 4f576bfd opened Timeline on Toad Venom Run. Seat A on b3449d918 found a stale route visit beating Set active, then the non-URL effect writing that visit back to localStorage.
branch: cursor/timeline-opened-grow-2926-8424
base: verdant-grow-diary
checkout: git fetch origin cursor/timeline-opened-grow-2926-8424 verdant-grow-diary && git switch cursor/timeline-opened-grow-2926-8424
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3213
head_sha: 135393fa6ac25f345c80a1c33ac4a88c79bc9e8c
state: review fixes implemented
current_step: one fast-forward push of the Seat A fixes from b3449d918
next_action: wait for required CI on this tip. Do not push an empty commit if a check flakes or is cancelled. Report that check.
post_merge_check: on the live build, view a plant in grow A, click Set active on grow B, open /timeline with no growId, and confirm the header is B. NOT_MEASURED until merge.
active_writer: cursor agent on cursor/timeline-opened-grow-2926-8424
decisions: URL grow stays first. Newest session mark wins among route, confirmed log, and explicit choice. setActiveGrowId records a choice; the automatic first-grow assignment does not. Clearing the active grow forgets the choice mark. A plant with no grow does not record ?growId. Fallback is newest created_at, then smaller id. An unknown URL grow does not fall through.
tried_and_rejected: patching Grows, StartYourRoom, and QuickLog call sites one by one. They already share setActiveGrowId. Recording inside the automatic selection would stamp a cold-start grow over a real visit.
commands: bunx vitest run src/test/timeline-opened-grow-behavior.test.tsx src/test/timeline-opened-grow-setter.test.tsx src/test/timeline-opened-grow-selection.test.ts --reporter=dot ; node scripts/scorer-lock.mjs --report --strict --base origin/verdant-grow-diary
files_touched: src/lib/timelineOpenedGrow.ts src/store/grows.tsx src/pages/Timeline.tsx src/pages/PlantDetail.tsx src/components/TimelineGrowVisitRecorder.tsx src/components/QuickLog.tsx src/components/QuickLogV2Sheet.tsx src/test/timeline-opened-grow-behavior.test.tsx src/test/timeline-opened-grow-setter.test.tsx docs/agents/handoffs/TIMELINE-OPENED-GROW-2926.md
files_remaining: none
blockers: none
open_questions: none
gotchas: visit and choice marks live in sessionStorage per owner. Timeline reads them once per owner. A new tab still uses the stored active grow, then the newest created grow. The non-URL effect writes the resolved grow back only when it differs from the persisted id.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2926 https://github.com/Verdant-OS/verdant-grow-diary/pull/3213
artifacts: /opt/cursor/artifacts/timeline-before-toad-venom.png /opt/cursor/artifacts/timeline-after-skunk-gas.png
reviewer_seat: Seat A failed b3449d918 with 0 P1, 2 P2, 3 P3
reviewer_sha: b3449d918b009ecfa07b854a8854e2d667e350f8
session_state: local tests 15 passed across the three timeline-opened-grow files. RED without choice ranking: 2 failed, 6 passed. GREEN after restore: 8 passed in the behavior file.
claimed_by:
owner: cursor agent
last_updated: 2026-12-05 06:55 UTC, cursor agent
```
