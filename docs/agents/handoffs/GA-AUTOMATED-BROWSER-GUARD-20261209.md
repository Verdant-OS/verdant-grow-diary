# GA-AUTOMATED-BROWSER-GUARD-20261209

```text
TASK GA-AUTOMATED-BROWSER-GUARD-20261209  priority: P2  status: OPEN
goal: Google Analytics never loads in a browser that reports automation (navigator.webdriver === true, or a HeadlessChrome user agent), even on verdantgrowdiary.com with consent granted.
why: GA4 property 536651719 counted about 3,370 one-second "visitors" from Nov 1 to Nov 16 2026 (Direct, Chrome 96%, US 92%, Des Moines 70%), every public guide page swept evenly, then a cliff on Nov 16-17. PostHog and Ahrefs saw a few real people a day. A read-only trace on 2026-12-09 found no GitHub workflow or account routine that matches; the crawler is outside, ran Chrome, and accepted the consent banner. Nothing in the app skipped GA for automated browsers. Matthew said "Draft the PR" (2026-12-09 06:13 UTC).
branch: claude/project-thread-l7fx8r
base: verdant-grow-diary at 3b81f47a4fb5b85a997952a1c3985b62a1b3460b
checkout: git fetch origin claude/project-thread-l7fx8r && git switch claude/project-thread-l7fx8r
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3226 (#3226, ready for review since 2026-12-09 06:58 UTC)
head_sha: reviewed head b6dafc16eac8e0288d03c323b8ee5647ea0c17de: 38 of 39 required checks pass and 1 is the expected skip (Claude locked paths, off claude-slice/); GA E2E 12/12 on chromium and webkit (push run 48243563781). The earlier head 3e6e3fe88a9ba310d13d189cf3ae4fb8dbb42916 measured the same: 38 pass + 1 expected skip. The commit that adds this line moves the head, so verify the current head on the PR before relying on any review or CI result
state: pushed; PR open and ready for review
next_action: (1) CI at the new head; (2) Reviewer A and Reviewer C re-review at the new head (Matthew routes them); (3) Matthew's per-item yes naming the PR, the SHA and the scorer-locked files (package.json, e2e/utils/googleAnalyticsCollectionHost.ts); (4) the Merge Steward queues it; (5) Matthew publishes.
post_merge_check: after live /version.json reports the merge SHA: in an ordinary Chrome on verdantgrowdiary.com, Accept analytics loads gtag.js once; in a Playwright or headless Chrome with consent pre-granted, no googletagmanager.com request is made. Then watch GA4 for a week: no return of the Direct / 1-second / Des Moines pattern.
decisions: (1) One choke point: the guard sits in loadGoogleAnalytics after the host gate, so page views, pricing and feed-log events all no-op (no gtag stub exists). (2) Only signals the browser reports itself: webdriver === true and a case-sensitive "HeadlessChrome/" token. No IP, bot-list or UA-sniffing heuristics. (3) The GA kill switch (ga-disable-<id>) is set for an automated browser, as for a non-production host. (4) The existing GA e2e specs run in Playwright, where webdriver is true; the shared collection-host helper now reports webdriver false for them so their assertions are unchanged, and a new spec keeps webdriver on to prove the guard.
behavior_change: in an automated browser GA no longer loads after consent. Ordinary browsers are unchanged. PostHog, Ahrefs, Cloudflare and Vercel analytics are unchanged.
not_in_scope: PostHog or Ahrefs automation guards (offered to Matthew, not done). GA4 Admin filters. Copy. Schema, RLS, auth, edge functions.
known_limit: a crawler that hides webdriver and uses a normal user agent still loads GA.
scorer_lock: no existing assertion changed. e2e/utils/googleAnalyticsCollectionHost.ts gained an init script and an opt-out option; package.json e2e:ga lists the new spec and adds e2e:ga-automated-browser.
tests: src/test/google-analytics-automated-browser.test.ts (rules cases; loader with webdriver true, HeadlessChrome UA, and an ordinary browser); e2e/google-analytics-automated-browser.spec.ts (Playwright clicks Accept in the tested document and checks the stored "granted"; with real webdriver: no tag, no gtag, no GA request; control with webdriver false: tag loads once).
not_measured: vitest, typecheck, lint, build and Playwright all BLOCKED locally: bun install --frozen-lockfile fails with 403 on Lovable-mirror tarballs; no npm fallback used. The rules cases were checked with node --experimental-strip-types (9/9). CI is the code evidence.
commands: bunx vitest run src/test/google-analytics-automated-browser.test.ts src/test/google-analytics-host-guard.test.tsx src/test/google-analytics-collection-host-proxy.test.ts; bun run e2e:ga:chromium; bun run typecheck
files_touched: src/lib/automatedBrowserRules.ts (new); src/lib/googleAnalyticsLoader.ts; src/test/google-analytics-automated-browser.test.ts (new); e2e/google-analytics-automated-browser.spec.ts (new); e2e/utils/googleAnalyticsCollectionHost.ts; package.json (scripts only); this file
files_remaining: none for this slice
blockers: local dependency install (see not_measured)
open_questions: none
links: task "Find out why site traffic numbers disagree"; working notes /mnt/project-files/.task-notes/cmsg_01P7pGxx3V5wxVuLXvJUxaGsSrBNMMhUnD3t1xPky866Qh/working-notes.md
reviewer_seat: Reviewer A PASS (0/0/2) and Reviewer C FAIL on the gate only, code PASS-with-P2 (P2-1: this file said 39/39 required checks; fixed by the commit that adds this line), both at b6dafc16eac8e0288d03c323b8ee5647ea0c17de. Reviewer C's three P3s are marked optional and not fixed here.
reviewer_sha: b6dafc16eac8e0288d03c323b8ee5647ea0c17de (stale once this commit lands; re-review owed at the new head)
session_state: Claude thread session for the traffic-numbers task; no routines, no paused workflows. Pending human decisions: merge yes with the scorer-lock unlocks; publish.
claimed_by: Claude (traffic-numbers thread session), 2026-12-09
owner: Claude (traffic-numbers thread session)
last_updated: 2026-12-09, by Claude (traffic-numbers thread session)
```
