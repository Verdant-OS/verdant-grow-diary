TASK GUIDE-ARTICLE-JSONLD  priority: other  status: OPEN
goal: Keep Article JSON-LD on every /guides/* page, add Article dateModified where #3347 omitted it, and restore Organization datePublished validation.
why: Cheeko approved the change-2 spec on 2027-01-01. Article dateModified must not copy git dates into an empty modifiedOn, because that would render a visible Reviewed date.
branch: cursor/guide-article-jsonld-75e5
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3347
head_sha: updated by the commit that edits this file
state: Schema-only articleModifiedOn is set on the 10 shared guides that have no modifiedOn. Grow-stage Article dateModified is 2026-12-30. Organization articles again require an ISO-8601 datePublished. CSV dates stay 2026-11-03.
current_step: Push the articleModifiedOn commit, update the PR body, read required checks, then freeze. Do not queue, merge, mark ready/draft, or approve.
next_action: Needs Seat A and Seat C exact-head PASS, then Cheeko's own-words yes naming PR #3347 and the full head SHA, plus mcheekostick-web approval. No queue or merge without those.
post_merge_check: After publish, fetch one guide that gained articleModifiedOn and confirm Article dateModified is present while the visible page still has no Reviewed date.
active_writer: this cloud agent on cursor/guide-article-jsonld-75e5
unlock_quote: Cheeko unlocked src/test/grow-stage-care-schema-ssr.test.tsx, src/test/static-public-seo-documents.test.ts, src/test/verdant-seo-guides-render.test.tsx, src/test/guide-import-grow-sensor-csv.test.tsx, and src/test/import-grow-sensor-csv-parser-copy.test.ts for PR #3347 only, on 2027-01-01 2:46 AM CT.
unlock_quote_csv_dates: yes, unlock src/test/guide-import-grow-sensor-csv.test.tsx and src/test/import-grow-sensor-csv-parser-copy.test.ts for #3347 only, changing just the 2026-11-02 date pin to 2026-11-03
owner_date_quote: add publishedOn from each guide's first git commit
owner_csv_quote: #3347 csv guide: publishedOn 2026-11-03 from its first commit, and move its modified/reviewed date to 2026-11-03 to match
gated: scorer-locked tests, Seats A+C
decisions:
- Reused buildArticleJsonLd and buildStaticGuideJsonLd. No parallel JSON-LD system.
- Organization Article dateModified is guide.modifiedOn ?? guide.articleModifiedOn. WebPage dateModified stays guide.modifiedOn.
- articleModifiedOn is schema-only. GuidePage and the static body fallback still render Reviewed only from modifiedOn.
- The 10 articleModifiedOn values are the UTC date of the last origin/verdant-grow-diary commit that changed that guide entry's content, ignoring publishedOn/modifiedOn/articleModifiedOn lines.
- Grow-stage Article dateModified is the literal 2026-12-30 from the approved spec. datePublished stays GROW_STAGE_CARE_GUIDE_PUBLISHED_ON, 2026-07-15.
- import-grow-sensor-csv publishedOn and modifiedOn stay 2026-11-03.
- Organization buildArticleJsonLd again requires datePublished to match ISO-8601. The #3347 relaxation is reverted.
- docs/seo/route-indexation-matrix.md keeps the locked sentence "Article is added only when `publishedOn` is set." and now also states the dateModified sources.
- src/test/guide-article-jsonld.test.ts is new on this PR versus the merge-base. The scorer-lock hook treated the branch-tracked file as an existing check, so it was unlocked before the dateModified assertions changed.
- public/sitemap.xml lastmod for the CSV guide stays 2026-11-02. Sitemap is out of scope.
files_touched:
- src/constants/verdantSeoContent.ts
- src/lib/build/staticPublicSeoDocuments.ts
- src/lib/seoStructuredData.ts
- docs/seo/route-indexation-matrix.md
- docs/agents/handoffs/GUIDE-ARTICLE-JSONLD.md
- src/test/guide-article-jsonld.test.ts
- src/test/verdant-seo-guides-render.test.tsx
- src/test/grow-stage-care-schema-ssr.test.tsx
rejected:
- Copying git dates into empty modifiedOn.
- Editing locked tests other than the five Cheeko unlocked, plus the branch-new guide-article-jsonld test the spec names.
- Changing CSV publishedOn or modifiedOn away from 2026-11-03.
- Touching sitemap, titles, meta, canonicals, robots, or public/llms.txt.
gotchas:
- articleModifiedOn must stay out of GuidePage and the static body fallback.
- The locked matrix test still pins "Article is added only when `publishedOn` is set."
- Visible Published dates from the earlier publishedOn work remain. That is existing #3347 behavior, kept by the approved spec.
