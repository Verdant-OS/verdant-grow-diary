# HARDWARE-TERMS-NO-DEVICE-CONTROL-COPY-20261231

```text
TASK HARDWARE-TERMS-NO-DEVICE-CONTROL-COPY-20261231  priority: other  status: OPEN
goal: the public hardware page and Terms section 10 say plainly that Verdant does not control equipment, and each integration card says how far that path really is
why: "without explicit approval", "full device control", "silent device control" and "read-only by default" read as if control exists and can be approved or switched on. Verdant has no device control. The page also listed paths that are not built or not proven as if they work. Matthew said "Yes, open the draft PR" on 2026-12-31 20:48 UTC
scope: copy in src/pages/HardwareIntegrations.tsx, one sentence in src/pages/TermsOfService.tsx section 10, one new test, this file. No layout, schema, auth, billing, RLS, edge function, sensor code, Action Queue or production change
branch: claude/hardware-terms-no-device-control-copy-rhmr2e
base: verdant-grow-diary at cf8c941bf6f974df37f2fbd3bb8da1a8800cf2b8
checkout: git fetch origin claude/hardware-terms-no-device-control-copy-rhmr2e && git switch claude/hardware-terms-no-device-control-copy-rhmr2e
pr: opened as a draft right after this push; find it by the branch name
head_sha: the commit that carries this update
state: copy and new test are in. One locked test still pins the old Terms sentence, so one full-suite shard is expected to be red. Stays a draft
current_step: read the required checks on the pull request head
next_action: Matthew's scorer unlock for this pull request, by file (see blockers). Then edit those pins only, re-run the checks, and ask Seat A for an exact-head review. No ready, queue or merge before Matthew's yes naming the PR and full SHA
post_merge_check: once https://verdantgrowdiary.com/version.json reports the merge SHA, open /hardware-integrations and /terms signed out at phone size. The hardware page says "Verdant does not control equipment." and each card opens with its status. Terms section 10 says "Verdant does not control lights, fans, irrigation or any other connected hardware."
active_writer: Claude (project thread "Fix the hardware page and Terms control wording")
decisions: all seven card titles stay, because hardware-integrations.test.ts pins them and an honest label is better than a silent removal. The new Terms sentence matches section 3. "No blind automation" stays, it is pinned and true. The AI sentences before it in section 10 are untouched. CURRENT_AGREEMENTS.terms stays at 2026-07-13, so nobody is asked to accept the Terms again
path_evidence: Open API, no partner API found in the repository. Webhooks, supabase/functions/sensor-ingest-webhook is built with a one-tent bridge token, no real-device rows known. CSV, import and chart export are in the app. MQTT, Verdant does not subscribe, the grower runs a bridge. Home Assistant, only an adapter used by a developer script. Raspberry Pi, supabase/functions/pi-ingest-readings is built, no live use known, no camera support. Manual entry works
tried_and_rejected: none
commands: bun test ./src/test/hardware-page-and-terms-no-control-copy.test.ts ./src/test/hardware-integrations.test.ts ./src/test/mqtt-subscribe-claim-absence.test.ts ./src/test/demo-public-copy-safety-scanner.test.ts ./src/test/demo-entry-copy-safety.test.ts ./src/test/ac-infinity-import-claim-honesty.test.ts
files_touched: src/pages/HardwareIntegrations.tsx, src/pages/TermsOfService.tsx, src/test/hardware-page-and-terms-no-control-copy.test.ts (new), docs/agents/handoffs/HARDWARE-TERMS-NO-DEVICE-CONTROL-COPY-20261231.md (new)
files_remaining: after the unlock, src/test/legal-pages-readiness.test.tsx line 90 (the old sentence). With the real merge date known, TERMS_PAGE_COPY_LAST_UPDATED in src/constants/agreements.ts plus the "December 2, 2026" pins in src/test/terms-paddle-merchant-review-copy.test.tsx line 33, src/test/legal-last-updated-date.test.tsx line 23 and src/test/legal-page-last-updated-binding.test.tsx line 22
blockers: src/test/legal-pages-readiness.test.tsx is scorer-locked and pins "will not execute automated device actions without your explicit approval". Only Matthew can unlock it, by file and PR. Local vitest, tsc, eslint and build, and a rendered look at 393 by 852, are NOT_MEASURED: node_modules is absent and the project's packages were not installed
open_questions: public/llms.txt line 11 lists webhook, MQTT, ESP32 and Raspberry Pi bridge as supported ways to bring in readings, left alone here. The hardware page does not say that live bridge routes check for a paid plan
gotchas: bun's own runner stands in for vitest here. The new test fails 15 of 16 on the old copy and passes 16 of 16 on the new. The Terms "Last updated" date must be the real merge date, so it is not moved yet
reviewer_seat: Seat A, request goes through Matthew
reviewer_sha: none
session_state: no routines, no paused workflows
claimed_by: Claude, 2026-12-31 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-31, by Claude
```
