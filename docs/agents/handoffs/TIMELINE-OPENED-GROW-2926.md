```text
TASK TIMELINE-OPENED-GROW-2926  priority: P2  status: OPEN
goal: Timeline opens on the grow the grower was viewing or just logged to, instead of a stored other grow. An explicit Set active choice beats an older visit.
why: Issue #2926. Cheek's Pro walk on build 4f576bfd opened Timeline on Toad Venom Run. Seat reviews at 58f594ea2bd6953930ee523bc103dade2ebf01d3 found the visit snapshot memoized for the life of the mount, so a later choice was overwritten, and tent- or grow-scoped legacy Quick Log panel saves recorded no log mark.
branch: cursor/timeline-opened-grow-2926-8424
base: verdant-grow-diary
checkout: git fetch origin cursor/timeline-opened-grow-2926-8424 verdant-grow-diary && git switch cursor/timeline-opened-grow-2926-8424
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3213
head_sha: 51c3e94a85bbee66caa01341a7ea0ac44a27f5c6
state: Seat C body and wiring pins pushed
current_step: PR body matches the code. V2 marks the draft grow as a log. Plant-to-plant navigation records a newer route mark. sessionStorage access stays guarded.
next_action: wait for required CI on this tip. Do not push an empty commit if a check flakes or is cancelled. Report that check. Do not merge.
post_merge_check: on the live build, view a plant in grow A, choose grow B in the Timeline switcher, open bare /timeline on the same mount, and confirm the header stays B. NOT_MEASURED until merge.
active_writer: cursor agent on cursor/timeline-opened-grow-2926-8424
decisions: URL grow stays first. Newest session mark wins among route, confirmed log, and explicit choice. setActiveGrowId records a choice. There is no unmarked setter. Quick Log launch and prefill call setActiveGrowId, so they stamp a choice. Clearing the active grow forgets the choice mark. A plant with no grow does not record ?growId. Fallback is newest created_at, then smaller id. An unknown URL grow does not fall through. The visit list is not memoized on owner id, because a choice recorded while Timeline stays mounted must win the bare-URL write-back. A tent- or grow-scoped All activities save still does not invent a plant target, and it does record a log mark for the saved grow. V2 rememberConfirmedPlantTarget records resolved.growId with reason log, including a retry. It does not record the receipt grow. The plant recorder also depends on the plant id, so another plant in the same grow records a newer route mark.
tried_and_rejected: patching Grows, StartYourRoom, and QuickLog call sites one by one. They already share setActiveGrowId. Recording inside the automatic selection would stamp a cold-start grow over a real visit. Keeping the owner-only useMemo and depending only on the stored id still misses a mark that arrives on a render the store did not cause.
commands: bunx vitest run src/test/timeline-opened-grow-mounted-reread.test.tsx src/test/timeline-opened-grow-panel-log-mark.test.tsx src/test/timeline-opened-grow-behavior.test.tsx src/test/timeline-opened-grow-setter.test.tsx src/test/timeline-opened-grow-selection.test.ts --reporter=dot ; bun run typecheck ; bunx eslint src/pages/Timeline.tsx src/components/QuickLog.tsx src/test/timeline-opened-grow-mounted-reread.test.tsx src/test/timeline-opened-grow-panel-log-mark.test.tsx
files_touched: src/lib/timelineOpenedGrow.ts src/store/grows.tsx src/pages/Timeline.tsx src/pages/PlantDetail.tsx src/pages/Dashboard.tsx src/pages/GrowDetail.tsx src/pages/TentDetail.tsx src/components/TimelineGrowVisitRecorder.tsx src/components/QuickLog.tsx src/components/QuickLogV2Sheet.tsx src/test/timeline-opened-grow-behavior.test.tsx src/test/timeline-opened-grow-setter.test.tsx src/test/timeline-opened-grow-selection.test.ts src/test/timeline-opened-grow-mounted-reread.test.tsx src/test/timeline-opened-grow-panel-log-mark.test.tsx src/test/timeline-opened-grow-wiring-pins.test.tsx docs/agents/handoffs/TIMELINE-OPENED-GROW-2926.md
files_remaining: none
blockers: none
open_questions: none
gotchas: visit and choice marks live in sessionStorage per owner. Timeline reads them on each render. A new tab still uses the stored active grow, then the newest created grow. The non-URL effect writes the resolved grow back only when it differs from the persisted id. Restoring useMemo([ownerId]) fails src/test/timeline-opened-grow-mounted-reread.test.tsx. Scorer-locked tests were not edited.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2926 https://github.com/Verdant-OS/verdant-grow-diary/pull/3213
artifacts: /opt/cursor/artifacts/timeline-before-toad-venom.png /opt/cursor/artifacts/timeline-after-skunk-gas.png
reviewer_seat: Seat C at 2899ec90fa65fc854399a565008c3eca672b0d05 FAIL 1/2/3 on the PR body. Code-only PASS-with-P2 0/2/3. P1 stale memo and panel log mark confirmed. Unmarked setter was not added.
reviewer_sha: 2899ec90fa65fc854399a565008c3eca672b0d05
session_state: Wiring mutants each failed 1 test in timeline-opened-grow-wiring-pins.test.tsx, then the code was restored. GREEN: 4 passed in that file, 16 passed across the five timeline-opened-grow test files. typecheck PASS. eslint on the touched files: 0 errors. The unused screen import in the scorer-locked behavior test was left in place.
claimed_by:
owner: cursor agent
last_updated: 2026-12-08 21:15 UTC, cursor agent
```
