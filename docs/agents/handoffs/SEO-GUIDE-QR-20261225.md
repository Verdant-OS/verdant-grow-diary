# SEO-GUIDE-QR-20261225

```text
TASK SEO-GUIDE-QR-20261225  priority: P2  status: OPEN

goal: Preserve the first render of /guides/oreoz-vs-gelonade-comparison, including the public comparison QR code and its visible address.
why: Only one of the 68 sitemap pages raised React error 418 on both mobile and desktop in an offline replay of the release. The server rendered a path for the QR code. The browser’s first render used the full URL.
branch: codex/seo-guide-qr-hydration
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-guide-qr-hydration verdant-grow-diary && git switch --detach origin/codex/seo-guide-qr-hydration && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3308
head_sha: b4e315c0d90b4010b2856241fc2d389568c39d58 (2026-12-25 23:36 UTC, last verified remote head before this update). The PR and Resume here record the final commit. Confirm the current head before work.
state: Opened as a draft. GitHub shows the current review state. Check acceptance and release separately.
current_step: The new server render test failed before the change. The fix passed 256 tests in eight files. Fourteen existing cases were skipped. All 26 operating loop checks passed. At 390 and 1366 pixels, the local production build preserved both the original heading and QR SVG with no React error. Before and after JavaScript, the address and SVG path data matched the previously hydrated public guide.
next_action: Compare the pushed files with the tested copies. Record the exact head on the PR and check CI.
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
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: SEO draft only. No new automated job, live account access, release action or paid request.
claimed_by: Codex, 2026-12-25 23:34 UTC
owner: Codex
last_updated: 2026-12-25 23:36 UTC, by Codex
```
