TASK GUIDE-ARTICLE-JSONLD  priority: other  status: OPEN
goal: Add schema.org Article JSON-LD to every /guides/* page that lacked it.
why: Matthew Cheek approved this exact change on 2026-12-30. A live audit counted 18 of 33 guides without Article markup.
branch: cursor/guide-article-jsonld-75e5
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3347
head_sha: updated by the commit that edits this file
state: locked-test renegotiation pushed; required CI still blocked by files that were not unlocked
current_step: Wait for CI on the new head, then freeze. Do not queue, merge, or approve.
next_action: Read required checks on PR 3347 at the new head and report the tally.
post_merge_check: After publish, fetch /guides/import-grow-sensor-csv and confirm one Article node plus the existing HowTo and FAQPage nodes.
active_writer: this cloud agent on cursor/guide-article-jsonld-75e5
unlock_quote: yes, unlock src/test/verdant-seo-guides-render.test.tsx, src/test/grow-stage-care-schema-ssr.test.tsx and src/test/static-public-seo-documents.test.ts for #3347 only, to expect Article markup per my spec
gated: scorer-locked tests, Seats A+C
decisions:
- Reused buildArticleJsonLd and buildStaticGuideJsonLd. No parallel JSON-LD system.
- Organization author and publisher match /guides/ac-infinity-data-logging: name Verdant Grow Diary, url https://verdantgrowdiary.com, image the existing DEFAULT_OG_IMAGE. No publisher logo, matching that pattern.
- datePublished comes only from publishedOn. modifiedOn is the visible Reviewed date and is emitted only as dateModified.
- Pages with no publishedOn have no datePublished. Pages with no modifiedOn have no dateModified. No sitemap lastmod or git date was copied in.
- Person-authored guides grow-diary-app and grow-log-without-spreadsheets keep Person author Matthew Cheek. The opted-in assertions were left unchanged.
- The three unlocked tests now expect Article markup. Non-guide documents stay pinned to their previous JSON-LD bytes.
files_touched:
- src/lib/build/staticPublicSeoDocuments.ts
- src/lib/seoStructuredData.ts
- src/test/guide-article-jsonld.test.ts
- src/test/verdant-seo-guides-render.test.tsx
- src/test/grow-stage-care-schema-ssr.test.tsx
- src/test/static-public-seo-documents.test.ts
rejected:
- Using modifiedOn as datePublished.
- Using sitemap lastmod or git first-seen dates as publication dates.
- Adding publishedOn to guide content, which would change visible Published copy.
- Editing src/test/verdant-guides-glossary-head-invariants.test.ts or scripts/validate-jsonld-rich-results.mjs. Neither was in the unlock.
gotchas:
- Gate shard 3 stopped at sub-shard 21 on the previous head, before sub-shard 23 ran verdant-guides-glossary-head-invariants.test.ts. That locked test still expects Article only when publishedOn or the guide is person-authored. 17 cases fail locally.
- bun run build prerenders all 33 guide HTML files with exactly one Article, then postbuild validate-jsonld-rich-results fails 18 pages for missing datePublished. That script is a locked scorer and was not unlocked.
