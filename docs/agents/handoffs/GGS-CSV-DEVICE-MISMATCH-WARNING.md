```text
TASK GGS-CSV-DEVICE-MISMATCH-WARNING  priority: other  status: OPEN
goal: Warn in the CSV import review when a Spider Farmer file device serial or sensor id is not already stored on that tent.
why: The dedupe key ignores device, so a file from another device can look like a full set of duplicates or land on the wrong tent.
branch: cursor/ggs-csv-device-mismatch-warning-4646
base: verdant-grow-diary
checkout: git fetch origin cursor/ggs-csv-device-mismatch-warning-4646 verdant-grow-diary && git switch cursor/ggs-csv-device-mismatch-warning-4646
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3199 ready for review, Fixes #3195
head_sha: 0bdc338ea4554b0f0310f3b4f788ca1ea23725da
state: pushed, ready for review
current_step: typecheck follow-up on the review fix. DeviceProbeQuery.range is optional so existing lookup mocks still typecheck. The branch tip is the commit that contains this line.
next_action: read required CI on the pull request head
post_merge_check: CSV import review warns when a file serial or sensor id is not already stored, stays silent when every file id is already stored (including a subset, a controller swap, or another zone) and on the first import into an empty tent, and keeps Confirm disabled only while the prior-device lookup is in flight
active_writer: Grok cloud agent
decisions: Device identity is raw_payload.device_serial / raw_row.deviceSerialnum and raw_payload.sensor_id / raw_row.sensorId. No migration. Warning does not block confirm once the lookup settles and does not change the dedupe key. A file id warns only when that id is not already stored. The stored side of the copy lists stored ids only. Serial match with a different sensor id says sensor ids do not match. Comparison trims and ignores case because the real export serials are hex. PostgREST filters stay exact. A blank id cell is skipped and the scan continues. Lookup failure shows no warning. A file with no device id skips the lookup. The de-identified ggs_app_export fixtures have no device columns. Real Spider Farmer serial 80F1B2B8091C and sensor 383938370D30393 match [A-Za-z0-9_-]{1,64}, so the token was not widened.
tried_and_rejected: exact set equality, which warned when the file was a subset of the tent and listed the file's own device as the mismatch
commands: bunx vitest run src/test/ggs-csv-device-mismatch-warning.test.tsx src/test/ggs-csv-room-mismatch-warning.test.tsx --reporter=dot
files_touched: src/lib/ggsCsvDeviceMismatchRules.ts src/lib/ggsCsvPriorDeviceLookup.ts src/components/EnvironmentCsvImportModal.tsx src/components/EnvironmentCsvImportLauncher.tsx fixtures/sensor-csv/spider_farmer_ggs_device_a_synthetic.csv fixtures/sensor-csv/spider_farmer_ggs_device_b_synthetic.csv src/test/ggs-csv-device-mismatch-warning.test.tsx docs/agents/handoffs/GGS-CSV-DEVICE-MISMATCH-WARNING.md
files_remaining: none
blockers: none
open_questions: none
gotchas: Files with no deviceSerialnum and no sensorId skip the lookup. The PostgREST filter rejects ids outside [A-Za-z0-9_-]{1,64} and then shows no warning. Real ggs_app_export fixtures have a leading BOM and no device columns.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3199
artifacts:
reviewer_seat:
reviewer_sha:
session_state: ready for review; this session does not mark ready, approve, or merge
claimed_by: Grok 2026-12-04
owner: Grok
last_updated: 2026-12-04 17:00 CT, by Grok
```
