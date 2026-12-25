# SEO-NAVIGATION-IMAGES-20261225

```text
TASK SEO-NAVIGATION-IMAGES-20261225  priority: P2  status: OPEN

goal: Preserve the destination page’s Open Graph and Twitter images when a visitor follows an internal link.
why: Direct loads of all 68 sitemap pages advertised the correct cards. In an offline replay of deployed files, 33 of 34 internal links replaced the incoming image with the square brand logo.
branch: codex/seo-preserve-navigation-images
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-preserve-navigation-images verdant-grow-diary && git switch --detach origin/codex/seo-preserve-navigation-images && git rev-parse HEAD
pr: NOT_MEASURED until the draft is created. See https://github.com/Verdant-OS/verdant-grow-diary/pulls?q=head%3Acodex%2Fseo-preserve-navigation-images
head_sha: 76c9e503c938662e09cba4e35f5658805f109183 (2026-12-25 23:28 UTC, verified deployment base before the first branch commit). The PR and Resume here record the final commit. Confirm the current head before work.
state: Initial handoff for a separate SEO draft.
current_step: No implementation on this branch yet. Reproduce in an isolated build before pushing the patch.
next_action: Open the draft and check the writer claim. Run the failing case first, then verify the scoped fix in an offline build.
post_merge_check: Open /, follow the link to /guides, then follow a guide link. Compare both social image tags at each destination with a fresh load of that destination. Reopen with Codex if they fall back to the logo or the previous page.
active_writer: Codex on this branch only.
decisions: Limit cleanup to the original image nodes while they still contain the outgoing page’s image. Keep explicit overrides, the fallback when no image exists, and the existing title, robots and canonical behavior. The shipped asset change in #3286 fixed the missing files. The August image tests cover initial load and effect reruns. These cases cover a different page taking ownership of the head.
tried_and_rejected: An image download alone cannot detect changes after navigation. The old tests covered updates on the same page. Both new transition cases failed against the previous cleanup.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/public-vpd-calculator-page.test.tsx src/test/public-vpd-calculator-surface.test.ts src/test/public-vpd-calculator-rules.test.ts src/test/use-page-seo-canonical-path.test.tsx src/test/static-public-seo-documents.test.ts src/test/page-seo-head-ownership.test.tsx src/test/page-seo-social-image-ownership.test.tsx src/test/seo-metadata.test.ts src/test/static-route-head-fidelity.test.ts src/test/verdant-seo-og-images.test.tsx src/test/verdant-seo-guides.test.ts src/test/breeder-beta-cross-canonical.test.ts src/test/cultivar-page-seo.test.tsx src/test/og-image-card.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/hooks/usePageSeo.ts src/test/page-seo-social-image-ownership.test.tsx
  node node_modules/eslint/bin/eslint.js src/hooks/usePageSeo.ts src/test/page-seo-social-image-ownership.test.tsx
  bun run typecheck:tsgo
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Follow / to /guides and /vpd-chart to /tools/vpd-calculator without reloading. Compare og:image and twitter:image at each destination with a direct load. Also test leaving a page when the next route supplies no image.
files_touched: docs/agents/handoffs/SEO-NAVIGATION-IMAGES-20261225.md
files_remaining: src/hooks/usePageSeo.ts, src/test/page-seo-social-image-ownership.test.tsx
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: Direct link previews and an in-page navigation are different checks. This work changes neither the renderer nor any PNG. The VPD text change remains separate. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286 https://github.com/Verdant-OS/verdant-grow-diary/actions
artifacts: docs/agents/handoffs/SEO-NAVIGATION-IMAGES-20261225.md. Browser replay stayed local.
reviewer_seat: Unassigned. Needs an eligible independent reviewer for this scope. Exclude this author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: SEO draft only. No new automated job, live account access, release action or paid request.
claimed_by: Codex, 2026-12-25 23:28 UTC
owner: Codex
last_updated: 2026-12-25 23:28 UTC, by Codex
```
