# SEO-CULTIVAR-DOMAINS-2729

```text
TASK SEO-CULTIVAR-DOMAINS-2729  priority: other  status: OPEN
goal: Correct the domain of the property used to describe cultivar traits. Refs #2729 and VER-401, first checkbox only.
why: All ten sampled profiles attach additionalProperty to a bare Thing. The unsupported association is shared by initial and client markup.
branch: codex/seo-2729-cultivar-domains
base: verdant-grow-diary @ ad6bc0d037199ce7089cfa2080e8ce7dc23f4ccd
checkout: git fetch origin codex/seo-2729-cultivar-domains verdant-grow-diary && git switch codex/seo-2729-cultivar-domains && git merge --ff-only origin/codex/seo-2729-cultivar-domains && test "$(git rev-parse HEAD)" = "$(git rev-parse origin/codex/seo-2729-cultivar-domains)"
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3264
head_sha: d0478c5ffd9a8b012536ec0c3577efcfaeb3dd6d (observed 2026-12-18 18:13 UTC before this handoff commit, verify the latest SHA on GitHub)
state: Draft with implementation and regression coverage, pending external checks and review.
current_step: Verify the remote diff and collect checks for the final push.
next_action: Coordinator to verify the PR head and route one complete review. Return any P1 or P2 to this writer.
post_merge_check: After separately approved publication, confirm version.json contains the merge. Compare initial and rendered JSON-LD for the same ten profiles and /strains/ aliases. Verify all 50 trait values and original dates, Sour Diesel alone index/follow and sitemapped, nine sample pages noindex/follow and absent, aliases noindex with clean cultivar canonicals. Compare the same warning and URLs after recrawl. Reopen with the writer on failure.
active_writer: Codex, founder-assigned SEO changes, this branch only
decisions: Keep the cultivar Thing and express existing traits as sibling PropertyValue entries in CollectionPage.about. Adapt the schema portion of closed #2259 to the current #3206 policy. Preserve canonical URLs, all dates and editorial decisions. No Product, Offer or new publication dates. Leave both download items on #2729 open.
tried_and_rejected: All ten sampled profiles attach additionalProperty to a bare Thing. The unsupported association is shared by initial and client markup. Keep the fix scoped to the shared cause. No URL-specific patches.
commands: bunx vitest run src/test/cultivar-schema-domain-regression.test.tsx src/test/cultivar-sour-diesel-verified-index.test.tsx src/test/cultivar-sample-verification-noindex.test.tsx && bun run typecheck && bun run build && bun run check:jsonld && bun run check:jsonld-id-canonical-parity
files_touched: docs/agents/handoffs/SEO-CULTIVAR-DOMAINS-2729.md, src/lib/seoStructuredData.ts, src/test/cultivar-schema-domain-regression.test.tsx
files_remaining: None planned. Repair verified findings on this branch only.
blockers: Coordinator to select an eligible non-contributing Main reviewer. Complete required checks and obtain Matthew's per-head approval before merge. Release is separate.
open_questions: Full CI and review verdict remain NOT_MEASURED at this checkpoint.
gotchas: Consumers assuming a single about object could miss subjects. Confirm the data and policy in both server and client output. Do not edit #3246 or the shared guide file. No indexing requests.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2729 https://linear.app/verdantgrowdiary/issue/VER-401 https://github.com/Verdant-OS/verdant-grow-diary/pull/2259 https://verdantgrowdiary.slack.com/archives/C0CFHH7L1FY/p1797617460850199
artifacts: In isolated SSR and client checks on the ten bundled profiles the invalid relationship fell from 10 to 0 with 50 traits preserved. Alias canonicals, dates and indexing directives were unchanged. The separate duplicate client/route graphs seen on two live profiles remain outside this fix. Isolated local checks only. Full Vitest, typecheck and build require a full checkout.
reviewer_seat: Pending Coordinator routing. Exclude all authors, repairers and contributing sessions. Recheck on any new head.
reviewer_sha: NOT_MEASURED
session_state: Founder authorized draft PRs and independent review on 2026-12-18. Coordinator and Merge Steward own routing and the merge path respectively. No merge or deployment approved.
claimed_by: Codex, 2026-12-18 18:12 UTC
owner: Codex for the implementation and repairs until explicit handoff
last_updated: 2026-12-18 12:13 CT, by Codex
```
