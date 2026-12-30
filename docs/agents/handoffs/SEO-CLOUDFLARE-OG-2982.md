# SEO-CLOUDFLARE-OG-2982

```text
TASK SEO-CLOUDFLARE-OG-2982  priority: P2  status: OPEN
goal: Ship each generated Open Graph and Twitter PNG in the static directory Wrangler uploads. Fail the build if the deployed copy differs or is missing.
why: Every distinct share image linked by the 68 sitemap pages returned HTTP 404 on 2026-12-25. The clean production build passed all its existing image checks with 80 cards in dist/client/og but zero in .output/public/og.
branch: codex/seo-2982-cloudflare-og-cards
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-2982-cloudflare-og-cards verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-2982-cloudflare-og-cards && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286
head_sha: 25243fc31a3d25af16e664d1ab3890bd65b94dbe (observed 2026-12-25 12:30 UTC, before this test and handoff update. Verify the resulting head using the PR and resume note.)
state: Open for review. The current update changes only the test and this handoff.
current_step: 159 tests passed in eight suites. Changed-test ESLint and Prettier, bun run typecheck:tsgo and clean bun run build passed. All 80 Worker cards matched the source bytes at 1200 by 630, across 92 documents. Six existing structured-data warnings remain.
next_action: Check the PR head and its current runs, then obtain independent review of staging, the CLI guards and both runner paths at that exact commit.
post_merge_check: After a separately approved release, match /version.json to the release and verify both image tags on every sitemap page resolve to HTTP 200 image/png at 1200 by 630 pixels. Reopen on any failure.
active_writer: Codex, scoped SEO repair for #2982 part 1
decisions: Read the generated deploy pointer and match Wrangler's asset path to Nitro. Copy only manifest-required PNGs after the current validators. Compare exact filenames and bytes. Match the existing Twitter validator's use of fileURLToPath for the other three entry points. Replaced the source-order check with two executions of the real postbuild runner. The fixture isolates earlier subprocesses but runs the actual last image-budget validator, staging and filesystem operations. Valid images must reach Wrangler. An oversized image must exit with a budget error and leave the upload untouched.
tried_and_rejected: A dist-only check missed the 68 public 404s. Copying HTML could shadow SSR. The source-order test passed with staging disabled. The new tests failed separately with staging disabled and with staging moved before validation, and passed with the intact runner.
commands: node node_modules/vitest/vitest.mjs run src/test/cloudflare-og-cards.test.ts src/test/postbuild-seo-artifact-generation.test.ts src/test/assert-twitter-card-images.test.ts src/test/assert-manifest-og-card-filenames.test.ts src/test/og-card-pixel-regression.test.ts src/test/v0-operating-loop-contract.test.ts src/test/seo-postbuild-ssr-snapshot-wiring.test.ts src/test/public-image-budget.test.ts --no-color --reporter=dot --testTimeout=300000 --hookTimeout=300000 && node node_modules/eslint/bin/eslint.js src/test/cloudflare-og-cards.test.ts && node node_modules/prettier/bin/prettier.cjs --check src/test/cloudflare-og-cards.test.ts && bun run typecheck:tsgo && bun run build
files_touched: docs/agents/handoffs/SEO-CLOUDFLARE-OG-2982.md, scripts/lib/cloudflareOgCards.mjs, scripts/generate-seo-artifacts.ts, scripts/run-postbuild-seo.mjs, src/test/cloudflare-og-cards.test.ts, scripts/assert-og-card-dimensions.mjs, scripts/assert-ssr-head-snapshots-present.mjs, scripts/assert-manifest-og-card-filenames.mjs
files_remaining: None planned. Verify any new review findings before changes.
blockers: Required CI, independent acceptance and founder approval on the current head remain open. Dependency remediation is separate. Keep auto-merge off. Release requires its own decision.
open_questions: None for the local regression.
gotchas: Never stage the entire dist tree. Keep SSR snapshots, HTML and configuration out of the static path. A future Nitro output-layout change must update the path checks and fixtures together.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286 | https://github.com/Verdant-OS/verdant-grow-diary/issues/2982 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3286#discussion_r5053383373 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3286#discussion_r5054741274 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3286#discussion_r5054768257 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51780147392/job/160077467489 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3286/checks
artifacts: The clean implementation build matched all 68 public image paths to distinct 1200 by 630 PNGs. Only the public URL set and local build were compared. No private analytics or credentials. The checkout now verifies local HEAD per the review. The live c981bbcb4156ca15e73e664894a001db76910333 recheck still showed 68 broken cards.
reviewer_seat: Codex is an author. Both automated test findings on the previous head are addressed here. Independent verification is outstanding.
reviewer_sha: NOT_MEASURED
session_state: Review state retained. Test and handoff only in this update. No merge, approval, deployment or workflow change.
claimed_by: Codex, 2026-12-25 07:06 UTC
owner: Codex for this existing branch
last_updated: 2026-12-25 12:31 UTC, Codex
```

## Resume note

```text
task: SEO-CLOUDFLARE-OG-2982 | Put generated social cards in the static assets served by Cloudflare.
branch: codex/seo-2982-cloudflare-og-cards
head: 25243fc31a3d25af16e664d1ab3890bd65b94dbe (remote before this review update, 2026-12-25 12:30 UTC)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286
done: Replaced the source-order check with two executions of the real postbuild runner. The fixture isolates earlier subprocesses but runs the actual last image-budget validator, staging and filesystem operations. Valid images must reach Wrangler. An oversized image must exit with a budget error and leave the upload untouched.
verified: 159 tests passed in eight suites. Changed-test ESLint and Prettier, bun run typecheck:tsgo and clean bun run build passed. All 80 Worker cards matched the source bytes at 1200 by 630, across 92 documents. Six existing structured-data warnings remain.
not_done: Independent acceptance, required CI, merge, release and verification on the live site. The dependency audit failed on the prior head.
next: Check the PR head and its current runs, then obtain independent review of staging, the CLI guards and both runner paths at that exact commit.
holds: Required CI, independent acceptance and founder approval on the current head remain open. Dependency remediation is separate. Keep auto-merge off. Release requires its own decision.
```
