# SEO-APEX-FIRST-HTML-20261225

```text
TASK SEO-APEX-FIRST-HTML-20261225  priority: other  status: OPEN
goal: Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
why: On c981bbcb the apex serves a loading fallback and a hidden React fragment with the only h1 and all 21 anchors. Of 68 sitemap pages, only the homepage hides its heading this way. Three mobile PageSpeed runs measured 6.2 to 6.6 s for the largest paint. The timing effect of this change is unmeasured.
branch: codex/seo-home-ssr-visibility
base: verdant-grow-diary @ 0693726d8e1b7e83392f07832f9c31a11a3a01ff
checkout: Before switching, run git fetch origin codex/seo-home-ssr-visibility verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-home-ssr-visibility && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
head_sha: e930ce84365282597038eef2115d460fa71f40d6 (second local merge of origin/verdant-grow-diary 0693726d8e1b7e83392f07832f9c31a11a3a01ff, 2026-12-30 05:28 UTC. The handoff commit that records this state is the next push.)
state: Open. Base merged twice with normal merge commits. Not superseded: origin/verdant-grow-diary still lazy-loads Landing behind Suspense in src/components/RootEntry.tsx.
current_step: Both merges were clean. After the second merge, PR tests, typecheck and check:deps passed. Native save/retrieve could not run locally because docker and the supabase CLI are absent. Push the same branch and wait for required CI at the new head.
next_action: Push codex/seo-home-ssr-visibility without force. Recheck required CI at the pushed head. Independent review and founder approval remain separate.
post_merge_check: After a separately approved release verify the deployed SHA and inspect the first response to /. Confirm the public h1 and direct Quick Log, guides and help anchors are visible without scripts, then hydrate, check signed-in routing and rerun mobile PageSpeed.
active_writer: Codex on this PR only
decisions: Render the landing page synchronously on the server. Register RootEntry directly on the homepage so TanStack can await its browser preload before hydration. Skip preloading Landing when the initial document was a different page. Preserve the lazy private components, session policy, copy, metadata and analytics rules. Keep this PR's two root-entry tests unchanged after the merge because they still passed against the current Landing footer links.
tried_and_rejected: The prior split passed the server-only test but replaced the heading and links with Loading during a delayed import. Five of the six current cases failed on 45b6af79. A component-only workaround added 41 script requests. Direct route registration kept Landing separate and used 108 scripts versus 110 previously in the isolated homepage check. No conflict resolution was needed on 2026-12-30.
commands: git fetch origin verdant-grow-diary && git merge --no-ff origin/verdant-grow-diary
bun run check:deps
bun run typecheck
bun run typecheck:tsgo
bun run lint
bun run build
bunx vitest run src/test/root-entry-lazy-hydration.test.tsx src/test/root-entry-server-visibility.test.tsx src/test/landing-discovery-links.test.tsx src/test/production-domain-landing.test.ts src/test/seo-contextual-internal-links.test.tsx src/test/request-hostname-client-graph-guard.test.ts src/test/v0-operating-loop-contract.test.ts src/test/seo-metadata.test.ts src/test/homepage-paddle-merchant-copy.test.ts src/test/brand-logo.test.ts src/test/route-manifest-sync.test.ts --reporter=dot --maxWorkers=4 --no-color
bunx vitest run src/test/root-entry src/test/landing- src/test/auth-sign-out-navigation-race.test.tsx src/test/production-domain-landing.test.ts src/test/seo-contextual-internal-links.test.tsx src/test/request-hostname-client-graph-guard.test.ts src/test/v0-operating-loop-contract.test.ts src/test/seo-metadata.test.ts src/test/homepage-paddle-merchant-copy.test.ts src/test/brand-logo.test.ts src/test/google-analytics- src/test/analytics-consent src/test/analytics-route-teardown.test.ts src/test/funnel-event-db-sink-hydration-race.test.tsx src/test/funnel-analytics.test.ts src/test/pricing-analytics-events.test.ts src/test/route-manifest-sync.test.ts src/test/alerts-route-quick-link-contract.test.tsx --reporter=dot --maxWorkers=4 --no-color
curl -sS http://127.0.0.1:8080/
files_touched: docs/agents/handoffs/SEO-APEX-FIRST-HTML-20261225.md, src/components/RootEntry.tsx, src/routes/index.tsx, src/test/root-entry-lazy-hydration.test.tsx, src/test/root-entry-server-visibility.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Native save/retrieve local run is BLOCKED here: docker and supabase are not installed, so the disposable local backend cannot start. That job is supplemental to the 39 required contexts. On e5eceb5d the dependency scan failed on axios/domutils/hono/parse5 advisories; after merging base, bun run check:deps reported OK. The push-event Secret scan on 896613adb failed because its range e5eceb5d..896613adb included base commit 8f3bc0ad in src/test/ecowitt-http-receiver-guard.test.ts; the pull_request Secret scan of base..head found no leaks, and this PR may not edit that locked test. Required CI at the new head is NOT_MEASURED until the push finishes. Independent review and founder approval of the current commit remain open. Keep auto-merge off. Deployment requires separate approval.
open_questions: None for this scoped refresh.
gotchas: The session read and private views use fixtures. Live sign-in, field speed and indexing remain unmeasured. Shared router code grew by about 1 KiB compressed. Guides, Quick Log and Help retained their request counts and loaded neither Landing nor the dashboard. Three storage-spy assertions fail on Node 26 on both the prior and revised code and pass on Node 24. The 2026-12-30 local homepage fetch of the running dev server returned one visible h1 and the /quick-log, /guides and /help anchors with no Loading fallback.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 | https://verdantgrowdiary.com/ | https://pagespeed.web.dev/analysis/https-verdantgrowdiary-com/qq63y8vn22h0isygge68dr?form_factor=mobile | #2851 | #3280 | #3293
artifacts: Local controlled hydration regression, merged-tree typecheck/lint/build, and a 2026-12-30 SSR fetch of /. No private data or credentials.
reviewer_seat: Pending independent reviewer. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Open. No merge of the PR, deployment, credential, setting, authentication policy, tracking rule or database change.
claimed_by: Codex, 2026-12-25 10:25 UTC
owner: Codex for this PR only
last_updated: 2026-12-30 05:30 UTC
```

## Resume note

```text
task: SEO-APEX-FIRST-HTML-20261225 | Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
branch: codex/seo-home-ssr-visibility
head: e930ce84365282597038eef2115d460fa71f40d6 (second local merge before this handoff commit, 2026-12-30 05:30 UTC. The pushed head is the handoff commit on this branch.)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
done: Merged origin/verdant-grow-diary first at 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c and again at 0693726d8e1b7e83392f07832f9c31a11a3a01ff with normal merge commits. No conflicts. Kept the synchronous server Landing import, RootEntry route registration, and Landing preload skip. Base still lazy-loads Landing, so the PR is not superseded.
verified: After the first merge, bun run check:deps OK, bun run typecheck PASS, bun run typecheck:tsgo PASS, bun run lint 0 errors, 2483 existing warnings, bun run build PASS, focused Vitest 11 files 102 passed 14 skipped, broader handoff suite 45 files 429 passed 14 skipped, and local GET / returned one h1 and the Quick Log, guides and help anchors with no Loading text. After the second merge, the two PR test files passed 7 tests, typecheck passed, and check:deps stayed OK.
not_done: Native save/retrieve local backend run BLOCKED (no docker, no supabase CLI). Required CI at the new head NOT_MEASURED until push. No authenticated production session test, independent review, production release, live speed measurement of this change, or confirmed indexing improvement.
next: Push this branch normally, then recheck required CI at the new head. Independent review follows.
holds: Required CI, independent review and founder approval of the current commit remain open. Keep auto-merge off. Deployment requires separate approval.
```

## 2026-12-30 refresh

Merged `verdant-grow-diary` into `codex/seo-home-ssr-visibility` from expected head `e5eceb5d564b66aa5efafdc4b81fd6b64dc264a3`, first at `36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c` and again at `0693726d8e1b7e83392f07832f9c31a11a3a01ff` after the deploy branch moved. Both merges used the ort strategy and produced no conflicts. Files changed versus the new base remain the five PR files listed above. The public homepage still needs this change: base `RootEntry` still lazy-loads `Landing`.
