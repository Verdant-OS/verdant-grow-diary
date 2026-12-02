# DEPS-CROSS-SPAWN-WS-20261202

```text
TASK DEPS-CROSS-SPAWN-WS-20261202  priority: P1  status: OPEN
goal: `bun run check:deps` passes again, so the "Dependency & Security CI" lane stops failing on every pull request and on the deploy branch.
why: Since 2026-12-02 01:19 UTC (merge-group run 46786245064; the last pass was a PR run on 2026-11-30 15:59 UTC) every run of the lane fails at "Dependency security scan" with "check-dependency-security: BLOCKED - bun: Advisory on "cross-spawn" is critical severity (id=1250823). - bun: Advisory on "ws" is high severity (id=1251030)." Seen on deploy-branch pushes c3092cc19, b8580e3a0 and a7ec088df, and on PRs #3135 (85ba9938), #3144 (6e982a25) and #3145 (833dff7b). The PRs' own code is not the cause: the advisories are new and match the lockfile the PRs inherit from the base. Cheek asked for the failing checks on #3077, #3135, #3144 and #3145 to be fixed (2026-12-02 19:23 UTC).
advisories: cross-spawn GHSA-ghv9-86vm-4v8m (critical, >=7.0.0 <7.1.0, command injection on Windows batch files); ws GHSA-37g9-w4hg-h9qr (high, >=8.0.0 <8.23.0, memory exhaustion via unbounded automatic pong responses). Both from `bun audit --json`.
branch: claude/project-thread-8ummor
base: verdant-grow-diary at a7ec088df73215b0db5435bd77d946ce7fdfaa5a
pr: #3148 (draft) https://github.com/Verdant-OS/verdant-grow-diary/pull/3148. Fix commit 24a7ee38f775e763b1845383e4e5abfa746203d2, observed on the remote 2026-12-02 19:29 UTC; this handoff-only follow-up moves the head. Re-read the head from the PR before resuming.
state: pushed; draft PR open; every non-draft-gated check green at 24a7ee38; required checks wait for ready-for-review
next_action: (1) the Dependency & Security CI lane and 35/35 required checks green at the PR head; (2) one independent exact-head review by a session that did not write this; (3) Matthew's per-item yes naming the PR and SHA, then the Merge Steward queues it. After it merges, open PRs pick it up by merging the base (each PR's own holder does that).
post_merge_check: the next push run of "Dependency & Security CI" on verdant-grow-diary passes "Dependency security scan" and the steps after it.
decisions: (1) bun.lock only. Both packages are transitive and their parents' ranges already allow the fixed releases (cross-spawn ^7.0.5 / ^7.0.6 from @modelcontextprotocol/client, @modelcontextprotocol/sdk and eslint; ws ^8.18.3 / ^8.11.0 from @tanstack/devtools-event-bus and jsdom), so no override is needed. package.json and src/test/dependency-security-phase-a-contract.test.ts are scorer-locked and stay untouched. (2) First fixed release: cross-spawn 7.1.0 (published 2026-11-28 18:48 UTC) and ws 8.23.0 (2026-11-12), both older than the 24h minimumReleaseAge guard in bunfig.toml. (3) The two lock entries were replaced in place with the version, empty registry URL and integrity that bun 1.3.14 (CI's pinned version) resolved; `bun install --lockfile-only` with bun 1.3.14 then left the file byte-identical. The integrity strings match `bun pm view <pkg>@<ver> dist.integrity`. An earlier attempt that deleted the two entries made bun re-resolve the whole tree (about 2,000 changed lines); it was thrown away.
evidence: GREEN at this change: `bun run check:deps` -> "OK (7 advisory findings parsed, 0 reviewed blocked findings, 0 unreviewed blocked)"; `bun run check:lockfile` OK; `node scripts/scorer-lock.mjs --report --strict` -> no tracked scorer modified. RED on the base lockfile: `bun run check:deps` exits 1 with the same two BLOCKED lines as CI. The remaining 7 findings are low or moderate and do not block (BLOCKED_SEVERITIES is high and critical).
not_in_scope: #3077's own red check (a direct window.localStorage call in its new test, src/test/diary-calendar-water-unit.test.tsx:82); #3145's "test:security-db-local" (runner port 54324 already in use when starting local Supabase; a rerun clears it); every other dependency and advisory.
commands: bun audit --json ; bun run check:deps ; bun run check:lockfile ; <bun 1.3.14> install --lockfile-only ; node scripts/scorer-lock.mjs --report --strict
files_touched: bun.lock; this file
files_remaining: none for this slice
gotchas: local `bun install --frozen-lockfile` 403s on the Lovable registry mirror, so local vitest, typecheck and build cannot run here; CI is the evidence for those steps. Within Dependency & Security CI, the steps after "Dependency security scan" stopped running on every PR once the advisories landed; other workflows (including the required ci.yml lanes) are unaffected. At 24a7ee38 that lane passed end to end in CI: frozen install, audit, contract tests, typecheck, build and Playwright smoke. The required full-suite shards and "Lint, typecheck, test, build" skip on draft PRs by design (ci.yml `if: draft == false`), so they are NOT_MEASURED until Cheek marks #3148 ready.
blockers: none
reviewer_seat: requested under OWNERSHIP.md section 4.3; any eligible session that did not write this change
reviewer_sha: none yet
session_state: no routines, no paused workflows. Pending human decisions: Matthew's merge yes after review.
claimed_by: Claude thread session (failing checks task), 2026-12-02 19:40 UTC
owner: Claude thread session (failing checks task)
last_updated: 2026-12-02 19:50 UTC, by Claude thread session (failing checks task)
```
