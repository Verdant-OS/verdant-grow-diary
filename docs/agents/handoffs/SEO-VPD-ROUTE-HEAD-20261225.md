# SEO-VPD-ROUTE-HEAD-20261225

```text
TASK SEO-VPD-ROUTE-HEAD-20261225  priority: P2  status: OPEN

goal: Keep the VPD calculator title and description consistent across the first response, JavaScript rendering and internal links.
why: On /tools/vpd-calculator, mounting the page replaced the server title and description, including four social tags. All other 67 sitemap pages preserved those fields in the same replay.
branch: codex/seo-vpd-route-head
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-vpd-route-head verdant-grow-diary && git switch --detach origin/codex/seo-vpd-route-head && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3306
head_sha: de63c731cd128c93b613c510becf922cb60f29ef (2026-12-25 23:31 UTC, last verified remote head before this update). The PR and Resume here record the final commit. Confirm the current head before work.
state: Opened as a draft. GitHub shows the current review state. Check acceptance and release separately.
current_step: The new test failed on the previous title. The fixed version passed 169 tests in 10 files. The same 14 existing cases were skipped. All 26 operating loop checks passed. The browser kept all six title and description fields on direct loads at 390 and 1366 pixels and on nine links into the calculator and five out. A separate issue with image URLs on navigation remains outside this diff.
next_action: Compare the pushed files with the tested copies. Record the exact head on the PR and check CI.
post_merge_check: Load /tools/vpd-calculator directly and from /vpd-chart. Compare the title, description and both sets of social text with page source after the page settles. Reopen with Codex if any differ.
active_writer: Codex on this branch only.
decisions: Use the existing server copy, which the runtime smoke test expects. Compare the actual page with the route metadata in the test. Keep calculator behavior, URLs, FAQ, tracking and sharing images unchanged. Merged #3064 shortened the descriptions and explicitly left the two versions separate. No open PR covered this change when checked.
tried_and_rejected: The old page test mocked the metadata hook. The new test failed on the old title with that mock removed. Changing the server copy would also change the existing search result and preview text.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/public-vpd-calculator-page.test.tsx src/test/public-vpd-calculator-surface.test.ts src/test/public-vpd-calculator-rules.test.ts src/test/use-page-seo-canonical-path.test.tsx src/test/static-public-seo-documents.test.ts src/test/page-seo-head-ownership.test.tsx src/test/page-seo-social-image-ownership.test.tsx src/test/seo-metadata.test.ts src/test/static-route-head-fidelity.test.ts src/test/verdant-seo-og-images.test.tsx
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/pages/PublicVpdCalculator.tsx src/test/public-vpd-calculator-page.test.tsx
  node node_modules/eslint/bin/eslint.js src/pages/PublicVpdCalculator.tsx src/test/public-vpd-calculator-page.test.tsx
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Visit /tools/vpd-calculator directly, then follow the calculator link from /vpd-chart. Compare document.title, description, og:title, og:description, twitter:title and twitter:description with the original HTML.
files_touched: src/pages/PublicVpdCalculator.tsx, src/test/public-vpd-calculator-page.test.tsx, docs/agents/handoffs/SEO-VPD-ROUTE-HEAD-20261225.md
files_remaining: None planned. Recheck if CI or review finds a defect.
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: The separate navigation image regression is outside this change. The server uses the expected title. A direct HTML check alone misses the browser rewrite. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3064 https://github.com/Verdant-OS/verdant-grow-diary/pull/3306/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3306/files. Browser replay stayed local.
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: SEO draft only. No new automated job, live account access, release action or paid request.
claimed_by: Codex, 2026-12-25 23:30 UTC
owner: Codex
last_updated: 2026-12-25 23:31 UTC, by Codex
```
