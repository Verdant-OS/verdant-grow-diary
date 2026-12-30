# SEO-NAVIGATION-IMAGES-20261225

```text
TASK SEO-NAVIGATION-IMAGES-20261225  priority: P2  status: OPEN

goal: Preserve the destination page’s Open Graph and Twitter images when a visitor follows an internal link.
why: Direct loads of all 68 sitemap pages advertised the correct cards. In an offline replay of deployed files, 33 of 34 internal links replaced the incoming image with the square brand logo.
branch: codex/seo-preserve-navigation-images
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-preserve-navigation-images verdant-grow-diary && git switch --detach origin/codex/seo-preserve-navigation-images && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3307
head_sha: 62638392263f933c98423c0265e19d71f8642d50 (verified 2026-12-26 22:47 UTC before this documentation commit). The PR description and Resume here comment identify the resulting commit.
state: Ready for review. This follow-up changes only the handoff. The earlier review flagged an outdated status in this file. Both status fields now match GitHub.
current_step: The tested files are unchanged. The links below record the review history for 62638392263f933c98423c0265e19d71f8642d50. Prior comments and approvals apply only to that revision. The earlier review also noted that two routes reusing the same image node can still fall back to the logo. The /creator-beta and /breeder-beta pair has no known direct link between them. Track that case separately.
verification: Two new tests failed on the outgoing page cleanup. After the fix, 235 tests passed in 14 files and 14 existing cases were skipped. All 26 operating loop checks passed. In the compiled browser check, all 34 transitions preserved the expected social images and canonical URLs at both 390 and 1366 pixels. All 500 distinct non-self links between sitemap pages matched their destination’s direct social image tags on desktop. The existing comparison guide error appeared on initial load in its 12 outgoing checks. The image checks still passed.
next_action: Match the PR head to the latest Resume here comment. Check the new CI results, then obtain independent review on that same revision.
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
files_touched: src/hooks/usePageSeo.ts, src/test/page-seo-social-image-ownership.test.tsx, docs/agents/handoffs/SEO-NAVIGATION-IMAGES-20261225.md
files_remaining: None planned. Recheck if CI or review finds a defect.
blockers: Independent review at the final commit and required CI. Matthew decides on merge and release.
open_questions: None for the scoped change.
gotchas: Direct link previews and an in-page navigation are different checks. This work changes neither the renderer nor any PNG. The VPD text change remains separate. Local checks use Node 24, locked dependencies and offline fixtures. Use VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service for local builds and tests. Never run against customer services.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286 https://github.com/Verdant-OS/verdant-grow-diary/pull/3307/checks https://github.com/Verdant-OS/verdant-grow-diary/pull/3307#pullrequestreview-6515977432 https://github.com/Verdant-OS/verdant-grow-diary/pull/3307#pullrequestreview-6517496804 https://github.com/Verdant-OS/verdant-grow-diary/pull/3307#pullrequestreview-6517536457
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3307/files. Browser replay stayed local.
reviewer_seat: An eligible independent reviewer must confirm the resulting commit. Exclude the author and anyone who repaired this change.
reviewer_sha: NOT_MEASURED
session_state: Ready for review. Matthew authorized this documentation correction and the required notes. No changes to product code, tests, workflows, settings or release. No indexing request or spend.
claimed_by: Codex, 2026-12-26 22:44 UTC
owner: Codex
last_updated: 2026-12-26 22:47 UTC, by Codex
```
