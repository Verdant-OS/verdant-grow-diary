# Signup event lost while PostHog loads

```text
TASK POSTHOG-SIGNUP-LOAD-WINDOW  priority: other  status: OPEN
goal: A consented first Google signup reaches PostHog as user_signed_up, so a weekly Signups insight counts it.
why: Cheek asked for a signup goal (2026-11-29). 60 days of project 545866 data hold one user_signed_up; a consented account made 2026-11-19 has none.
base: verdant-grow-diary @ 0ab8c041
branch: claude/project-thread-pta101
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3138 (ready for review; Cheek took it out of draft 2026-11-29 18:50 UTC)
owner: Claude thread session for task u3291573652ed9ec469a57ffb1aae7f21
claimed_by: Claude, 2026-11-29 18:55 UTC
cause: store/auth.tsx emits funnel "signup" on the OAuth return as soon as the session is set; posthogClient attaches its funnel listener only after the dynamic posthog-js import resolves, so the CustomEvent has no listener. The sessionStorage claim in oauthSignupFunnelRules stops any retry.
change: posthogClient holds user_signed_up (POSTHOG_LOAD_WINDOW_EVENTS) between a granted beginLoad and SDK ready, sends it once after init; stopCollection, a failed import and the test reset drop it. Nothing held before consent.
rejected: buffering every product event (reaches events the request did not name); replaying signup from account created_at on identify (new inference path, risk of double counts).
evidence: RED at 935bbc752f553efe87f914134c3c57cd4c698368 (the same cases then lived in src/test/posthog-consent-client.test.ts; they moved unchanged to src/test/posthog-signup-load-window.test.ts after Reviewer C P1) (tests + rules export, client unchanged): dispatched ci.yml run 46297100703 shard 26/32 "Tests 1 failed | 300 passed", the failing case is "sends a signup dispatched after the grant but before the SDK resolved, once". The new tests live in src/test/posthog-signup-load-window.test.ts and run in this PR's own CI at the head (Full test suite shards passed at 552fb71257260c98f7f0a2b0ff4e421b0491a29a, including shard 26/32). native save/retrieve (local backend) is red at that head and red on base 0ab8c041bc5a5c470409b9b3262592676b01801a (pre-existing, not caused by this PR). Local vitest BLOCKED: bun install --frozen-lockfile gets proxy 403 on the lockfile private registry tarballs.
reviewer_seat: independent non-author pass at the exact head. Reviewer C reviewed c063f388 (FAIL 1/2/2: P1 locked test files edited, P2 this file). The next head moves the new cases into a new test file, so scorer-lock --report --strict --base 0ab8c041 exits 0 and no unlock is needed. Seat A and Seat C passes at the new head, then Cheek's own-words yes naming the PR and full SHA. Author (this Claude thread) excluded.
next_action: confirm required CI at the new head, then Seat A and Seat C re-review there, then Cheek's yes naming PR and SHA. UK Cheese merges.
post_merge_check: next consented Google signup on production shows user_signed_up in project 545866; then create insight "Signups (weekly)".
release_status: merge, deploy and live capture NOT_MEASURED.
```
