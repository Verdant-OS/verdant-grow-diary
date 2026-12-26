# SEO-GUIDE-QR-20261225

```text
TASK SEO-GUIDE-QR-20261225  priority: P2  status: OPEN

goal: Preserve the first render of /guides/oreoz-vs-gelonade-comparison, including the public comparison QR code and its visible address.
why: Only one of the 68 sitemap pages raised React error 418 on both mobile and desktop in an offline replay of the release. The server rendered a path for the QR code. The browser’s first render used the full URL.
branch: codex/seo-guide-qr-hydration
base: verdant-grow-diary @ 25f0a14b2c0c70488be4a18c818931295c3e6d7b (base incorporated by the existing merge on this branch)
checkout: git fetch origin codex/seo-guide-qr-hydration verdant-grow-diary && git switch --detach origin/codex/seo-guide-qr-hydration && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3308
head_sha: 3a691a2e6a804f9ad14b8cb542cde55ac91c11db (verified 2026-12-26 22:47 UTC before this documentation commit). The PR description and Resume here comment identify the resulting commit.
state: Ready for review. This follow-up changes only the handoff. Both status fields now match GitHub.
current_step: The tested files are unchanged. No review at 3a691a2e6a804f9ad14b8cb542cde55ac91c11db was recorded at the time of this check. The earlier server render fix at 9bef30020ab6898425c81108c14722116828b5c7 is the first parent of 3a691a2e6a804f9ad14b8cb542cde55ac91c11db. The other parent is 25f0a14b2c0c70488be4a18c818931295c3e6d7b. The component and its test still match the tested copies.
verification: The new server render test failed before the change. The fix passed 256 tests in eight files. Fourteen existing cases were skipped. All 26 operating loop checks passed. At 390 and 1366 pixels, the local production build preserved both the original heading and QR SVG with no React error. Before and after JavaScript, the address and SVG path data matched the previously hydrated public guide.
next_action: Match the PR head to the latest Resume here comment. Check the new CI results, then obtain independent review on that same revision.
post_merge_check: Open the public guide from a cold tab. Verify the visible customer address and the QR code agree before and after scripts load, and that React reports no hydration error. Reopen with Codex if one returns.
active_writer: Codex on this branch only.
decisions: Use the public site origin for the server response and the matching first browser render. Keep the current browser origin after hydration and preserve explicit origin overrides. The customer path stays fixed and ID-free. The public guide is the only page mounting this component. The unmodified link still points to /customer/guide/oreoz-vs-gelonade-comparison.
tried_and_rejected: The existing test supplied the production origin. That bypassed the default path used by the guide. Suppressing the error would leave two different QR values.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/customer-oreoz-gelonade-guide.test.tsx src/test/customer-mode-guide-static-safety.test.ts src/test/verdant-seo-guides.test.ts src/test/seo-metadata.test.ts src/test/static-public-seo-documents.test.ts src/test/verdant-seo-og-images.test.tsx src/test/oreoz-gelonade-diary-rules.test.ts src/test/oreoz-gelonade-diary-pages.test.tsx
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/components/customer/CustomerComparisonGuideQrOption.tsx src/test/customer-oreoz-gelonade-guide.test.tsx
  node node_modules/eslint/bin/eslint.js src/components/customer/CustomerComparisonGuideQrOption.tsx src/test/customer-oreoz-gelonade-guide.test.tsx
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Load /guides/oreoz-vs-gelonade-comparison with scripts off and on at 390 and 1366 pixels. Compare the QR SVG, visible URL and headings. Check the console for React error 418.
files_touched: src/components/customer/CustomerComparisonGuideQrOption.tsx, src/test/customer-oreoz-gelonade-guide.test.tsx, docs/agents/handoffs/SEO-GUIDE-QR-20261225.md
files_remaining: None planned. Recheck if CI or review finds a defect.
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: Keep the customer page and its noindex policy unchanged. The check runs on the public guide. No customer record, external QR service, device, or private route is needed. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/blob/76c9e503c938662e09cba4e35f5658805f109183/src/components/customer/CustomerComparisonGuideQrOption.tsx https://github.com/Verdant-OS/verdant-grow-diary/pull/3308/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3308/files. Browser replay stayed local.
reviewer_seat: An eligible independent reviewer must confirm the resulting commit. Exclude the author and anyone who repaired this change.
reviewer_sha: NOT_MEASURED
session_state: Ready for review. Matthew authorized this documentation correction and the required notes. No changes to product code, tests, workflows, settings or release. No indexing request or spend.
claimed_by: Codex, 2026-12-26 22:44 UTC
owner: Codex
last_updated: 2026-12-26 22:47 UTC, by Codex
```
