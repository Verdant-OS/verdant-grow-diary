# SEO-APEX-FIRST-HTML-20261225

```text
TASK SEO-APEX-FIRST-HTML-20261225  priority: other  status: OPEN
goal: Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
why: On c981bbcb the apex serves a loading fallback and a hidden React fragment with the only h1 and all 21 anchors. Of 68 sitemap pages, only the homepage hides its heading this way. Three mobile PageSpeed runs measured 6.2 to 6.6 s for the largest paint. The timing effect of this change is unmeasured.
branch: codex/seo-home-ssr-visibility
base: verdant-grow-diary @ 50010d838bcb6472ec34cacaef7a2e3828328881
checkout: Before switching, run git fetch origin codex/seo-home-ssr-visibility verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-home-ssr-visibility && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
head_sha: 551a397b6bfbeaf746a2616cca2a39dc73ba25a6 (third local merge of origin/verdant-grow-diary 50010d838bcb6472ec34cacaef7a2e3828328881, 2026-12-30. The handoff commit that records this state is the next push.)
state: Open. Base merged three times with normal merge commits. Not superseded: origin/verdant-grow-diary still lazy-loads Landing behind Suspense in src/components/RootEntry.tsx.
current_step: The third merge was clean and changed only docs/agents/handoffs/ECOWITT-RECEIVER-ALWAYS-ON-20261227.md on the base. After that merge, the two PR test files passed 7 tests, typecheck passed, lint reported 0 errors and 3999 warnings, and build plus postbuild SEO validators passed. Native save/retrieve could not run locally because docker and the supabase CLI are absent. Push the same branch and wait for required CI at the new head.
next_action: Push codex/seo-home-ssr-visibility without force. Recheck required CI at the pushed head. Independent review and founder approval remain separate.
post_merge_check: After a separately approved release verify the deployed SHA and inspect the first response to /. Confirm the public h1 and direct Quick Log, guides and help anchors are visible without scripts, then hydrate, check signed-in routing and rerun mobile PageSpeed.
active_writer: Codex on this PR only
decisions: Render the landing page synchronously on the server. Register RootEntry directly on the homepage so TanStack can await its browser preload before hydration. Skip preloading Landing when the initial document was a different page. Preserve the lazy private components, session policy, copy, metadata and analytics rules. Keep this PR's two root-entry tests unchanged after the merges because they still passed against the current Landing footer links.
tried_and_rejected: The prior split passed the server-only test but replaced the heading and links with Loading during a delayed import. Five of the six current cases failed on 45b6af79. A component-only workaround added 41 script requests. Direct route registration kept Landing separate and used 108 scripts versus 110 previously in the isolated homepage check. No conflict resolution was needed on 2026-12-30.
commands: git fetch origin verdant-grow-diary && git merge --no-ff origin/verdant-grow-diary
bun run typecheck
bun run lint
bun run build
bunx vitest run src/test/root-entry-lazy-hydration.test.tsx src/test/root-entry-server-visibility.test.tsx --reporter=dot --maxWorkers=4 --no-color
files_touched: docs/agents/handoffs/SEO-APEX-FIRST-HTML-20261225.md, src/components/RootEntry.tsx, src/routes/index.tsx, src/test/root-entry-lazy-hydration.test.tsx, src/test/root-entry-server-visibility.test.tsx
files_remaining: None planned. Verify any new review findings before changes.
blockers: Native save/retrieve local run is BLOCKED here: docker and supabase are not installed, so the disposable local backend cannot start. That job is supplemental to the 39 required contexts. On head e76e7cdf05814169c95a19f75fbd91dfb548f69a the same job passed in CI. Required CI on e76e7cdf was 38 success and 1 skipped (Claude locked paths, expected outside claude-slice branches), with no required failure. Claude workflow syntax and policy tests failed on that head because curl to registry.npmjs.org reset the connection; that check is not one of the 39 required contexts. Required CI at the new head is NOT_MEASURED until the push finishes. Independent review and founder approval of the current commit remain open. Keep auto-merge off. Deployment requires separate approval.
open_questions: None for this scoped refresh.
gotchas: The session read and private views use fixtures. Live sign-in, field speed and indexing remain unmeasured. Shared router code grew by about 1 KiB compressed. Guides, Quick Log and Help retained their request counts and loaded neither Landing nor the dashboard. Three storage-spy assertions fail on Node 26 on both the prior and revised code and pass on Node 24. The 2026-12-30 local homepage fetch of the running dev server returned one visible h1 and the /quick-log, /guides and /help anchors with no Loading fallback.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 | https://verdantgrowdiary.com/ | https://pagespeed.web.dev/analysis/https-verdantgrowdiary-com/qq63y8vn22h0isygge68dr?form_factor=mobile | #2851 | #3280 | #3293
artifacts: Local controlled hydration regression, merged-tree typecheck/lint/build, and a 2026-12-30 SSR fetch of /. No private data or credentials.
reviewer_seat: Pending independent reviewer. Codex is an author.
reviewer_sha: NOT_MEASURED
session_state: Open. No merge of the PR, deployment, credential, setting, authentication policy, tracking rule or database change.
claimed_by: Codex, 2026-12-25 10:25 UTC
owner: Codex for this PR only
last_updated: 2026-12-30
```

## Resume note

```text
task: SEO-APEX-FIRST-HTML-20261225 | Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
branch: codex/seo-home-ssr-visibility
head: 551a397b6bfbeaf746a2616cca2a39dc73ba25a6 (third local merge before this handoff commit, 2026-12-30. The pushed head is the handoff commit on this branch.)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
done: Merged origin/verdant-grow-diary at 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c, again at 0693726d8e1b7e83392f07832f9c31a11a3a01ff, and again at 50010d838bcb6472ec34cacaef7a2e3828328881 with normal merge commits. No conflicts. Kept the synchronous server Landing import, RootEntry route registration, and Landing preload skip. Base still lazy-loads Landing, so the PR is not superseded.
verified: On e76e7cdf05814169c95a19f75fbd91dfb548f69a, required CI finished with 38 success, 1 skipped (Claude locked paths), and 0 required failures. Native save/retrieve passed in CI on that head. After the third merge, the two PR test files passed 7 tests, bun run typecheck passed, bun run lint reported 0 errors and 3999 warnings, and bun run build plus postbuild SEO validators passed.
not_done: Native save/retrieve local backend run BLOCKED (no docker, no supabase CLI). Required CI at the new head NOT_MEASURED until push. No authenticated production session test, independent review, production release, live speed measurement of this change, or confirmed indexing improvement.
next: Push this branch normally, then recheck required CI at the new head. Independent review follows.
holds: Required CI, independent review and founder approval of the current commit remain open. Keep auto-merge off. Deployment requires separate approval.
```

## 2026-12-30 refresh

Merged `verdant-grow-diary` into `codex/seo-home-ssr-visibility` from expected head `e5eceb5d564b66aa5efafdc4b81fd6b64dc264a3`, first at `36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c`, again at `0693726d8e1b7e83392f07832f9c31a11a3a01ff`, and again at `50010d838bcb6472ec34cacaef7a2e3828328881` after the deploy branch moved. All three merges used the ort strategy and produced no conflicts. The third base change was only the EcoWitt receiver handoff close. Files changed versus the new base remain the five PR files listed above. The public homepage still needs this change: base `RootEntry` still lazy-loads `Landing`.
