# QUICK-LOG-FEED-VOLUME-UNITS-20261225

```text
TASK QUICK-LOG-FEED-VOLUME-UNITS-20261225  priority: other  status: OPEN
goal: Quick Log Feed lets a grower type the feed amount and the runoff in ml, L or gal, as Quick Log Water already does. Saved feedings keep volume_ml and runoff_ml in ml
why: Feed accepted millilitres only, so a grower who mixes in liters or gallons converts by hand. Matthew, 2026-12-25 09:36 UTC: "Build the draft PR"
scope: the feeding form, its pure rules and copy, the feeding fields of the unsaved-entry draft, one new reader in the unit preference module, two new test files, this entry. No database, edge-function, schema, RLS, auth, billing or lockfile change. Water's behaviour is unchanged. No locked test edited
branch: claude/quick-log-feeding-volume-units
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3288
head_sha: last pushed checkpoint before this commit 1b5c6ed1b7d2a6a547f08e1941ecf39c3f7869b3, read on GitHub 2026-12-25 10:12 UTC. Read the current head on GitHub (a file cannot name its own commit)
state: ready for review since 2026-12-25 10:05 UTC (Matthew: "Mark it ready")
next_action: read CI at the head; one independent exact-head review; Matthew's yes naming the PR and the full SHA; the Merge Steward queues
post_merge_check: after publish, once /version.json reports the merge SHA, with the fixture account: Quick Log, Feed, pick gal, enter 1, see "Saves as 3,785 ml.", save a tagged [smoke <timestamp>] feeding, reload, and find it on the Timeline. NOT_MEASURED until then
active_writer: Claude (feed volume units session), sole writer
decisions: (1) Feed uses the unit the grower last picked in Water or Feed (same device key). (2) On a phone where no unit was ever picked, Feed opens in ml as today, while Water opens in L. Feed allows 1,000,000 ml, so 750 typed out of ml habit in a liters box would save as 750 L; Water's 50,000 ml limit blocks that mistake and Feed's does not. ml also leaves the locked suites that clear storage and e2e-local/native-feeding-recovery.spec.ts as they are. (3) Water's conversion rule is reused unchanged. Feed parses with Number(), so text that rule cannot read ("1e3", "0x10") keeps its unit symbol and is rejected instead of saving as that many ml. (4) typed text is read in a newly picked unit; an amount never typed there (older draft, recovered save) keeps its ml. (5) a draft's typed text is restored only with a known unit and only if it still equals the stored ml. (6) a stored amount Water's display rule blanks in L or gal (a negative one from an older draft) shows as stored, so it can be seen and cleared (Copilot 5054306316)
tried_and_rejected: opening Feed in L on a phone with no picked unit (needs a locked test edit, and the 750 L risk above); changing Water's rule to reject unreadable text (would change a shared helper)
commands: bunx vitest run src/test/quick-log-feeding-volume-units-rules.test.ts src/test/quick-log-feeding-volume-units-ui.test.tsx --reporter=dot
files_touched: src/components/QuickLogFeedingForm.tsx; src/components/QuickLogV2Sheet.tsx; src/constants/quickLogFeedingVolumeUnitCopy.ts (new); src/lib/quickLogFeedingFormViewModel.ts; src/lib/quickLogFeedingVolumeUnitRules.ts (new); src/lib/quickLogObservationDraftRules.ts; src/lib/waterVolumeEntryUnitPreference.ts; src/test/quick-log-feeding-volume-units-rules.test.ts (new); src/test/quick-log-feeding-volume-units-ui.test.tsx (new); this file
files_remaining: none
blockers: dependencies are not installed in the authoring container, so vitest, the project typecheck, eslint, the pre-commit hook and a browser did not run there; CI is the evidence
open_questions: none for this slice
gotchas: #3279, #3240 and #3242 also change QuickLogV2Sheet.tsx; this branch changes only its imports and the message shown when a feeding cannot be saved. After an unconfirmed save and a reload, the recovery form holds only ml and shows it in the remembered unit, as Water does
links: docs/specs/quick-log-water-volume-units.md
reviewer_seat: Reviewer A, or another eligible non-contributing reviewer under OWNERSHIP.md (excludes this session)
reviewer_sha: none yet
session_state: this session holds the branch. No routines. No paused workflows
claimed_by: Claude (feed volume units session), 2026-12-25 09:47 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-25 04:20 CT, by Claude
```
