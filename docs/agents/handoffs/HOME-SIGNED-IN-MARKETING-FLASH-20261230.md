# HOME-SIGNED-IN-MARKETING-FLASH-20261230

```text
TASK HOME-SIGNED-IN-MARKETING-FLASH-20261230  priority: P2  status: OPEN
goal: A signed-in grower who loads `/` sees a neutral Loading state, then the app, while the session check finishes within 8 s. A signed-in session check slower than 8 s falls back to the marketing hero until auth resolves, and a hung or expired refresh shows the hero at about 8 s. Signed-out visitors and crawlers still receive the hero H1 in the server HTML.
why: After #3292, `/` always server-renders the public hero. On Slow 4G a signed-in tab kept that hero visible for about 4-5 seconds, then Loading, then the app. Issue #3345.
branch: cursor/home-signed-in-marketing-flash-2517
base: verdant-grow-diary
checkout: git fetch origin cursor/home-signed-in-marketing-flash-2517 verdant-grow-diary && git switch cursor/home-signed-in-marketing-flash-2517 && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA" && git merge origin/verdant-grow-diary
pr: #3346 (https://github.com/Verdant-OS/verdant-grow-diary/pull/3346)
head_sha: read the remote branch head; this file is part of the branch
state: pushed ready
current_step: read the live required checks at https://github.com/Verdant-OS/verdant-grow-diary/pull/3346/checks
next_action: read the live required checks at https://github.com/Verdant-OS/verdant-grow-diary/pull/3346/checks; do not treat a recorded status as current
post_merge_check: after live /version.json reports the merge SHA, load `/` in a signed-in tab on a throttled connection and confirm the marketing hero and Start Free / Sign in stay hidden while the session check finishes within 8 s. If the check is still unresolved at about 8 s, the hero appears until auth resolves. A hung or expired refresh shows the hero at about 8 s. NOT_MEASURED until then.
active_writer: Grok cloud agent bc-7fa23968-3c9f-545b-820a-97ab29902517
decisions: (1) Server HTML and the hydration pass stay on the public landing, so the hero remains in the first response. (2) A blocking head script, placed after HeadContent so the OAuth wipe stays immediately before HeadContent, reads sessionStorage before first paint and sets html[data-verdant-home-session=pending] only on pathname `/`. (3) CSS hides [data-root-entry-surface=landing] and shows #verdant-signed-in-home-pending only while that landing node is still in the document. (4) After hydration, RootEntry reads the same session marker and shows the existing Loading state while auth is unresolved. (5) src/store/auth.tsx is untouched.
tried_and_rejected: a hydration-only React swap cannot cover the pre-JavaScript window on Slow 4G. CSS that always hid the hero would also hide it for signed-out visitors and crawlers.
commands: bunx vitest run src/test/root-entry-signed-in-home-session-marker.test.tsx src/test/root-entry-server-visibility.test.tsx src/test/root-entry-lazy-hydration.test.tsx src/test/root-entry-route-unsplit.test.ts src/test/root-entry-rules.test.ts src/test/root-entry-routing.test.tsx src/test/root-entry-client-nav-no-landing-flash.test.tsx src/test/oauth-hash-session-consume-static.test.ts src/test/google-analytics-static-safety.test.ts; bun run typecheck; node scripts/scorer-lock.mjs --report --strict --base verdant-grow-diary
files_touched: src/lib/rootEntrySignedInSessionMarkerRules.ts; src/components/RootEntry.tsx; src/routes/__root.tsx; src/test/root-entry-signed-in-home-session-marker.test.tsx; src/test/root-entry-signed-in-home-hydration.test.tsx; src/test/root-entry-stale-home-session-marker.test.tsx; src/test/root-entry-home-session-observer.test.tsx; src/test/root-entry-pending-auth-fallback.test.tsx; src/test/root-entry-pending-status-hydration.test.tsx; docs/agents/handoffs/HOME-SIGNED-IN-MARKETING-FLASH-20261230.md
files_remaining: none for this slice
blockers: none for the build. Merge needs Seat A plus green required CI. This slice does not touch gated paths.
open_questions: none
gotchas: a fake access_token in sessionStorage is enough for the early guard. A real signed-in production session was not used for the local screenshots. Existing src/test root-entry files were not edited.
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/3345
artifacts: local screenshots under /opt/cursor/artifacts; CI status is the PR checks page, not a value recorded here
reviewer_seat: unassigned
reviewer_sha: none
session_state: cloud agent bc-7fa23968-3c9f-545b-820a-97ab29902517
claimed_by: Grok cloud agent, 2026-12-30
owner: Grok cloud agent
last_updated: 2026-12-30, by Grok cloud agent
```

## Correction 2026-12-30

The first push left a hidden `Loading…` node in every server document. The authenticated browser census counts that exact text and failed on run 52814139711, job 163483601959. The placeholder is now empty in the server HTML. A body script fills it only when the head guard flagged a signed-in `/` visit, and clears the text after the landing surface leaves the document. The new regression test was unlocked only to renegotiate that pin: server HTML keeps the hero and an empty placeholder, and the guard fills `Loading…` only after it runs. CI status remains the live checks page: https://github.com/Verdant-OS/verdant-grow-diary/pull/3346/checks

## Correction 2026-12-30 Seat A review

Seat A failed `b0bcef49ccf26a48feb170865d69050ce1fed89b`. The body script wrote `Loading…` into the placeholder before hydration, which caused React hydration error #418. The placeholder now stays empty. CSS `::before` shows the label while the pending flag and the landing surface are both present, so the server HTML text stays unchanged. When auth resolves signed out, RootEntry clears `html[data-verdant-home-session]`. The body-script observer disconnects after the landing surface leaves, or when that flag is cleared. The branch-new session-marker test was edited only to drop the pin that required the pre-hydration child write. The pull request is ready, not draft. CI status is the live checks page: https://github.com/Verdant-OS/verdant-grow-diary/pull/3346/checks

## Correction 2026-12-30 Seat A round 2

Seat A failed `be63dc1fa74c3c86308cda6142d81cc91e98be48`. Auth that never resolved left `/` on Loading with no bound. If the session check is still unresolved after `PENDING_AUTH_FALLBACK_MS` (3000), RootEntry releases `html[data-verdant-home-session]` and shows the public hero. A later signed-in resolve still routes to the app. The timer clears on unmount and when auth resolves. The server placeholder now has `role="status"` and `aria-live="polite"` and stays empty, so hydration does not gain a child node. Default CSS keeps that placeholder hidden for signed-out visitors. CI status is the live checks page: https://github.com/Verdant-OS/verdant-grow-diary/pull/3346/checks

## Correction 2026-12-30 Seat A round 3

Seat A failed `f8e7215b1bbaccaab8cdfee71a9871d686ed5ffd` because the handoff goal and post-merge check claimed a signed-in grower does not see the marketing hero. The product owner set the unresolved-auth bound to 8000 ms. A signed-in session check slower than 8 s falls back to the marketing hero until auth resolves, and a hung or expired refresh shows the hero at about 8 s. The earlier correction that recorded the 3000 ms bound stays as written. CI status is the live checks page: https://github.com/Verdant-OS/verdant-grow-diary/pull/3346/checks

