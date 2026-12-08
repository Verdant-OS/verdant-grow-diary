```text
TASK TIMELINE-OPENED-GROW-2926  priority: P2  status: OPEN
goal: Timeline opens on the grow the grower was viewing or just logged to, instead of a stored other grow. An explicit Set active choice beats an older visit.
why: Issue #2926. Cheek's Pro walk on build 4f576bfd opened Timeline on Toad Venom Run. Seat reviews at 58f594ea2bd6953930ee523bc103dade2ebf01d3 found the visit snapshot memoized for the life of the mount, so a later choice was overwritten, and tent- or grow-scoped legacy Quick Log panel saves recorded no log mark.
branch: cursor/timeline-opened-grow-2926-8424
base: verdant-grow-diary
checkout: git fetch origin cursor/timeline-opened-grow-2926-8424 verdant-grow-diary && git switch cursor/timeline-opened-grow-2926-8424
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3213
head_sha: d89f4371c0afadcbf6eff31a253721d41a118dbe
state: review fixes pushed
current_step: visit marks are read on every Timeline render, and a panel save with no plant records a log mark
next_action: wait for required CI on this tip. Do not push an empty commit if a check flakes or is cancelled. Report that check. Do not merge.
post_merge_check: on the live build, view a plant in grow A, choose grow B in the Timeline switcher, open bare /timeline on the same mount, and confirm the header stays B. NOT_MEASURED until merge.
active_writer: cursor agent on cursor/timeline-opened-grow-2926-8424
decisions: URL grow stays first. Newest session mark wins among route, confirmed log, and explicit choice. setActiveGrowId records a choice; the automatic first-grow assignment does not. Clearing the active grow forgets the choice mark. A plant with no grow does not record ?growId. Fallback is newest created_at, then smaller id. An unknown URL grow does not fall through. The visit list is not memoized on owner id, because a choice recorded while Timeline stays mounted must win the bare-URL write-back. A tent- or grow-scoped All activities save still does not invent a plant target, and it does record a log mark for the saved grow.
tried_and_rejected: patching Grows, StartYourRoom, and QuickLog call sites one by one. They already share setActiveGrowId. Recording inside the automatic selection would stamp a cold-start grow over a real visit. Keeping the owner-only useMemo and depending only on the stored id still misses a mark that arrives on a render the store did not cause.
commands: bunx vitest run src/test/timeline-opened-grow-mounted-reread.test.tsx src/test/timeline-opened-grow-panel-log-mark.test.tsx src/test/timeline-opened-grow-behavior.test.tsx src/test/timeline-opened-grow-setter.test.tsx src/test/timeline-opened-grow-selection.test.ts --reporter=dot ; bun run typecheck ; bunx eslint src/pages/Timeline.tsx src/components/QuickLog.tsx src/test/timeline-opened-grow-mounted-reread.test.tsx src/test/timeline-opened-grow-panel-log-mark.test.tsx
files_touched: src/lib/timelineOpenedGrow.ts src/store/grows.tsx src/pages/Timeline.tsx src/pages/PlantDetail.tsx src/pages/Dashboard.tsx src/pages/GrowDetail.tsx src/pages/TentDetail.tsx src/components/TimelineGrowVisitRecorder.tsx src/components/QuickLog.tsx src/components/QuickLogV2Sheet.tsx src/test/timeline-opened-grow-behavior.test.tsx src/test/timeline-opened-grow-setter.test.tsx src/test/timeline-opened-grow-selection.test.ts src/test/timeline-opened-grow-mounted-reread.test.tsx src/test/timeline-opened-grow-panel-log-mark.test.tsx docs/agents/handoffs/TIMELINE-OPENED-GROW-2926.md
files_remaining: none
blockers: none
open_questions: none
gotchas: visit and choice marks live in sessionStorage per owner. Timeline reads them on each render. A new tab still uses the stored active grow, then the newest created grow. The non-URL effect writes the resolved grow back only when it differs from the persisted id. Restoring useMemo([ownerId]) fails src/test/timeline-opened-grow-mounted-reread.test.tsx. Scorer-locked tests were not edited.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2926 https://github.com/Verdant-OS/verdant-grow-diary/pull/3213
artifacts: /opt/cursor/artifacts/timeline-before-toad-venom.png /opt/cursor/artifacts/timeline-after-skunk-gas.png
reviewer_seat: both seats P1 on the owner-only visit memo at 58f594ea2bd6953930ee523bc103dade2ebf01d3; P2 on panel saves with no log mark
reviewer_sha: 58f594ea2bd6953930ee523bc103dade2ebf01d3
session_state: RED with the owner-only memo restored: 1 failed in timeline-opened-grow-mounted-reread.test.tsx (setActiveGrowId called with grow-a). GREEN after the read-on-render restore: 3 passed in the two new files, 18 passed across the five timeline-opened-grow files. typecheck PASS. eslint on the touched files: 0 errors.
claimed_by:
owner: cursor agent
last_updated: 2026-12-08 19:25 UTC, cursor agent
```
