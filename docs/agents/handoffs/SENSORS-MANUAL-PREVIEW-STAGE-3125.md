# SENSORS-MANUAL-PREVIEW-STAGE-3125

```text
TASK SENSORS-MANUAL-PREVIEW-STAGE-3125  priority: other  status: OPEN
goal: Make the /sensors manual-reading preview use the selected tent's resolved environment stage, matching tent page and Alerts, and keep "Stage unknown — no target check" when the tent has no stage.
why: GitHub #3125 / Linear VER-519. The preview always showed Stage unknown because ManualSensorReadingCard never received a stage.
branch: cursor/sensors-manual-preview-stage-631b
base: verdant-grow-diary
checkout: git fetch origin cursor/sensors-manual-preview-stage-631b verdant-grow-diary && git switch cursor/sensors-manual-preview-stage-631b && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA" && git merge origin/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3267
head_sha: confirm origin/cursor/sensors-manual-preview-stage-631b; last observed 61ec2f38806f3213310082bce3e3094c0dcff65b at 2026-12-19T09:30:20Z. Confirm the live PR head on the branch tip.
state: pushed / CI
current_step: wait for required checks at this head
next_action: confirm CI on https://github.com/Verdant-OS/verdant-grow-diary/pull/3267
post_merge_check: After merge and publish, open /sensors for a tent with a known stage (for example Veg), enter air temp and humidity, and confirm the preview no longer says "Stage unknown — no target check". Until live SHA is measured, NOT_MEASURED.
active_writer: Cursor cloud agent on cursor/sensors-manual-preview-stage-631b
decisions: Resolve each Sensors tent with resolveTentEnvironmentStage (grow row, tent, active plants), the same helper the Sensors chips already use. Pass optional stage on tent options so DailyCheck can omit it. Pass the card's selected tent stage into DerivedVpdStatus. Known stage with uncalibrated air VPD still shows Calibration required — no target claim. Missing stage stays Stage unknown. DerivedVpdStatus exposes the normalized received stage as data-stage so the mounted Flower consensus test can distinguish Flower from Veg.
tried_and_rejected: Passing tents.stage alone, because BUG-006 requires grow + tent + plant consensus. Weakening the derived-VPD trust gate.
commands: bunx vitest run src/test/sensors-manual-preview-stage-page.test.tsx src/test/manual-reading-preview-stage.test.tsx src/test/derived-vpd-status-ui.test.tsx src/test/manual-sensor-snapshot-advisor.test.tsx --reporter=dot ; bun run typecheck ; bunx eslint src/components/DerivedVpdStatus.tsx src/test/manual-reading-preview-stage.test.tsx src/test/sensors-manual-preview-stage-page.test.tsx ; bun run lint
files_touched: src/pages/Sensors.tsx, src/components/ManualSensorReadingCard.tsx, src/components/DerivedVpdStatus.tsx, src/test/manual-reading-preview-stage.test.tsx, src/test/sensors-manual-preview-stage-page.test.tsx, docs/agents/handoffs/SENSORS-MANUAL-PREVIEW-STAGE-3125.md
files_remaining: none for the scoped fix
blockers: Signed-in /sensors browser check needs owner credentials. Aikido scan BLOCKED until Aikido sign-in.
open_questions: none
gotchas: DailyCheck still mounts ManualSensorReadingCard without stage; that surface is out of /sensors scope. Existing advisor test still expects Stage unknown for a tent fixture with no stage. Grow stage null is required when asserting the unset-tent fallback, because grow consensus can otherwise supply Veg. Radix Select in jsdom needs HTMLElement.prototype.scrollIntoView stubbed.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3125
artifacts: src/test/sensors-manual-preview-stage-page.test.tsx, src/test/manual-reading-preview-stage.test.tsx
reviewer_seat:
reviewer_sha:
session_state: cloud agent addressing PR 3267 review comments on #3125 / VER-519
claimed_by: Cursor cloud agent, 2026-12-19 UTC
owner: Cursor cloud agent for this branch
last_updated: 2026-12-19 09:30 UTC, by Cursor cloud agent
```
