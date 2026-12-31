TASK GUIDE-ARTICLE-JSONLD  priority: other  status: OPEN
goal: Add schema.org Article JSON-LD to every /guides/* page that lacked it, with datePublished from each guide's publishedOn.
why: Matthew Cheek approved the Article markup on 2026-12-30 and, on 2026-12-31, said to add publishedOn from each guide's first git commit. A later card set the CSV guide dates.
branch: cursor/guide-article-jsonld-75e5
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3347
head_sha: updated by the commit that edits this file
state: WebPage dateModified is restored to modifiedOn for every VERDANT_SEO_GUIDES page, including the CSV guide at 2026-11-03
current_step: Push the CSV date commit, read required checks, then freeze. Do not queue, merge, or approve.
next_action: Read required checks on PR 3347 at the new head and report the tally.
post_merge_check: After publish, fetch /guides/import-grow-sensor-csv and confirm one Article node plus the existing HowTo and FAQPage nodes.
active_writer: this cloud agent on cursor/guide-article-jsonld-75e5
unlock_quote: yes, unlock src/test/verdant-seo-guides-render.test.tsx, src/test/grow-stage-care-schema-ssr.test.tsx and src/test/static-public-seo-documents.test.ts for #3347 only, to expect Article markup per my spec
unlock_quote_csv_dates: yes, unlock src/test/guide-import-grow-sensor-csv.test.tsx and src/test/import-grow-sensor-csv-parser-copy.test.ts for #3347 only, changing just the 2026-11-02 date pin to 2026-11-03
owner_date_quote: add publishedOn from each guide's first git commit
owner_csv_quote: #3347 csv guide: publishedOn 2026-11-03 from its first commit, and move its modified/reviewed date to 2026-11-03 to match
gated: scorer-locked tests, Seats A+C
decisions:
- Reused buildArticleJsonLd and buildStaticGuideJsonLd. No parallel JSON-LD system.
- Organization author and publisher match /guides/ac-infinity-data-logging: name Verdant Grow Diary, url https://verdantgrowdiary.com, image the existing DEFAULT_OG_IMAGE. No publisher logo, matching that pattern.
- datePublished comes from publishedOn. modifiedOn stays the Reviewed date and is emitted only as dateModified.
- publishedOn for a guide that lacked it is the author date, YYYY-MM-DD, of the first commit that added that guide's entry. Shared constants use git log -S on the slug. The grow-stage guide uses git log --follow --diff-filter=A on src/constants/growStageCareGuide.ts.
- import-grow-sensor-csv publishedOn and modifiedOn are both 2026-11-03, from first commit d3f83e9765dbed26f3cbb188283e371153cc3604, per the owner card of 2026-12-31.
- grow-stage-care-guide has no publishedOn field. Its Article datePublished is GROW_STAGE_CARE_GUIDE_PUBLISHED_ON, 2026-07-15, from commit 608ba29c45eb62f3ea04914016744db7ef03479e.
- Person-authored guides grow-diary-app and grow-log-without-spreadsheets keep Person author Matthew Cheek.
- src/test/guide-article-jsonld.test.ts now expects grow-stage datePublished 2026-07-15 and CSV Article dates 2026-11-03. The scorer-lock hook treated that file as an existing check, so it was unlocked with the owner card as the reason before the edit.
- docs/seo/route-indexation-matrix.md lists the 27 guides that now set publishedOn, because the locked matrix test reads that sentence.
- public/sitemap.xml lastmod for the CSV guide stays 2026-11-02. The original assignment said not to touch the sitemap.
- WebPage dateModified is guide.modifiedOn for every VERDANT_SEO_GUIDES page. publishedOn no longer omits it. The unlocked render test reconstruction was updated to expect guide.modifiedOn, because that byte check would otherwise fail. The CSV guide test was not changed beyond the 2026-11-03 pin.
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
- src/test/guide-import-grow-sensor-csv.test.tsx
- src/test/import-grow-sensor-csv-parser-copy.test.ts
rejected:
- Using modifiedOn as datePublished.
- Editing src/test/verdant-guides-glossary-head-invariants.test.ts or scripts/validate-jsonld-rich-results.mjs. Neither was unlocked.
- Changing anything in the two CSV date-pin tests other than the 2026-11-02 pin.
gotchas:
- Eight guides that already had publishedOn on the base omitted WebPage dateModified. Restoring dateModified for every guide also adds that field on those eight pages.
- parser-copy.test.ts now expects modifiedOn 2026-11-03.
- Setting publishedOn also shows the visible Published date on those guide pages. The CSV Reviewed label now reads 2026-11-03.
