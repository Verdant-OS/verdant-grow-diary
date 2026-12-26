# SEO-APEX-FIRST-HTML-20261225

```text
TASK SEO-APEX-FIRST-HTML-20261225  priority: other  status: OPEN
goal: Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
why: On c981bbcb the apex serves a loading fallback and a hidden React fragment with the only h1 and all 21 anchors. Of 68 sitemap pages, only the homepage hides its heading this way. Three mobile PageSpeed runs measured 6.2 to 6.6 s for the largest paint. The timing effect of this change is unmeasured.
branch: codex/seo-home-ssr-visibility
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-home-ssr-visibility verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-home-ssr-visibility && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
head_sha: e8f30b03a1508a6de9f282638211af37325b9dcd (remote before this test-only revision, 2026-12-25 13:59 UTC. See the PR resume note for the resulting commit.)
state: Open for review. Test-only follow-up for the real sign-in provider and Landing.
current_step: Node 24 ran 43 suites with 419 passes and 14 legacy index.html skips. ESLint and Prettier on Git file contents, tsgo and production build passed. At 390 and 1366 px the local Worker kept the heading and all 21 links visible with scripts disabled, enabled and the Landing download held for 1.8 s. Hydration reused the heading, the FAQ expanded and no private bundles or hydration errors appeared. The hydration cases use the real AuthProvider and Landing with a simulated session read. The six tests cover signed-out tracking, immediate and delayed cached sign-in, navigation from onboarding and unavailable or invalid timing data. No production session or analytics endpoint was used.
next_action: Verify the current PR head and CI, then recheck the delayed download and cached-session transition in independent review. Follow the release check only after separate approval.
post_merge_check: After a separately approved release verify the deployed SHA and inspect the first response to /. Confirm the public h1 and direct Quick Log, guides and help anchors are visible without scripts, then hydrate, check signed-in routing and rerun mobile PageSpeed.
active_writer: Codex on this PR only
decisions: Render the landing page synchronously on the server. Register RootEntry directly on the homepage so TanStack can await its browser preload before hydration. Skip preloading Landing when the initial document was a different page. Preserve the lazy private components, session policy, copy, metadata and analytics rules. Replace the earlier test doubles for the provider and public page with the actual components. Delay the import and the session response independently.
tried_and_rejected: The prior split passed the server-only test but replaced the heading and links with Loading during a delayed import. Five of the six current cases failed on 45b6af79. A component-only workaround added 41 script requests. Direct route registration kept Landing separate and used 108 scripts versus 110 previously in the isolated homepage check.
commands: node node_modules/vitest/vitest.mjs run src/test/root-entry src/test/landing- src/test/auth-sign-out-navigation-race.test.tsx src/test/production-domain-landing.test.ts src/test/seo-contextual-internal-links.test.tsx src/test/request-hostname-client-graph-guard.test.ts src/test/v0-operating-loop-contract.test.ts src/test/seo-metadata.test.ts src/test/homepage-paddle-merchant-copy.test.ts src/test/brand-logo.test.ts src/test/google-analytics- src/test/analytics-consent src/test/analytics-route-teardown.test.ts src/test/funnel-event-db-sink-hydration-race.test.tsx src/test/funnel-analytics.test.ts src/test/pricing-analytics-events.test.ts src/test/route-manifest-sync.test.ts src/test/alerts-route-quick-link-contract.test.tsx --reporter=dot --maxWorkers=4 --no-color
node node_modules/eslint/bin/eslint.js src/components/RootEntry.tsx src/routes/index.tsx src/test/root-entry-lazy-hydration.test.tsx src/test/root-entry-server-visibility.test.tsx --max-warnings 0
node node_modules/prettier/bin/prettier.cjs --check src/components/RootEntry.tsx src/routes/index.tsx src/test/root-entry-lazy-hydration.test.tsx src/test/root-entry-server-visibility.test.tsx
bun run typecheck:tsgo
bun run build
files_touched: docs/agents/handoffs/SEO-APEX-FIRST-HTML-20261225.md, src/components/RootEntry.tsx, src/routes/index.tsx, src/test/root-entry-lazy-hydration.test.tsx, src/test/root-entry-server-visibility.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: On e8f30b03 the dependency scan still failed. A separate CI test for Field Notebook could not find the Save again button. All eight tests in that unchanged file passed in isolation. No CI rerun requested. Required CI, independent review and founder approval of the current commit remain open. Resolve the shared dependency issue separately. Keep auto-merge off. Deployment requires separate approval.
open_questions: None for this scoped review response.
gotchas: The session read and private views use fixtures. Live sign-in, field speed and indexing remain unmeasured. Shared router code grew by about 1 KiB compressed. Guides, Quick Log and Help retained their request counts and loaded neither Landing nor the dashboard. Three storage-spy assertions fail on Node 26 on both the prior and revised code and pass on Node 24.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 | https://verdantgrowdiary.com/ | https://pagespeed.web.dev/analysis/https-verdantgrowdiary-com/qq63y8vn22h0isygge68dr?form_factor=mobile | #2851 | #3280 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3292#discussion_r5054799050 | https://github.com/Verdant-OS/verdant-grow-diary/pull/3292#discussion_r5055191084 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51789124910/job/160106103915 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51789124929/job/160106105509
artifacts: Local controlled hydration regression and isolated compiled Worker comparisons at both viewport sizes. No private data or credentials.
reviewer_seat: Pending independent reviewer. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Open for review. No merge, deployment, credential, setting, authentication policy, tracking rule or database change.
claimed_by: Codex, 2026-12-25 10:25 UTC
owner: Codex for this PR only
last_updated: 2026-12-25 13:59 UTC
```

## Resume note

```text
task: SEO-APEX-FIRST-HTML-20261225 | Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
branch: codex/seo-home-ssr-visibility
head: e8f30b03a1508a6de9f282638211af37325b9dcd (remote before this test-only revision, 2026-12-25 13:59 UTC. See the PR resume note for the resulting commit.)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
done: Render the landing page synchronously on the server. Register RootEntry directly on the homepage so TanStack can await its browser preload before hydration. Skip preloading Landing when the initial document was a different page. Preserve the lazy private components, session policy, copy, metadata and analytics rules. Replace the earlier test doubles for the provider and public page with the actual components. Delay the import and the session response independently.
verified: Node 24 ran 43 suites with 419 passes and 14 legacy index.html skips. ESLint and Prettier on Git file contents, tsgo and production build passed. At 390 and 1366 px the local Worker kept the heading and all 21 links visible with scripts disabled, enabled and the Landing download held for 1.8 s. Hydration reused the heading, the FAQ expanded and no private bundles or hydration errors appeared. The hydration cases use the real AuthProvider and Landing with a simulated session read. The six tests cover signed-out tracking, immediate and delayed cached sign-in, navigation from onboarding and unavailable or invalid timing data. No production session or analytics endpoint was used.
not_done: No authenticated production session test, independent review, production release, live speed measurement of this change, or confirmed indexing improvement.
next: Verify the current PR head and CI, then recheck the delayed download and cached-session transition in independent review. Follow the release check only after separate approval.
holds: Required CI, independent review and founder approval of the current commit remain open. Resolve the shared dependency issue separately. Keep auto-merge off. Deployment requires separate approval.
```
