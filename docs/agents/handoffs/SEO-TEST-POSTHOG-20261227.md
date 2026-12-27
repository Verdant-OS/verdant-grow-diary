# SEO-TEST-POSTHOG-20261227

```text
TASK SEO-TEST-POSTHOG-20261227  priority: P2  status: OPEN

goal: Prevent the consent and GA4 configuration browser tests from sending requests to PostHog.
why: These tests load the app on a locally routed diary hostname and exercise consent. A granted test session can reach the real PostHog collector. The existing Google tag route does not handle PostHog.
branch: codex/seo-test-posthog-20261227
base: verdant-grow-diary @ 2cf6855d411c48ee160d580a6c380b430ec151c8
checkout: git fetch origin codex/seo-test-posthog-20261227 verdant-grow-diary && git switch --detach origin/codex/seo-test-posthog-20261227 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3322
head_sha: 9fc731a3056c9c5b37934641cd465efa886b8fae (verified 2026-12-27 22:01 UTC before this commit). See the PR description and Resume here comment for the resulting commit.
state: Implemented and checked locally. Confirm the status and latest commit on the linked PR before resuming.
current_step: Install a browser-context route in the two suites before navigation, including the separate GA4 warm-up context. Reject the Vite request for posthog-js.js before the SDK can queue page-leave beacons. Block direct calls to PostHog hosts and a configured HTTPS collector as well. Attempted requests remain visible to the existing beta-page checks. The original consent and GA4 assertions are unchanged.
verification: The two local browser projects passed all 14 cases with no retries or skips. Three consecutive runs produced no connections to a disposable local collector. The original tests passed while reaching that same local listener. The unit run passed 300 tests in 23 files, including 16 new isolation tests that exercise both suites’ setup hooks. One existing check reads the committed .env file. The isolated copies omit that file, so that check was excluded after confirming the missing file. The base CI job linked below passed all four tests in posthog-env-consent-startup.test.ts. The full suite waits for ready status. Formatting, lint, application types and separate strict checks of the browser specs passed.
next_action: Read the checks on the latest commit. An independent reviewer must assess the whole change before acceptance.
post_merge_check: Check that both browser suites pass on the merged revision and the isolation test catches attempts to forward PostHog traffic. No production test event is required. Reopen with Codex on failure.
active_writer: Codex
decisions: The owner approved a separate test-only draft for the overlap with #2693 and #2714. Use only test code. Cover first navigation, warm-up, reloads and new tabs. Preserve the Google tag and beta-page checks. Leave production tracking, consent, CI settings and data untouched.
tried_and_rejected: Blocking collector requests alone still allowed local connections during page teardown. Wrapping sendBeacon alone also missed attempts in a repeat run. Blocking the SDK request in the test context stops it before initialization and leaves consent logic intact.
commands:
  node node_modules/vitest/vitest.mjs run src/test/e2e-posthog-isolation.test.ts
  node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/test/analytics-consent.test.ts src/test/analytics-consent-banner-compact.test.tsx src/test/analytics-consent-banner-layout.test.tsx src/test/analytics-consent-banner-sheet-reach-rules.test.tsx src/test/analytics-consent-fresh-document-and-reconsent.test.ts src/test/analytics-consent-revocation-teardown.test.ts src/test/analytics-consent-runtime.test.ts src/test/e2e-posthog-isolation.test.ts src/test/google-analytics-automated-browser.test.ts src/test/google-analytics-collection-host-proxy.test.ts src/test/google-analytics-host-guard.test.tsx src/test/google-analytics-loader-arguments-queue.test.ts src/test/google-analytics-measurement-id-e2e-parity.test.ts src/test/google-analytics-measurement-id.test.ts src/test/google-analytics-route-change.test.tsx src/test/google-analytics-static-safety.test.ts src/test/google-analytics-tag-presence.test.ts src/test/posthog-analytics-rules.test.ts src/test/posthog-consent-client.test.ts src/test/posthog-consent-runtime-wiring.test.ts src/test/posthog-env-consent-startup.test.ts src/test/posthog-pageleave-web-vitals.test.ts src/test/v0-operating-loop-contract.test.ts
  node node_modules/prettier/bin/prettier.cjs --check e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts e2e/utils/blockPostHogRequests.ts src/test/e2e-posthog-isolation.test.ts
  node node_modules/eslint/bin/eslint.js e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts e2e/utils/blockPostHogRequests.ts src/test/e2e-posthog-isolation.test.ts
  node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
  node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler --types node e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts e2e/utils/blockPostHogRequests.ts
  node node_modules/@playwright/test/cli.js test e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts --project=chromium-mocked --project=webkit-mocked --workers=1
  node scripts/assert-docs-safety.mjs
  node scripts/assert-release-docs-safety.mjs
  node scripts/assert-validation-docs-consistency.mjs
files_touched: docs/agents/handoffs/SEO-TEST-POSTHOG-20261227.md, e2e/analytics-consent-gate.spec.ts, e2e/google-analytics-config-uniqueness.spec.ts, e2e/utils/blockPostHogRequests.ts, src/test/e2e-posthog-isolation.test.ts
files_remaining: None planned.
blockers: No implementation blocker. CI and independent review are separate. The owner controls release.
open_questions: None for the approved scope.
gotchas: Use a credential-free local Vite server on port 5173 with external networking blocked. Use a dummy SDK key and set VITE_POSTHOG_HOST in both runner and server to a local HTTPS listener. Count connections at that listener, including during tab closure. The local run used the repository desktop profiles with Edge for Chromium and Playwright WebKit. Local copies without .env omit just the committed client key assertion. Keep the beta request listener so a premature SDK import remains observable.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/2693 https://github.com/Verdant-OS/verdant-grow-diary/issues/2714 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/52158220909/job/161284754889 https://github.com/Verdant-OS/verdant-grow-diary/pull/3322/checks
artifacts: https://github.com/Verdant-OS/verdant-grow-diary/pull/3322/files
reviewer_seat: Eligible independent reviewer excluding the author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: Local checks recorded above. Read GitHub for the review state. No production changes or external submissions.
claimed_by: Codex, 2026-12-27 21:40 UTC
owner: Codex
last_updated: 2026-12-27 22:01 UTC, by Codex
```
