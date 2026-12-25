# SEO-ISOLATE-TEST-SUMMARIES-20261225

```text
TASK SEO-ISOLATE-TEST-SUMMARIES-20261225  priority: other  status: OPEN
goal: Keep simulated SEO inspections and regression reports out of the real GitHub job summary.
why: The validation step appends contradictory fixture results above the actual report. Even a clean test run can appear to have lost access to Google.
branch: codex/seo-isolate-test-summaries
base: verdant-grow-diary
checkout: Run git fetch origin codex/seo-isolate-test-summaries verdant-grow-diary. Verify the remote head against the PR, its latest resume note and the recorded ancestor. Stop for drift or a dirty checkout. With VERIFIED_SHA set to the matching full SHA, run git switch codex/seo-isolate-test-summaries && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may sync the base.
pr: NOT_MEASURED
head_sha: d92f3a841a06a76a0730b968ca68247cefae8dbc (verified source base before the first handoff commit, 2026-12-25 18:44 UTC. Read the latest PR note for the resulting head.)
state: Offline reproduction complete. Opening an isolated draft.
current_step: The three suites wrote 17 simulated monitoring results and six regression reports to one parent file.
next_action: Claim the draft, verify its head and isolate the child processes.
post_merge_check: After an approved merge, inspect the validation step of the next automatic monitor run. Reopen if simulated inspections or regression fixtures reach the job summary. Do not start a live run.
active_writer: Codex on codex/seo-isolate-test-summaries only.
decisions: Direct each child to a Markdown file in its own temporary directory. Preserve the runner, the real summary, credential configuration and all failure checks.
tried_and_rejected: Silencing the reporter would remove coverage of the output. Editing the workflow would change live behavior. No changes to #3301 or #3282.
commands: node --test scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs && node node_modules/eslint/bin/eslint.js scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs --max-warnings 0
files_touched: docs/agents/handoffs/SEO-ISOLATE-TEST-SUMMARIES-20261225.md
files_remaining: scripts/test-seo-regression-groups.mjs, scripts/test-seo-v14-diagnostics.mjs, scripts/test-seo-verify-regression-mode.mjs
blockers: Independent review and founder decisions for merge and release. The inherited retired /welcome rule is tracked in #3282.
open_questions: None for the fixture isolation.
gotchas: #3301 touches other lines in the diagnostics file. Recheck integration if its head changes. Existing live summary duplication is outside this test-only change.
links: https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51814631366 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3282 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301
artifacts: Only the handoff and three test files belong in this PR. No archives, generated reports or credentials.
reviewer_seat: Pending independent assignment. Exclude contributors.
reviewer_sha: NOT_MEASURED
session_state: Offline fixtures only. No automation, workflow, service or release change. Founder decisions pending.
claimed_by: Codex, 2026-12-25 18:44 UTC
owner: Codex for SEO-ISOLATE-TEST-SUMMARIES-20261225
last_updated: 2026-12-25 18:44 UTC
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
