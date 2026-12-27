# SEO-TEST-POSTHOG-20261227

```text
TASK SEO-TEST-POSTHOG-20261227  priority: P2  status: OPEN

goal: Keep PostHog traffic local in all six consent and GA4 browser suites.
why: The suites serve a local app under the production collection hostname. After consent, the PostHog SDK can queue events while a test navigates or closes a tab. The Google tag interception does not cover those requests.
branch: codex/seo-test-posthog-20261227
base: verdant-grow-diary @ 2cf6855d411c48ee160d580a6c380b430ec151c8
checkout: git fetch origin codex/seo-test-posthog-20261227 verdant-grow-diary && git switch --detach origin/codex/seo-test-posthog-20261227 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3322
head_sha: d4b45067fb584ee982c28457c6c093c62f34df50 (verified 2026-12-27 22:25 UTC before this commit). See the PR description and Resume here comment for the resulting commit.
state: Implemented and checked locally. Confirm the status and latest commit on the linked PR before resuming.
current_step: Register the PostHog guard in the common collection-host setup for all six suites, including the automated-browser control. Register it on the warm-up page before its first navigation. Keep attempted SDK imports observable and block the Vite SDK request before it queues unload beacons. Also block direct calls to PostHog hosts and the configured HTTPS origin. All six individual browser specs match the base byte for byte.
verification: Before the change, the five new regressions failed for the four uncovered suites and the separate warm-up context. All 21 isolation tests now pass, including the checks that load each suite’s setup. The 23-file run passed 305 tests, with just the committed client-key assertion omitted because the isolated copy excludes .env. All four startup checks passed in the base CI run at https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/52158220909/job/161284754889. Formatting, lint, application and strict browser-test type checks passed. The full GitHub suite waits for ready status. In local browser checks, all 36 cases across six suites passed at normal speed and the same 36 passed with a 1.25 second delay before closing each tab. The disposable collector saw no connections in either run. There were no skips or retries.
next_action: Read the checks on the latest commit. An independent reviewer must assess the whole change before acceptance.
post_merge_check: Check the six mocked suites and the isolation regression tests on the merged revision. Use a loopback collector to confirm that tab closure produces no outbound PostHog traffic. Reopen with Codex on failure.
active_writer: Codex
decisions: The owner approved extending this draft from two suites to all six after the overlap was flagged for #1751, #2693, #2714 and #3226. The browser suites share one collection-host setup. Protect each test context and the separate warm-up page. Preserve the existing assertions, proxy routing, automation checks, consent behavior and workflows.
tried_and_rejected: Collector interception alone missed page-leave traffic. A sendBeacon wrapper was unreliable on repeat runs. The original two-suite guard left four other suites exposed. The shared hook covers all six and avoids duplicate guards in individual specs.
commands:
  node node_modules/vitest/vitest.mjs run src/test/e2e-posthog-isolation.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/test/analytics-consent.test.ts src/test/analytics-consent-banner-compact.test.tsx src/test/analytics-consent-banner-layout.test.tsx src/test/analytics-consent-banner-sheet-reach-rules.test.tsx src/test/analytics-consent-fresh-document-and-reconsent.test.ts src/test/analytics-consent-revocation-teardown.test.ts src/test/analytics-consent-runtime.test.ts src/test/e2e-posthog-isolation.test.ts src/test/google-analytics-automated-browser.test.ts src/test/google-analytics-collection-host-proxy.test.ts src/test/google-analytics-host-guard.test.tsx src/test/google-analytics-loader-arguments-queue.test.ts src/test/google-analytics-measurement-id-e2e-parity.test.ts src/test/google-analytics-measurement-id.test.ts src/test/google-analytics-route-change.test.tsx src/test/google-analytics-static-safety.test.ts src/test/google-analytics-tag-presence.test.ts src/test/posthog-analytics-rules.test.ts src/test/posthog-consent-client.test.ts src/test/posthog-consent-runtime-wiring.test.ts src/test/posthog-env-consent-startup.test.ts src/test/posthog-pageleave-web-vitals.test.ts src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check e2e/utils/googleAnalyticsCollectionHost.ts e2e/utils/analyticsConsent.ts e2e/utils/blockPostHogRequests.ts src/test/e2e-posthog-isolation.test.ts
  node node_modules/eslint/bin/eslint.js e2e/utils/googleAnalyticsCollectionHost.ts e2e/utils/analyticsConsent.ts e2e/utils/blockPostHogRequests.ts src/test/e2e-posthog-isolation.test.ts
  node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
  node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler --types node e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts e2e/google-analytics-tag-smoke.spec.ts e2e/google-analytics-gtag-config-runtime.spec.ts e2e/google-analytics-connector-measurement-id-override.spec.ts e2e/google-analytics-automated-browser.spec.ts e2e/utils/googleAnalyticsCollectionHost.ts e2e/utils/analyticsConsent.ts e2e/utils/blockPostHogRequests.ts
  node node_modules/@playwright/test/cli.js test e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts e2e/google-analytics-tag-smoke.spec.ts e2e/google-analytics-gtag-config-runtime.spec.ts e2e/google-analytics-connector-measurement-id-override.spec.ts e2e/google-analytics-automated-browser.spec.ts --project=chromium-mocked --project=webkit-mocked --workers=1
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
files_touched: docs/agents/handoffs/SEO-TEST-POSTHOG-20261227.md, e2e/utils/googleAnalyticsCollectionHost.ts, e2e/utils/analyticsConsent.ts, e2e/utils/blockPostHogRequests.ts, src/test/e2e-posthog-isolation.test.ts
files_remaining: None planned.
blockers: No implementation blocker. CI and independent review are separate. The owner controls release.
open_questions: None for the approved scope.
gotchas: Keep external access blocked. For the separate connection check, point VITE_POSTHOG_HOST in both the test runner and local Vite server at a disposable HTTPS listener on loopback. Supply a dummy SDK key. Record accepted sockets through tab closure, including a second run with each tab open 1.25 seconds longer. The local run used Edge for Chromium, Playwright WebKit and the installed Vite CLI directly for the connector override. The host and proxy settings in the repo stay unchanged. Use the full unit command below in a normal checkout. The isolated copy used --testNamePattern '^(?!.*keeps a non-empty public client key in the committed env file).*$' to omit just the missing file assertion.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/1751 https://github.com/Verdant-OS/verdant-grow-diary/pull/2693 https://github.com/Verdant-OS/verdant-grow-diary/issues/2714 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/52158220909/job/161284754889 https://github.com/Verdant-OS/verdant-grow-diary/pull/3226 https://github.com/Verdant-OS/verdant-grow-diary/pull/3322/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3322/files
reviewer_seat: Eligible independent reviewer excluding the author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: Local checks recorded above. Read GitHub for the review state. No production changes or external submissions.
claimed_by: Codex, 2026-12-27 22:16 UTC
owner: Codex
last_updated: 2026-12-27 22:25 UTC, by Codex
```
