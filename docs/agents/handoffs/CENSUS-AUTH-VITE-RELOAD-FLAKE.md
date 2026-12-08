# CENSUS-AUTH-VITE-RELOAD-FLAKE

```text
TASK CENSUS-AUTH-VITE-RELOAD-FLAKE  priority: P2  status: OPEN
goal: Make the "Browser census (authenticated)" check stop failing at random, by fixing what actually causes the failures. The test itself stays as strict as it is now.
why: The check is red on the deploy branch tip (df8cd8b0, 2026-12-08 14:06 UTC run 48077582613) and blocks #3153. Over the last 60 deploy-branch runs of the Core Link and Form Census workflow (2026-11-28 to 2026-12-08), 17 failed, every one of them in the authenticated lane. Matthew's yes, 2026-12-08 19:02 UTC, timeline message cmsg_01P7pGxx3V5wxVuLXvJUxaGsCpgkQdHbtMjvY4zx2xacib: "Fix the flaky test". Coordinator scope: one new draft PR, real cause, no loosening, skipping or retry-wrapping, no billing.
branch: claude/project-thread-izqrrq (restarted from verdant-grow-diary at 8d3930931c9d8f5401aba0b9051ee14b123cf912 after #3154 merged)
base: verdant-grow-diary at 8d3930931c9d8f5401aba0b9051ee14b123cf912
symptoms (from the 17 red logs): (a) "the settled click sweep must not abort mocked reads" with /rest/v1/plants aborted (most runs, test :2052); (b) console error "Failed to load resource: 404" on /plants/<id> (test :2052), with the dev server warning "The file does not exist at node_modules/.vite/deps/<chunk>.js?v=<hash> which is in the optimize deps directory"; (c) batch test :2226 failing with "page.goto: net::ERR_ABORTED at /tents" or "page.evaluate: Execution context was destroyed, most likely because of a navigation".
hypothesis: CI starts a cold `bunx vite` dev server. Vite discovers some dependencies only when a route's code is first requested, re-runs its dependency optimizer, and when the optimized bundle hashes change it logs "optimized dependencies changed. reloading" and force-reloads every connected page (Vite 8.3.4, depsOptimizer runOptimizer -> fullReload). With --workers 2, one worker's first visit can reload the other worker's page mid-test. A reload aborts in-flight mocked reads (a), stale optimized chunks 404 (b, the preset sets ignoreOutdatedRequests: true), and navigations or evaluates are cut off (c). This is an inference until the probe run below shows the reload lines.
step_1_probe: a temporary diagnostic in vite.config.ts mirrors Vite's optimizer info lines to stderr on CI (Playwright pipes only stderr). It changes no app or test behavior. To be removed before review.
step_2_fix: chosen after the probe shows which dependencies are discovered late. Candidate: optimizeDeps.entries covering the route and page source so the startup scan finds every dependency and no mid-run re-optimization happens.
scorer_lock: playwright.config.ts, e2e/core-link-form-census.spec.ts and .github/workflows/core-link-form-census.yml are locked scorers; this slice does not edit them. vite.config.ts is not a scorer.
local_validation: BLOCKED. `bun install --frozen-lockfile` fails in this container (ProxyConnectFailed 403 on the Lovable registry tarballs in bun.lock), and node_modules here lacks @lovable.dev/vite-tanstack-config and Playwright. Evidence comes from CI on the draft PR.
files_touched: vite.config.ts (temporary probe); this file
blockers: none
active_writer: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs91KSCi5X1s95P7qy9LA2ww
claimed_by: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs91KSCi5X1s95P7qy9LA2ww, 2026-12-08 19:30 UTC
owner: Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs91KSCi5X1s95P7qy9LA2ww
pr: to be opened as a draft
gate: green required checks at the exact head, one independent exact-head review, Matthew's yes naming PR and SHA. UK Cheese merges. No merge or out-of-draft without Matthew's word.
last_updated: 2026-12-08, by Claude thread session cmsg_01P7pGxx3V5wxVuLXvJUxaGs91KSCi5X1s95P7qy9LA2ww
```
