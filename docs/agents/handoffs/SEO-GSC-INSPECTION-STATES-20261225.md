# SEO-GSC-INSPECTION-STATES-20261225

```text
TASK SEO-GSC-INSPECTION-STATES-20261225  priority: other  status: OPEN
goal: Report actual indexing gaps without mislabeling missing robots and fetch observations.
why: Run #3441 completed all 68 URL inspections. The report raised 52 issues on 20 pages. On 19 pages the API reported unknown robots and fetch states, which the classifier labeled as a block and a failed request. Six of those pages were unknown to Google.
branch: codex/seo-inspection-unknown-states
base: verdant-grow-diary
checkout: Run git fetch origin codex/seo-inspection-unknown-states verdant-grow-diary. Read the full SHA from #3301 and its latest resume note. Confirm it equals origin/codex/seo-inspection-unknown-states and contains the recorded parent. Stop on any mismatch or dirty worktree. With VERIFIED_SHA set to that confirmed full SHA, run git switch codex/seo-inspection-unknown-states && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may sync the base under the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3301
head_sha: 67776574c21e25a3efedb9a868e2a568b800b179 (remote parent observed 2026-12-25 18:10 UTC, before this handoff-only update. Use the PR and latest resume note for the resulting full SHA.)
state: Ready for review. Implementation and local verification are complete. Independent acceptance is pending.
current_step: 22/22 focused tests, ESLint clean, 26/26 core contract checks. The full SEO suite passed 71/72 on this change and 72/72 with #3282. Replay found 20 affected URLs before and after, with 52 flags reduced to 20 and zero suppressions.
next_action: Compare the three changed paths to the base, run the focused suite, and confirm that real fetch failures and excluded URLs are still reported.
post_merge_check: After an approved merge, inspect the next ordinarily triggered SEO Monitoring report. Check actual fetch errors and exclusions separately. Reopen if an unknown value is presented as an observed block or an excluded page disappears. No extra live run.
active_writer: Codex for the documentation update on #3301.
decisions: Use the Search Console index verdict for excluded pages. Keep real robots, fetch, noindex, canonical, mobile and rich result findings. No workflow, allowlist, API, permission or site change.
tried_and_rejected: Adding suppressions would hide real gaps. Changing the sitemap or robots rules would not correct the report. Keep the run archive, property identifiers and credentials out of this branch.
commands: node --test scripts/test-seo-v14-diagnostics.mjs && node node_modules/eslint/bin/eslint.js scripts/seo/gscClient.mjs scripts/test-seo-v14-diagnostics.mjs --max-warnings 0 && git diff --check c981bbcb4156ca15e73e664894a001db76910333 HEAD
files_touched: docs/agents/handoffs/SEO-GSC-INSPECTION-STATES-20261225.md, scripts/seo/gscClient.mjs, scripts/test-seo-v14-diagnostics.mjs
files_remaining: None planned. Verify any new review findings before changes.
blockers: Keep this PR unqueued. Check the current commit, obtain independent review, and wait for separate founder decisions on merge and release.
open_questions: No implementation questions. Independent acceptance is pending.
gotchas: An unknown state cannot be used to infer a successful fetch. Do not turn an excluded URL green, including a neutral verdict without English coverage text. The live workflow still has a separate /welcome configuration failure tracked in #3282.
links: https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51803488303/job/160151901859 | https://developers.google.com/webmaster-tools/v1/urlInspection.index/UrlInspectionResult | https://github.com/Verdant-OS/verdant-grow-diary/pull/3282 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301#issuecomment-8069596974 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301/checks | https://github.com/Verdant-OS/verdant-grow-diary/pull/3301#issuecomment-8073107174 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51812235103/job/160179698554 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51812235193/job/160179699284 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51812235074/job/160179698708
artifacts: The GitHub report belongs to run 3441. The branch includes only synthetic tests, source and this handoff. No report, credentials or per-URL data.
reviewer_seat: Pending independent reviewer. Exclude contributing authors.
reviewer_sha: NOT_MEASURED
session_state: Ready for review and unreleased. This status update leaves the monitor, credentials, workflow, site and tests unchanged.
claimed_by: Codex, 2026-12-25 18:10 UTC
owner: Codex for SEO-GSC-INSPECTION-STATES-20261225
last_updated: 2026-12-25 18:10 UTC
```

## Check history

At 67776574c21e25a3efedb9a868e2a568b800b179, docs-safety and test:legal-seo passed. The separate dependency audit failed on the five shared advisories. Verify all checks on the new head. See the [documentation checks](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51812235103/job/160179698554), [SEO checks](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51812235193/job/160179699284) and [dependency audit](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51812235074/job/160179698708). The status update changes only this handoff in the repository.

## Resume note

```text
task: SEO-GSC-INSPECTION-STATES-20261225 | Report actual indexing gaps without mislabeling missing robots and fetch observations.
branch: codex/seo-inspection-unknown-states
head: 67776574c21e25a3efedb9a868e2a568b800b179 (remote parent observed 2026-12-25 18:10 UTC, before this handoff-only update. Use the PR and latest resume note for the resulting full SHA.)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3301
done: Distinguish unobserved robots and fetch fields from failures. Keep NEUTRAL exclusions actionable and preserve independent problems.
verified: 22/22 focused tests, ESLint clean, 26/26 core contract checks. The full SEO suite passed 71/72 on this change and 72/72 with #3282. Replay found 20 affected URLs before and after, with 52 flags reduced to 20 and zero suppressions.
not_done: No merge, deployment, workflow edit or repeat live run. The existing /welcome rule still fails on this branch. Full hosted checks and independent review remain open.
next: Compare the three changed paths to the base, run the focused suite, and confirm that real fetch failures and excluded URLs are still reported.
holds: Keep this PR unqueued. Check the current commit, obtain independent review, and wait for separate founder decisions on merge and release.
```

## Evidence and reproduction

Google defines the index verdict NEUTRAL as excluded. A robots or page-fetch state ending in UNSPECIFIED records no observation for that field. See [Google's inspection result definitions](https://developers.google.com/webmaster-tools/v1/urlInspection.index/UrlInspectionResult). Keep both raw fields in the summary. Explicit disallow rules and real failed fetches still produce findings. The classifier also catches a neutral result without English coverage text.

Use Node 24.24.0 to reproduce the local checks in a clean checkout. The existing workflow uses Node 20. The tests use simulated responses and temporary directories. Leave real Google credentials unset.

```sh
node --test scripts/test-seo-v14-diagnostics.mjs
node --test scripts/test-seo-*.mjs
node node_modules/eslint/bin/eslint.js scripts/seo/gscClient.mjs scripts/test-seo-v14-diagnostics.mjs --max-warnings 0
node node_modules/vitest/vitest.mjs run src/test/v0-operating-loop-contract.test.ts --reporter=dot
```

The original classifier failed the three new tests and passed the other 19. The revised classifier passed all 22. In all ten monitoring suites the base passed 68 of 69. This branch passed 71 of 72. Both failures were the same retired /welcome rule. With just the three relevant allowlist, documentation and test files from #3282 at 24085a6cdb9325e6614b0e8647d1e7030630574f applied in a separate directory, all 72 passed. ESLint checked the proposed source through stdin at the original file paths. The unchanged core contract passed 26 tests in the local review checkout. A full app build for this isolated reporting change was not run locally.

For an optional offline audit, use the existing [run archive](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51803488303) while available. Keep it outside the repository. Load the summaries from gsc-url-inspection.json into classifyIssues under the same public-URL expectations and tracked rules. Compare the affected URL set as well as the issue count. The prior classifier reproduced all 52 flags. The new one kept every affected page, reported 20 indexing gaps and left all 48 passing pages clean. No allowlist suppression occurred. The runner still fails for those gaps. Future results may differ. No new live run is needed for this comparison.
