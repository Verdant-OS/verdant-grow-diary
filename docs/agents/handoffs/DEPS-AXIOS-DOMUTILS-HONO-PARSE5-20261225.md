# DEPS-AXIOS-DOMUTILS-HONO-PARSE5-20261225

```text
TASK DEPS-AXIOS-DOMUTILS-HONO-PARSE5-20261225  priority: P1  status: OPEN
goal: `bun run check:deps` passes again, so the "Dependency & Security CI" lane stops failing on open pull requests and does not fail on the next deploy-branch push.
why: On c981bbcb the scan is BLOCKED by 5 findings in 4 packages: axios 1254470 (high), domutils 1254456 and 1254538 (high), parse5 1253787 (high), hono 1254461 (low, blocked because hono is on the script's any-severity list). Not a required check, so merges are not blocked. Matthew asked for the fix on 2026-12-25 10:39 UTC ("Fix the dependencies"), in reply to an offer of one draft PR.
branch: claude/deps-advisories-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3293, open and ready for review (not a draft) since 2026-12-25 11:05 UTC. The dependency change is commit c08f812ee6e0ae02fc300e57dfc72c7dfd70acdb; re-read the head from the PR before resuming.
decisions:
  (1) axios 1.20.0 -> 1.22.0, bun.lock only. Its one parent, @testdino/playwright 2.6.0, allows ^1.18.1. 1254470 is fixed in 1.21.0; 1.22.0 also clears the moderate 1254618. 1.22.0 no longer depends on proxy-from-env, so that entry leaves the lockfile.
  (2) hono override 4.13.16 -> 4.13.26, the first fixed release, same major.
  (3) domutils override 4.1.2, CROSS-MAJOR (was 3.2.2). Every advisory covers all releases up to 4.0.2 and there is no fixed 3.x. No published html-to-text or @react-email/render release moves off it. 4.1.2 rather than 4.1.0 because 4.1.1 and 4.1.2 fix feed regressions from 4.1.0. It brings its own nested dom-serializer 3.2.0, domhandler 6.0.1, domelementtype 3.0.0 and entities 9.0.0; the root copies used by other packages do not move.
  (4) parse5 override 8.1.1, CROSS-MAJOR (was 7.3.0). First fixed release; there is no fixed 7.x. It brings a nested entities 9.0.0.
  (5) No exception added, no severity or check changed.
reach:
  axios: @testdino/playwright (devDependency, test reporter). Not in the app.
  hono: @lovable.dev/mcp-js -> @modelcontextprotocol/sdk -> @hono/node-server. The advisory is in hono's AWS Lambda adapters, which Verdant does not use.
  parse5: jsdom 20.0.3 (devDependency, vitest environment). Not in the app.
  domutils: @react-email/render and @react-email/components -> html-to-text -> htmlparser2 -> domutils. This IS in live server code: src/lib/authEmailWebhookRuntime.server.ts renders the sign-in emails. html-to-text calls only htmlparser2.parseDocument; htmlparser2 uses domutils only for getFeed and the DomUtils re-export, so the affected functions are not called, and the input is Verdant's own templates. This is a source read, not a runtime trace.
evidence:
  RED on the base: `node scripts/check-dependency-security.mjs` exits 1 with the 5 findings above. The four raised or new floors each fail against the base bun.lock (same regex and comparison as the contract test, run in a small Node script).
  GREEN at this change: the same scan -> "OK (10 advisory findings parsed, 0 reviewed blocked findings, 0 unreviewed blocked)"; `bun run check:lockfile` OK; the four floors pass; CI's pinned bun 1.3.14 `install --lockfile-only` leaves bun.lock byte-identical.
  Remaining 10 findings are low or moderate and do not block: fast-xml-parser, glob, minimatch, postcss-selector-parser, semver, seroval.
  NOT_MEASURED locally: typecheck, build, vitest, Playwright (no dependency install was run in the authoring session). Take them from CI at the PR head.
  Cross-major override compatibility (domutils 4.1.2, parse5 8.1.1):
    VERIFIED in CI at d3a414cae3e249de54717c2c810eead536796802, where package.json, bun.lock and the contract test are identical to c08f812e:
      full suite 32/32 shards (run 51792957656; shard 6 passed on attempt 2, after a timing failure in a test this change does not touch). Every shard installs jsdom 20 with parse5 8.
      src/test/auth-email-webhook-route.test.ts, 13 tests passed (same run, shard 20): the real email renderer over domutils 4, HTML and plain text.
      "Dependency & Security CI" (run 51792957636): frozen install, 239 tests passed across all 5 dependency-security contract files (not only the overrides), typecheck, build, Playwright smoke.
    NOT_MEASURED: a production sign-in email received and read after the next publish (see post_merge_check).
    A commit cannot record its own SHA or CI. For the commit that added this note and any later one, take the head and its runs from the PR body.
locked_checks_changed: package.json (3 override lines); src/test/dependency-security-phase-a-contract.test.ts (hono floor 4.13.11 -> 4.13.26, hono pin 4.13.16 -> 4.13.26, new floors for axios 1.22.0, domutils 4.1.0, parse5 8.1.1, one new test pinning the two cross-major overrides). Nothing removed or loosened.
not_in_scope: every other dependency and advisory; the hono floor in scripts/check-bun-lockfile-policy.mjs (still 4.13.11).
commands: bun audit --json ; node scripts/check-dependency-security.mjs ; bun run check:lockfile ; bun x bun@1.3.14 install --lockfile-only ; node scripts/scorer-lock.mjs --report --strict
files_touched: package.json; bun.lock; src/test/dependency-security-phase-a-contract.test.ts; this file
files_remaining: none for this slice
next_action: (1) "Dependency & Security CI" green at the PR head (it was at d3a414ca, run 51792957636; re-check each new head). (2) Done: the PR left draft on Matthew's word (2026-12-25), and the full test suite passed 32/32 shards at c08f812e (CI run 51775052863) and at d3a414ca (CI run 51792957656); `src/test/auth-email-webhook-route.test.ts` ("renders every branded template to real HTML that names the site") is the one that exercises the domutils change through the real email renderer, HTML and plain text. (3) One independent exact-head review by a session that did not write this. (4) Matthew's per-item yes naming the PR and SHA, then the Merge Steward queues it. Open PRs pick it up by merging the base.
post_merge_check: the next push run of "Dependency & Security CI" on verdant-grow-diary passes "Dependency security scan" and the steps after it. After the next publish, request one sign-in email and confirm that it arrives and reads normally.
blockers: none
reviewer_seat: any eligible session that did not write this change (OWNERSHIP.md section 4.3)
reviewer_sha: none yet
session_state: no routines, no paused workflows. Pending human decisions: Matthew's merge yes after review.
claimed_by: Claude thread session (dependency advisories task), 2026-12-25 10:40 UTC
owner: Claude thread session (dependency advisories task)
last_updated: 2026-12-26 18:31 UTC, by Claude thread session (dependency advisories task)
```
