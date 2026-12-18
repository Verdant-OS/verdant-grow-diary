# SEO-NUTRIENT-GUIDE-MERGE

```text
TASK SEO-NUTRIENT-GUIDE-MERGE  priority: P3  status: OPEN

goal: Replace the five near-identical brand nutrient guides with one guide Google can index, and keep every old link working.
why: Search Console (2026-12-13) lists /guides/cronk-nutrients-grow-diary under "Crawled - currently not indexed". The Cronk, Athena, Jack's, House & Garden and Canna guides shared 88-91% of their text (5-word sequences, live server HTML, 2026-12-14). Matthew, 2026-12-14, in the robots.txt task thread: "Merge all five", after being told this changes the Cronk case-study page and its locked test.
branch: claude/merge-nutrient-guides
base: verdant-grow-diary @ 22c15640c5b7d164bb1be952c48879df599a378b
checkout: git fetch origin claude/merge-nutrient-guides verdant-grow-diary && git switch claude/merge-nutrient-guides
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3246
head_sha: b8987d0d1954a5475c1ffbb570d732dd93e286db (remote checkpoint observed 2026-12-18; reverify before resuming)
state: Draft PR. New guide /guides/nutrient-chart-grow-diary keeps Cronk as the first brand-specific case study and names all five brands without any feeding chart or dose. All five old addresses 308 to it; the merged guide links to /guides/athena-feed-chart-log. Sitemap 72 -> 68 URLs. The five v1 roadmap records are routeStatus consolidated (state added in #3247, merged into this branch); the merged guide is post-v1 cohort PV1-NUTRIENT-CHART-GROW-DIARY-GUIDE.
current_step: Waiting on Matthew's yes for the locked test pin changes, naming each file and the head SHA.
next_action: After his yes, run full CI at the head and route an exact-head review to an eligible seat that did not author this.
post_merge_check: After deploy, /guides/nutrient-chart-grow-diary returns 200 with index, follow and a self-canonical; each old address returns 308 to its target. Then Matthew requests indexing for the new page in Search Console. NOT_MEASURED until done.
active_writer: Claude (robots.txt task thread)
decisions:
- 2026-12-14 Matthew: "Merge all five" (rejected the smaller keep-Cronk option).
- Athena's old guide also redirects to the merged guide: /guides/athena-feed-chart-log sits outside the Knowledge Library registry, so the roadmap cannot record it as a consolidation target. The merged guide links to it.
- 2026-12-14 Matthew picked "Add a redirected state first" and said yes to the locked files for this PR and #3247.
- No manufacturer chart, dose or schedule added. Brand sections say to use the manufacturer's current official chart.
locked_files_changed (Matthew's yes needed at the final head before merge):
- src/test/verdant-seo-guides.test.ts
- src/test/verdant-seo-sitemap-robots.test.ts
- src/test/cronk-nutrient-priority.test.ts
- src/test/nutrient-guide-merge.test.ts (new)
- config/seo-allowlist.json
- scripts/test-seo-allowlist-config.mjs
- e2e/lib/coreLinkFormCensus.ts
- scripts/knowledge/validate-roadmap.test.mjs
- plus #3247's locked files, merged into this branch until #3247 lands
files_touched: src/constants/verdantSeoContent.ts; src/lib/cloudflareHostRoutingRules.ts; public/sitemap.xml; docs/seo/route-indexation-matrix.md; config/seo-allowlist.json; scripts/test-seo-allowlist-config.mjs; scripts/seo-runtime-smoke.mjs; scripts/seo/gsc-inspect-urls.mjs; the three locked tests above; src/test/nutrient-guide-merge.test.ts (new); this handoff (new)
files_remaining:
- none
blockers:
- Depends on #3247.
- Local vitest BLOCKED: node_modules not installed here (installing the project's packages needs Matthew's yes). The new test's logic and the content pins were checked with Node type stripping against the real modules; CI is the real run.
open_questions:
- Whether the other four old brand guides were indexed is NOT_MEASURED (Search Console listed only Cronk).
gotchas:
- src/test/core-link-form-census-rules.test.ts still names /guides/cronk-nutrients-grow-diary; it only classifies the path as a guide link, so it is unchanged. The e2e census itself does not follow redirects and was updated.
- #3247 must merge first; this branch carries a merge of it until then.
```
