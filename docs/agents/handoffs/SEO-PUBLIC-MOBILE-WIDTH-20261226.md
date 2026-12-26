# SEO-PUBLIC-MOBILE-WIDTH-20261226

```text
TASK SEO-PUBLIC-MOBILE-WIDTH-20261226  priority: P2  status: OPEN

goal: Keep the public Sour Diesel profile and MCP reference readable on narrow screens. Preserve local scrolling inside tables, code examples and section navigation.
why: Among the 68 sitemap pages at 390 px, only two forced sideways scrolling. The Sour Diesel profile reached 626 px and the API reference reached 470 px, with and without scripts.
branch: codex/seo-public-mobile-width
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-public-mobile-width verdant-grow-diary && git switch --detach origin/codex/seo-public-mobile-width && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3309
head_sha: b2db0aa52396b307d0583c6f5885e3c4250d6a88 (2026-12-26 00:19 UTC, last verified remote head before this update). The PR and Resume here record the final commit. Confirm the current head before work.
state: Opened as a draft. GitHub shows the current review state. Check acceptance and release separately.
current_step: The new Playwright tests reproduced both overflows at 320 and 390 px before the fix (4 failed). All 4 passed on a local build in Edge using the mocked Chromium project, with empty browser storage and third-party requests blocked. Vitest passed 137 tests in 9 files with 14 legacy static checks skipped. All 26 operating loop checks passed separately. ESLint reported zero errors and five existing warnings. The test also passed a separate strict type check.
next_action: Compare the pushed files with the tested copies. Record the exact head on the PR and check CI.
post_merge_check: After an independently approved release, compare the document width with the viewport at 320 and 390 px, including the profile table and the API examples.
active_writer: Codex on this branch only.
decisions: Allow the profile sidebar to shrink inside its grid. Use the smaller section heading size and let the Run label flow onto a new line below 380 px. Let the issuer address wrap. Keep the table and code blocks independently scrollable. These are layout utilities only. Prettier also reflowed an existing profile sentence without changing the displayed text. No other PR shares any of the five paths.
tried_and_rejected: Page-wide overflow clipping would hide content. Wrapping everything at any character left a few letters of a tool name on a third line at 320 px. The narrow button now gives the identifier its own line when needed.
commands:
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
files_touched: src/pages/CultivarPage.tsx, src/pages/McpApiReference.tsx, src/components/mcp/McpToolExplorer.tsx, e2e/seo-public-mobile-width.spec.ts, docs/agents/handoffs/SEO-PUBLIC-MOBILE-WIDTH-20261226.md
files_remaining: None planned. Recheck if CI or review finds a defect.
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: No change to copy, schema, tool execution, authentication, customer data or indexing policy. Duplicate cultivar schema stays a separate follow-up. The local disabled-checkout view of pricing overflowed on both builds but the captured release did not. The intermittent first homepage response and comparison guide render error are covered separately in #3292 and #3308. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 https://github.com/Verdant-OS/verdant-grow-diary/pull/3308 https://github.com/Verdant-OS/verdant-grow-diary/pull/3309/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3309/files. Browser replay stayed local.
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: SEO draft only. No new automated job, live account access, release action or paid request.
claimed_by: Codex, 2026-12-26 00:10 UTC
owner: Codex
last_updated: 2026-12-26 00:19 UTC, by Codex
```
