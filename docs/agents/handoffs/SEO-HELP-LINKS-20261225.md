# SEO-HELP-LINKS-20261225

```text
TASK SEO-HELP-LINKS-20261225  priority: other  status: OPEN
goal: Give readers a next step from six empty Help sections and make six Help destinations reachable directly from indexed pages.
why: The Dec 25 public link graph and run 3441 showed six Help sections without a link from an indexed sitemap page. Grows and Account are both indexed and currently have no topic links. Four destination sections also have empty lists.
branch: codex/seo-help-links
base: verdant-grow-diary
checkout: Run git fetch origin codex/seo-help-links verdant-grow-diary. Read the full SHA from #3303 and its latest resume note. Confirm it equals origin/codex/seo-help-links and contains the recorded parent. Stop on any mismatch or dirty worktree. With VERIFIED_SHA set to that confirmed full SHA, run git switch codex/seo-help-links && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may sync the base under the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3303
head_sha: ad7686dcf72bdf241b90c1e0978c53faf2fc9b6a (remote parent observed 2026-12-25 18:10 UTC, before this handoff-only update. Use the PR and latest resume note for the resulting full SHA.)
state: Ready for review. Implementation and local verification are complete. Independent acceptance is pending.
current_step: Six cases failed first. All 109 tests in nine files passed after the change. ESLint was clean. TypeScript reported zero errors with the base manifest in memory. The local Worker passed 19 page checks and all 24 layout checks at 390 and 1366 pixels with scripts off and on.
next_action: Review the three paths at the current head. Run the navigation test, then verify all six lists are usable on a phone and all destinations remain public.
post_merge_check: After an approved release, check all six Help sections on the public host, verify every link and the phone layout, then compare the next regular inspection report for the six target paths. Reopen for missing or broken links. Index inclusion is a separate measure.
active_writer: Codex for the documentation update on #3303.
decisions: Use the existing public Help link registry for the rendered pages and their static fallback. Preserve current copy, canonical URLs, the three pinned topic lists, redirects, pricing and runtime behavior. Link only to public resources already in the sitemap.
tried_and_rejected: No new pages, generic site-wide link lists, changed search directives, new product promises or repeated crawl requests. Keep the three exact topic lists and all existing tests intact.
commands: node node_modules/vitest/vitest.mjs run src/test/help-center-navigation.test.tsx src/test/help-center-page.test.tsx src/test/help-center-articles.test.tsx src/test/help-center-exactness.test.ts src/test/help-center-routing.test.ts src/test/ai-plant-check-help-titles.test.ts src/test/help-section-unknown-slug.test.ts src/test/route-indexation-matrix.test.ts src/test/v0-operating-loop-contract.test.ts --reporter=dot && node node_modules/eslint/bin/eslint.js src/lib/helpCenterContent.ts src/test/help-center-navigation.test.tsx --max-warnings 0 && git diff --check d1ae674112c24da860828cf5e7592371e6fb6f8c HEAD
files_touched: docs/agents/handoffs/SEO-HELP-LINKS-20261225.md, src/lib/helpCenterContent.ts, src/test/help-center-navigation.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Keep this PR unqueued. Check the current commit, obtain independent review, and wait for separate founder decisions on merge and release.
open_questions: No implementation questions. Independent acceptance is pending.
gotchas: A link improves discovery but cannot guarantee indexing. Keep sensor and AI labels factual, preserve manual approval language and avoid any new subscription claim. Keep the Help test independent of private inspection data. The local build used offline settings and no billing configuration. Its checkout warning is expected in that fixture. The first native type check saw two missing imports because the isolated copy excluded the Lovable manifest. The full TypeScript 5.9.3 no-emit check read that exact tracked file in memory and passed.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3303 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51803488303/job/160151901859 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3065 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3068 | https://verdantgrowdiary.com/help | https://github.com/Verdant-OS/verdant-grow-diary/pull/3303/checks | https://github.com/Verdant-OS/verdant-grow-diary/pull/3303#issuecomment-8073107911 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981658/job/160194857253 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981655/job/160194857916 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981681/job/160194857297 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981613/job/160195084000 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981613/job/160195083889
artifacts: Separate offline fixture. With the tracked MCP manifest available, run bun run typecheck. Local validation used node node_modules/vite/bin/vite.js build directly with offline fixture values and no prebuild or deployment hooks. The six public paths are listed below.
reviewer_seat: Pending independent reviewer. Exclude contributing authors.
reviewer_sha: NOT_MEASURED
session_state: Ready for review and unreleased. This update leaves the Help links, tests, workflow, account access and site unchanged.
claimed_by: Codex, 2026-12-25 18:10 UTC
owner: Codex for SEO-HELP-LINKS-20261225
last_updated: 2026-12-25 18:10 UTC
```


## Verification details

On d1ae674112c24da860828cf5e7592371e6fb6f8c, two indexed public pages had no topic links. Six Help destinations had no direct links from indexed sitemap pages in the Dec 25 inspection snapshot. These facts support the navigation change. Google decides whether to include each page.

| Public Help section | New destinations |
| --- | --- |
| `/help/grows-tents-plants` | `/help/quick-log-timeline`, `/help/sensors-csv`, `/help/ai-doctor`, `/help/alerts-action-queue` |
| `/help/sensors-csv` | `/guides/import-grow-sensor-csv`, `/hardware-integrations` |
| `/help/ai-doctor` | `/how-ai-doctor-works`, `/ai-doctor-readiness-check` |
| `/help/alerts-action-queue` | `/guides/sensor-truth-grow-room`, `/hardware-integrations` |
| `/help/plans-billing` | `/pricing`, `/contact` |
| `/help/account-privacy` | `/help/plans-billing`, `/help/developers`, `/contact` |

The existing renderer and fallback consume the same registry. The new tests independently require each destination, check both lists, reject duplicates and self links, and verify labels, sitemap presence, routing and canonical metadata. Getting started, Quick Log and Developers retain their pinned lists. No existing test changed.

The compiled local Worker returned HTTP 200, one visible heading and matching canonical metadata on all 12 Help paths and seven other destination pages. With JavaScript off and on, each changed section kept its visible link text, URL and canonical at 390 and 1366 pixels. The smallest measured link height was 44 pixels. There was no horizontal overflow or link overlap. Network requests stayed local. A public recheck on Dec 25 at 16:33 UTC found 68 sitemap URLs including all 13 distinct destinations. The 18:07 UTC public recheck on 190ab87dd80f00da4fa35f905887fea7f551ba9f confirmed the same destinations. These checks establish reachability only.

For rollback, revert the link arrays and the new test together. No data reversal, redirect or sitemap change is needed.

## Check history

At ad7686dcf72bdf241b90c1e0978c53faf2fc9b6a, docs-safety and test:legal-seo passed, as did the public and authenticated browser checks. The separate dependency audit failed on the five shared advisories. Verify all checks on the new head. See the [documentation checks](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981658/job/160194857253), [SEO checks](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981655/job/160194857916) and [dependency audit](https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51816981681/job/160194857297). The status update changes only this handoff in the repository.

## Resume note

```text
task: SEO-HELP-LINKS-20261225 | Give readers a next step from six empty Help sections and make six Help destinations reachable directly from indexed pages.
branch: codex/seo-help-links
head: ad7686dcf72bdf241b90c1e0978c53faf2fc9b6a (remote parent observed 2026-12-25 18:10 UTC, before this handoff-only update. Use the PR and latest resume note for the resulting full SHA.)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3303
done: Added 15 public links across six previously empty Help sections and regression tests for the rendered and static versions. Preserved every existing topic list, URL and claim.
verified: Six cases failed first. All 109 tests in nine files passed after the change. ESLint was clean. TypeScript reported zero errors with the base manifest in memory. The local Worker passed 19 page checks and all 24 layout checks at 390 and 1366 pixels with scripts off and on.
not_done: No merge, release or live indexing outcome. The full repository suite and billing flow were outside this local check. Independent review and required hosted checks are pending.
next: Review the three paths at the current head. Run the navigation test, then verify all six lists are usable on a phone and all destinations remain public.
holds: Keep this PR unqueued. Check the current commit, obtain independent review, and wait for separate founder decisions on merge and release.
```
