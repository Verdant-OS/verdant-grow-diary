# SEO-HELP-LINKS-20261225

```text
TASK SEO-HELP-LINKS-20261225  priority: other  status: OPEN
goal: Give readers a next step from six empty Help sections and make six Help destinations reachable directly from indexed pages.
why: The Dec 25 public link graph and run 3441 showed six Help sections without a link from an indexed sitemap page. Grows and Account are both indexed and currently have no topic links. Four destination sections also have empty lists.
branch: codex/seo-help-links
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-help-links verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-help-links && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3303
head_sha: af0288a955c1f400528f82518ab299a7cd7b468f (implementation commit verified on GitHub at 2026-12-25 16:47 UTC. The final documentation commit is identified in the PR receipt.)
state: Implementation and validation complete. Draft only. Independent review pending.
current_step: Six cases failed first. All 109 tests in nine files passed after the change. ESLint was clean. TypeScript reported zero errors with the base manifest in memory. The local Worker passed 19 page checks and all 24 layout checks at 390 and 1366 pixels with scripts off and on.
next_action: Review the three paths at the current head. Run the navigation test, then verify all six lists are usable on a phone and all destinations remain public.
post_merge_check: After an approved release, check all six Help sections on the public host, verify every link and the phone layout, then compare the next regular inspection report for the six target paths. Reopen for missing or broken links. Index inclusion is a separate measure.
active_writer: Codex on this draft only
decisions: Use the existing public Help link registry for the rendered pages and their static fallback. Preserve current copy, canonical URLs, the three pinned topic lists, redirects, pricing and runtime behavior. Link only to public resources already in the sitemap.
tried_and_rejected: No new pages, generic site-wide link lists, changed search directives, new product promises or repeated crawl requests. Keep the three exact topic lists and all existing tests intact.
commands: node node_modules/vitest/vitest.mjs run src/test/help-center-navigation.test.tsx src/test/help-center-page.test.tsx src/test/help-center-articles.test.tsx src/test/help-center-exactness.test.ts src/test/help-center-routing.test.ts src/test/ai-plant-check-help-titles.test.ts src/test/help-section-unknown-slug.test.ts src/test/route-indexation-matrix.test.ts src/test/v0-operating-loop-contract.test.ts --reporter=dot && node node_modules/eslint/bin/eslint.js src/lib/helpCenterContent.ts src/test/help-center-navigation.test.tsx --max-warnings 0 && git diff --check d1ae674112c24da860828cf5e7592371e6fb6f8c HEAD
files_touched: docs/agents/handoffs/SEO-HELP-LINKS-20261225.md, src/lib/helpCenterContent.ts, src/test/help-center-navigation.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Keep this PR in draft. Independent review and required checks at the current head must precede any approval to merge and release.
open_questions: None for this draft.
gotchas: A link improves discovery but cannot guarantee indexing. Keep sensor and AI labels factual, preserve manual approval language and avoid any new subscription claim. Keep the Help test independent of private inspection data. The local build used offline settings and no billing configuration. Its checkout warning is expected in that fixture. The first native type check saw two missing imports because the isolated copy excluded the Lovable manifest. The full TypeScript 5.9.3 no-emit check read that exact tracked file in memory and passed.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3303 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51803488303/job/160151901859 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3065 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3068 | https://verdantgrowdiary.com/help | https://github.com/Verdant-OS/verdant-grow-diary/pull/3303/checks
artifacts: Separate offline fixture. With the tracked MCP manifest available, run bun run typecheck. Local validation used node node_modules/vite/bin/vite.js build directly with offline fixture values and no prebuild or deployment hooks. The six public paths are listed below.
reviewer_seat: Pending independent reviewer. Exclude contributing authors.
reviewer_sha: NOT_MEASURED
session_state: No new automation, workflow, browser session requirement or permission change. Only the draft branch and its handoff were updated.
claimed_by: Codex, 2026-12-25 16:34 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 16:47 UTC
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

The compiled local Worker returned HTTP 200, one visible heading and matching canonical metadata on all 12 Help paths and seven other destination pages. With JavaScript off and on, each changed section kept its visible link text, URL and canonical at 390 and 1366 pixels. The smallest measured link height was 44 pixels. There was no horizontal overflow or link overlap. Network requests stayed local. A public recheck on Dec 25 at 16:33 UTC found 68 sitemap URLs including all 13 distinct destinations. That check preceded the draft and provides no evidence of an indexing change.

For rollback, revert the link arrays and the new test together. No data reversal, redirect or sitemap change is needed.

## Resume note

```text
task: SEO-HELP-LINKS-20261225 | Give readers a next step from six empty Help sections and make six Help destinations reachable directly from indexed pages.
branch: codex/seo-help-links
head: af0288a955c1f400528f82518ab299a7cd7b468f (remote, 2026-12-25 16:47 UTC)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3303
done: Added 15 public links across six previously empty Help sections and regression tests for the rendered and static versions. Preserved every existing topic list, URL and claim.
verified: Six cases failed first. All 109 tests in nine files passed after the change. ESLint was clean. TypeScript reported zero errors with the base manifest in memory. The local Worker passed 19 page checks and all 24 layout checks at 390 and 1366 pixels with scripts off and on.
not_done: No merge, release or live indexing outcome. The full repository suite and billing flow were outside this local check. Independent review and required hosted checks are pending.
next: Review the three paths at the current head. Run the navigation test, then verify all six lists are usable on a phone and all destinations remain public.
holds: Keep this PR in draft. Independent review and required checks at the current head must precede any approval to merge and release.
```
