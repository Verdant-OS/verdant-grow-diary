# SEO-APEX-FIRST-HTML-20261225

```text
TASK SEO-APEX-FIRST-HTML-20261225  priority: other  status: OPEN
goal: Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
why: On c981bbcb the apex serves a loading fallback and a hidden React fragment with the only h1 and all 21 anchors. Of 68 sitemap pages, only the homepage hides its heading this way. Three mobile PageSpeed runs measured 6.2 to 6.6 s for the largest paint. The timing effect of this change is unmeasured.
branch: codex/seo-home-ssr-visibility
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-home-ssr-visibility verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-home-ssr-visibility && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
head_sha: 1ac54c9e40efd4753b7fff6b81529dc49732570e (remote implementation observed 2026-12-25 10:30 UTC, see PR for subsequent documentation-only head)
state: Draft, implementation pushed. Independent review pending.
current_step: Cold test failed on base with zero h1s. At 1ac54c9e, 20 suites, 156 passed and 14 legacy index.html checks skipped. ESLint, tsgo and clean production build passed. Local Worker response is 200 with a visible h1 and 21 anchors. At 390 and 1366 px, JS off and on, one Quick Log, guides and help link each, no overflow or hydration errors. With JS the FAQ expands. The full hero remains in a separate client Landing chunk. No private shell or dashboard chunks loaded in the public test.
next_action: Keep as draft. Check the exact head and current CI. Resolve shared dependency findings separately and obtain independent exact-head review. After approval and release, follow the production check.
post_merge_check: After a separately approved release verify the deployed SHA and inspect the first response to /. Confirm the public h1 and direct Quick Log, guides and help anchors are visible without scripts, then hydrate, check signed-in routing and rerun mobile PageSpeed.
active_writer: Codex on this draft only
decisions: Limit this draft to the public Landing module selection in RootEntry and a new cold server-render test. Keep authenticated navigation, lazy private chunks, client-side splitting, consent, metadata, landing copy, discovery links and the loading fallback intact.
tried_and_rejected: An import.meta.env.SSR conditional alone produced a re-export stub that bundled the public code with routes. Use TanStack’s server and client split. Font changes cannot reveal the hidden segment. Preserve the authenticated loading fallback.
commands: node node_modules/vitest/vitest.mjs run src/test/root-entry src/test/landing- src/test/auth-sign-out-navigation-race.test.tsx src/test/production-domain-landing.test.ts src/test/seo-contextual-internal-links.test.tsx src/test/request-hostname-client-graph-guard.test.ts src/test/v0-operating-loop-contract.test.ts src/test/seo-metadata.test.ts src/test/homepage-paddle-merchant-copy.test.ts src/test/brand-logo.test.ts --reporter=dot
node node_modules/eslint/bin/eslint.js src/components/RootEntry.tsx src/test/root-entry-server-visibility.test.tsx
bun run typecheck:tsgo
bun run build
files_touched: docs/agents/handoffs/SEO-APEX-FIRST-HTML-20261225.md, src/components/RootEntry.tsx, src/test/root-entry-server-visibility.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Dependency audit failed on five advisories also seen on earlier builds. No dependency changes here. Require independent review, owner approval on the exact head and separate release approval. Do not queue.
open_questions: None for the scoped draft.
gotchas: The public Worker test runs offline with third parties blocked. Mocked auth routing tests cover signed-in behavior. Live signed-in behavior on this draft, speed gains and indexing remain unmeasured.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 | https://verdantgrowdiary.com/ | https://pagespeed.web.dev/analysis/https-verdantgrowdiary-com/qq63y8vn22h0isygge68dr?form_factor=mobile | #2851 | #3280 | https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51770855287/job/160047628518
artifacts: Local cold-render regression, exact clean build, public Cloudflare Worker HTML and isolated browser checks. No credentials or user records.
reviewer_seat: Pending independent reviewer. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No merge, release, credential, setting, analytics, authentication or database change.
claimed_by: Codex, 2026-12-25 10:25 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 10:30 UTC
```

## Resume note

```text
task: SEO-APEX-FIRST-HTML-20261225 | Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
branch: codex/seo-home-ssr-visibility
head: 1ac54c9e40efd4753b7fff6b81529dc49732570e (remote, 2026-12-25 10:30 UTC)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
done: TanStack selects Landing synchronously on the server and lazy-loads it in the browser. No change to auth, copy, metadata, the protected shell or private data.
verified: Cold test failed on base with zero h1s. At 1ac54c9e, 20 suites, 156 passed and 14 legacy index.html checks skipped. ESLint, tsgo and clean production build passed. Local Worker response is 200 with a visible h1 and 21 anchors. At 390 and 1366 px, JS off and on, one Quick Log, guides and help link each, no overflow or hydration errors. With JS the FAQ expands. The full hero remains in a separate client Landing chunk. No private shell or dashboard chunks loaded in the public test.
not_done: No authenticated production session test, independent review, production release, live speed measurement of this change, or confirmed indexing improvement.
next: Keep as draft. Check the exact head and current CI. Resolve shared dependency findings separately and obtain independent exact-head review. After approval and release, follow the production check.
holds: Dependency audit failed on five advisories also seen on earlier builds. No dependency changes here. Require independent review, owner approval on the exact head and separate release approval. Do not queue.
```
