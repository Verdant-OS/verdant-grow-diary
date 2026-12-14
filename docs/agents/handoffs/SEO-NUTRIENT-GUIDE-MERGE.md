# SEO-NUTRIENT-GUIDE-MERGE

```text
TASK SEO-NUTRIENT-GUIDE-MERGE  priority: P3  status: OPEN

goal: Replace the five near-identical brand nutrient guides with one guide Google can index, and keep every old link working.
why: Search Console (2026-12-13) lists /guides/cronk-nutrients-grow-diary under "Crawled - currently not indexed". The Cronk, Athena, Jack's, House & Garden and Canna guides shared 88-91% of their text (5-word sequences, live server HTML, 2026-12-14). Matthew, 2026-12-14, in the robots.txt task thread: "Merge all five", after being told this changes the Cronk case-study page and its locked test.
branch: claude/merge-nutrient-guides
base: verdant-grow-diary @ 22c15640c5b7d164bb1be952c48879df599a378b
checkout: git fetch origin claude/merge-nutrient-guides verdant-grow-diary && git switch claude/merge-nutrient-guides
pr: draft PR from claude/merge-nutrient-guides (see GitHub)
head_sha: see the PR (live head; not pinned here)
state: Draft PR. New guide /guides/nutrient-chart-grow-diary keeps Cronk as the first brand-specific case study and names all five brands without any feeding chart or dose. Cronk, Jack's, House & Garden and Canna 308 to it; Athena 308s to /guides/athena-feed-chart-log. Sitemap 72 -> 68 URLs.
current_step: Waiting on Matthew's yes for the locked test pin changes, naming each file and the head SHA.
next_action: After his yes, run full CI at the head and route an exact-head review to an eligible seat that did not author this.
post_merge_check: After deploy, /guides/nutrient-chart-grow-diary returns 200 with index, follow and a self-canonical; each old address returns 308 to its target. Then Matthew requests indexing for the new page in Search Console. NOT_MEASURED until done.
active_writer: Claude (robots.txt task thread)
decisions:
- 2026-12-14 Matthew: "Merge all five" (rejected the smaller keep-Cronk option).
- Athena's old guide redirects to the existing, deeper /guides/athena-feed-chart-log instead of the new page.
- No manufacturer chart, dose or schedule added. Brand sections say to use the manufacturer's current official chart.
locked_tests_changed (pin renegotiation; each needs Matthew's yes naming the file and head SHA):
- src/test/verdant-seo-guides.test.ts (EXPECTED_SLUGS: 5 brand slugs -> nutrient-chart-grow-diary)
- src/test/verdant-seo-sitemap-robots.test.ts (pinned sitemap URLs: 5 -> 1)
- src/test/cronk-nutrient-priority.test.ts (guide slug only; every copy assertion unchanged and still met)
files_touched: src/constants/verdantSeoContent.ts; src/lib/cloudflareHostRoutingRules.ts; public/sitemap.xml; docs/seo/route-indexation-matrix.md; config/seo-allowlist.json; scripts/test-seo-allowlist-config.mjs; scripts/seo-runtime-smoke.mjs; scripts/seo/gsc-inspect-urls.mjs; the three locked tests above; src/test/nutrient-guide-merge.test.ts (new); this handoff (new)
files_remaining:
- none
blockers:
- Local vitest BLOCKED: node_modules not installed here (installing the project's packages needs Matthew's yes). The new test's logic and the content pins were checked with Node type stripping against the real modules; CI is the real run.
open_questions:
- Whether the other four old brand guides were indexed is NOT_MEASURED (Search Console listed only Cronk).
gotchas:
- e2e/lib/coreLinkFormCensus.ts and src/test/core-link-form-census-rules.test.ts still name /guides/cronk-nutrients-grow-diary. Both still work (the census follows the redirect; the unit test only classifies the path as a guide link), so they are left unchanged.
```
