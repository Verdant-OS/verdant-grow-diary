# SEO-TEST-POSTHOG-20261227

```text
TASK SEO-TEST-POSTHOG-20261227  priority: P2  status: OPEN

goal: Prevent the consent and GA4 configuration browser tests from sending requests to PostHog.
why: These tests load the app on a locally routed diary hostname and exercise consent. A granted test session can reach the real PostHog collector. The existing Google tag route does not handle PostHog.
branch: codex/seo-test-posthog-20261227
base: verdant-grow-diary @ 2cf6855d411c48ee160d580a6c380b430ec151c8
checkout: git fetch origin codex/seo-test-posthog-20261227 verdant-grow-diary && git switch --detach origin/codex/seo-test-posthog-20261227 && git rev-parse HEAD
pr: NOT_MEASURED before the first push
head_sha: 2cf6855d411c48ee160d580a6c380b430ec151c8 (verified 2026-12-27 21:40 UTC on the base before opening the branch).
state: Ownership record before implementation. Confirm the latest state on GitHub.
current_step: Exercise the interception locally with a simulated destination. Verify that both suites keep their original assertions.
verification: NOT_MEASURED. The branch starts with this handoff.
next_action: Exercise the interception locally with a simulated destination. Verify that both suites keep their original assertions.
post_merge_check: Check that both browser suites pass on the merged revision and the isolation test catches attempts to forward PostHog traffic. No production test event is required. Reopen with Codex on failure.
active_writer: Codex
decisions: The owner approved a separate test-only draft for the overlap with #2693 and #2714. Use only test code. Cover first navigation, warm-up, reloads and new tabs. Preserve the Google tag and beta-page checks. Leave production tracking, consent, CI settings and data untouched.
tried_and_rejected: No broader application or configuration change is required.
commands:
  node node_modules/vitest/vitest.mjs run src/test/e2e-posthog-isolation.test.ts
  node node_modules/@playwright/test/cli.js test e2e/analytics-consent-gate.spec.ts e2e/google-analytics-config-uniqueness.spec.ts --workers=1
files_touched: docs/agents/handoffs/SEO-TEST-POSTHOG-20261227.md
files_remaining: e2e/analytics-consent-gate.spec.ts, e2e/google-analytics-config-uniqueness.spec.ts, e2e/utils/blockPostHogRequests.ts, src/test/e2e-posthog-isolation.test.ts
blockers: No implementation blocker. CI and independent review are separate. The owner controls release.
open_questions: None for the approved scope.
gotchas: Run against a local server with disposable configuration and external network access blocked. Preserve collection-host routing and the beta-page request checks.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/2693 https://github.com/Verdant-OS/verdant-grow-diary/issues/2714
artifacts: No generated files to commit.
reviewer_seat: Eligible independent reviewer excluding the author and all repairers.
reviewer_sha: NOT_MEASURED
session_state: Preparing a separate draft. No production changes or external submissions.
claimed_by: Pending the initial PR comment.
owner: Codex
last_updated: 2026-12-27 21:40 UTC, by Codex
```
