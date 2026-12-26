# SEO-PUBLIC-MOBILE-WIDTH-20261226

```text
TASK SEO-PUBLIC-MOBILE-WIDTH-20261226  priority: P2  status: OPEN

goal: Keep the public Sour Diesel profile and MCP reference readable on narrow screens. Preserve local scrolling inside tables, code examples and section navigation.
why: Among the 68 sitemap pages at 390 px, only two forced sideways scrolling. The Sour Diesel profile reached 626 px and the API reference reached 470 px, with and without scripts.
branch: codex/seo-public-mobile-width
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-public-mobile-width verdant-grow-diary && git switch --detach origin/codex/seo-public-mobile-width && git rev-parse HEAD
pr: NOT_MEASURED until the draft is created. See https://github.com/Verdant-OS/verdant-grow-diary/pulls?q=head%3Acodex%2Fseo-public-mobile-width
head_sha: 76c9e503c938662e09cba4e35f5658805f109183 (2026-12-26 00:10 UTC, verified deployment base before the first branch commit). The PR and Resume here record the final commit. Confirm the current head before work.
state: Initial handoff for a separate SEO draft.
current_step: No implementation on this branch yet. Reproduce in an isolated build before pushing the patch.
next_action: Open the draft and check the writer claim. Run the failing case first, then verify the scoped fix in an offline build.
post_merge_check: After an independently approved release, compare the document width with the viewport at 320 and 390 px, including the profile table and the API examples.
active_writer: Codex on this branch only.
decisions: Allow the profile sidebar to shrink inside its grid. Wrap long API section titles, the issuer address and the text of the Run buttons. The checks use signed-out public pages only. They do not click Run, connect an account or exercise an API.
tried_and_rejected: Clipping horizontal overflow on the page hides content. Shrinking type or changing the labels would reduce readability.
commands:
  # Set E2E_BASE_URL to the locally served build using the inert service settings below.
  node node_modules/@playwright/test/cli.js test e2e/seo-public-mobile-width.spec.ts --project=chromium-mocked
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/cultivar-page-seo.test.tsx src/test/cultivar-page-v1.test.tsx src/test/cultivar-sour-diesel-verified-index.test.tsx src/test/clipboard-copy-feedback.test.tsx src/test/mcp-tool-explorer-required-id-gate.test.tsx src/test/agent-integrations-status-features.test.tsx src/test/static-public-seo-documents.test.ts src/test/seo-metadata.test.ts src/test/verdant-seo-og-images.test.tsx
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/pages/CultivarPage.tsx src/pages/McpApiReference.tsx src/components/mcp/McpToolExplorer.tsx e2e/seo-public-mobile-width.spec.ts
  node node_modules/eslint/bin/eslint.js src/pages/CultivarPage.tsx src/pages/McpApiReference.tsx src/components/mcp/McpToolExplorer.tsx e2e/seo-public-mobile-width.spec.ts
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Use a local production build with third-party traffic blocked. Compare 320, 360, 390 and 430 px and recheck desktop. Table and preformatted examples may scroll inside their own containers.
files_touched: docs/agents/handoffs/SEO-PUBLIC-MOBILE-WIDTH-20261226.md
files_remaining: src/pages/CultivarPage.tsx, src/pages/McpApiReference.tsx, src/components/mcp/McpToolExplorer.tsx, e2e/seo-public-mobile-width.spec.ts
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: No change to content, structured data, source links, metadata, tool calls, authentication, consent or indexing rules. The duplicate cultivar markup remains a separate documented follow-up. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/blob/76c9e503c938662e09cba4e35f5658805f109183/src/pages/CultivarPage.tsx https://github.com/Verdant-OS/verdant-grow-diary/actions
artifacts: docs/agents/handoffs/SEO-PUBLIC-MOBILE-WIDTH-20261226.md. Browser replay stayed local.
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: SEO draft only. No new automated job, live account access, release action or paid request.
claimed_by: Codex, 2026-12-26 00:10 UTC
owner: Codex
last_updated: 2026-12-26 00:10 UTC, by Codex
```
