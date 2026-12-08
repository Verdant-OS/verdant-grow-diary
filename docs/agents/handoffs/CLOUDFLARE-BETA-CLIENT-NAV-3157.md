# CLOUDFLARE-BETA-CLIENT-NAV-3157

```text
TASK CLOUDFLARE-BETA-CLIENT-NAV-3157  priority: P2  status: OPEN
goal: After a visitor clicks the in-app Creator beta link on / or /how-ai-doctor-works, Cloudflare's Web Analytics beacon does not run or report on /creator-beta, so its "No analytics." line stays true (#3157).
why: #3035 stops Cloudflare injecting the beacon into the beta pages' own HTML (Cache-Control: no-transform), but a client navigation keeps the previous document and its beacon, which runs in SPA mode. tearDownAnalyticsForExcludedRoute had no Cloudflare handling.
branch: posthog-self-driving/fixanalytics-stop-cloudflare-beacon-06881a (name fixed by the PostHog Desktop run)
base: verdant-grow-diary at dd0383d5b82ec92fa97ac241fbb9ea3a5ee2fe13
checkout: git fetch origin posthog-self-driving/fixanalytics-stop-cloudflare-beacon-06881a && git switch posthog-self-driving/fixanalytics-stop-cloudflare-beacon-06881a
pr: see the draft PR for this branch
head_sha: read from the PR
state: pushed; draft PR open
current_step: draft PR opened
next_action: (1) required checks at the head once the PR leaves draft; (2) one independent exact-head review (exclude the PostHog Desktop author session); (3) Matthew's per-item yes naming the PR and SHA, then the Merge Steward queues it; (4) Matthew publishes.
post_merge_check: after live /version.json reports the merge SHA, open https://verdantgrowdiary.com/ in a browser, click "Creator and breeder beta", and confirm a full document load of /creator-beta with no request to cloudflareinsights.com after the click. Repeat from /how-ai-doctor-works.
active_writer: PostHog Desktop self-driving session for inbox report 01a23b1b-93be-708c-8c84-43be6b3ccedf
decisions: (1) Both links become plain <a href> (full page load). Under the modeled SPA beacon, the teardown reload alone still let the beacon report /creator-beta once, on pushState or pagehide. (2) The teardown also asks for a reload when a Cloudflare beacon (script[data-cf-beacon] from static.cloudflareinsights.com) is present on a no-analytics page, for any future client route into it. (3) Loop guard: no reload when the document loaded on a no-analytics page, or when the Navigation Timing load URL is unknown. (4) The check uses isNoAnalyticsPublicPath, not isExcludedAnalyticsPath, so the toolkit route gets no extra reload. (5) The existing persistedGrantWouldSurviveReload guard still wins.
tried_and_rejected: rewriting the document response in Playwright (route.fulfill) to inject the tag; Chromium then failed the dev server's module requests and the app did not hydrate, which made the click a full load and hid the leak. An init script injects the tag instead.
behavior_change: the two beta links do a full page load; a client navigation onto /creator-beta or /breeder-beta from a document with the Cloudflare beacon reloads the page.
not_in_scope: Cloudflare dashboard settings; copy; schema, RLS, auth, edge functions.
commands: bunx vitest run src/test/cloudflare-beacon-beta-teardown.test.ts src/test/analytics-creator-beta-route-isolation.test.ts src/test/analytics-route-teardown.test.ts src/test/seo-contextual-internal-links.test.tsx; E2E_BASE_URL=http://127.0.0.1:8080 bunx playwright test e2e/cloudflare-beacon-beta-navigation.spec.ts --project=chromium-mocked
tests: Playwright spec before the fix 2 failed (beacon tag still on /creator-beta); teardown only 2 failed (beacon reported /creator-beta); full fix 2 passed. Unit file before the fix 1 failed, 4 passed; with the fix 5 passed.
files_touched: src/lib/cloudflareWebAnalyticsBeacon.ts; src/lib/analyticsConsentRuntime.ts; src/pages/Landing.tsx; src/pages/HowAiDoctorWorks.tsx; src/test/cloudflare-beacon-beta-teardown.test.ts; e2e/cloudflare-beacon-beta-navigation.spec.ts; package.json (e2e:mocked-closure); this file
files_remaining: none
blockers: none
open_questions: whether the real Cloudflare beacon reports on pushState is inferred from its SPA mode, NOT_MEASURED against the vendor script.
gotchas: in the sandbox, port 8080 was taken, so the dev server ran on 8081. e2e/analytics-consent-gate.spec.ts fails 6 of 6 there with and without this change (production-host mapping).
reviewer_seat: not yet requested
reviewer_sha: none
session_state: no routines, no paused workflows. Pending human decisions: take out of draft; merge yes; publish.
claimed_by: PostHog Desktop self-driving session, 2026-12-03
owner: PostHog Desktop self-driving session
last_updated: 2026-12-03, by PostHog Desktop self-driving session (Claude)
```
