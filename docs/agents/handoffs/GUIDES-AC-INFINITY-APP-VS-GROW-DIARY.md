# GUIDES-AC-INFINITY-APP-VS-GROW-DIARY

```text
TASK GUIDES-AC-INFINITY-APP-VS-GROW-DIARY  priority: other  status: OPEN
goal: Add /guides/ac-infinity-app-vs-grow-diary, a public guide that answers "AC Infinity app vs a dedicated grow diary app?" with the wording Matthew approved. Content and route wiring only.
why: Matthew's ChatGPT visibility check (2026-11-25) found Verdant absent on prompt #15. He asked for a page that answers it directly, published after the CSV import fixes land, and approved the page wording on 2026-12-03 ("Approve wording", relayed 17:59 UTC). That approval covers the wording, not a merge.
branch: claude/guides-ac-infinity-app-vs-grow-diary
base: verdant-grow-diary at 9fa13c29 (9fa13c2 fix(vpd): one VPD and one freshness label per capture (#3134) (#3135))
pr: #3168 (draft)
state: pushed; draft PR; no independent review yet
next_action: (1) required checks green at the PR head (required ci.yml jobs skip on drafts, so ci.yml is dispatched on the branch); (2) one independent exact-head review by a session that did not write this; (3) competitor lines rechecked on their own sites the day it merges; (4) Matthew's per-item yes naming the PR and full SHA; (5) Merge Steward queues.
post_merge_check: after live /version.json reports the merge SHA, open /guides/ac-infinity-app-vs-grow-diary signed out; expect the H1 "AC Infinity app vs a dedicated grow diary app: which do you need?", AC Infinity export described as "not confirmed yet", the FAQ accordion, and the URL in /sitemap.xml. Search Console indexing request is Matthew's.
decisions: (1) Copy is the approved doc revision 7 word for word, except: the three-column comparison table is reshaped into the two-column GuideColumnTable (each row reads "AC Infinity app: ... Dedicated grow diary: ..."); bold bullet labels become plain "Label:" text because GuideBullet has no bold; the competitor check date reads 3 December 2026 for all three because Grow with Jane was rechecked that day too (its line is unchanged). (2) AC Infinity import stays "not confirmed yet": the importer is unchanged since #3107 and no real AC Infinity app export has been imported. (3) No publishedOn, modifiedOn or author, so no Article JSON-LD and no change to staticPublicSeoDocuments.ts or seoStructuredData.ts; the publish date is unknown until merge. (4) No CTA added beyond the approved copy. (5) Competitor links live in `sources`, each with its read date. GrowBuddy is not named (no source on its own site). (6) /guides/ac-infinity-data-logging gains this page in `related`, the back-link the approved ship plan asked for.
claims_traced: CSV import on Free, Free 1 active grow and 1 tent, Pro $12/month or $99/year (src/constants/pricing.ts); time zone prompt, CSV source label, duplicate-safe re-import, AI Doctor historical context (src/lib/csvParser.ts, src/lib/sensorImportSourceApps.ts, src/lib/csvImportVendorIdentity.ts, src/lib/environmentCsvImportPersistence.ts, src/lib/aiDoctorCsvHistoryContextRules.ts); stuck 0 or 100 warning and blank cells not counted (#3059, #3076, 078d2bcd1); Spider Farmer GGS on real files (#3097, live AC Infinity guide wording from #3107); browser only and EcoWitt not confirmed live (live site copy, 2026-12-03).
not_in_scope: any importer change for AC Infinity info rows; homepage or /pricing copy; other guides beyond the one related link.
tests: verdant-seo-guides.test.ts EXPECTED_SLUGS gains the slug; verdant-seo-sitemap-robots.test.ts REQUIRED_GUIDE_URLS gains the URL; scripts/knowledge/validate-roadmap.test.mjs symptomGuidePaths gains the path for the new post-v1 cohort. These are list additions to existing tests and need the reviewer to confirm them. Local vitest and typecheck BLOCKED (dependencies do not install in this session); a bun structural check passed (31 unique slugs, 5 sections, 6 FAQs, related slugs resolve, description 146 characters, no forbidden phrases, back-link present). Prettier 3.7.3 --check clean on the changed TS and Markdown files.
commands: bunx vitest run src/test/verdant-seo-guides.test.ts src/test/verdant-seo-sitemap-robots.test.ts src/test/verdant-seo-guides-render.test.tsx src/test/verdant-seo-guides-public-links.test.tsx src/test/route-indexation-matrix.test.ts src/test/verdant-guides-glossary-head-invariants.test.ts src/test/static-public-seo-documents.test.ts --reporter=dot ; node --test scripts/knowledge/validate-roadmap.test.mjs ; bun run typecheck
files_touched: src/constants/verdantSeoContent.ts; public/sitemap.xml; public/llms.txt; docs/seo/route-indexation-matrix.md; docs/knowledge-library/post-v1-public-route-cohorts.json; scripts/knowledge/validate-roadmap.test.mjs; src/test/verdant-seo-guides.test.ts; src/test/verdant-seo-sitemap-robots.test.ts; this file
files_remaining: none for this slice
blockers: local checks BLOCKED as above; CI is the test run.
reviewer_seat: not yet requested; requested once required checks are green
reviewer_sha: none
session_state: no routines, no paused workflows. Pending human decisions: Matthew's merge yes after review. Approved wording: Claude Doc "AC Infinity app vs a grow diary app (draft page)", revision 7.
claimed_by: Claude thread session for the AC Infinity app vs grow diary page, 2026-12-03
owner: Claude thread session for the AC Infinity app vs grow diary page
last_updated: 2026-12-03, by Claude thread session for the AC Infinity app vs grow diary page
```
