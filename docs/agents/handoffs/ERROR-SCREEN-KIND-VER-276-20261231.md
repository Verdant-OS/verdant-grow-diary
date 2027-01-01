# ERROR-SCREEN-KIND-VER-276-20261231

```text
TASK ERROR-SCREEN-KIND-VER-276-20261231  priority: P2  status: OPEN
goal: An error-screen report says which kind of error it was (chunk_load, nullish_read or other) without sending any message text, so the next occurrence of Sentry VERDANT-WEB-1 / VERDANT-WEB-5 can be diagnosed.
why: On 2026-12-30 05:29:54 to 05:30:34 UTC the sign-in page and the homepage showed the error screen on release 0693726d8e1b. Every report reads "TypeError: [redacted]" with no stack on the boundary event, so the cause is unproven.
branch: claude/project-thread-wluvvf
base: verdant-grow-diary at 4a8899b55e4a36a747b04b7b400bb1f0bfaefa1d (#3341)
checkout: git fetch origin claude/project-thread-wluvvf && git switch claude/project-thread-wluvvf
pr: the open PR whose head branch is claude/project-thread-wluvvf
head_sha: read the remote branch head; this file is part of the branch
state: pushed draft
current_step: draft PR opened at Matthew's request (2026-12-31 8:14 AM CT)
next_action: read the required checks at the exact head, then one full Seat A review at that head. Matthew's word takes it out of draft, and Matthew's yes naming the PR and full SHA is needed before the Merge Steward queues it.
post_merge_check: after live /version.json reports the merge SHA, the next real VERDANT-WEB-1 event carries an error_kind tag. Never crash production on purpose. NOT_MEASURED until a real event arrives.
active_writer: Claude thread session for task u7c7eda9b0e0e126d86157ed92896a40d
decisions: (1) Diagnose first. A crash fix would be a guess, because the message is erased and no source maps are uploaded. (2) The tag is worked out inside scrubEvent before redaction, from the outer exception only, and only for the two error-screen sources. (3) Fixed values only; unknown wording is "other". (4) A caller cannot set the tag.
tried_and_rejected: restoring message text (privacy copy says it is removed); auto-reload in the boundary (the router already reloads once on a failed route chunk, and the cause is unproven).
evidence: Workers build for 0693726d finished 05:29:24 UTC, 30 s before the first event. VERDANT-WEB-1 on 2026-12-08 11:31:07 UTC came from a build replaced at 11:29:29, and on 2026-12-19 06:10:41 UTC from a build last replaced at 05:58:08. The 2026-12-10 21:32 UTC event was 14 hours after a build and does not fit. A page file failing to load after a new build is therefore an inference, not a finding.
behavior_change: error-screen reports gain one tag, error_kind. Nothing visible to a grower changes. This does not stop the crash.
relation_to_2557: narrower take on closed PR #2557 (Codex; listed in issue #2731), which had no category for a failed page file. No file or test from it is copied.
not_in_scope: source-map upload, Sentry settings, recovery behaviour, privacy copy.
scorer_lock: no existing test changed; `node scripts/scorer-lock.mjs --report --strict` exits 0.
tests: new src/test/error-reporting-error-kind.test.ts (17 cases): 17 failed without the source change, 17 passed with it.
environment: `bun install --frozen-lockfile` is BLOCKED here (the lockfile's private registry returns 403). The three error-reporting suites ran in a separate folder with vitest 4.1.12, jsdom 20.0.3 and @sentry/browser 11.4.0 from the public registry: 36 passed, 0 failed. tsc 5.9.3 on the two reporter modules and three suites: clean. prettier 3.9.6: clean. eslint, the project typecheck, the build and the full suite are measured by CI only.
commands: bunx vitest run src/test/error-reporting-error-kind.test.ts src/test/error-reporting-minimal.test.ts src/test/error-reporting-caught-payload.test.ts; bun run typecheck; bun run lint
files_touched: src/lib/errorReportingRules.ts; src/test/error-reporting-error-kind.test.ts; this file
files_remaining: none
blockers: none for the build
open_questions: none
collision_audit: on 2026-12-31 none of the 13 open PRs touched errorReportingRules, errorReporter, RootErrorBoundary or the error-reporting tests.
links: https://linear.app/verdantgrowdiary/issue/VER-276 ; https://verdant-grow-diary.sentry.io/issues/VERDANT-WEB-5 ; https://verdant-grow-diary.sentry.io/issues/VERDANT-WEB-1
reviewer_seat: Seat A, not yet requested
reviewer_sha: none
session_state: no routines, no paused workflows. Pending human decisions: out of draft; merge yes.
claimed_by: Claude thread session for task u7c7eda9b0e0e126d86157ed92896a40d, 2026-12-31 14:45 UTC
owner: Claude thread session for task u7c7eda9b0e0e126d86157ed92896a40d
last_updated: 2026-12-31 08:45 CT, by Claude thread session
```
