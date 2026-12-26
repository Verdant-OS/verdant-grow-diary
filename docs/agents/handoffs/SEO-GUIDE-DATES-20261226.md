# SEO-GUIDE-DATES-20261226

```text
TASK SEO-GUIDE-DATES-20261226  priority: P3  status: OPEN

goal: Set lastmod to 2026-12-25 only for the eight guides that gained nine internal links in #3275.
why: The link change merged at 19:04 UTC on Dec 25. The links were absent in the 18:46 UTC capture and present at 20:25 UTC. Eight source dates still say July or August. The plant care guide gained two links.
branch: codex/seo-guide-link-dates
base: verdant-grow-diary @ 76c9e503c938662e09cba4e35f5658805f109183
checkout: git fetch origin codex/seo-guide-link-dates verdant-grow-diary && git switch --detach origin/codex/seo-guide-link-dates && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3312
head_sha: 85e601a6d1cd6abff89b08d9d60df8c015bb6dac (verified 2026-12-26 22:47 UTC before this documentation commit). The PR description and Resume here comment identify the resulting commit.
state: Ready for review. This follow-up changes only the handoff. The earlier review flagged an outdated status in this file. Both status fields now match GitHub.
current_step: The tested files are unchanged. The links below record the review history for 85e601a6d1cd6abff89b08d9d60df8c015bb6dac. Prior comments and approvals apply only to that revision.
verification: All 89 targeted tests across six files passed, plus 26 operating loop checks. All 68 sitemap URLs are allowed across five robots groups. Compared the built XML against the base file. Only the eight lastmod lines differ. The other 60 dates, URL order, priorities and frequencies are unchanged. The deployed-assets directory matches the edited XML byte for byte. All nine links from the eight source pages are present and the three target dates are unchanged. All 68 rendered page texts, time fields and link lists match the control. The two builds have identical 92-document SEO manifests.
next_action: Match the PR head to the latest Resume here comment. Check the new CI results, then obtain independent review on that same revision.
post_merge_check: After a separately approved release, compare the deployed sitemap with the prior 68 URLs, confirm the eight lastmod values and follow all nine links. Keep the existing search engine submissions. Reopen with Codex if the check fails.
active_writer: Codex on this branch only.
decisions: Use the public change date for the eight source pages. Keep the nine anchors, the three target pages, all 68 URLs, their priorities and frequencies, the on-page review dates and indexing rules intact. Earlier edits including #683 stay in the history. The link to the glossary and the link to the nutrient chart on plant care share one date.
tried_and_rejected: Refreshing every URL or changing a review date would imply a wider editorial update than the evidence supports.
commands:
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/guide-links-to-low-inlink-pages.test.tsx src/test/sitemap-public-route-parity.test.ts src/test/verdant-seo-sitemap-robots.test.ts src/test/check-sitemap-robots-parity.test.ts src/test/route-indexation-matrix.test.ts src/test/static-public-seo-documents.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/test/v0-operating-loop-contract.test.ts
  node scripts/check-sitemap-robots-parity.mjs
  node node_modules/vite/bin/vite.js build
  node scripts/run-postbuild-seo.mjs dist
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
browser_check: Compared the generated HTML and sitemap XML locally. The nine source and destination pairs match the tests in #3275. The live site has the links already. Live dates require a separate deployment.
files_touched: public/sitemap.xml, docs/agents/handoffs/SEO-GUIDE-DATES-20261226.md
files_remaining: None planned. Recheck any new findings at the current head.
blockers: Required CI and independent review. Matthew decides whether to merge or release.
open_questions: None for the approved scope.
gotchas: Use Node 24 with locked dependencies, VITE_SUPABASE_URL=https://verdant-offline.invalid and VITE_SUPABASE_PUBLISHABLE_KEY=offline-no-service. No customer service access. A sitemap edit date is independent of an editorial review date. The links and review dates already in the pages stay unchanged.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/683 https://github.com/Verdant-OS/verdant-grow-diary/pull/3275 https://github.com/Verdant-OS/verdant-grow-diary/pull/3312/checks https://github.com/Verdant-OS/verdant-grow-diary/pull/3312#pullrequestreview-6515895009 https://github.com/Verdant-OS/verdant-grow-diary/pull/3312#pullrequestreview-6517603430
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3312/files. Local build outputs stay outside the branch.
reviewer_seat: An eligible independent reviewer must confirm the resulting commit. Exclude the author and anyone who repaired this change.
reviewer_sha: NOT_MEASURED
session_state: Ready for review. Matthew authorized this documentation correction and the required notes. No changes to product code, tests, workflows, settings or release. No indexing request or spend.
claimed_by: Codex, 2026-12-26 22:44 UTC
owner: Codex
last_updated: 2026-12-26 22:47 UTC, by Codex
```
