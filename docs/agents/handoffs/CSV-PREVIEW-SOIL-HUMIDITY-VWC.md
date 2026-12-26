TASK CSV-PREVIEW-SOIL-HUMIDITY-VWC  priority: other  status: OPEN
goal: CSV import preview maps soil-humidity headers to vwc and air-humidity headers to humidity, including GGS Humi and HumiSoil. EC, pH, and temperature tokens win over the soil-moisture fallback.
why: suggestMapping tested the air-humidity rule before VWC and did not exclude soil or substrate, so humidity_soil and soil_humidity became humidity. Humi and HumiSoil stayed unmapped while the parser stored them as air humidity and soil moisture. The soil fallback then matched a bare water token before the EC and pH rules.
branch: cursor/csv-soil-humidity-vwc-f3dd
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3192
head_sha: the PR head
state: ready for review
current_step: required CI on the PR head
next_action: record the required CI tally in the pull request body when the head is green
post_merge_check: bunx vitest run src/test/csv-preview-soil-humidity-mapping.test.ts — soil humidity headers stay vwc, pore-water EC and pH stay ec and ph, and GGS Humi stays humidity
active_writer: Grok cloud agent
decisions: CsvPreviewMoistureHeader excludes soil and substrate from air humidity, then treats those headers as VWC when they also name humidity, rh, humi, moisture, vwc, or water. Water content is VWC only on a soil or substrate header. A lone Humi header is air humidity. EC and pH beat both the water fallback and substrate temperature. Air temperature excludes soil, substrate, water, and leaf. Soil and substrate temperature map to substrate_temperature only when soilTempUnitFromHeader reads an explicit Celsius mark and isTargetHeader is false. Unitless, Fahrenheit, target, alarm, and setpoint soil temperature stay unmapped. Water potential, tension, suction, and pressure stay unmapped. The vwc rule uses isTargetHeader, so target, alarm, limit, and setpoint soil-moisture headers stay unmapped. Water and reservoir temperature stay unmapped. Soil Moisture Temp Compensated, Soil Water Content Temp Compensated, and Soil Humidity Temp Compensated stay vwc. Humidity Soil Temp, Soil Water Temp, and Soil Temp Humidity stay unmapped. Leaf Water Content and Reservoir Water Content stay unmapped.
tried_and_rejected: leaving the water fallback and only reordering EC and pH still mapped Humidity Soil Temp and Soil Water Temp to vwc, because the soil-water alias and the soil exclusion on the temperature rule ran first.
commands: bunx vitest run src/test/csv-preview-soil-humidity-mapping.test.ts src/test/csv-sensor-preview-rules.test.ts src/test/csv-import-ggs-app-export.test.ts --reporter=dot
files_touched: src/lib/csvSensorPreviewRules.ts; src/test/csv-preview-soil-humidity-mapping.test.ts; this file
files_remaining: none
blockers: none
open_questions: follow-up, unchanged here — Root Zone Temp and Media Temp still map to air temperature, because the air-temperature exclusion names soil, substrate, water, and leaf only
gotchas: RED on the review-fix tests was 2 failed / 5 passed before the matcher change (pore-water EC and soil temperature). Humi1 and Humi 2 were already unmapped. TempSoil and EcSoil stay unmapped because normalization does not split those glued tokens. Air humidity does not map to vwc. EcoWitt Soilmoisture CH1(%) maps to vwc.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3191 ; https://github.com/Verdant-OS/verdant-grow-diary/pull/3192
artifacts: /opt/cursor/artifacts/red-csv-soil-humidity-review.log; /opt/cursor/artifacts/green-csv-soil-humidity-review.log
reviewer_seat: Seat C FAIL and Seat A COMMENT at 788ce0e84a3f350c099122e182a8b00fdf2fa35b; both die on this head
reviewer_sha:
session_state: ready for review; no merge and no auto-merge
claimed_by: Grok, 2026-12-04 22:40 UTC
owner: Grok
last_updated: 2026-12-04 16:40 CT, by Grok
