# SEO-OG-ENDINGS-20261227

```text
TASK SEO-OG-ENDINGS-20261227  priority: P2  status: OPEN

goal: Keep the last letter of a complete word when the card description fills its last line.
why: Five share images shorten a word before adding an ellipsis. The VPD card reads “you…” instead of “your…”. The full words fit with the existing font and spacing.
branch: codex/seo-og-endings-20261227
base: verdant-grow-diary @ 2cf6855d411c48ee160d580a6c380b430ec151c8
checkout: git fetch origin codex/seo-og-endings-20261227 verdant-grow-diary && git switch --detach origin/codex/seo-og-endings-20261227 && git rev-parse HEAD
pr: NOT_MEASURED before the first push
head_sha: 2cf6855d411c48ee160d580a6c380b430ec151c8 (verified 2026-12-27 21:39 UTC on the base before opening the branch).
state: Ownership record before implementation. Confirm the latest state on GitHub.
current_step: Check the exact line boundary and compare the corrected output with the baseline using bundled Inter fonts.
verification: NOT_MEASURED. The branch starts with this handoff.
next_action: Check the exact line boundary and compare the corrected output with the baseline using bundled Inter fonts.
post_merge_check: After a separately approved release, compare all 68 public PNGs against the tested render, checking each of the five corrected words and its footer clearance. Reopen with Codex on failure.
active_writer: Codex
decisions: The owner approved a separate draft for the overlap with #3311. Limit the change to the description ending and regression tests. Compare all 80 PNGs. Only the five affected images may change. Keep titles, page copy, URLs and footer layout intact.
tried_and_rejected: No broader application or configuration change is required.
commands:
  node node_modules/vitest/vitest.mjs run src/test/og-image-card.test.ts
  node node_modules/vite/bin/vite.js build
  node scripts/run-postbuild-seo.mjs dist
files_touched: docs/agents/handoffs/SEO-OG-ENDINGS-20261227.md
files_remaining: src/lib/build/ogImageCard.ts, src/test/og-image-card.test.ts
blockers: No implementation blocker. CI and independent review are separate. The owner controls release.
open_questions: None for the approved scope.
gotchas: Compare rendered PNG bytes with the same fonts and locked dependencies. The generator produces 80 cards including 12 outside the sitemap.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3311
artifacts: No generated files to commit.
reviewer_seat: Eligible independent reviewer excluding the author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: Preparing a separate draft. No production changes or external submissions.
claimed_by: Pending the initial PR comment.
owner: Codex
last_updated: 2026-12-27 21:39 UTC, by Codex
```
