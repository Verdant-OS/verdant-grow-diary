# SEO-GUIDE-DATES-20261226

```text
TASK SEO-GUIDE-DATES-20261226  priority: P3  status: OPEN

goal: Set lastmod to 2026-12-25 only for the eight guides that gained nine internal links in #3275.
why: The link change merged at 19:04 UTC on Dec 25. The links were absent in the 18:46 UTC capture and present at 20:25 UTC. Eight source dates still say July or August. The plant care guide gained two links.
branch: codex/seo-guide-link-dates
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-guide-link-dates verdant-grow-diary && git switch --detach origin/codex/seo-guide-link-dates && git rev-parse HEAD
pr: NOT_MEASURED (open the draft from codex/seo-guide-link-dates)
head_sha: 76c9e503c938662e09cba4e35f5658805f109183 (2026-12-26 15:52 UTC, verified deploy base before opening the draft.)
state: Opening draft for one approved scope. No code or sitemap edits yet.
current_step: Scope and release baseline verified. The local checks below are planned.
next_action: Compare the eight source entries with the links in #3275. Check that the XML differs only in those eight date values.
post_merge_check: After a separately approved release, compare the deployed sitemap with the prior 68 URLs, confirm the eight lastmod values and follow all nine links. Keep the existing search engine submissions. Reopen with Codex if the check fails.
active_writer: Codex on this branch only.
decisions: Use the public change date for the eight source pages. Keep the nine anchors, the three target pages, all 68 URLs, their priorities and frequencies, the on-page review dates and indexing rules intact. Earlier edits including #683 stay in the history.
tried_and_rejected: Refreshing every URL or changing a review date would imply a wider editorial update than the evidence supports.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/guide-links-to-low-inlink-pages.test.tsx src/test/sitemap-public-route-parity.test.ts src/test/verdant-seo-sitemap-robots.test.ts src/test/check-sitemap-robots-parity.test.ts src/test/route-indexation-matrix.test.ts src/test/static-public-seo-documents.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node scripts/check-sitemap-robots-parity.mjs
  node node_modules/vite/bin/vite.js build
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: After a separately approved release, compare the deployed sitemap with the prior 68 URLs, confirm the eight lastmod values and follow all nine links. Keep the existing search engine submissions.
files_touched: docs/agents/handoffs/SEO-GUIDE-DATES-20261226.md
files_remaining: public/sitemap.xml
blockers: Required CI and independent review. Matthew decides whether to merge or release.
open_questions: None for the approved scope.
gotchas: Use Node 24 with locked dependencies, VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service. No customer service access. A sitemap edit date is independent of an editorial review date. The links and review dates already in the pages stay unchanged.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/683 https://github.com/Verdant-OS/verdant-grow-diary/pull/3275
artifacts: NOT_MEASURED until implementation.
reviewer_seat: Unassigned. Exclude the author and all repairers from independent acceptance.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No release, merge, indexing request or spend.
claimed_by: 
owner: Codex
last_updated: 2026-12-26 15:52 UTC, by Codex
```
