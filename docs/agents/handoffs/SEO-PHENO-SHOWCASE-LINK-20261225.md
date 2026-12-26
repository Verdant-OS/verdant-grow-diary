# SEO-PHENO-SHOWCASE-LINK-20261225

```text
TASK SEO-PHENO-SHOWCASE-LINK-20261225  priority: other  status: OPEN
goal: Give the public comparison demo a crawlable link to the Pheno Expression Showcase.
why: The showcase was the only sitemap page with no inbound link from another sitemap page in the public audit. The change gives readers a direct link from the public comparison to the ten examples, even with JavaScript disabled.
branch: codex/seo-pheno-showcase-link
base: verdant-grow-diary
checkout: Run git fetch origin codex/seo-pheno-showcase-link verdant-grow-diary. Read the full SHA from #3287 and its latest resume note. Confirm it equals origin/codex/seo-pheno-showcase-link and contains the recorded parent. Stop on any mismatch or dirty worktree. With VERIFIED_SHA set to that confirmed full SHA, run git switch codex/seo-pheno-showcase-link && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may sync the base under the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3287
head_sha: 97f4b1ed06154f0e73da1670966d558bb7bd1a50 (remote parent observed 2026-12-25 17:20 UTC, before this documentation-only update. See #3287 and the latest resume note for the resulting full SHA.)
state: Ready for review. Seat A found one P2 in the status wording at the recorded head. This documentation update corrects it. Re-review is pending.
current_step: The two active check rulesets (24445196 and 26731444) list 39 distinct checks. At 97f4b1ed06154f0e73da1670966d558bb7bd1a50, 38 passed, including all 32 test shards, and Claude locked paths skipped as expected on this branch. The separate dependency audit failed on five advisories also present on the base.
next_action: Read the full head and check results on #3287. Have Seat A recheck the status correction and Seat C review the complete scope including the tracked test. The author cannot approve.
post_merge_check: After an owner-approved release, verify /version.json, then check the signed-out HTML of /pheno-comparison for one link to /pheno-expression-showcase. Follow it and confirm HTTP 200, a self-canonical URL and the selectable demo. Reopen on failure.
active_writer: Codex on #3287. The current authorization covers documentation only.
decisions: Add one descriptive anchor to the public preview and test its signed-out destination. Leave live hunts, fixtures, the shared presenter, footer and metadata unchanged.
tried_and_rejected: Links from noindex cultivar samples do not connect the two public demos. A global footer change would affect unrelated pages.
commands: node node_modules/vitest/vitest.mjs run src/test/pheno-comparison src/test/pheno-expression-showcase src/test/pheno-copy-regression.test.ts src/test/public-page-recovery-navigation.test.tsx src/test/v0-operating-loop-contract.test.ts --reporter=dot && bun run typecheck:tsgo && bun run build
files_touched: docs/agents/handoffs/SEO-PHENO-SHOWCASE-LINK-20261225.md, src/pages/PhenoComparison.tsx, src/test/pheno-comparison-public.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Keep the PR unqueued. Verify checks on the new head and obtain independent review, including Seat C for the tracked test. Merge and release require separate founder decisions.
open_questions: None about the implementation. No release decision has been made.
gotchas: Keep the link outside the shared presenter. The destination is a demo. No claims about search rankings or new indexing.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3287 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3287#pullrequestreview-6509287772 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51780156231/job/160077495897 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51780156130/job/160077494610 | https://verdantgrowdiary.com/pheno-comparison | https://verdantgrowdiary.com/pheno-expression-showcase
artifacts: The regression failed before the change. 131/131 focused tests, ESLint, typecheck and build passed. In a combined local Worker build using the reviewed page and test, 4/4 signed-out browser visits followed the link to HTTP 200 with ten choices at 390 and 1366 px, with JavaScript both on and off. With JavaScript enabled, changing and restoring a selection updated the count. The local sitemap traversal reached 68/68 pages after substituting the built comparison page for the live version on c981bbcb4156ca15e73e664894a001db76910333, up from 67/68. Google indexing was outside that check.
reviewer_seat: Seat A reported one P2 about the status wording at the SHA below. Seat C review and independent acceptance of the new commit remain pending.
reviewer_sha: 97f4b1ed06154f0e73da1670966d558bb7bd1a50
session_state: Ready for review and unreleased. This follow-up changes only the handoff and PR description. Code and tests are unchanged.
claimed_by: Codex, 2026-12-25 17:15 UTC
owner: Codex for SEO-PHENO-SHOWCASE-LINK-20261225
last_updated: 2026-12-25 18:03 UTC
```

## Check the signed-out path

Open /pheno-comparison in a fresh browser context at 390 px and 1366 px, first with JavaScript disabled and then enabled. Check for one visible, followed link to /pheno-expression-showcase. Follow it and confirm HTTP 200, a single self-canonical link and ten checkboxes. With JavaScript enabled, toggle the first checkbox twice and verify the selected count changes and returns to its initial value.

## Resume note

```text
task: SEO-PHENO-SHOWCASE-LINK-20261225 | Give the public comparison demo a crawlable link to the Pheno Expression Showcase.
branch: codex/seo-pheno-showcase-link
head: 97f4b1ed06154f0e73da1670966d558bb7bd1a50 (last reviewed remote head, 2026-12-25 17:20 UTC observation, before this documentation update)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3287
done: One crawlable anchor in the comparison page links to ten demo examples. The live hunt and shared presenter remain unchanged.
verified: 131/131 focused tests, ESLint, typecheck and build passed. In a combined local Worker build using the reviewed page and test, 4/4 signed-out browser visits followed the link to HTTP 200 with ten choices at 390 and 1366 px, with JavaScript both on and off. With JavaScript enabled, changing and restoring a selection updated the count. The two active check rulesets (24445196 and 26731444) list 39 distinct checks. At 97f4b1ed06154f0e73da1670966d558bb7bd1a50, 38 passed, including all 32 test shards, and Claude locked paths skipped as expected on this branch. The separate dependency audit failed on five advisories also present on the base.
not_done: Independent review of the new head, the separate dependency repair, founder decisions and post-release verification remain open.
next: Read the full head and check results on #3287. Have Seat A recheck the status correction and Seat C review the complete scope including the tracked test. The author cannot approve.
holds: Keep the PR unqueued. Verify checks on the new head and obtain independent review, including Seat C for the tracked test. Merge and release require separate founder decisions.
```
