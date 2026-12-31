TASK GUIDE-ARTICLE-JSONLD  priority: other  status: OPEN
goal: Add schema.org Article JSON-LD to every /guides/* page that lacked it, with datePublished from each guide's publishedOn.
why: Matthew Cheek approved the Article markup on 2026-12-30 and, on 2026-12-31, said to add publishedOn from each guide's first git commit.
branch: cursor/guide-article-jsonld-75e5
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3347
head_sha: updated by the commit that edits this file
state: publishedOn dates applied where the first-commit author date is not later than modifiedOn; two locked checks still block a green required tally
current_step: Push the date commit, read required checks, then freeze. Do not queue, merge, or approve.
next_action: Read required checks on PR 3347 at the new head and report the tally.
post_merge_check: After publish, fetch /guides/import-grow-sensor-csv and confirm one Article node plus the existing HowTo and FAQPage nodes.
active_writer: this cloud agent on cursor/guide-article-jsonld-75e5
unlock_quote: yes, unlock src/test/verdant-seo-guides-render.test.tsx, src/test/grow-stage-care-schema-ssr.test.tsx and src/test/static-public-seo-documents.test.ts for #3347 only, to expect Article markup per my spec
owner_date_quote: add publishedOn from each guide's first git commit
gated: scorer-locked tests, Seats A+C
decisions:
- Reused buildArticleJsonLd and buildStaticGuideJsonLd. No parallel JSON-LD system.
- Organization author and publisher match /guides/ac-infinity-data-logging: name Verdant Grow Diary, url https://verdantgrowdiary.com, image the existing DEFAULT_OG_IMAGE. No publisher logo, matching that pattern.
- datePublished comes from publishedOn. modifiedOn stays the Reviewed date and is emitted only as dateModified.
- publishedOn for a guide that lacked it is the author date, YYYY-MM-DD, of the first commit that added that guide's entry. Shared constants use git log -S on the slug. The grow-stage guide uses git log --follow --diff-filter=A on src/constants/growStageCareGuide.ts.
- import-grow-sensor-csv first-commit author date is 2026-11-03 from d3f83e9765dbed26f3cbb188283e371153cc3604. That date is later than modifiedOn 2026-11-02, so publishedOn was left unset.
- grow-stage-care-guide has no publishedOn field. Its Article datePublished is GROW_STAGE_CARE_GUIDE_PUBLISHED_ON, 2026-07-15, from commit 608ba29c45eb62f3ea04914016744db7ef03479e.
- Person-authored guides grow-diary-app and grow-log-without-spreadsheets keep Person author Matthew Cheek.
- The three unlocked tests now expect the new datePublished values. Non-guide documents stay pinned to their previous JSON-LD bytes.
- docs/seo/route-indexation-matrix.md lists the 26 guides that now set publishedOn, because the locked matrix test reads that sentence.
files_touched:
- src/constants/verdantSeoContent.ts
- src/constants/growStageCareGuide.ts
- src/lib/build/staticPublicSeoDocuments.ts
- src/lib/seoStructuredData.ts
- docs/seo/route-indexation-matrix.md
- src/test/guide-article-jsonld.test.ts
- src/test/verdant-seo-guides-render.test.tsx
- src/test/grow-stage-care-schema-ssr.test.tsx
- src/test/static-public-seo-documents.test.ts
rejected:
- Using modifiedOn as datePublished.
- Setting import-grow-sensor-csv publishedOn to 2026-11-03, which would put datePublished after dateModified.
- Editing src/test/verdant-guides-glossary-head-invariants.test.ts or scripts/validate-jsonld-rich-results.mjs. Neither was unlocked.
- Editing src/test/guide-article-jsonld.test.ts. It is a locked scorer and was not in the unlock.
gotchas:
- Glossary invariant still fails for import-grow-sensor-csv: the page emits Article, and the locked test expects Article only when publishedOn is set or the guide is person-authored.
- src/test/guide-article-jsonld.test.ts still expects the grow-stage Article to have no datePublished. Local run: that case fails.
- Setting publishedOn also shows the visible Published date on those guide pages.
