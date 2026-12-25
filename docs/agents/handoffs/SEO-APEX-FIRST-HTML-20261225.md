# SEO-APEX-FIRST-HTML-20261225

```text
TASK SEO-APEX-FIRST-HTML-20261225  priority: other  status: OPEN
goal: Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
why: On c981bbcb the apex serves a loading fallback and a hidden React fragment with the only h1 and all 21 anchors. Of 68 sitemap pages, only the homepage hides its heading this way. Three mobile PageSpeed runs measured 6.2 to 6.6 s for the largest paint. The timing effect of this change is unmeasured.
branch: codex/seo-home-ssr-visibility
base: verdant-grow-diary
checkout: Before switching, run git fetch origin codex/seo-home-ssr-visibility verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-home-ssr-visibility && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: NOT_MEASURED before first checkpoint
head_sha: c981bbcb4156ca15e73e664894a001db76910333 (base verified 2026-12-25 10:24 UTC)
state: Ownership checkpoint only. No implementation on this commit.
current_step: Signed-out crawl and source verification complete.
next_action: Reproduce the hidden homepage with a cold render, then make the landing surface synchronous on the server. Check the Worker response and browser with scripts disabled and enabled.
post_merge_check: After a separately approved release verify the deployed SHA and inspect the first response to /. Confirm the public h1 and direct Quick Log, guides and help anchors are visible without scripts, then hydrate, check signed-in routing and rerun mobile PageSpeed.
active_writer: Codex on this draft only
decisions: Limit this draft to the public Landing module selection in RootEntry and a new cold server-render test. Keep authenticated navigation, lazy private chunks, client-side splitting, consent, metadata, landing copy, discovery links and the loading fallback intact.
tried_and_rejected: Changing fonts alone cannot reveal a hidden React stream fragment. Rendering private session data on the server or removing the dashboard loading fallback would violate the root contract.
commands: node node_modules/vitest/vitest.mjs run src/test/root-entry src/test/landing- src/test/auth-sign-out-navigation-race.test.tsx src/test/production-domain-landing.test.ts src/test/seo-contextual-internal-links.test.tsx --reporter=dot && bun run typecheck:tsgo && bun run build
files_touched: docs/agents/handoffs/SEO-APEX-FIRST-HTML-20261225.md
files_remaining: src/components/RootEntry.tsx, src/test/root-entry-server-visibility.test.tsx
blockers: Stay in draft. Required CI, an independent review and owner approval on the exact head are required before integration. A production release is separate.
open_questions: None for the scoped draft.
gotchas: Cover server output, signed-out hydration, existing signed-in transitions and split chunks. Visibility before scripts does not prove faster field metrics or indexing.
links: https://verdantgrowdiary.com/ | https://pagespeed.web.dev/analysis/https-verdantgrowdiary-com/qq63y8vn22h0isygge68dr?form_factor=mobile | #2851 | #3280
artifacts: Local signed-out checks. No private data in the branch.
reviewer_seat: Pending independent reviewer. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Draft only. No merge, release, credential, setting, analytics, authentication or database change.
claimed_by: Codex, 2026-12-25 10:24 UTC
owner: Codex for this draft only
last_updated: 2026-12-25 10:24 UTC
```
