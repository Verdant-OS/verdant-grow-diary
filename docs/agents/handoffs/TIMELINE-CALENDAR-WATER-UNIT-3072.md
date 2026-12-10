# TIMELINE-CALENDAR-WATER-UNIT-3072

```text
TASK TIMELINE-CALENDAR-WATER-UNIT-3072  priority: other (P3)  status: OPEN
goal: The diary calendar detailed history row and the "View event details" drawer show a stored watering amount in the grower's Quick Log Water unit (1500 ml stored reads "1.5 L" when the unit is L). Display only.
why: issue #3072, a follow-up to #3044. After #3044 the Timeline chip and history card follow the water unit, but the calendar row and drawer still wrote "<n> ml", so one event showed two units on one screen. L is the default unit for a phone with no saved choice.
branch: claude/project-thread-3x0gml (continues #3077, whose bot branch this session cannot push; #3077 head fb85995800a50c286dcabc523e6e335e2f1f731a is merged in unchanged)
base: verdant-grow-diary (#3077 started at 9c844347c691090eb56ecfa1b6eb63398d03e742; continuation merged onto fa4d642568e81080a3a0cb31264edd39afdfda5b)
checkout: git fetch origin claude/project-thread-3x0gml && git switch claude/project-thread-3x0gml
pr: continuation draft on claude/project-thread-3x0gml (replaces #3077; closing #3077 needs Cheek's yes)
head_sha: code commit 37cd914c2cd90690e2bcec2778d75fc6ff6848b5 (2026-11-24); the PR head is this entry's update commit on top of it
state: pushed draft
current_step: the only red on #3077 (Lint, typecheck, test, build: assert-test-localstorage-helper-usage, a direct window.localStorage.removeItem at src/test/diary-calendar-water-unit.test.tsx:82) now uses removeLocalStorageItemForTest; the assert script exits 1 before and 0 after (node scripts/assert-test-localstorage-helper-usage.mjs, 2026-12-08)
next_action: required CI at the PR head, then an eligible independent exact-head review (not this session)
post_merge_check: on https://verdantgrowdiary.com once /version.json reports the merged SHA, with the disposable test account and its fixture plant: log a [smoke <timestamp>] Water of 1.5 L with the unit at L, then confirm the Timeline chip, the history card, the calendar detailed row and View event details all read 1.5 L; NOT_MEASURED until then
active_writer: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs4k5v5M3TsBjhweG6RD2cPj (Cheek, Nov 17: "Claude owns PostHog"; earlier claim on #3077 by thread cmsg_01P7pGxx3V5wxVuLXvJUxaGsRxJF5jtG18unEDBg5dBGg2 had lapsed)
decisions: (1) formatDiaryCalendarWateringAmount in diaryCalendarViewModel.ts is the one formatter for both surfaces; it uses the existing formatStoredWaterVolume. (2) DiaryCalendarSection reads the unit with useWaterVolumeEntryUnit, next to its useTemperatureUnitPreference call, as WateringHistoryPanel and QuickLogHistoryPanels do. The report proposed a prop from Timeline; the hook gives the same unit with no change to Timeline.tsx. (3) Both builders take the unit as optional and default to ml, so other callers keep "<n> ml". (4) A row that stores litres (watering_amount_l) converts to ml first (rounded to 0.001 ml), so it follows the same unit; with ml it now reads "1500 ml" where it read "1.5 L". (5) Feeding volumes stay ml (6c4afa52); the calendar feeding builders show no volume, so they are unchanged.
tried_and_rejected: none
commands: bunx vitest run src/test/diary-calendar-water-unit.test.tsx; bunx vitest run src/test/diary-calendar src/test/timeline-watering src/test/timeline-feeding; bun run typecheck; bunx eslint src/lib/diaryCalendarViewModel.ts src/lib/diaryCalendarEventDrawerViewModel.ts src/components/DiaryCalendarSection.tsx src/test/diary-calendar-water-unit.test.tsx
files_touched: src/lib/diaryCalendarViewModel.ts, src/lib/diaryCalendarEventDrawerViewModel.ts, src/components/DiaryCalendarSection.tsx, src/test/diary-calendar-water-unit.test.tsx, docs/agents/handoffs/TIMELINE-CALENDAR-WATER-UNIT-3072.md
files_remaining: none planned
blockers: none
open_questions: Plant Detail recent activity, range report and PDF export still show ml (out of #3072 scope).
gotchas: src/test/setup.ts pins the water unit to ml for every test; a test of the L default must remove the key first. No schema, RLS, auth, edge or storage change; the calendar modules are not in the edge shared-lib mirror.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3072; https://github.com/Verdant-OS/verdant-grow-diary/pull/3077; https://github.com/Verdant-OS/verdant-grow-diary/pull/3044
artifacts: required CI on the PR for this branch
reviewer_seat: eligible independent reviewer per the roster, not this session
reviewer_sha: none yet
session_state: PostHog Desktop self-driving run; no routines or paused workflows
claimed_by: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs4k5v5M3TsBjhweG6RD2cPj, 2026-12-08
owner: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs4k5v5M3TsBjhweG6RD2cPj (code authored by the PostHog Desktop self-driving Claude session)
last_updated: 2026-12-08, by Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs4k5v5M3TsBjhweG6RD2cPj
```
