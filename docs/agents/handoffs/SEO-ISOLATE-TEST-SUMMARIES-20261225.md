# SEO-ISOLATE-TEST-SUMMARIES-20261225

```text
TASK SEO-ISOLATE-TEST-SUMMARIES-20261225  priority: other  status: OPEN
goal: Keep simulated SEO inspections and regression reports out of the real GitHub job summary.
why: The validation step appends contradictory fixture results above the actual report. Even a clean test run can appear to have lost access to Google.
branch: codex/seo-isolate-test-summaries
base: verdant-grow-diary
checkout: Run git fetch origin codex/seo-isolate-test-summaries verdant-grow-diary. Verify the remote head against the PR, its latest resume note and the recorded ancestor. Stop for drift or a dirty checkout. With VERIFIED_SHA set to the matching full SHA, run git switch codex/seo-isolate-test-summaries && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may sync the base.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3304
head_sha: 79a89438521469f333f3b764a960a8219bc2b40d (verified remote parent before the tests and handoff update, 2026-12-25 18:47 UTC. Read the latest PR note for the resulting head.)
state: Implementation and local checks complete. Independent review is pending.
current_step: All 32 tests in the three affected files passed. The parent summary remained byte-identical. With #3282 and #3301 all 72 tests passed.
next_action: Compare the three test files and reproduce the parent summary check below. Verify hosted checks at the full PR head.
post_merge_check: After an approved merge, inspect the validation step of the next automatic monitor run. Reopen if simulated inspections or regression fixtures reach the job summary. Do not start a live run.
active_writer: Codex on codex/seo-isolate-test-summaries only.
decisions: Direct each child to a Markdown file in its own temporary directory. Preserve the runner, the real summary, credential configuration and all failure checks.
tried_and_rejected: Silencing the reporter would remove coverage of the output. Editing the workflow would change live behavior. No changes to #3301 or #3282.
commands: node --test scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs && node node_modules/eslint/bin/eslint.js scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs --max-warnings 0
files_touched: docs/agents/handoffs/SEO-ISOLATE-TEST-SUMMARIES-20261225.md, scripts/test-seo-regression-groups.mjs, scripts/test-seo-v14-diagnostics.mjs, scripts/test-seo-verify-regression-mode.mjs
files_remaining: None planned.
blockers: Independent review and founder decisions for merge and release. The inherited retired /welcome rule is tracked in #3282.
open_questions: None for the fixture isolation.
gotchas: #3301 touches other lines in the diagnostics file. Recheck integration if its head changes. Existing live summary duplication is outside this test-only change.
links: https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51814631366 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3282 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3304 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3304/checks | https://github.com/Verdant-OS/verdant-grow-diary/pull/3304#issuecomment-8073797965
artifacts: Only the handoff and three test files belong in this PR. No archives, generated reports or credentials.
reviewer_seat: Pending independent assignment. Exclude contributors.
reviewer_sha: NOT_MEASURED
session_state: Offline fixtures only. No automation, workflow, service or release change. Founder decisions pending.
claimed_by: Codex, 2026-12-25 18:46 UTC
owner: Codex for SEO-ISOLATE-TEST-SUMMARIES-20261225
last_updated: 2026-12-25 18:47 UTC
```

## Reproduce the failure

[Automatic run 3442](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51814631366) shows simulated failures and an unconfigured account above the real 68 successful URL inspections. The simulated reports come from three suites passing the parent step summary path to child processes. The archived JSON for the real operation is separate.

Use a clean checkout without Google credentials. The commands below use a temporary file in a POSIX shell. A difference from the original text or a second line means a child wrote to the parent.

```sh
summary=$(mktemp)
printf '%s\n' 'real step' > "$summary"
GITHUB_STEP_SUMMARY="$summary" node --test scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs
printf '%s\n' 'real step' | cmp - "$summary"
node --test scripts/test-seo-*.mjs
git diff --check d92f3a841a06a76a0730b968ca68247cefae8dbc HEAD
```

## Offline verification

The initial reproduction appended 17 monitor sections and six regression sections. Five added assertions failed before isolation. They compare each temporary summary with the corresponding report, including dry-run success, simulated refresh failure, missing baseline and regression cases. All 32 tests passed after isolation, with zero failures or skips. The existing job-summary suite already uses a private path and needed no edits.

All ten suites returned 68 passes and one failure on both the base and this branch. The only failure is the retired /welcome URL in the current configuration. The same tests with the relevant files from #3282 at `3589d5fa67441a4758455339a3e884c616397704` and #3301 at `579a894832239e4bdad80aec68e8b964bc174483` passed all 72 cases twice. The simulated parent file was unchanged in one run and absent throughout the other. A three-way file comparison produced the same bytes as the combined diagnostics test. These were private local comparisons. Neither branch changed.

ESLint and Prettier passed for all three files with the repository settings. The local checks used Node 24.24.0 with no network calls to Google. The workflow specifies Node 20. The separate product contract passed 26/26 tests. All three documentation scanners passed in the local review copy. A full app build was outside this test-only check. Roll back by reverting the three test edits. This would restore noise in the job summary without changing the actual inspection.
