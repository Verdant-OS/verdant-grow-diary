# SEO-CARD-FOOTER-20261226

```text
TASK SEO-CARD-FOOTER-20261226  priority: P2  status: OPEN

goal: Keep the full two-line description area clear of the footer when the title takes three lines at 72 px.
why: All 68 live image URLs returned 200 after #3286. On 37 cards the final description baseline sits at y=572 and the footer at y=580. With the bundled Inter fonts the two lines overlap. The 60 px example covered in #759 already clears the footer.
branch: codex/seo-og-card-footer
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-og-card-footer verdant-grow-diary && git switch --detach origin/codex/seo-og-card-footer && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3311
head_sha: 9aed02de7de59e4864496cacd864755e5ce9709c (2026-12-26 15:53 UTC, verified remote head before implementation. See Resume here on the PR for the subsequent SHA.)
state: Changes tested locally. Opened as a draft. Verify the current head, reviews and CI on GitHub.
current_step: Both new tests failed on the old renderer and all 33 renderer and pixel tests passed after the change. Those tests are included in the 216 passing targeted tests across eight files. All 26 operating loop checks also passed. The build validated 92 documents and staged 80 unique PNGs. The old renderer reproduced all 68 live files byte for byte. The new one fixed all 37 footer collisions without changing the other 31 sitemap cards. The same spacing correction applies to the customer comparison guide, GG4 and Lemon Cherry Gelato, all outside the sitemap. All 80 cards have at least 25 px between description and footer and more than 22 px between title and description. The three baseline fixtures rendered identically and stay unchanged.
next_action: Compare the pushed files with the tested copies, record the full SHA and check CI.
post_merge_check: After a separately approved release, compare the live PNGs against the tested files, inspect hardware integrations at full size and verify all 68 image URLs and footer clearances. Reopen with Codex if the check fails.
active_writer: Codex on this branch only.
decisions: The renderer moves the description up only when it would leave less than 48 px between its final baseline and the fixed footer. In this build only the three-line 72 px titles with two description lines need that adjustment. The description moves up 40 px on 37 sitemap images and three other generated cards. The title, line breaks and text stay the same. No fixture update was necessary.
tried_and_rejected: Dropping a description line removes copy. Moving every card alters previews which already have room.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/og-image-card.test.ts src/test/og-card-pixel-regression.test.ts src/test/cloudflare-og-cards.test.ts src/test/assert-manifest-og-card-filenames.test.ts src/test/how-ai-doctor-works-og-card.test.ts src/test/verdant-seo-og-images.test.tsx src/test/validate-og-image-urls.test.ts src/test/postbuild-seo-artifact-generation.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/lib/build/ogImageCard.ts src/test/og-image-card.test.ts
  node node_modules/eslint/bin/eslint.js src/lib/build/ogImageCard.ts src/test/og-image-card.test.ts
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/run-postbuild-seo.mjs dist
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Compared the hardware integrations images side by side at 1200 × 630. The description no longer crosses the domain or tagline. Also compared the title, description and footer as separate Inter layers from both builds. Lettering and wraps matched. No pixel collisions across the 80 generated cards.
files_touched: src/lib/build/ogImageCard.ts, src/test/og-image-card.test.ts, docs/agents/handoffs/SEO-CARD-FOOTER-20261226.md
files_remaining: None planned. Recheck any new findings at the current head.
blockers: Required CI and independent review. Matthew decides whether to merge or release.
open_questions: None for the approved scope.
gotchas: Use Node 24 with locked dependencies, VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service. No customer service access. The stored PNGs must only change when corrected rendering changes the fixture.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/759 https://github.com/Verdant-OS/verdant-grow-diary/pull/3286 https://github.com/Verdant-OS/verdant-grow-diary/pull/3311/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3311/files. Local build outputs stay outside the branch.
reviewer_seat: Unassigned. Exclude the author and all repairers from independent acceptance.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No release, merge, indexing request or spend.
claimed_by: Codex, 2026-12-26 15:53 UTC
owner: Codex
last_updated: 2026-12-26 16:00 UTC, by Codex
```
