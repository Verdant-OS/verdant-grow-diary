# SEO-HELP-LINKS-20261225

```text
TASK SEO-HELP-LINKS-20261225  priority: other  status: OPEN
goal: Give readers a next step from six empty Help sections and make six Help destinations reachable directly from indexed pages.
why: The Dec 25 public link graph and run 3441 showed six Help sections without a link from an indexed sitemap page. Grows and Account are both indexed and currently have no topic links. Four destination sections also have empty lists.
branch: codex/seo-help-links
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-help-links verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-help-links && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: NOT_MEASURED before the ownership checkpoint
head_sha: d1ae674112c24da860828cf5e7592371e6fb6f8c (base verified 2026-12-25 16:34 UTC)
state: Ownership checkpoint. No implementation on this commit.
current_step: Read-only inspection and ownership checks complete.
next_action: Show the missing public links with a new test against the clean base, then verify the rendered Help pages and static HTML both point to working public addresses.
post_merge_check: After an approved release, check all six Help sections on the public host, verify every link and the phone layout, then compare the next regular inspection report for the six target paths. Reopen for missing or broken links. Index inclusion is a separate measure.
active_writer: Codex on this draft only
decisions: Use the existing public Help link registry for the rendered pages and their static fallback. Preserve current copy, canonical URLs, the three pinned topic lists, redirects, pricing and runtime behavior. Link only to public resources already in the sitemap.
tried_and_rejected: No new pages, generic site-wide link lists, changed search directives, new product promises or repeated crawl requests. Keep the three exact topic lists and all existing tests intact.
commands: node node_modules/vitest/vitest.mjs run src/test/help-center-navigation.test.tsx src/test/help-center-page.test.tsx src/test/help-center-articles.test.tsx src/test/help-center-exactness.test.ts src/test/help-center-routing.test.ts src/test/ai-plant-check-help-titles.test.ts src/test/help-section-unknown-slug.test.ts src/test/route-indexation-matrix.test.ts src/test/v0-operating-loop-contract.test.ts --reporter=dot && git diff --check d1ae674112c24da860828cf5e7592371e6fb6f8c HEAD
files_touched: docs/agents/handoffs/SEO-HELP-LINKS-20261225.md
files_remaining: src/lib/helpCenterContent.ts, src/test/help-center-navigation.test.tsx
blockers: Keep this PR in draft. Independent review and required checks at the current head must precede any approval to merge and release.
open_questions: None for this draft.
gotchas: A link improves discovery but cannot guarantee indexing. Keep sensor and AI labels factual, preserve manual approval language and avoid any new subscription claim. Keep the Help test independent of private inspection data.
links: https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51803488303/job/160151901859 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3065 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3068 | https://verdantgrowdiary.com/help
artifacts: Local checks and aggregate results only. Keep property data and build output out of the branch.
reviewer_seat: Pending independent reviewer. Exclude contributing authors.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No workflow, live site, release, API or credential change in this PR.
claimed_by: Codex, 2026-12-25 16:34 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 16:34 UTC
```
