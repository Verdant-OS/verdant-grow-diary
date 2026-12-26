# SEO-GUIDE-LINKS-LOW-INLINK-PAGES-20261224

```text
TASK SEO-GUIDE-LINKS-LOW-INLINK-PAGES-20261224  priority: P3  status: OPEN
goal: related guides link to three public pages that almost nothing else on the site links to: /glossary, /guides/nutrient-chart-grow-diary and /guides/grow-journal-app-without-account
why: Google mailed on 2026-12-23 (CT) that the "Crawled - currently not indexed" check failed again. A live crawl on 2026-12-24 found the pages themselves open and indexable, but found one page linking to /glossary, one to the nutrient chart guide and two to the no-account guide. Matthew, 2026-12-24 10:48 UTC, in the "Fix pages Google can't index" task: "Draft the PR", answering "Should I draft a PR adding links to those three pages?"
scope: nine internal links in src/constants/verdantSeoContent.ts and one new test. No guide body text, heading, FAQ, title, description, modifiedOn, route, redirect, sitemap, robots, schema, RLS, edge function, auth or billing change. No existing test edited
branch: claude/guide-links-low-inlink-pages
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
pr: see the pull request opened from this branch (draft)
head_sha: the commit that carries this file; reverify on GitHub before resuming
state: draft. Not reviewed, not queued, not merged, not live
next_action: read the dispatched ci.yml run at the head; one independent exact-head review; Matthew's yes naming the PR and full SHA; the Merge Steward queues
post_merge_check: once /version.json reports the merge SHA, each of the nine links below shows on its source page and opens (200). Then Matthew decides on indexing requests in Search Console. NOT_MEASURED until then
active_writer: Claude session (thread "Fix pages Google can't index")
links_added: /glossary from grow-room-vpd-tracker, cannabis-plant-care, oreoz-vs-gelonade-comparison. /guides/nutrient-chart-grow-diary from cannabis-nutrient-schedule, cannabis-burnt-crispy-leaf-tips, cannabis-plant-care. /guides/grow-journal-app-without-account from how-to-start-a-grow-journal, grow-journal-template, plant-watering-log
decisions: (1) links go only where the guide already covers the subject. The glossary has entries for VPD, trichome and breeding terms, so the glossary links sit in those sections. (2) modifiedOn is unchanged: the guide shows it as "Reviewed", and nobody re-reviewed the text
uncertainty: more internal links may help Google pick these pages up. That is an inference and not a promised result. Google does not say why it skipped them
commands: local install not run (installing the project's packages needs Matthew's yes), so vitest, tsc, eslint and prettier did not run here. Ran with bun --no-install: a script that counts the nine links in STATIC_PUBLIC_SEO_DOCUMENTS, and bun test on eight existing test files
evidence: before the change 0 of 9 links present, after it 9 of 9, once each. bun test: 46 pass, 0 fail across static-guide-body-fallback, lighting-seo-cluster, seo-comparison-guide-claims, nutrient-guide-merge, ac-infinity-app-vs-grow-diary-guide-links, cronk-nutrient-priority, indexable-meta-description-length and static-public-seo-documents. The new test file itself runs only in CI
files_touched: src/constants/verdantSeoContent.ts; src/test/guide-links-to-low-inlink-pages.test.tsx (new); docs/agents/handoffs/SEO-GUIDE-LINKS-LOW-INLINK-PAGES-20261224.md (new)
files_remaining: none
blockers: none for the draft
open_questions: which addresses Google reports as "Not found (404)". The mail lists none and the Search Console export is Matthew's step. That is separate from this change
gotchas: the new test expects exactly one link per source and target pair, so moving a link means updating its LINKS table
reviewer_seat: eligible non-contributing reviewer per OWNERSHIP.md (excludes this session)
reviewer_sha: none yet
claimed_by: Claude session (thread "Fix pages Google can't index"), 2026-12-24 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-24, by Claude
```
