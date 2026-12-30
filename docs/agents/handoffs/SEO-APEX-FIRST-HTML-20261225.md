# SEO-APEX-FIRST-HTML-20261225

```text
TASK SEO-APEX-FIRST-HTML-20261225  priority: other  status: OPEN
goal: Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
why: On c981bbcb the apex serves a loading fallback and a hidden React fragment with the only h1 and all 21 anchors. Of 68 sitemap pages, only the homepage hides its heading this way. Three mobile PageSpeed runs measured 6.2 to 6.6 s for the largest paint. The timing effect of this change is unmeasured.
branch: codex/seo-home-ssr-visibility
base: verdant-grow-diary @ 50010d838bcb6472ec34cacaef7a2e3828328881
checkout: Before switching, run git fetch origin codex/seo-home-ssr-visibility verdant-grow-diary and verify the remote branch against head_sha, the live PR head and ancestry per docs/agents/HANDOFF_LOG.md. Stop on drift or a dirty worktree. Set VERIFIED_SHA to the verified full SHA. Run git switch codex/seo-home-ssr-visibility && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA". Only the active writer may then sync the base per the handoff protocol.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
head_sha: the pushed head is this handoff commit on codex/seo-home-ssr-visibility. The previous reviewed head was 626cf5f6270b953c1833e277f6c750bfe1be76f7.
state: Open. Base merged three times with normal merge commits. Not superseded: origin/verdant-grow-diary still lazy-loads Landing behind Suspense in src/components/RootEntry.tsx. Head 626cf5f6270b953c1833e277f6c750bfe1be76f7 was pushed and reviewed. This commit answers the two P2 findings on that head and does not merge base again.
current_step: Head 626cf5f6270b953c1833e277f6c750bfe1be76f7 is already pushed. Seat A review 6556363405 and Seat C review 6556365244 both posted P2 findings on that head. This commit updates this handoff and adds src/test/root-entry-route-unsplit.test.ts, which fails if src/routes/index.tsx no longer sets codeSplitGroupings to []. See checks on the current head.
next_action: See checks on the current head. Independent review of this new head and founder approval remain separate. Do not merge base again unless GitHub reports the pull request is not mergeable.
post_merge_check: After a separately approved release verify the deployed SHA and inspect the first response to /. Confirm the public h1 and direct Quick Log, guides and help anchors are visible without scripts, then hydrate, check signed-in routing and rerun mobile PageSpeed.
active_writer: Codex on this PR only
decisions: Render the landing page synchronously on the server. Register RootEntry directly on the homepage so TanStack can await its browser preload before hydration. Keep codeSplitGroupings empty so that preload stays on the route component. Skip preloading Landing when the initial document was a different page. Preserve the lazy private components, session policy, copy, metadata and analytics rules. Pin the empty grouping in a new test file rather than editing the two earlier root-entry tests.
tried_and_rejected: The prior split passed the server-only test but replaced the heading and links with Loading during a delayed import. Five of the six current cases failed on 45b6af79. A component-only workaround added 41 script requests. Direct route registration kept Landing separate and used 108 scripts versus 110 previously in the isolated homepage check. No conflict resolution was needed on 2026-12-30.
commands: bunx vitest run src/test/root-entry-route-unsplit.test.ts src/test/root-entry-lazy-hydration.test.tsx src/test/root-entry-server-visibility.test.tsx --reporter=dot --no-color
files_touched: docs/agents/handoffs/SEO-APEX-FIRST-HTML-20261225.md, src/components/RootEntry.tsx, src/routes/index.tsx, src/test/root-entry-lazy-hydration.test.tsx, src/test/root-entry-server-visibility.test.tsx, src/test/root-entry-route-unsplit.test.ts
files_remaining: None planned. Verify any new review findings before changes.
blockers: Native save/retrieve local run is BLOCKED here: docker and supabase are not installed. See checks on the current head for CI. Independent review of this new head and founder approval remain open. Keep auto-merge off. Deployment requires separate approval.
open_questions: None for this scoped refresh.
gotchas: The session read and private views use fixtures. Live sign-in, field speed and indexing remain unmeasured. Shared router code grew by about 1 KiB compressed. Guides, Quick Log and Help retained their request counts and loaded neither Landing nor the dashboard. Three storage-spy assertions fail on Node 26 on both the prior and revised code and pass on Node 24. The 2026-12-30 local homepage fetch of the running dev server returned one visible h1 and the /quick-log, /guides and /help anchors with no Loading fallback.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292 | https://verdantgrowdiary.com/ | https://pagespeed.web.dev/analysis/https-verdantgrowdiary-com/qq63y8vn22h0isygge68dr?form_factor=mobile | #2851 | #3280 | #3293
artifacts: Local revert proof for the route grouping pin, the two earlier root-entry tests, and a 2026-12-30 SSR fetch of /. No private data or credentials.
reviewer_seat: Seat A and Seat C reviewed 626cf5f6270b953c1833e277f6c750bfe1be76f7. This new head needs a fresh exact-head review. Codex is an author.
reviewer_sha: 626cf5f6270b953c1833e277f6c750bfe1be76f7 for the prior reviews only. The current head is unreviewed.
session_state: Open. No merge of the PR, deployment, credential, setting, authentication policy, tracking rule or database change.
claimed_by: Codex, 2026-12-25 10:25 UTC
owner: Codex for this PR only
last_updated: 2026-12-30
```

## Resume note

```text
task: SEO-APEX-FIRST-HTML-20261225 | Make the signed-out homepage heading and its navigation visible in the first server response without waiting for a script to reveal a hidden fragment.
branch: codex/seo-home-ssr-visibility
head: the pushed head is this handoff commit. Previous reviewed head: 626cf5f6270b953c1833e277f6c750bfe1be76f7.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3292
done: Merged origin/verdant-grow-diary at 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c, again at 0693726d8e1b7e83392f07832f9c31a11a3a01ff, and again at 50010d838bcb6472ec34cacaef7a2e3828328881 with normal merge commits. No conflicts. Kept the synchronous server Landing import, RootEntry route registration, and Landing preload skip. Base still lazy-loads Landing, so the PR is not superseded. Head 626cf5f6270b953c1833e277f6c750bfe1be76f7 was pushed and reviewed. This commit records that state and adds the route grouping pin.
verified: On 626cf5f6270b953c1833e277f6c750bfe1be76f7, see checks on that head. Locally, src/test/root-entry-route-unsplit.test.ts passed with codeSplitGroupings: [] present, failed with "expected undefined to deeply equal []" after that line was removed, failed with "expected [ [ 'component' ] ] to deeply equal []" after the value was changed, and passed again after the line was restored. The two earlier PR test files plus the new pin passed 8 tests after restore.
not_done: Native save/retrieve local backend run BLOCKED (no docker, no supabase CLI). See checks on the current head. No authenticated production session test, production release, live speed measurement of this change, or confirmed indexing improvement.
next: See checks on the current head. Independent review of this new head follows.
holds: Independent review and founder approval of the current commit remain open. Keep auto-merge off. Deployment requires separate approval. Do not merge base again unless GitHub reports the pull request is not mergeable.
```

## 2026-12-30 refresh

Merged `verdant-grow-diary` into `codex/seo-home-ssr-visibility` from expected head `e5eceb5d564b66aa5efafdc4b81fd6b64dc264a3`, first at `36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c`, again at `0693726d8e1b7e83392f07832f9c31a11a3a01ff`, and again at `50010d838bcb6472ec34cacaef7a2e3828328881` after the deploy branch moved. All three merges used the ort strategy and produced no conflicts. The third base change was only the EcoWitt receiver handoff close. Head `626cf5f6270b953c1833e277f6c750bfe1be76f7` was then pushed and reviewed. Seat A asked this handoff to stop saying the branch still needed that push. Seat C asked for a pin on `codeSplitGroupings: []`. This commit updates the handoff and adds `src/test/root-entry-route-unsplit.test.ts`. The public homepage still needs this change: base `RootEntry` still lazy-loads `Landing`.
