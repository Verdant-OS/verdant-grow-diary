TASK GUIDE-ARTICLE-JSONLD  priority: other  status: OPEN
goal: Add schema.org Article JSON-LD to every /guides/* page that lacked it.
why: Matthew Cheek approved this exact change on 2026-12-30. A live audit counted 18 of 33 guides without Article markup.
branch: cursor/guide-article-jsonld-75e5
base: verdant-grow-diary
pr: NOT_MEASURED
head_sha: 67d8d7a1843c9cbcc6f688bf03fd699fa82dc0c8
state: implemented / local only
current_step: Push and open a non-draft PR. Do not queue, merge, or approve.
next_action: git push -u origin cursor/guide-article-jsonld-75e5
post_merge_check: After publish, fetch /guides/import-grow-sensor-csv and confirm one Article node plus the existing HowTo and FAQPage nodes.
active_writer: this cloud agent on cursor/guide-article-jsonld-75e5
decisions:
- Reused buildArticleJsonLd and buildStaticGuideJsonLd. No parallel JSON-LD system.
- Organization author and publisher match /guides/ac-infinity-data-logging: name Verdant Grow Diary, url https://verdantgrowdiary.com, image the existing DEFAULT_OG_IMAGE. No publisher logo, matching that pattern.
- datePublished comes only from publishedOn. modifiedOn is the visible Reviewed date and is emitted only as dateModified.
- Pages with no publishedOn have no datePublished. Pages with no modifiedOn have no dateModified. No sitemap lastmod or git date was copied in.
- Person-authored guides keep their existing Person Article.
- Existing src/test files were not edited. Four locked suites still pin the old "Article only when publishedOn" rule.
files_touched:
- src/lib/build/staticPublicSeoDocuments.ts
- src/lib/seoStructuredData.ts
- src/test/guide-article-jsonld.test.ts
rejected:
- Using modifiedOn as datePublished.
- Using sitemap lastmod or git first-seen dates as publication dates.
- Adding publishedOn to guide content, which would change visible Published copy.
gotchas:
- bun run build prerenders all 33 guide HTML files with exactly one Article, then postbuild validate-jsonld-rich-results fails 18 pages for missing datePublished.
- Locked tests that fail until renegotiated: verdant-guides-glossary-head-invariants, static-public-seo-documents, verdant-seo-guides-render, grow-stage-care-schema-ssr.
