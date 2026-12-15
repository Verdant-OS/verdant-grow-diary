# CORRECT-PICKER-GROW-SCOPE-20261215

```text
TASK CORRECT-PICKER-GROW-SCOPE-20261215  priority: P2  status: OPEN
goal: The Plant picker in the "Correct this Quick Log entry" dialog offers only plants from the corrected entry's own grow, never the whole account's roster; and the pheno hunt setup page says "Resumed your unsaved setup" only when the grower left real setup work behind.
why: Reported by a QA pass on production build 7d5c55f5 (2026-12-14, relayed by the project coordinator, not re-measured here): on the QA-SYNTH test grow the Correct box listed the account's real plants, and a "resume unsaved setup" prompt showed after a pheno hunt was created. Source read at 7a0eac1a34b27c3f9163dd4e995f934f827f13b3 confirms both causes: (1) QuickLogEntryIntegrityControls loaded `plants` filtered only by is_archived (limit 200), so every active plant on the account was offered; (2) PhenoHuntNew fills in a default hunt name by itself and the draft-persist effect stored that name as a draft, so the next visit to the page (after a create, after "Discard draft", or after just opening it) announced a resumed setup.
branch: claude/correct-picker-grow-scope
base: verdant-grow-diary
checkout: git fetch origin claude/correct-picker-grow-scope verdant-grow-diary && git switch claude/correct-picker-grow-scope
pr: NOT_MEASURED in this file at the first commit (the draft PR is opened right after the first push; find it by the branch name)
head_sha: NOT_MEASURED in this file at the first commit (a commit cannot name itself); read the current head from the PR
state: implemented, pushed draft
current_step: one existing locked test needs a three-line fixture update before CI can be green (see blockers)
next_action: Matthew declares the scorer unlock for src/test/quicklog-revision-retry-recovery.test.tsx (blob c7ceb31947e8be5eb3488272b25b6d5b24cadb5d at base 7a0eac1a), the active writer applies the fixture update in one push, then one independent exact-head review (Reviewer A)
post_merge_check: after live /version.json reports the merge SHA, on the QA-SYNTH grow: open Timeline, press Correct on one entry, open the Plant picker and confirm it lists only QA-SYNTH plants; then open "Start Pheno Hunt" for that grow twice without typing anything and confirm no "Resumed your unsaved setup" line appears. NOT_MEASURED until then.
active_writer: Claude thread session cmsg_01GkR54RWXR95GABRF2oNsPJ2N6aH5Assn5HU77wpEdPRi
decisions: (1) Scope by GROW, not by tent. Plants move between tents during a grow, so filtering by the plant's current tent would hide the right plant on older entries; the tent is used only to find the grow when the caller passes no grow (six of the seven call sites pass plant and tent, only Timeline passes a grow). (2) Grow resolution order: the entry's own grow, else its tent's grow, else its current plant's grow (plant.grow_id, else that plant's tent's grow). (3) Fail closed: when no grow can be determined, or a lookup errors, the picker offers no plants ("Keep current plant" stays), and no list read is made. (4) Plants with a null grow_id are not offered; quicklog_correct_entry rejects them as a target anyway. (5) The cache key carries owner, grow, tent and current plant, so one entry's list is never reused for another. (6) Rules are pure (quickLogCorrectionPlantOptionRules), I/O is one service (quickLogCorrectionPlantOptionService), the dialog only calls a hook. (7) Pheno draft: the auto-filled default name alone is not grower content, so it is not stored; an older stored draft holding only that name is removed once the grow name is known and is not announced. A typed name, notes or picked candidates still store and resume as before.
tried_and_rejected: reusing filterQuickLogPlantOptions (it widens to plants with no grow, which is the wrong direction here); filtering by tent (hides plants that moved tents); removing the stored draft whenever the form has no grower content (the restore and persist effects run in the same commit, so that could delete a draft before it is restored, and double-invoked effects would then drop the resume); changing the picker to also list a grow-less current plant so the existing locked test passes (that would shape product behaviour around a fixture that ignores filters).
commands: bunx vitest run src/test/quicklog-correction-plant-option-rules.test.ts src/test/quicklog-correction-plant-option-service.test.ts src/test/quicklog-correction-plant-picker-grow-scope.test.tsx src/test/pheno-hunt-setup-draft-rules.test.ts src/test/pheno-hunt-new-stale-resume-prompt.test.tsx --reporter=dot ; bun run typecheck ; bunx eslint src/components/QuickLogEntryIntegrityControls.tsx src/pages/PhenoHuntNew.tsx src/hooks/useQuickLogCorrectionPlantOptions.ts src/lib/quickLogCorrectionPlantOptionRules.ts src/lib/quickLogCorrectionPlantOptionService.ts src/lib/phenoHuntSetupDraftRules.ts
files_touched: src/components/QuickLogEntryIntegrityControls.tsx; src/pages/PhenoHuntNew.tsx; src/hooks/useQuickLogCorrectionPlantOptions.ts (new); src/lib/quickLogCorrectionPlantOptionRules.ts (new); src/lib/quickLogCorrectionPlantOptionService.ts (new); src/lib/phenoHuntSetupDraftRules.ts (new); src/test/quicklog-correction-plant-option-rules.test.ts (new); src/test/quicklog-correction-plant-option-service.test.ts (new); src/test/quicklog-correction-plant-picker-grow-scope.test.tsx (new); src/test/pheno-hunt-setup-draft-rules.test.ts (new); src/test/pheno-hunt-new-stale-resume-prompt.test.tsx (new); docs/agents/handoffs/CORRECT-PICKER-GROW-SCOPE-20261215.md (new)
files_remaining: src/test/quicklog-revision-retry-recovery.test.tsx (existing locked test; fixture update only, after the unlock)
blockers: FAIL, expected and not yet fixed: src/test/quicklog-revision-retry-recovery.test.tsx "does not reuse the previous owner's cached correction targets". Its fixture mounts the dialog with a current plant only and plant rows that carry no grow_id, and its Supabase fake ignores filters, so under the new rule the picker correctly offers nothing and the test cannot find "Plant A". The intent of the test (owner isolation of the cached list) still holds; the fixture needs grow_id on its two plant rows and growId in mount(). Every tracked test is a locked scorer, so Matthew clears this with an unlock naming the file.
open_questions: (a) Should the picker also be narrowed to the entry's tent? Not done, for the reason in decisions (1); it is a small follow-up if wanted. (b) The server does not fence this: quicklog_correct_entry (supabase/migrations/20261014210000_quicklog_correction_editable_values.sql) accepts any owned plant with a grow and rewrites the entry's grow and tent to that plant's. A same-grow check there needs a new migration, which this slice does not touch; Matthew's call.
gotchas: The reported QA steps were not re-run against production; both causes are reproduced by the new page-level tests on the base code instead. Known limit, unchanged shape: a stored draft with real content that the grower then edits back to the default name with nothing else stays stored until they create or discard. A draft stored under another tent scope key for the same grow is not removed. Local runs used pinned versions installed from public npm in a throwaway copy (the lockfile's 975 tarball URLs point at a private mirror); the repository lockfile is unchanged. src/test/manual-sensor-correction-operation-db.test.ts is BLOCKED in a root container (it needs a disposable PostgreSQL run as a non-root user) and is unrelated to this change.
links: none yet besides the PR
artifacts: the five new test files above
reviewer_seat: none yet (builder self-check only; an independent exact-head review is still required)
reviewer_sha: none
session_state: PR activity subscription held by the authoring session after the PR is opened; no routines; pending human decisions: the scorer unlock above, review routing, and the per-item merge yes
claimed_by: Claude thread session cmsg_01GkR54RWXR95GABRF2oNsPJ2N6aH5Assn5HU77wpEdPRi, 2026-12-15 17:31 UTC
owner: Claude thread session cmsg_01GkR54RWXR95GABRF2oNsPJ2N6aH5Assn5HU77wpEdPRi
last_updated: 2026-12-15 12:30 CT, by Claude thread session cmsg_01GkR54RWXR95GABRF2oNsPJ2N6aH5Assn5HU77wpEdPRi
```

## SENTINEL_ACK

```text
SENTINEL_ACK
agent: Claude (thread session cmsg_01GkR54RWXR95GABRF2oNsPJ2N6aH5Assn5HU77wpEdPRi)
assigned_role: builder for this slice only (not Coordinator, Merge Steward or reviewer of record)
sentinel_version: 2026-12-05.1
files_read: AGENTS.md, CLAUDE.md, docs/agents/START_HERE.md, docs/agents/SENTINEL_BLOCK.md, docs/agents/OWNERSHIP.md, docs/agents/handoffs/README.md, the template in docs/agents/HANDOFF_LOG.md, the "Start here" section of docs/agents/CURRENT_STATE.md, docs/agents/roles/claude.md (opening sections), .github/pull_request_template.md
open_handoffs_checked: the open handoff files were searched for the two components and the related rule and service names, not read whole; none names them. Open PRs re-read at 2026-12-15 18:2x UTC: 12 open, none touches these files.
current_task: CORRECT-PICKER-GROW-SCOPE-20261215
scope: the Correct dialog's Plant picker source, the pheno hunt setup draft rule, their new rules, service, hook and tests, and this handoff file
out_of_scope: schema, RLS, migrations, Edge Functions, auth, billing, lockfiles, Timeline.tsx, the history panels, existing tests, CURRENT_STATE.md
conflicts_found: one behaviour conflict with an existing locked test (see blockers); no ownership conflict found. START_HERE section 3 asks for a claimed_by comment and a status label on the pull request, while this session's assignment allows no PR comments without Matthew's approval: neither was posted, and the claim is recorded in this file only
data_access_status: source only; no production data read or written
write_permission: this branch only, draft PR, push only; no merge, no ready-for-review, no PR comments, no reruns or workflow dispatches
```

Reading note: application code was inspected alongside the governance files at the start, before this acknowledgement was written down.

## Evidence (authoring container, 2026-12-15, throwaway copy with pinned versions)

- PASS: `vitest run` on the five new files: 52 passed, 0 failed (Vitest 4.1.12).
- PASS (red before fix): the two page-level files against base `7a0eac1a` code for the two changed components: 9 failed, 4 passed of the 13 cases then present; the picker offered four account plants where two were expected, and a default-name draft was stored by just opening the page. The 4 passing cases are the guards that must hold on both sides (a typed name, picked candidates and notes still resume; a same-grow move still saves).
- PASS: 13 one-line breakages of the new code (grow match, archived check, query grow filter, query archived filter, failed tent lookup, unknown grow, cache key scope, grow precedence, explicit grow trust, dialog passing no grow or tent, default-name draft rule, persist rule, legacy-draft drop) each fail at least one new test.
- PASS: `tsc -p tsconfig.json --noEmit` printed no diagnostics; `eslint` on the changed and new source and test files exit 0; `prettier --check` clean; `node scripts/scorer-lock.mjs --report --strict` reports no tracked scorer modified; `vite build` exit 0.
- FAIL (expected, see blockers): 1 of 7230 tests across the 649 Quick Log, pheno, timeline and correction test files (7190 passed, 39 skipped).
- BLOCKED: `src/test/manual-sensor-correction-operation-db.test.ts` (needs non-root PostgreSQL; unrelated).
- NOT_MEASURED: the full 4181-file suite, e2e, production behaviour, the original QA steps.
