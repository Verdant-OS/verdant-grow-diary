TASK CSV-PREVIEW-SOIL-HUMIDITY-VWC  priority: other  status: OPEN
goal: CSV import preview maps soil-humidity headers to vwc and air-humidity headers to humidity, including GGS Humi and HumiSoil.
why: suggestMapping tested the air-humidity rule before VWC and did not exclude soil or substrate, so humidity_soil and soil_humidity became humidity. Humi and HumiSoil stayed unmapped while the parser stored them as air humidity and soil moisture.
branch: cursor/csv-soil-humidity-vwc-f3dd
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3192
head_sha: the remote tip of cursor/csv-soil-humidity-vwc-f3dd after this paperwork commit; parent implementation b6ea4fae3fa16ee2699f976371f2e2dca20ce077
state: draft pull request 3192
current_step: required CI on the draft head
next_action: record the required CI tally in the pull request body when the head is green
post_merge_check: bunx vitest run src/test/csv-preview-soil-humidity-mapping.test.ts — soil humidity headers stay vwc and GGS Humi stays humidity
active_writer: Grok cloud agent
decisions: CsvPreviewMoistureHeader excludes soil and substrate from air humidity, then treats those headers as VWC when they also name humidity, rh, humi, moisture, vwc, or water. A lone Humi header is air humidity so the preview matches the parser.
tried_and_rejected: none
commands: bunx vitest run src/test/csv-preview-soil-humidity-mapping.test.ts src/test/csv-sensor-preview-rules.test.ts src/test/csv-import-ggs-app-export.test.ts --reporter=dot
files_touched: src/lib/csvSensorPreviewRules.ts; src/test/csv-preview-soil-humidity-mapping.test.ts; this file
files_remaining: none
blockers: none
open_questions: none
gotchas: RED was 2 failed / 0 passed on the new test file before the matcher change. TempSoil and EcSoil stay unmapped in the preview; this slice does not map them.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3191
artifacts: /opt/cursor/artifacts/red-csv-soil-humidity.log; /opt/cursor/artifacts/green-csv-soil-humidity.log
reviewer_seat:
reviewer_sha:
session_state: cloud agent; draft only; no ready, merge, or auto-merge
claimed_by: Grok, 2026-12-04 21:09 UTC
owner: Grok
last_updated: 2026-12-04 15:09 CT, by Grok
