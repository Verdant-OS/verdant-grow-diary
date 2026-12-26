# SEO-PUBLIC-MOBILE-WIDTH-20261226

```text
TASK SEO-PUBLIC-MOBILE-WIDTH-20261226  priority: P2  status: OPEN

goal: Keep the public Sour Diesel profile and MCP reference readable on narrow screens. Preserve local scrolling inside tables, code examples and section navigation.
why: Among the 68 sitemap pages at 390 px, only two forced sideways scrolling. The Sour Diesel profile reached 626 px and the API reference reached 470 px, with and without scripts.
branch: codex/seo-public-mobile-width
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-public-mobile-width verdant-grow-diary && git switch --detach origin/codex/seo-public-mobile-width && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3309
head_sha: f74b1d95cfac283c7da6d25fdfa0c71facf0638e (checked 2026-12-26 17:48 UTC, last remote head before the tool card change). See Resume here for the exact subsequent head.
state: Ready for review. The author has made only the approved layout, test command, browser test and handoff changes on this branch.
previous_check: The new Playwright tests reproduced both overflows at 320 and 390 px before the fix (4 failed). All 4 passed on a local build in Edge using the mocked Chromium project, with empty browser storage and third-party requests blocked. Vitest passed 137 tests in 9 files with 14 legacy static checks skipped. All 26 operating loop checks passed separately. ESLint reported zero errors and five existing warnings. The test also passed a separate strict type check.
command_check: CI shard 1 of 32 caught an unregistered test file on the prior revision. Locally the test execution manifest reproduced the failure (25 passed, 1 failed). Adding the file to test:legal-seo:e2e in package.json gave 26 passes. Bun listed seven tests in two files. All seven passed together in local Edge with the mocked Chromium project and external hosts blocked. This covers privacy, terms, refund and both public pages at 320 and 390 px. The legal SEO suite and operating loop contract each passed 26 checks.
current_step: GitHub passed shard 1 after the command change. All seven browser cases ran. The 320 px MCP page measured 324 px on both attempts. The new card assertion also caught a 17.95 px spill into the padding in Edge while the old page check passed. After the repair all seven cases passed together. The focused Vitest run passed 189 checks across 11 files with 14 existing skips. Both type checks, formatting and the offline build passed. Lint reported four existing Fast Refresh warnings and no errors.
card_check: On the compiled page all five tool cards fit at 16 widths from 320 to 1366 px under five font setups. The original 324 px measurement returned when the wrap rule was disabled with the wider fallback font. All 80 repaired cases fit. The endpoint code still scrolled at phone widths. No tool call was made.
next_action: Confirm the new remote files and recheck shard 1 and the public SEO browser job on GitHub. Seek independent review of the new revision.
post_merge_check: After an independently approved release, compare the document width with the viewport at 320 and 390 px, including the profile table and the API examples.
active_writer: Codex on this branch only.
decisions: Allow the profile sidebar to shrink inside its grid. Use the smaller section heading size and let the Run label flow onto a new line below 380 px. Let the issuer address wrap. Keep the table and code blocks independently scrollable. These are layout utilities only. Prettier also reflowed an existing profile sentence without changing the displayed text. The existing public SEO browser command now includes the four phone cases. PR #3293 edits dependency lines in package.json, away from this script. This revision wraps the tool heading and description as a unit. Optional breaks after underscores preserve the exact identifier and avoid splitting snapshot across two lines. The test measures each text range against the inside of the card padding. No changes to the test command in the card repair.
tried_and_rejected: Page-wide overflow clipping would hide content. Wrapping everything at any character left a few letters of a tool name on a third line at 320 px. The narrow button now gives the identifier its own line when needed. Wrapping only the heading still allowed the description to widen the card. Clipping would obscure the identifier. The one-pixel tolerance is unchanged.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=2 --silent=true src/test/test-execution-manifest.test.ts src/test/v0-operating-loop-contract.test.ts src/test/cultivar-page-seo.test.tsx src/test/cultivar-page-v1.test.tsx src/test/cultivar-sour-diesel-verified-index.test.tsx src/test/clipboard-copy-feedback.test.tsx src/test/mcp-tool-explorer-required-id-gate.test.tsx src/test/agent-integrations-status-features.test.tsx src/test/static-public-seo-documents.test.ts src/test/seo-metadata.test.ts src/test/verdant-seo-og-images.test.tsx
  node node_modules/vitest/vitest.mjs run src/test/test-execution-manifest.test.ts --maxWorkers=1
  bun run test:legal-seo --maxWorkers=2
  bun run test:legal-seo:e2e --list
  bun run test:legal-seo:e2e
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/cultivar-page-seo.test.tsx src/test/cultivar-page-v1.test.tsx src/test/cultivar-sour-diesel-verified-index.test.tsx src/test/clipboard-copy-feedback.test.tsx src/test/mcp-tool-explorer-required-id-gate.test.tsx src/test/agent-integrations-status-features.test.tsx src/test/static-public-seo-documents.test.ts src/test/seo-metadata.test.ts src/test/verdant-seo-og-images.test.tsx
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/pages/CultivarPage.tsx src/pages/McpApiReference.tsx src/components/mcp/McpToolExplorer.tsx e2e/seo-public-mobile-width.spec.ts
  node node_modules/eslint/bin/eslint.js src/pages/CultivarPage.tsx src/pages/McpApiReference.tsx src/components/mcp/McpToolExplorer.tsx e2e/seo-public-mobile-width.spec.ts
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  bunx --no-install tsgo --noEmit --ignoreConfig --strict --skipLibCheck --target es2022 --module nodenext --moduleResolution nodenext e2e/seo-public-mobile-width.spec.ts
  # Serve the local build with the inert service values in the handoff. Set E2E_BASE_URL to its local address.
  node node_modules/@playwright/test/cli.js test e2e/seo-public-mobile-width.spec.ts --project=chromium-mocked
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Compare the 68 captured pages and unmodified and patched local builds at 320, 360, 390, 430, 768, 1024 and 1366 px, scripts off and on (952 samples per version). Only these two pages changed document width. All 16 overflowing public cases fit after the fix. Text, source links and schema on both pages matched the release. Metadata, visible links and heading results across 68 pages matched the unmodified local build. The long tool label stayed intact at ten widths with fallback and Inter fonts.
files_touched: package.json, src/pages/CultivarPage.tsx, src/pages/McpApiReference.tsx, src/components/mcp/McpToolExplorer.tsx, e2e/seo-public-mobile-width.spec.ts, docs/agents/handoffs/SEO-PUBLIC-MOBILE-WIDTH-20261226.md
files_remaining: None planned. Recheck if CI or review finds a defect.
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: No change to copy, schema, tool execution, authentication, customer data or indexing policy. Duplicate cultivar schema stays a separate follow-up. The local disabled-checkout view of pricing overflowed on both builds but the captured release did not. The intermittent first homepage response and comparison guide render error are covered separately in #3292 and #3308. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 https://github.com/Verdant-OS/verdant-grow-diary/pull/3308 https://github.com/Verdant-OS/verdant-grow-diary/pull/3309/checks https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51976433021/job/160702748117 https://github.com/Verdant-OS/verdant-grow-diary/pull/3293 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51982164964/job/160720905728 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51982164964/job/160720905366
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3309/files. Browser replay stayed local.
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: Matthew authorized the card layout, stronger phone checks and handoff following the CI failure. No change to tool behavior, service access, dependencies, release, review state or workflows. No paid calls.
claimed_by: Codex, 2026-12-26 00:10 UTC
owner: Codex
last_updated: 2026-12-26 17:49 UTC, by Codex
```
