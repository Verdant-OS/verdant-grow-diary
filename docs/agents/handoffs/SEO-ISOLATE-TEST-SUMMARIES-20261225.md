# SEO-ISOLATE-TEST-SUMMARIES-20261225

```text
TASK SEO-ISOLATE-TEST-SUMMARIES-20261225  priority: other  status: OPEN
goal: Keep simulated SEO inspections and regression reports out of the real GitHub job summary.
why: The validation step appends contradictory fixture results above the actual report. Even a clean test run can appear to have lost access to Google.
branch: codex/seo-isolate-test-summaries
base: verdant-grow-diary
checkout: Run git fetch origin codex/seo-isolate-test-summaries verdant-grow-diary. Verify the remote head against the PR, its latest resume note and the recorded ancestor. Stop for drift or a dirty checkout. With VERIFIED_SHA set to the matching full SHA, run git switch codex/seo-isolate-test-summaries && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may sync the base.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3304
head_sha: b4b093626790b9a5c0019429bf6dbffa66633f51 was the remote head before this handoff and parent-summary assertion update. Read the PR for the full SHA of the commit that contains this text.
state: Pushed and open. The PR has been ready for review since 2026-12-25. Base was merged three times on 2026-12-30 with no conflicts. Later base 50010d838bcb6472ec34cacaef7a2e3828328881 is docs-only and was not merged; git merge-tree against it is clean. Hosted required CI at b4b093626790b9a5c0019429bf6dbffa66633f51 is superseded by this update. Required CI at the new head is NOT_MEASURED until those checks finish.
current_step: Isolation survived all three merges. The diagnostics job-summary test asserts the parent summary file is unchanged before and after the fixture run. Three-file suite: 35 passed / 0 failed / 0 skipped. All ten SEO script suites: 72 passed / 0 failed / 0 skipped. Parent GITHUB_STEP_SUMMARY stayed byte-identical to "real step". A temporary dual-write of the fixture report onto the parent file made the new assertion fail, then the writer was restored.
next_action: Read required checks at the full head of this push. Stay off the merge queue. Do not mark ready, merge, approve, or deploy. This PR is GATED and needs Seats A+C plus Matthew's named unlock and yes.
post_merge_check: After an approved merge, inspect the validation step of the next automatic monitor run. Reopen if simulated inspections or regression fixtures reach the job summary. Do not start a live run.
active_writer: Grok cloud agent assigned on 2026-12-30 to bring PR #3304 current; original owner remains Codex for SEO-ISOLATE-TEST-SUMMARIES-20261225.
decisions: Direct each child to a Markdown file in its own temporary directory. Preserve the runner, the real summary, credential configuration and all failure checks. Prefer the incoming base for diagnostics cases that landed after this PR opened; keep this PR's fixtureEnv isolation on top of those cases. No conflict markers appeared, so no manual conflict edit was required.
tried_and_rejected: Silencing the reporter would remove coverage of the output. Editing the workflow would change live behavior. No changes to #3301 or #3282. Force-push was not used.
commands: bun run typecheck && bun run lint && node --test scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs && node --test scripts/test-seo-*.mjs && bun run test:legal-seo && node node_modules/eslint/bin/eslint.js scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs scripts/test-seo-verify-regression-mode.mjs --max-warnings 0
files_touched: docs/agents/handoffs/SEO-ISOLATE-TEST-SUMMARIES-20261225.md, scripts/test-seo-regression-groups.mjs, scripts/test-seo-v14-diagnostics.mjs, scripts/test-seo-verify-regression-mode.mjs
files_remaining: None planned.
blockers: Independent review and founder decisions for merge and release. scripts/test-seo-regression-groups.mjs, scripts/test-seo-v14-diagnostics.mjs and scripts/test-seo-verify-regression-mode.mjs are scorer-locked (isScorerPath true), so this PR is GATED and needs Seats A+C plus Matthew's named unlock and yes. Hosted required CI at the head that contains this update remains NOT_MEASURED until those checks finish. The push-event Secret scan at 05b4e29c6f95c0c5063f6b3666e5abb727d12799 failed on a base-history finding in src/test/ecowitt-http-receiver-guard.test.ts from commit 8f3bc0ad97121bcf49d5c66cf0844436e5a3b751. That file is scorer-locked and outside this PR; it was not edited. The pull_request Secret scan at the same head passed.
open_questions: None for the fixture isolation.
gotchas: #3282 merged 2026-12-27 as 420e25a10c6b5ebd232f5aeeafa450603afc9bdd. #3301 merged 2026-12-27 as 58f21e42668b9c1f67fffee063dd82ce8c32a2c9. The retired /welcome failure recorded on 2026-12-25 is gone on the current base. Existing live summary duplication is outside this test-only change. scripts/test-seo-*.mjs files match the scorer-lock test regex; this refresh did not edit them after the merge.
links: https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51814631366 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3282 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3304 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3304/checks | https://github.com/Verdant-OS/verdant-grow-diary/pull/3304#issuecomment-8073797965
artifacts: Only the handoff and three test files belong in this PR. No archives, generated reports or credentials.
reviewer_seat: Pending independent assignment. Exclude contributors.
reviewer_sha: NOT_MEASURED
session_state: Offline fixtures only. No automation, workflow, service or release change. Founder decisions pending. No queue, merge, approve, ready, deploy or migration apply.
claimed_by: Codex, 2026-12-25 18:46 UTC; Grok cloud agent assigned 2026-12-30 to merge the base and restore green checks
owner: Codex for SEO-ISOLATE-TEST-SUMMARIES-20261225
last_updated: 2026-12-30 06:39 UTC, by Grok cloud agent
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

## Base refresh 2026-12-30

Verified remote head `7a0595369094347980a4b7f2b493d311d7b3cb38` matched the assignment. Merged `origin/verdant-grow-diary` at `36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c` with a normal merge commit `b6e70cfe6ac702b84b49b8e64d6d6f6c415afec5`. Git auto-merged `scripts/test-seo-v14-diagnostics.mjs`. There were no conflict markers. The incoming diagnostics cases from the later base stayed in place, and this PR's `fixtureEnv` isolation plus the two `test-step-summary.md` assertions remained.

The merge imported the base `package.json` and `bun.lock` changes already on `verdant-grow-diary`. This PR still does not change those files relative to the deploy branch. No new dependency was added here.

Local results on 2026-12-30 after the merge:

- `bun run typecheck`: PASS, exit 0
- `bun run lint`: PASS, 0 errors, 2483 existing warnings
- three PR test files: 35 passed, 0 failed, 0 skipped
- parent summary check: PASS, file still contained only `real step`
- `node --test scripts/test-seo-*.mjs`: 72 passed, 0 failed, 0 skipped
- scoped ESLint on the three test files with `--max-warnings 0`: PASS
- `bun run test:legal-seo`: 26 passed, 0 failed

The 2026-12-25 `/welcome` failure is no longer present. #3282 and #3301 are merged. Hosted required checks at the resulting head remain `NOT_MEASURED` until they finish after the push.

## Second base refresh 2026-12-30

After the first merge, `origin/verdant-grow-diary` moved from `36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c` to `a25a4ebac0ac05b4d0719d2e64feed381b637881` (#3323 dashboard redesign). Merged that tip into `05b4e29c6f95c0c5063f6b3666e5abb727d12799` with a normal merge commit `7cfa8acfa0e32d8a6b9c4a87fa60168fb9df7639`. No conflict markers. None of this PR's four files changed on the incoming base. Isolation remained in the three SEO test files. No lockfile or `package.json` change versus the new base.

Local results after the second merge:

- `bun run typecheck`: PASS, exit 0
- `bun run lint`: PASS, 0 errors, 4000 existing warnings
- three PR test files: 35 passed, 0 failed, 0 skipped
- parent summary check: PASS, file still contained only `real step`
- `node --test scripts/test-seo-*.mjs`: 72 passed, 0 failed, 0 skipped
- scoped ESLint on the three test files with `--max-warnings 0`: PASS
- `bun run test:legal-seo`: 26 passed, 0 failed

The first merge's push-event Secret scan failed on a historical base commit, not on this PR's files. `src/test/ecowitt-http-receiver-guard.test.ts` is locked, so it was left unchanged. The pull_request Secret scan at `05b4e29c6f95c0c5063f6b3666e5abb727d12799` passed. Hosted required checks at the new head remain `NOT_MEASURED` until they finish after the push.

## Third base refresh 2026-12-30

`origin/verdant-grow-diary` then moved from `a25a4ebac0ac05b4d0719d2e64feed381b637881` to `0693726d8e1b7e83392f07832f9c31a11a3a01ff` (#3326 Edit Plant tent fix). Merged that tip into `7cfa8acfa0e32d8a6b9c4a87fa60168fb9df7639` with a normal merge commit `aed5690ddc29bb774c730fe485d0399db7361679`. No conflict markers. None of this PR's four files changed on the incoming base. Isolation remained. No lockfile or `package.json` change versus the new base.

Local results after the third merge:

- `bun run typecheck`: PASS, exit 0
- `bun run lint`: PASS, 0 errors, 3999 existing warnings
- three PR test files: 35 passed, 0 failed, 0 skipped
- parent summary check: PASS, file still contained only `real step`
- `node --test scripts/test-seo-*.mjs`: 72 passed, 0 failed, 0 skipped
- scoped ESLint on the three test files with `--max-warnings 0`: PASS
- `bun run test:legal-seo`: 26 passed, 0 failed
- `bun run docs:assert-safety`: PASS

Hosted required checks at the new head remain `NOT_MEASURED` until they finish after the push.
