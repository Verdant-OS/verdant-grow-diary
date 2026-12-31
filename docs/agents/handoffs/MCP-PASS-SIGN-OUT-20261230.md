# MCP-PASS-SIGN-OUT-20261230

```text
TASK MCP-PASS-SIGN-OUT-20261230  priority: P2  status: OPEN
goal: When someone signs out, or the signed-in person changes in the same tab, the "Connect this browser" MCP pass and its connect state are gone and stay gone, and no open page keeps showing or later receives what that pass returned.
why: The 2026-12-25 code audit reported it (row flow-10-identity-local) and it is present at 06c66de7fb2600afca29096acfd54052aa2d9a23. The pass, the pending PKCE record and the client registration sit in sessionStorage under verdant.mcp.oauth.*, and neither sign-out nor the identity fence removed them. The next person in that tab could use the pass to read the previous person's grows for up to an hour.
branch: claude/project-thread-7vlztw
base: verdant-grow-diary at 06c66de7fb2600afca29096acfd54052aa2d9a23 (#3337)
checkout: git fetch origin claude/project-thread-7vlztw && git switch claude/project-thread-7vlztw
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3341
head_sha: read the remote branch head; this file is part of the branch
state: ready for review. The mcheekostick-web account took it out of draft on 2026-12-30 at 3:13 AM CT.
current_step: Seat A and Seat C findings at a6a2ddd03ca935a1ef77dd2696f6afdd48d6280a are fixed on the branch; required checks and a recheck at the new head are next
next_action: follow the required checks at the exact head; then a Seat A and Seat C recheck at that head (auth scope), a fresh approval, and Matthew's yes naming the PR and full SHA. UK Cheese merges.
post_merge_check: after live /version.json reports the merge SHA, sign in with the QA account, open /settings/agent-integrations, connect the browser and run the list_grows probe, sign out, sign in again in the same tab, and confirm the panel says Not connected and shows no probe result. NOT_MEASURED until then.
active_writer: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
decisions: (1) The pass is cleared in two places: the identity fence (sign-out, expired or unreadable session, one person replacing another) and AuthProvider.signOut, before the SDK call, because a failed sign-out keeps the session and the fence never runs. Every sign-out control goes through one of the two. (2) Clearing also bumps an in-memory generation; each connect step checks it before every storage write and before the redirect, so a step in flight stores nothing. (3) The keys and the clear live in a small module so the app shell does not load the OAuth client. (4) A same-person reload keeps the pass, because the consent redirect depends on it. (5) The connect panel and the tool explorer stay mounted across an account switch, so each is keyed by the clear generation (src/hooks/useMcpBrowserSignIn.ts) and starts over when the pass is cleared. A key covers every piece of their state, including tool results and typed ids, and also a failed sign-out, where the person is unchanged. (6) probeTools and callMcpTool use the same generation check after every request, so a call in flight returns no data, sends nothing more with the old pass, and its inputs are not remembered.
tried_and_rejected: adding the keys to AUTH_TRANSIENT_SESSION_PREFIXES in src/lib/authSessionExitRules.ts. Only the sign-out dialog uses that helper; Settings, Pricing, Onboarding and the re-consent gate call signOut directly, and it would not stop a connect step in flight. Keying the two views by user id: a failed sign-out keeps the same id, so the panel would still say Connected.
behavior_change: signing out, a failed sign-out, an expired session or a different person disconnects this browser. Connecting again is one press. If the session expires on the consent page, the connection has to be started again.
not_in_scope: the server. supabase/functions/mcp checks the pass by its signature and expiry, so sign-out does not cancel a copy of it before it expires (about an hour). Also not in scope: the MCP tool explorer's last valid inputs in localStorage (grow and tent ids typed by the previous person).
scorer_lock: no existing test changed
tests: new src/test/mcp-browser-pass-cleared-on-sign-out.test.tsx (7 cases, real AuthProvider and fence, including a relayed notice from another tab and a panel that stays open across an account switch); new src/test/mcp-browser-connect-superseded.test.ts (14 cases); new src/test/mcp-browser-panel-account-switch.test.tsx (5 cases, panel and explorer)
environment: the frozen install is BLOCKED here (bun.lock tarballs on a private registry return 403), so vitest, typecheck and lint did not run locally. mcp-browser-connect-superseded.test.ts ran under `bun test` with a small storage shim. The two rendered files are measured by CI only.
commands: bunx vitest run src/test/mcp-browser-pass-cleared-on-sign-out.test.tsx src/test/mcp-browser-connect-superseded.test.ts src/test/mcp-browser-panel-account-switch.test.tsx src/test/mcp-tool-explorer-required-id-gate.test.tsx src/test/auth-session-exit.test.ts src/test/auth-query-cache-transition-wiring.test.ts src/test/auth-provider-oauth-attribution.test.tsx src/test/agent-integrations-browser-probe-regression.test.tsx src/test/agent-integrations-status-features.test.tsx; bun run typecheck; bun run lint
files_touched: src/lib/mcp/browserOAuthSession.ts; src/lib/mcp/browserOAuthClient.ts; src/hooks/useMcpBrowserSignIn.ts; src/components/mcp/BrowserConnectPanel.tsx; src/components/mcp/McpToolExplorer.tsx; src/lib/authIdentityTransitionFence.ts; src/store/auth.tsx; the three new test files; this file
files_remaining: none for this slice
blockers: none for the build
open_questions: none
collision_audit: on 2026-12-30 none of the 9 open PRs touched these source files, and no open handoff named them.
links: audit row flow-10-identity-local
reviewer_seat: Seat A (review 6563248639, FAIL, one P1, one P2, one P3) and Seat C (review 6563256528, one P2). Both need a recheck at the new head.
reviewer_sha: a6a2ddd03ca935a1ef77dd2696f6afdd48d6280a for both; void once the head moved
session_state: one PR for this one finding. The other confirmed audit findings are not started.
claimed_by: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c, 2026-12-30 08:42 UTC
owner: Claude thread session for task u72cef916f994c722d219b1aa59f5f79c
last_updated: 2026-12-30 (after the first Seat A and Seat C reviews), by Claude thread session
```
