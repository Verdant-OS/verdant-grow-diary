```text
TASK GGS-CSV-DEVICE-MISMATCH-WARNING  priority: other  status: OPEN
goal: Warn in the CSV import review when a Spider Farmer file device serial or sensor id differs from device ids already stored on that tent.
why: The dedupe key ignores device, so a file from another device can look like a full set of duplicates or land on the wrong tent.
branch: cursor/ggs-csv-device-mismatch-warning-4646
base: verdant-grow-diary
checkout: git fetch origin cursor/ggs-csv-device-mismatch-warning-4646 verdant-grow-diary && git switch cursor/ggs-csv-device-mismatch-warning-4646
pr: draft against verdant-grow-diary, Fixes #3195
head_sha: 1836a807b7b587ec8566d3c4292c526ea75f6740
state: pushed draft
current_step: device warning implemented beside the merged room warning
next_action: read required CI on the draft pull request head
post_merge_check: CSV import review shows the device mismatch warning when stored raw_payload device serials or sensor ids and the file's are not the same set, and stays silent for the same device, no stored device, or a file with no device id
active_writer: Grok cloud agent
decisions: Device identity is raw_payload.device_serial / raw_row.deviceSerialnum and raw_payload.sensor_id / raw_row.sensorId. No migration. Warning does not block confirm and does not change the dedupe key. Lookup failure shows no warning. A file with no device id skips the lookup. The de-identified ggs_app_export fixtures have no device columns; the Spider Farmer environment export shape does.
tried_and_rejected: none
commands: bunx vitest run src/test/ggs-csv-device-mismatch-warning.test.tsx src/test/ggs-csv-room-mismatch-warning.test.tsx --reporter=dot
files_touched: src/lib/ggsCsvDeviceMismatchRules.ts src/lib/ggsCsvPriorDeviceLookup.ts src/components/EnvironmentCsvImportModal.tsx src/components/EnvironmentCsvImportLauncher.tsx fixtures/sensor-csv/spider_farmer_ggs_device_a_synthetic.csv fixtures/sensor-csv/spider_farmer_ggs_device_b_synthetic.csv src/test/ggs-csv-device-mismatch-warning.test.tsx docs/agents/handoffs/GGS-CSV-DEVICE-MISMATCH-WARNING.md
files_remaining: none
blockers: none
open_questions: none
gotchas: Files with no deviceSerialnum and no sensorId skip the lookup. The PostgREST filter rejects ids outside [A-Za-z0-9_-]{1,64} and then shows no warning.
links:
artifacts:
reviewer_seat:
reviewer_sha:
session_state: draft only; this session does not mark ready or merge
claimed_by: Grok 2026-12-04
owner: Grok
last_updated: 2026-12-04 15:10 CT, by Grok
```
