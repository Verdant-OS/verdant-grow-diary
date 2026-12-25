# SEO-CLOUDFLARE-OG-2982

```text
TASK SEO-CLOUDFLARE-OG-2982  priority: P2  status: OPEN
goal: Ship each generated Open Graph and Twitter PNG in the static directory Wrangler uploads. Fail the build if the deployed copy differs or is missing.
why: Every distinct share image linked by the 68 sitemap pages returned HTTP 404 on 2026-12-25. The clean production build passed all its existing image checks with 80 cards in dist/client/og but zero in .output/public/og.
branch: codex/seo-2982-cloudflare-og-cards
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-2982-cloudflare-og-cards verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-2982-cloudflare-og-cards && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286
head_sha: ecfb3c377619fee8f5ef8493f9b46b18b32fd93c (remote implementation observed 2026-12-25 08:46 UTC, see PR for subsequent documentation-only head)
state: Draft, implementation pushed. Independent review pending.
current_step: bun run build verified 80 cards across 92 documents. 157 targeted tests passed. bun run typecheck:tsgo passed. Changed-file ESLint reported 0 errors and 9 existing style warnings.
next_action: Check the current PR head and required runs, then have an independent reviewer inspect the asset target guard, three CLI guards and regression cases.
post_merge_check: After a separately approved release, match /version.json to the release and verify both image tags on every sitemap page resolve to HTTP 200 image/png at 1200 by 630 pixels. Reopen on any failure.
active_writer: Codex, scoped SEO repair for #2982 part 1
decisions: Read the generated deploy pointer and match Wrangler's asset path to Nitro. Copy only manifest-required PNGs after the current validators. Compare exact filenames and bytes. Match the existing Twitter validator's use of fileURLToPath for the other three entry points.
tried_and_rejected: A dist-only check passed with all 68 public share images missing. Copying all of dist could shadow live SSR routes.
commands: node node_modules/vitest/vitest.mjs run src/test/cloudflare-og-cards.test.ts src/test/postbuild-seo-artifact-generation.test.ts src/test/assert-twitter-card-images.test.ts src/test/assert-manifest-og-card-filenames.test.ts src/test/og-card-pixel-regression.test.ts src/test/v0-operating-loop-contract.test.ts src/test/seo-postbuild-ssr-snapshot-wiring.test.ts --reporter=dot --testTimeout=300000 --hookTimeout=300000 && bun run typecheck:tsgo && bun run build
files_touched: docs/agents/handoffs/SEO-CLOUDFLARE-OG-2982.md, scripts/lib/cloudflareOgCards.mjs, scripts/generate-seo-artifacts.ts, scripts/run-postbuild-seo.mjs, src/test/cloudflare-og-cards.test.ts, scripts/assert-og-card-dimensions.mjs, scripts/assert-ssr-head-snapshots-present.mjs, scripts/assert-manifest-og-card-filenames.mjs
files_remaining: None planned. Verify any new review findings before changes.
blockers: Keep as draft. Dependency owners must clear the shared failure. An eligible reviewer and the founder must separately approve the exact head before integration. Release requires another decision.
open_questions: None for the local regression.
gotchas: Never stage the entire dist tree. Keep SSR snapshots, HTML and configuration out of the static path. A future Nitro output-layout change must update the path checks and fixtures together.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286 | https://github.com/Verdant-OS/verdant-grow-diary/issues/2982 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3286#discussion_r5053383373 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51749222433/job/159977990522
artifacts: The clean implementation build matched all 68 public image paths to distinct 1200 by 630 PNGs. Only the public URL set and local build were compared. No private analytics or credentials. The checkout now verifies local HEAD per the review. The live c981bbcb4156ca15e73e664894a001db76910333 recheck still showed 68 broken cards.
reviewer_seat: Independent review pending. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No automation changes, publishing, merging, secrets, database changes or live account writes.
claimed_by: Codex, 2026-12-25 07:06 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 08:46 UTC
```

## Resume note

```text
task: SEO-CLOUDFLARE-OG-2982 | Put generated social cards in the static assets served by Cloudflare.
branch: codex/seo-2982-cloudflare-og-cards
head: ecfb3c377619fee8f5ef8493f9b46b18b32fd93c (remote, 2026-12-25 08:46 UTC)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3286
done: The postbuild stage verifies exact names and bytes in the active Wrangler target. The three affected CLI checks run in paths containing spaces.
verified: bun run build verified 80 cards across 92 documents. 157 targeted tests passed. bun run typecheck:tsgo passed. Changed-file ESLint reported 0 errors and 9 existing style warnings.
not_done: Independent review, required CI, merge, release and live verification. The shared dependency scan failed. No changes to package versions or audit policy.
next: Check the current PR head and required runs, then have an independent reviewer inspect the asset target guard, three CLI guards and regression cases.
holds: Keep as draft. Dependency owners must clear the shared failure. An eligible reviewer and the founder must separately approve the exact head before integration. Release requires another decision.
```
