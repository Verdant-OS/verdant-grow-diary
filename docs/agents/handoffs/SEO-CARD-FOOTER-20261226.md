# SEO-CARD-FOOTER-20261226

```text
TASK SEO-CARD-FOOTER-20261226  priority: P2  status: OPEN

goal: Keep the full two-line description area clear of the footer when the title takes three lines at 72 px.
why: All 68 live image URLs returned 200 after #3286. On 37 cards the final description baseline sits at y=572 and the footer at y=580. With the bundled Inter fonts the two lines overlap. The 60 px example covered in #759 already clears the footer.
branch: codex/seo-og-card-footer
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-og-card-footer verdant-grow-diary && git switch --detach origin/codex/seo-og-card-footer && git rev-parse HEAD
pr: NOT_MEASURED (open the draft from codex/seo-og-card-footer)
head_sha: 76c9e503c938662e09cba4e35f5658805f109183 (2026-12-26 15:52 UTC, verified deploy base before opening the draft.)
state: Opening draft for one approved scope. No code or sitemap edits yet.
current_step: Scope and release baseline verified. The local checks below are planned.
next_action: Reproduce the 72 px three-line case in a regression test and inspect the rendered description and both footer labels.
post_merge_check: After a separately approved release, compare the live PNGs against the tested files, inspect hardware integrations at full size and verify all 68 image URLs and footer clearances. Reopen with Codex if the check fails.
active_writer: Codex on this branch only.
decisions: Keep the copy, wrapping, typography, 1200 × 630 canvas, filenames, badge, footer and delivery pipeline unchanged. Adjust only the spacing that would let text reach the footer. Update a reference image only if its rendered bytes change.
tried_and_rejected: Dropping a description line removes copy. Moving every card alters previews which already have room.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/og-image-card.test.ts src/test/og-card-pixel-regression.test.ts src/test/cloudflare-og-cards.test.ts src/test/assert-manifest-og-card-filenames.test.ts src/test/how-ai-doctor-works-og-card.test.ts src/test/verdant-seo-og-images.test.tsx src/test/validate-og-image-urls.test.ts src/test/postbuild-seo-artifact-generation.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/lib/build/ogImageCard.ts src/test/og-image-card.test.ts
  node node_modules/eslint/bin/eslint.js src/lib/build/ogImageCard.ts src/test/og-image-card.test.ts
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: After a separately approved release, compare the live PNGs against the tested files, inspect hardware integrations at full size and verify all 68 image URLs and footer clearances.
files_touched: docs/agents/handoffs/SEO-CARD-FOOTER-20261226.md
files_remaining: src/lib/build/ogImageCard.ts, src/test/og-image-card.test.ts
blockers: Required CI and independent review. Matthew decides whether to merge or release.
open_questions: None for the approved scope.
gotchas: Use Node 24 with locked dependencies, VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service. No customer service access. The stored PNGs must only change when corrected rendering changes the fixture.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/759 https://github.com/Verdant-OS/verdant-grow-diary/pull/3286
artifacts: NOT_MEASURED until implementation.
reviewer_seat: Unassigned. Exclude the author and all repairers from independent acceptance.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No release, merge, indexing request or spend.
claimed_by: 
owner: Codex
last_updated: 2026-12-26 15:52 UTC, by Codex
```
