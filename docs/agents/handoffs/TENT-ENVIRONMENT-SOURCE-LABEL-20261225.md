# TENT-ENVIRONMENT-SOURCE-LABEL-20261225

```text
TASK TENT-ENVIRONMENT-SOURCE-LABEL-20261225  priority: other  status: OPEN
goal: the Environment section on Grow -> Tent never says "Live sensor" for a capture whose temperature, RH or VPD the app has flagged.
why: Matthew's request of 2026-12-25 ("Fix Environment label"), after #3299 made the strip at the top of the page honest and left this section as a known gap.
branch: claude/tent-environment-source-label-q08giq
base: verdant-grow-diary at 294a606d64f62a11053d24c06a28fa21ce7e623d (#3272), which includes #3299
checkout: git fetch origin claude/tent-environment-source-label-q08giq verdant-grow-diary && git switch claude/tent-environment-source-label-q08giq
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3305
head_sha: read the PR's live head; the last reviewed head and its CI run ids are in the PR body, because this file cannot name its own commit
state: open and ready for review (marked ready 2026-12-25 22:26 UTC by the GitHub account cheekhimself), waiting on Seat A
next_action: Seat A reviews `git diff 294a606d64f62a11053d24c06a28fa21ce7e623d...HEAD` at the PR's exact head
post_merge_check: on the live Tent page, a tent with a flagged live reading says "Sensor · ..." in the Environment section and a clean one says "Live sensor"
active_writer: Claude thread session (task u4f01955b509528e7520cb6df557351e0)
decisions:
  - The header chip and the snapshot strip ("Source: ...") share one label from src/lib/tentEnvironmentSourceRules.ts, so they cannot disagree.
  - The rule reuses tentSensorStripClimateQuality from #3299 and the page's storedVpdRowUntrusted verdict; it adds no thresholds of its own.
  - The section describes the sensor capture as a whole, so a flagged temperature still counts when a hand-typed value replaced only that metric. When both are replaced the section says "Manual reading", as before.
  - Only the live source is relabelled. CSV and manual never claimed to be live.
  - Age alone keeps "Live sensor" beside the "Stale" badge, because src/test/tent-detail-snapshot-aging.test.tsx pins it.
  - Base is verdant-grow-diary, not #3299's branch: the assigned branch already sat at the live head, and ci.yml, codeql.yml and claude-slices.yml run for that base. The queue merges, so once #3299 landed the diff shrank to this change with the head unchanged.
tried_and_rejected:
  - bun install --frozen-lockfile: 403 from the private registry mirror, so vitest, tsc and eslint could not run locally. No alternative tree was installed; CI is the evidence for those.
commands:
  - bun test src/test/tent-environment-source-rules.test.ts src/test/tent-sensor-strip-pill-rules.test.ts src/test/sensor-snapshot-read-model.test.ts
  - bunx vitest run src/test/tent-detail-environment-source-flagged.test.tsx
  - ci.yml runs in full on every push now that the PR is ready for review
files_touched: src/lib/tentEnvironmentSourceRules.ts, src/lib/sensors/sensorSnapshotReadModel.ts, src/pages/TentDetail.tsx, src/test/tent-environment-source-rules.test.ts, src/test/tent-detail-environment-source-flagged.test.tsx, this file
files_remaining: none
blockers: none known besides the Seat A review; #3299 merged 2026-12-26 15:57 UTC
open_questions:
  - The plant list still gets the raw label (tentSensorContextLabel in TentDetail.tsx) and can say "Live sensor" for a flagged reading. Reported to Matthew, not changed here.
  - Should an old but unflagged live reading stop saying "Live sensor"? That needs Matthew's words for tent-detail-snapshot-aging.test.tsx.
gotchas: src/test/one-capture-freshness-3166.test.ts pins the `const environmentHeader = CaptureFreshness.environmentHeaderForDisplayedClimate(` text and that the section reads environmentHeader.*, not sensorHeader.*. The merge of the live branch at 6729e80801705f71b1d072c395725e4146519ce6, made on GitHub by the account mcheekostick-web, dropped the tentEnvironmentFlaggedSourceLabel import from TentDetail.tsx, so typecheck failed; the next commit restores it.
links: RED run at eddf6f577abb2cd40775afb1eded8377af67ec1a (tests without the fix): https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51854571185 (9 of 14 page tests fail with 'Live sensor'; the rule test file cannot load)
reviewer_seat: Seat A
reviewer_sha: none yet
session_state: Matthew's own words for taking this PR out of draft are not on record in the task; merge needs his yes naming the PR and full SHA; UK Cheese merges
claimed_by: Claude thread session (task u4f01955b509528e7520cb6df557351e0), 2026-12-25
owner: Claude thread session (task u4f01955b509528e7520cb6df557351e0)
last_updated: 2026-12-26 11:12 CT, by Claude thread session (holder)
```
