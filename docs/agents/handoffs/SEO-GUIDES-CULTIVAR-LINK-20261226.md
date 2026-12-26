# SEO-GUIDES-CULTIVAR-LINK-20261226

```text
TASK SEO-GUIDES-CULTIVAR-LINK-20261226  priority: P2  status: OPEN

goal: Give readers on /guides one direct link to the public cultivar directory at /cultivars.
why: The two sitemap pages that linked to the directory were the Oreoz comparison and Sour Diesel. Neither was indexed at the Dec 26 inspection. Google indexed both Guides and the directory. A direct link should bring the directory from three steps to two from the homepage.
branch: codex/seo-guides-cultivar-link
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-guides-cultivar-link verdant-grow-diary && git switch --detach origin/codex/seo-guides-cultivar-link && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3310
head_sha: a09cdb7c0d1cf54176b98d4e017de1bd9045fce4 (2026-12-26 11:28 UTC, last verified remote head before this update). The PR and Resume here record the final commit. Confirm the current head before work.
state: Opened as a draft. GitHub shows the current review state. Check acceptance and release separately.
current_step: Both new tests failed on the original page and passed after the change. All 644 targeted tests in ten files passed, with 26 operating loop checks also passing. Across 68 sitemap pages, 500 distinct internal source and destination pairs became 501. Only /guides to /cultivars was added. The directory is now two clicks from home in this build. Sour Diesel and the phenotype comparison each fell from four clicks to three. All eight offline navigation checks passed at widths of 320, 360, 390 and 1366 pixels with scripts off and on, including return navigation. A separate integration build including #3307 preserved the correct directory share image in all eight cases.
next_action: Compare the pushed files with the tested copies. Record the exact head on the PR and check CI.
post_merge_check: After a separately approved release, open /guides with scripts off and on. Confirm the glossary and the new profiles link both work, then check the directory opens at /cultivars with no query. Return to Codex if the route changes.
active_writer: Codex on this branch only.
decisions: Add one link beside the glossary on the Guides page. Use the clean directory address so the reader arrives without a search filter or sign-in step. The library already exists in #418. The links in #3275 target three other pages from guide articles. This change has a separate page and test and does not touch cultivar markup.
tried_and_rejected: Direct links to individual profiles would skip the directory and risk steering readers to pages intentionally excluded from search. No need for a site-wide navigation change.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/guides-cultivar-directory-link.test.tsx src/test/verdant-seo-guides-public-links.test.tsx src/test/verdant-seo-guides-render.test.tsx src/test/verdant-guides-glossary-head-invariants.test.ts src/test/verdant-seo-guides.test.ts src/test/cultivar-index-seo-rules.test.tsx src/test/route-indexation-matrix.test.ts src/test/verdant-seo-sitemap-robots.test.ts src/test/static-public-seo-documents.test.ts src/test/guide-links-to-low-inlink-pages.test.tsx
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/pages/GuidesIndex.tsx src/test/guides-cultivar-directory-link.test.tsx
  node node_modules/eslint/bin/eslint.js src/pages/GuidesIndex.tsx src/test/guides-cultivar-directory-link.test.tsx
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Check the compiled Guides page on phone and desktop, with scripts off and on. Follow the new link and confirm the public directory heading, address and self-canonical. Confirm only the intended pair was added to the sitemap link graph.
files_touched: src/pages/GuidesIndex.tsx, src/test/guides-cultivar-directory-link.test.tsx, docs/agents/handoffs/SEO-GUIDES-CULTIVAR-LINK-20261226.md
files_remaining: None planned. Recheck if CI or review finds a defect.
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: The glossary, cards, profile content, structured data, sitemap and indexing policy stay unchanged. On its own this branch still shows the existing logo fallback after a client-side transition. #3307 addresses that separately. Shorter paths do not guarantee indexing or rankings. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/418 https://github.com/Verdant-OS/verdant-grow-diary/pull/3275 https://github.com/Verdant-OS/verdant-grow-diary/pull/3307 https://github.com/Verdant-OS/verdant-grow-diary/pull/3310/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3310/files. Browser replay stayed local.
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: SEO draft only. No new automated job, live account access, release action or paid request.
claimed_by: Codex, 2026-12-26 11:21 UTC
owner: Codex
last_updated: 2026-12-26 11:28 UTC, by Codex
```
