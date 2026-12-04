# REQUIRED-CHECKS-39-20261204

```text
TASK REQUIRED-CHECKS-39-20261204  priority: P3  status: OPEN
goal: the documented required-check list matches the live rulesets on verdant-grow-diary (39 contexts, not 35).
why: Cheek asked to "Fix the check list" (main chat, 2026-12-04 21:54 UTC). Live read (gh api rules/branches/verdant-grow-diary, 2026-12-04 ~22:00 UTC, established fact): ruleset 24445196 "verdant-grow-diary deploy branch" requires the 35 ci.yml contexts (strict false, holds the merge_queue rule); ruleset 26731444 "copilot-advisory-review" requires 4 more: "Claude locked paths" (claude-slices.yml, if: pull_request from claude-slice/ only), "EcoWitt custom-upload claims pgTAP (disposable local Postgres)", "Analyze (actions)", "Analyze (python)". 39 unique. CLAUDE.md said 35, all from ci.yml.
branch: claude/project-thread-moooky
base: verdant-grow-diary at ff464222acb7592cfcfc333dff04996323ae7626 (#3184)
pr: see the PR that adds this file (draft)
head_sha: see the PR; this file is committed in the same commit it describes
state: docs-only governance edit pushed as a draft PR; pinned JSON not changed (scorer lock, see blockers)
current_step: required CI, then an outside reviewer (governance scope)
next_action: (1) CI green at the PR head; (2) eligible non-author reviewer PASS at that exact head; (3) Cheek's yes naming the PR and full SHA. Separately, if Cheek gives [UNLOCK] for config/required-status-checks.json and src/test/required-check-audit-rules.test.ts, a follow-up repoints the pin (see decisions 3).
post_merge_check: CLAUDE.md on verdant-grow-diary lists 39 contexts and two ruleset ids matching gh api rules/branches/verdant-grow-diary. Not measured until merge.
active_writer: Claude thread session (main chat task "Update the required-check list to the live 39")
decisions: (1) CLAUDE.md merge-path and docs/codebase-map.md section 5 list both rulesets and say "Claude locked paths" is skipped (counted as passing) outside claude-slice/ PRs, so 38 green + 1 skipped is the expected shape. (2) Sentinel-Version bumped to 2026-12-04.1 across the 18 governance files plus SENTINEL_BLOCK.md with scripts/sync-sentinel-mirror.mjs; AGENTS.md section 17 entry added; no rule text changed. (3) config/required-status-checks.json NOT edited: it is a locked scorer (scripts/lib/scorerLockRules.mjs) and its test pins rulesetId 20421416, strict true and 35 contexts (src/test/required-check-audit-rules.test.ts:275-288). Its "required" list must stay the 35 ci.yml contexts: src/test/ci-pr-concurrency.test.ts:282-297 requires it to equal ci.yml job names, and requiredCheckAuditRules.mjs:421-441 fails a skipped "required" context, so adding "Claude locked paths" there would turn the post-merge audit red on every normal merge. Proposed follow-up under unlock: rulesetId 20421416 -> 24445196, rulesetName -> "verdant-grow-diary deploy branch", strictRequiredStatusChecksPolicy true -> false, capturedAt 2026-12-04, and the test pin to match; the 4 copilot-advisory-review contexts documented, not added to "required" (the audit script reads one ruleset).
tried_and_rejected: putting all 39 in "required" (breaks two tests and the audit, above).
not_in_scope: the rulesets themselves, workflows, code, tests, schema, RLS, edge, auth.
commands: node scripts/sync-sentinel-mirror.mjs --set-version=2026-12-04.1 ; node scripts/check-sentinel-version-parity.mjs origin/verdant-grow-diary (OK) ; node --test scripts/check-sentinel-version-parity.test.mjs (38/38) ; npx prettier --check on the edited md (clean)
tests: no test changed. Local vitest not run: node_modules absent and installing was not authorized in this session; CI runs the suite.
files_touched: CLAUDE.md; docs/codebase-map.md; AGENTS.md (section 17 + version); the other 17 governance files + docs/agents/SENTINEL_BLOCK.md (version line only; GEMINI.md core re-synced); this file
files_remaining: config/required-status-checks.json and src/test/required-check-audit-rules.test.ts (need [UNLOCK])
blockers: scorer lock on the JSON and its test pin; Cheek's [UNLOCK] in his own words.
open_questions: none for this slice
gotchas: still stating 35 and left as is: docs/agents/SENTINEL_BLOCK.md "35/35 required checks" (its paragraph text is pinned by scripts/check-sentinel-version-parity.mjs:232-234, a scorer); CURRENT_STATE.md quotes of Matthew's 35/35 decisions and history; .github/workflows/required-check-audit.yml header and scripts/audit-required-checks.mjs:170 comments; historical handoffs and audits. Side note, not changed: the live merge_queue rule's merge_method is MERGE while CLAUDE.md says squash. With RULESET_ADMIN_TOKEN unset the audit's drift axis reports BLOCKED (run on ff464222); if the token were set, rulesetId 20421416 would 404 and the audit would FAIL.
links: none
artifacts: none
reviewer_seat: governance scope (18-file bump): an eligible non-author reviewer seat per OWNERSHIP.md section 4.3; not Graft's low-risk allowlist
```
