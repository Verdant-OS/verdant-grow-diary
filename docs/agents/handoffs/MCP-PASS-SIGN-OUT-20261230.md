# MCP-PASS-SIGN-OUT-20261230

```text
TASK MCP-PASS-SIGN-OUT-20261230  priority: P2  status: OPEN
goal: When someone signs out, or the signed-in person changes in the same tab, the "Connect this browser" MCP pass and its connect state are gone and stay gone.
why: The 2026-12-25 code audit reported it (row flow-10-identity-local) and it is present at 06c66de7fb2600afca29096acfd54052aa2d9a23. The pass, the pending PKCE record and the client registration sit in sessionStorage under verdant.mcp.oauth.*, and neither sign-out nor the identity fence removed them. The next person in that tab could use the pass to read the previous person's grows for up to an hour.
branch: claude/project-thread-7vlztw
base: verdant-grow-diary at 06c66de7fb2600afca29096acfd54052aa2d9a23 (#3337)
checkout: git fetch origin claude/project-thread-7vlztw && git switch claude/project-thread-7vlztw
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3341
head_sha: read the remote branch head; this file is part of the branch
state: draft
current_step: tests first, then the fix; required checks run by dispatching ci.yml on the branch while the PR is a draft
next_action: follow the required checks at the exact head; then independent exact-head review (Seat A, and an eligible outside reviewer because this is auth scope), and Matthew's yes naming the PR and full SHA. Matthew alone takes it out of draft.
post_merge_check: after live /version.json reports the merge SHA, sign in with the QA account, open /settings/agent-integrations, connect the browser, sign out, sign in again in the same tab, and confirm the panel says Not connected. NOT_MEASURED until then.
active_writer: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
decisions: (1) The pass is cleared in two places: the identity fence (sign-out, expired or unreadable session, one person replacing another) and AuthProvider.signOut, before the SDK call, because a failed sign-out keeps the session and the fence never runs. Every sign-out control goes through one of the two. (2) Clearing also bumps an in-memory generation; each connect step checks it before every storage write and before the redirect, so a step in flight stores nothing. (3) The keys and the clear live in a small module so the app shell does not load the OAuth client. (4) A same-person reload keeps the pass, because the consent redirect depends on it.
tried_and_rejected: adding the keys to AUTH_TRANSIENT_SESSION_PREFIXES in src/lib/authSessionExitRules.ts. Only the sign-out dialog uses that helper; Settings, Pricing, Onboarding and the re-consent gate call signOut directly, and it would not stop a connect step in flight.
behavior_change: signing out, a failed sign-out, an expired session or a different person disconnects this browser. Connecting again is one press. If the session expires on the consent page, the connection has to be started again.
not_in_scope: the server. supabase/functions/mcp checks the pass by its signature and expiry, so sign-out does not cancel a copy of it before it expires (about an hour). Also not in scope: the MCP tool explorer's last valid inputs in localStorage (grow and tent ids typed by the previous person).
scorer_lock: no existing test changed
tests: new src/test/mcp-browser-pass-cleared-on-sign-out.test.tsx (5 cases, real AuthProvider and fence); new src/test/mcp-browser-connect-superseded.test.ts (8 cases)
environment: the frozen install is BLOCKED here (bun.lock tarballs on a private registry return 403), so vitest, typecheck and lint did not run locally. The connect-step file ran under `bun test` with a small storage shim. The AuthProvider file is measured by CI only.
commands: bunx vitest run src/test/mcp-browser-pass-cleared-on-sign-out.test.tsx src/test/mcp-browser-connect-superseded.test.ts src/test/auth-session-exit.test.ts src/test/auth-query-cache-transition-wiring.test.ts src/test/auth-provider-oauth-attribution.test.tsx src/test/agent-integrations-browser-probe-regression.test.tsx src/test/agent-integrations-status-features.test.tsx; bun run typecheck; bun run lint
files_touched: src/lib/mcp/browserOAuthSession.ts; src/lib/mcp/browserOAuthClient.ts; src/lib/authIdentityTransitionFence.ts; src/store/auth.tsx; the two new test files; this file
files_remaining: none for this slice
blockers: none for the build
open_questions: none
collision_audit: on 2026-12-30 none of the 9 open PRs touched these source files, and no open handoff named them.
links: audit row flow-10-identity-local
reviewer_seat: none yet
reviewer_sha: none yet
session_state: one PR for this one finding. The other confirmed audit findings are not started.
claimed_by: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c, 2026-12-30 08:42 UTC
owner: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
last_updated: 2026-12-30, by Claude thread session
```
