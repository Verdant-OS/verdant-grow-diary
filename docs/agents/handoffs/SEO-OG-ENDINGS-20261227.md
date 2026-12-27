# SEO-OG-ENDINGS-20261227

```text
TASK SEO-OG-ENDINGS-20261227  priority: P2  status: OPEN

goal: Keep the last letter of a complete word when the card description fills its last line.
why: Five share images shorten a word before adding an ellipsis. The VPD card reads “you…” instead of “your…”. The full words fit with the existing font and spacing.
branch: codex/seo-og-endings-20261227
base: verdant-grow-diary @ 2cf6855d411c48ee160d580a6c380b430ec151c8
checkout: git fetch origin codex/seo-og-endings-20261227 verdant-grow-diary && git switch --detach origin/codex/seo-og-endings-20261227 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3321
head_sha: a854db43dd5044aaf4de889699f5fc1af6d004fb (verified 2026-12-27 21:46 UTC before this commit). See the PR description and Resume here comment for the resulting commit.
state: Implemented and checked locally. Confirm the status and latest commit on the linked PR before resuming.
current_step: Allow a description to put its ellipsis just after a full line. The text already fits the estimated character budget. Only descriptions use this option, so title wrapping is unchanged. The five corrected endings are “pollen…”, “dry…”, “your…”, “with…” and “sources…”.
verification: Five new tests failed on the original renderer and passed with the fix. All 247 tests across nine files passed, as did formatting, lint, TypeScript, build and SEO validation. The build checked 184 image references in 92 documents. Six existing article metadata warnings remain. A local comparison using the pinned Inter fonts confirmed that only the five expected SVG endings changed. Both the client build and the staged public directory contained the same 80 PNGs at 1200 × 630. The other 75 matched the base byte for byte. Each changed description retained at least 25 px above the footer and ended before x=1040. All 80 had zero overlap between the title, badge, description and footer. No reference image changed.
next_action: Read the checks on the latest commit. An independent reviewer must assess the whole change before acceptance.
post_merge_check: After a separately approved release, compare all 68 public PNGs against the tested render, checking each of the five corrected words and its footer clearance. Reopen with Codex on failure.
active_writer: Codex
decisions: The owner approved a separate draft for the overlap with #3311. Limit the change to the description ending and regression tests. Compare all 80 PNGs. Only the five affected images may change. Keep titles, page copy, URLs and footer layout intact.
tried_and_rejected: Dropping a character changes the word. A global wrap change could affect titles. Increasing the line budget would change line breaks on other cards.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/test/og-image-card.test.ts src/test/og-card-pixel-regression.test.ts src/test/cloudflare-og-cards.test.ts src/test/assert-manifest-og-card-filenames.test.ts src/test/how-ai-doctor-works-og-card.test.ts src/test/verdant-seo-og-images.test.tsx src/test/validate-og-image-urls.test.ts src/test/postbuild-seo-artifact-generation.test.ts src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check src/lib/build/ogImageCard.ts src/test/og-image-card.test.ts
  node node_modules/eslint/bin/eslint.js src/lib/build/ogImageCard.ts src/test/og-image-card.test.ts
  node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
  node node_modules/vite/bin/vite.js build
  node scripts/run-postbuild-seo.mjs dist
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
files_touched: docs/agents/handoffs/SEO-OG-ENDINGS-20261227.md, src/lib/build/ogImageCard.ts, src/test/og-image-card.test.ts
files_remaining: None planned.
blockers: No implementation blocker. CI and independent review are separate. The owner controls release.
open_questions: None for the approved scope.
gotchas: Build the base and this branch separately with Node 24, frozen dependencies and disposable local settings. Compare dist/client/og and .output/public/og by filename and bytes. Expected differences against the base are guides--isolate-male-cannabis-plant.png, tools--blueprint-targets.png, vpd-chart.png, guides--grow-diary-app.png, guides--oreoz-vs-gelonade-comparison.png. The generator produces 80 images including 12 outside the sitemap.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3311 https://github.com/Verdant-OS/verdant-grow-diary/pull/3321/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3321/files
reviewer_seat: Eligible independent reviewer excluding the author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: Local checks recorded above. Read GitHub for the review state. No production changes or external submissions.
claimed_by: Codex, 2026-12-27 21:40 UTC
owner: Codex
last_updated: 2026-12-27 21:46 UTC, by Codex
```
