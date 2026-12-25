# SEO-CLOUDFLARE-OG-2982

```text
TASK SEO-CLOUDFLARE-OG-2982  priority: P2  status: OPEN
goal: Ship each generated Open Graph and Twitter PNG in the static directory Wrangler uploads. Fail the build if the deployed copy differs or is missing.
why: Every distinct share image linked by the 68 sitemap pages returned HTTP 404 on 2026-12-25. The clean production build passed all its existing image checks with 80 cards in dist/client/og but zero in .output/public/og.
branch: codex/seo-2982-cloudflare-og-cards
base: verdant-grow-diary
checkout: git fetch origin codex/seo-2982-cloudflare-og-cards verdant-grow-diary && git switch codex/seo-2982-cloudflare-og-cards && git merge --ff-only origin/codex/seo-2982-cloudflare-og-cards && git merge origin/verdant-grow-diary
pr: NOT_MEASURED until the first checkpoint is pushed
head_sha: 1574825666f05f436c4bf0935c8f1ed68ed3ab4b (deploy base and live /version.json, observed 2026-12-25 06:58 UTC)
state: Initial ownership checkpoint, before implementation.
current_step: Reproduced from a clean base with bun install --frozen-lockfile and bun run build. .wrangler/deploy/config.json points to .output/server/wrangler.json, whose assets.directory resolves to .output/public.
next_action: Add a failing regression fixture for the real two-output layout, then wire the fix into the existing postbuild checks.
post_merge_check: After an owner-approved release and matching /version.json, verify all current sitemap og:image and twitter:image URLs return HTTP 200 image/png at 1200 by 630. Reopen on any failure.
active_writer: Codex, scoped SEO repair for #2982 part 1
decisions: Preserve the existing dist validators, card design, and SSR routing. Copy only validated, manifest-required PNGs. Never publish HTML snapshots or configuration files.
tried_and_rejected: The dist-only checks pass without any deployed PNGs. No use of historical Vercel settings.
commands: bun install --frozen-lockfile (only when node_modules is absent), bun run build, node -p "require('./.output/server/wrangler.json').assets.directory", curl -sSI https://verdantgrowdiary.com/og/home.png
files_touched: docs/agents/handoffs/SEO-CLOUDFLARE-OG-2982.md
files_remaining: scripts/run-postbuild-seo.mjs, narrow upload and verification helper, targeted test file
blockers: Independent review, required checks, owner approval for merge, and separate owner release.
open_questions: None for the local regression.
gotchas: Do not mix in the Vercel telemetry or Worker logging tasks. Keep the other SEO pull requests separate.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2982
artifacts: Local baseline and signed-out HTTP checks only. No analytics, credentials or personal data in the branch.
reviewer_seat: Independent review pending. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No automation changes, publishing, merging, secrets, database changes or live account writes.
claimed_by: Codex, 2026-12-25 06:58 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 06:58 UTC
```
