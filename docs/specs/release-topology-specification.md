# Authoritative Release Topology Specification

**Author:** Claude (Knowledge Library / Product Specification Architect), slice owner
**Independent reviewer:** Grok, the peer the assignment names. CodeRabbit remains the fallback seat
under the owner's strict rule (a review counts only when it is finding-free and lists no unreviewed
files) — Cheek, 2026-09-25. Which seat satisfies peer review is Cheek's decision (§15). For the
2026-10-06 amendment the seat is **Critical Mass**, the docs-only reviewer in the current routing
(`docs/agents/CURRENT_STATE.md`, "Start here"); no Claude session can fill it. For the
2026-11-04 amendment Grok is unavailable (out of tokens, per Matthew), so acceptance goes to any
available eligible non-contributing session under `docs/agents/OWNERSHIP.md` §4.3 (§15.5)
**Date:** 2026-09-25 (founding measurement); amended 2026-09-25 late evening (§2.4); amended
2026-09-26 for Vercel Rolling Releases (§2.5); amended 2026-10-06 for the blocked publisher account
and a third build integration (§2.6); evidence-status and hosting-timeline note 2026-10-07 (§2.7, Appendix E); review follow-up
2026-10-08 (§2.8); review follow-up 2026-10-13 (§2.9); Worker host-routing amendment 2026-10-14
(§2.10); source re-verification at the deploy tip 2026-10-27 (§2.11, §6.3); source
re-verification at the deploy tip 2026-11-04 (§2.12, §6.4)
**Slice:** Authoritative Release Topology Specification — docs-only, the second slice of the
architecture-contract work, sequenced after `#1221` merged (`cb6c3288`, 2026-09-25 00:12 UTC).
First opened as `#1699`; carried forward on `claude/clever-davinci-hk7o03` after its owning session
was archived (§2.4)
**Hosting note (2026-10-10, Matthew Cheek):** production runs on Cloudflare Workers at
https://verdantgrowdiary.com. Vercel and Lovable measurements in this specification are
dated records of earlier hosts. Release evidence is live `/version.json`. The Vercel
"Account is blocked." status is an owner-side account issue. Do not investigate it.

**Status:** **Specification with a measured baseline, one measured incident and one measured
change of promotion path.** §§3–9 are durable: the topology model, the rules, and the measurement
procedures. Appendix A is the founding measurement, Appendix B the promotion incident that followed
it, and Appendix C the switch to Rolling Releases; all three are dated and superseded by every later
`docs/agents/CURRENT_STATE.md` stamp that re-runs the procedures.
**Measured against:** deploy tip `e1d541e2559eb42d5e452035e79b1d796c91c0f9` (the `#1691` squash,
committed 2026-09-25 01:10:00 UTC) on `verdant-grow-diary`, read locally. Live and platform reads
ran between 01:19 and 01:25 UTC on 2026-09-25 through the owner-connected GitHub, Vercel, Lovable
and Supabase tools, one attempt each, nothing routed around. **Amended against** deploy tip
`c9bc1df37b6f0ae1494cf02dffb6a122b39a6f77` (the `#1713` squash): every repository cite re-read at
that SHA, the stack conclusions of §6.1 verified from source there, and the promotion axis (§3, §4,
§5.7, M10–M11) measured by Vercel reads at 23:28–23:37 UTC (Appendix B). **Amended again** at
deploy tip `d510eb56b8e19178968508b306cc0a547adebfb3` (the `#1715` squash, 2026-09-26): the
promotion axis re-measured for Vercel Rolling Releases by Vercel reads from 15:21:47 to 15:50:20
UTC and GitHub Actions reads at 16:04:26–16:05:49 UTC (Appendix C). That amendment adds no
repository `path:line` cite. **Amended a third time** at deploy tip
`cfe09322e3b6e5745c5e007dd064815542927580` (the `#1839` squash, committed 2026-10-06 19:28:11 UTC):
every repository cite in §§3–5, §7 and §8 re-read at that SHA, and the publisher, promotion and
build-integration axes re-measured by Vercel, Lovable and GitHub reads from 21:02:08 to 21:04:26 UTC, plus a follow-up read
of the PR branches' GitHub check runs from 21:12 to 21:20 UTC (Appendix D, D.3), and a 2026-10-07
03:37:39–03:39:56 UTC read of the 104 first-parent tips between C.6 and 2026-10-02 (D.5).
**Amended a fourth time** at deploy tip `3700d1eea14ee480c288d2924a15987f21473e92` (the `#1873`
squash, 2026-10-14) for the Worker host-routing changes (§2.10): its new cites were read from
source at that SHA. No live, DNS or platform read was taken for it. **Amended a fifth time** at
deploy tip `27991451a756d2521df08e26e504776a43c7bbb8` (the `#2283` squash, 2026-10-27) for source
re-verification (§2.11): every `path:line` cite in §§3–5, §8, §9 and §12 was checked against that
tree and re-pointed where its line moved, and the fourteen §6.1 conclusions were re-read from
source there (§6.3). Live, DNS and platform reads were `BLOCKED` from that session on every
route it had (§2.11); nothing about what the apex serves is asserted from it. **Amended a sixth
time** at deploy tip `776ff8d62d87309c08b1ac9e261c108cb99e679a` (the `#2828` squash, 2026-11-04)
for source re-verification (§2.12): every durable `path:line` cite was checked again, and rows
1–10 of the fourteen conclusions were re-read from source (§6.4). The one live read attempted
(M1) was `BLOCKED` (§2.12); nothing about what the apex serves is asserted from it.

Every claim carries a Sentinel label: `established fact`, `source claim`, `practical observation`,
`inference`, `uncertainty`, `missing evidence`. Every topology check carries one status from the
constitution's full vocabulary (`AGENTS.md`, Status Vocabulary): `PASS`, `FAIL`, `BLOCKED` (access,
permission or credential prevented it), `NO_BASELINE`, `NO_DATA` (the authorized source answered
with nothing), `NOT_MEASURED`, `SKIPPED` (deliberately not run; the reason is recorded) and
`NOT_APPLICABLE`. Only `PASS` is a pass.

---

## 0. What this document is, and what it must not become

`docs/architecture-contract.md` §14 deliberately refused to settle release topology, because a
permanent contract goes stale every time the operating picture moves. It kept two durable rules —
_publisher identity is not established by response headers_ and _the build target is not the
serving target_ — and deferred the rest to this specification (§13 of the contract).

This document does three things and only three:

1. **Names the topology model** — the six axes along which "what is live" is decided, and which
   system owns each (§3).
2. **Records the measurement chain that closes each axis** — what evidence counts, what does not,
   and the exact read that produces it (§4, §8). The chain is the durable part.
3. **Corrects repository statements that the measurement contradicts** (§6) and states the
   decisions that follow (§7).

It does **not** carry operating state. Appendix A holds the values measured while writing it, dated
to the minute, so a reviewer can reproduce every claim; those values are already history. Where
Appendix A and a later `docs/agents/CURRENT_STATE.md` stamp disagree, **the stamp wins for the value
and this document wins for the method.** `docs/agents/CURRENT_STATE.md` is not edited by this slice
(`#1696` owns the open restamp — §2).

Out of scope, verbatim from the assignment and unchanged: Next.js migration, Drizzle or tRPC
adoption, auth migration, schema/RLS/migration changes, provider or model change, Action Queue
writes, device control, production deployment, production migration application. No application
code is written in this slice.

---

## 1. Summary

- **Frontend and SSR.** `verdantgrowdiary.com` is served by Vercel project `verdant-grow-diary`
  (team `verdantgrowdiary`), which is git-linked to `Verdant-OS/verdant-grow-diary` and has created
  a **production** deployment for each of the last six pushes to `verdant-grow-diary`; its
  configured production-branch setting is `NOT_MEASURED`. The chain domain → project → deployment →
  commit → served stamp is closed by measurement (§4), with one gap: no team-wide enumeration
  confirmed this project as the apex's only holder (§4 step 1, `NOT_MEASURED` at A). Every link it
  read is **`PASS`**, `established fact` at the Appendix A instant; with that link unmeasured, the
  full chain is **`NOT_MEASURED`** until M2 runs.
- **Building a production deployment is not promoting it.** Seven hours after Appendix A, a
  production deployment of an unmerged PR-branch commit was created through a platform API token and
  took the apex for about 76 minutes (from its alias assignment at 08:29:17), bypassing the merge
  queue and every repository gate. An owner-authorised Instant Rollback restored the deploy-branch
  build at 09:45 UTC. From then on,
  **every deploy-branch merge built a READY production deployment that did not receive the custom
  domains**: at 23:29 UTC the apex served `9b06be3f`, 13 first-parent commits behind the tip
  `c9bc1df3` (Appendix B). The founding measurement saw six production builds but observed only the
  newest one served (A.1), so automatic promotion was never established as standing behaviour. This
  amendment adds the **promotion axis** (§3), resolves what is served **per hostname** rather than
  from the newest production deployment (§4 step 3, M10), and makes
  every redeploy, promote, rollback or production-setting change a **publish action** with a
  recorded actor (D-RT-12, D-RT-13).
- **Since 01:27 UTC on 2026-09-26, promotion is a staged rollout.** Vercel Rolling Releases was
  enabled for the project then. It is configured as 10 % for five minutes, then 100 %, advancing
  automatically. Of the nine deploy-branch production builds created after that (one `ERROR`, eight
  `READY`), exactly two were rolled out. Each of those two rollouts has a start event: the 02:11
  start was an API call, and the 06:15 start carries no actor attribution. The other six builds were
  neither a rollout's canary nor queued for one; the latest is the tip `d510eb56` (Appendix C).
  Whether a build can start a rollout on its own is `NOT_MEASURED`. At 15:30 UTC both platform-owned
  production hostnames served the `408c966c` build, so the release state is **`FAIL`** under
  D-RT-12. The apex and `www` bindings named the same build, but their DNS was not re-resolved, so
  what they served is `NOT_MEASURED` (C.4). That build's commit, and `4ddb2322`'s, have **no
  merge-queue provenance**: both PRs were merged directly, so M4 classifies both builds as
  out-of-band publishes (Appendix C.2). The files that differ between `408c966c` and the tip are
  docs, CI configuration and one e2e spec; none is under `src/`. This amendment models the rollout
  as a fifth promotion path (§5.7), makes an `ACTIVE` rollout a non-`PASS` state (D-RT-12), makes
  every rollout action and configuration change a publish action (D-RT-13), and reads the rollout
  before the hostnames (M10, M11).
- **Vercel reports that the account is blocked** (`practical observation`). GitHub first reported it at 2026-10-01 03:42 UTC; when the
  block began, and why, is `NOT_MEASURED` (§10, Appendix D). Every
  deploy-branch tip from `5fbaa96b` on carries the commit status `Vercel: Account is blocked.`. At
  Appendix D's reading the newest production deployment was the 2026-10-01 03:12 UTC build of
  `ebc8f82e` (`#1790`), and at 21:02 UTC on 2026-10-06 the apex, `www` and the project alias were
  bound to it, 55 first-parent commits behind the tip `cfe09322`. **That is history now:** at
  2026-10-07 21:27–21:33 (E.3) `dpl_2Mog…` no longer appears in the production list, and
  `get_deployment` returns `404` for apex and `www`. Which deployment, if any, a restored account
  would serve is `NOT_MEASURED` (E.3's M10 is a `BLOCKED` partial run). Binding is not serving:
  what the apex returns while the account is blocked is **`BLOCKED`** from this session (egress), and the "402" that
  `docs/release/go-live-checklist-after-402.md` and `docs/release/hosting-failover-plan.md` describe
  is a `source claim` here. A blocked account is a topology state in its own right (D-RT-15): path 1 of §5.7 has produced no Git build since 2026-10-01 (observed), and that the block is why, like its effect on every other promotion path, is `inference`; a rollback to that publisher restores nothing.
- **A third build integration watches the branch.** Since 2026-10-05 the Cloudflare Workers and
  Pages GitHub App has posted `Workers Builds` check runs for deploy-branch tips. Every tip since
  `851a02a2` carries two (`verdant-grow-diary1` and `verdant-grow-diary2`), and both succeeded at
  the tip. It builds PR branches too, where both failed on the heads read (D.3). What those builds
  deploy, to which routes, and under which account is **`BLOCKED`** (no
  Cloudflare read in this session). Until it is measured, it is a second-publisher hazard under
  D-RT-4. The open migration plan `#1904` proposes Cloudflare Workers as the next primary
  publisher; §8 already requires a §15 amendment adding that platform's reads before any
  Cloudflare build can pass M2–M4, M10 or M11.
- **A fourth integration checks the branch against a database.** The `supabase` GitHub App posts a
  `Supabase Preview` check run on every deploy-branch tip scanned, 89 of 104 `failure` with "Remote
  migration versions not found in local migrations directory." (D.5). What project it is linked
  to, and whether it can apply migrations or deploy edge functions, is **`BLOCKED`** (no Supabase
  read in this session). Until it is measured, it is a D-RT-4 candidate, and any change to it sits
  under the owner's production database lock.
- **The publisher is not who the repository said it was.** `CLAUDE.md`, `docs/codebase-map.md`,
  `README.md`, `scripts/stamp-version.mjs`, `deployment-preview.yml` and `Makefile:77` all named
  Lovable as the production publisher when this was measured. At the measured instant the apex is
  published by Vercel. Those statements were made under an earlier topology and are corrected in
  §6 (each has since been amended: `#1718`, `#1717`, `#1728`, `#1732`), without inventing
  a date for the change (`uncertainty`: the Vercel project was created 2026-09-01; when the apex
  moved to it is `NOT_MEASURED`).
- **A second publisher still exists.** The Lovable project `66255e7b-…` syncs the same branch to
  the same commit and reports `is_published: true`, audience `public`. The URL it publishes to is
  not returned by the tool: **`NOT_MEASURED`**. Two publishers of one branch is a hazard, and §7
  makes it a decision for Cheek.
- **`vercel.json` is production host configuration now.** The two redirects probed answer `308` on
  the apex and its headers are served (Appendix A.6); the other six redirects were not probed. The
  contract's §12 row that rejected treating it as production configuration rested on a measurement
  made under the other publisher; it is amended in this slice to the durable form. Since `#1943`
  (2026-10-08), the SSR entry applies the same redirects and headers itself, on any host. A `308`
  or a served header alone no longer shows which layer answered, so M7 now attributes each
  response to its layer (§2.10).
- **GitHub Actions publishes no frontend or edge code.** It gates (the 2026-08-10 ruleset
  snapshot listed 35 required contexts; a later live read, on 2026-12-04, found 39 across two
  rulesets, see the merge path in `CLAUDE.md`), tags each deploy-branch push
  that carries no tag yet (`auto-tag-release`, with a `Tree-Hash:` annotation; §5.1), and probes
  the live host (§5.5). No workflow deploys the frontend or the edge functions (re-grepped at the
  tip: zero deploy steps). It **does** hold a production write path for the database: ten
  `workflow_dispatch`-only `apply-*.yml` workflows apply migrations to production when an operator
  runs them (§5.4), so an audit of production changes includes Actions runs.
- **Edge functions and the database stay `NOT_MEASURED` / `BLOCKED`.** No Actions path deploys
  edge functions; who does is not measured, and the Supabase tool attached to this session reaches
  only the sandbox project. Migrations reach production through an operator-dispatched workflow
  (§5.4); applied state belongs to `docs/agents/CURRENT_STATE.md` and stays `NOT_MEASURED` here.
- **`#1175`'s premise no longer reproduces.** Its fail-closed gate was justified by a live stamp of
  `ref: "__orphan__"` on 2026-08-28. The stamp served now carries `ref: "verdant-grow-diary"`,
  `dirty: false`, `commitSource: "git"`. The gate would pass on the measured publisher; its
  disposition is Cheek's (§11).

---

## 2. Requirements, assumptions, and the collision audit

### 2.1 Requirements carried from the assignment

| Requirement                                                               | How this document meets it                                                                                                                               |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source-grounded, Verdant-specific                                         | Every rule cites a repository path or a named platform read with its UTC time (Appendix A)                                                               |
| Audit the deploy branch, not `main`                                       | Measured at `e1d541e2`, amended at `c9bc1df3`, both on `verdant-grow-diary`; `main` is not read                                                          |
| Reuse merged architecture documentation                                   | Builds on contract §9, §12, §13, §14 and `docs/release-provenance-runbook.md`; amends, does not duplicate                                                |
| Separate permanent architecture from CURRENT_STATE facts                  | §§3–9 durable; Appendix A dated and superseded; no `CURRENT_STATE.md` edit                                                                               |
| Define rejected/deferred alternatives                                     | §14                                                                                                                                                      |
| Produce only after active overlapping PRs resolve                         | `#1221` merged 2026-09-25 00:12 UTC; `#1175` was open then (it merged 2026-09-30 as `0a6210c1`, §11) and is a build-tooling change, not a topology claim |
| No application code in the specification slice                            | Files touched are `docs/**` and `README.md` prose only (§12)                                                                                             |
| Evidence standard `PASS / FAIL / BLOCKED / NOT_MEASURED / NOT_APPLICABLE` | Every check in §4, §5, §6 and Appendix A carries one                                                                                                     |
| Do not infer production behaviour from repository presence or green CI    | §4's chain is platform and live reads; repository files are inputs, never proof (rule D-RT-2)                                                            |

### 2.2 Assumptions, each with what breaks if it is wrong

- **A1.** The Vercel, Lovable and Supabase tools attached to this session read the owner's own
  accounts. `established fact` for Vercel (one team, `Verdant Grow Diary`) and Lovable (`get_me`
  returns the owner's workspace `Verdant`); `established fact` that the Supabase tool lists only the
  sandbox project `bzatgtgjvuojpoxcknaa`. If A1 were wrong the platform rows in Appendix A would
  describe someone else's project; the domain binding (A.3) and the served stamp (A.1) would still
  stand on their own, and they agree with the platform rows.
- **A2.** One attempt per read, at the stated time, nothing retried or routed around. If a read had
  been retried the "one instant" claim would be false; none was.
- **A3.** The committer date of a squash-merge commit is, to within seconds, the time the merge
  queue pushed it. `inference`. It is used only for the deployment-latency figures in Appendix A.4,
  which are informational; no rule depends on them.
- **A4.** Docs-only. Nothing in this slice changes what is built, published, deployed or applied.
- **A5.** The archived session that owned `#1699` will not push to it again, so carrying its two
  commits forward gives one lineage. If it is revived and pushes, the owner reconciles the two heads
  before either merges. `inference` from the session record (archived 02:01 UTC).

### 2.3 Collision audit — `established fact`, GitHub API at 01:19 UTC

**48 open PRs.** None is a release-topology specification and none adds
`docs/specs/release-topology-specification.md`. The ones that bear on this surface:

| PR      | State                                                                                                                                                          | Bearing on this slice                                                                                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#1175` | open at the time of this audit (merged 2026-09-30 as `0a6210c1`, §11), `mergeable_state: unstable`, base `aabbd2b3` (stale), no reviewer named in its own body | Adds a fail-closed publish-provenance gate as the last `prebuild` step. An **input** to §11, not a competing topology claim. Not touched, not reviewed, not enqueued by this slice                               |
| `#1696` | open draft, restamps `docs/agents/CURRENT_STATE.md` on `08994aa8`                                                                                              | Carries "live `BLOCKED`" and "Release Topology Specification stays deferred: `#1175` and `#1221` are both still open". Both are superseded by this measurement and by `#1221`'s merge; handed to its owner (§15) |
| `#1683` | open draft, 82 files, adds one migration and edits an edge function                                                                                            | Bears on the edge and database axes (§5.3, §5.4): committed is neither deployed nor applied. No file overlap                                                                                                     |
| `#1250` | open, `HOLD` (standing lock)                                                                                                                                   | Migration-drift preflight detail. Untouched                                                                                                                                                                      |
| `#1355` | open, adds `.coderabbit.yaml`                                                                                                                                  | Changes the reviewer's configuration, not topology. The strict rule applies to whatever configuration CodeRabbit runs with                                                                                       |
| `#1643` | open, T1 snippet pins for the contract                                                                                                                         | Tests against `docs/architecture-contract.md` lines; this slice's contract edits are confined to §9 prose, §12, §13, §14 and §15.1, none of which `#1643`'s pins name by AC clause                               |

No competing implementation exists; none is created.

### 2.4 The amendment — carried forward, not re-implemented

`established fact`, GitHub API and `git`, 2026-09-25, read between about 23:05 and 23:35 UTC.

- **Why a new branch.** `#1699` was opened by Claude session `…HmR` on
  `claude/upbeat-davinci-1rf5ix`; that session has been **archived** since 02:01 UTC. Five
  owner-side self-checks on `#1699` (08:34, 11:52, 13:33, 20:25, 21:36 UTC) listed the amendments it
  needed. Nobody pushed them, and `#1705` then made `#1699` **conflict** with the tip in
  `docs/architecture-contract.md` (§15.1). The slice owner is still Claude. This amendment carries
  `#1699`'s two commits unchanged, forward-merges the tip `c9bc1df3`, and adds the amendments on
  top. It is **the same implementation continued**, not a second one. Exactly one of `#1699` and
  this PR should merge; closing `#1699` is Cheek's action (§15).
- **Conflict resolution.** Both §15.1 rows are kept: `#1705`'s `9b06be3f` re-verification first,
  then this slice's row. The pointer this slice rewrites sits inside AC-9.3, so contract §15 rule 2
  applies: the header was restamped at `4ddb2322` (the tip this branch carried after
  forward-merging `#1703`, whose hunks stayed disjoint from this slice's), every touched clause was
  re-verified, and the stamp was carried to `7266acd6` when `#1712` and `#1343` merged, and to
  `dccaf732` when `#1720` and `#1683` merged. An earlier revision of this section said no AC
  clause changed; that was wrong (Codex on `#1718`).
- **Board at the amendment: 48 open PRs.** Every head was fetched as `refs/pull/N/head` and diffed
  against its merge-base with `c9bc1df3`. None besides `#1699` adds or edits
  `docs/specs/release-topology-specification.md`, and `git merge-tree` of this branch against each
  PR below is **clean**. The ones bearing on this surface:

| PR      | State at the amendment's read                                                          | Bearing                                                                                                                                                                  |
| ------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `#1699` | open draft, head `cdc0559f`, base `e1d541e2`, **conflicts** with tip                   | Superseded by this carry-forward on merge; its commits are included unchanged                                                                                            |
| `#1696` | open, `CURRENT_STATE.md` restamp on `2f67a545`                                         | Records the incident, the rollback and the unpromoted tip. **Sole writer of `CURRENT_STATE.md`**; this slice does not edit that file                                     |
| `#1703` | open, delivery lane for migration `20260924120000`                                     | Edits `docs/codebase-map.md` §"Migration replay and appliers" (seven → ten appliers); this slice edits the same file at the `vercel.json` paragraph only. Disjoint hunks |
| `#1701` | open draft, delivery lane for `20260916111000`                                         | Same file and same disjoint relationship as `#1703`. Database axis (§5.4): a delivery lane is an apply path, not an applied state                                        |
| `#1683` | open, 82 files, adds a migration and edits an edge function                            | Edge and database axes (§5.3, §5.4); committed is neither deployed nor applied. No file overlap                                                                          |
| `#1175` | open at the time of this audit (merged 2026-09-30 as `0a6210c1`, §11), base `aabbd2b3` | Unchanged input to §11                                                                                                                                                   |
| `#1643` | open, T1 snippet pins for the contract                                                 | Pins only the `sensorSourceRules.ts` cites and two T1 phrases, all unchanged by this slice's restamp (checked against its head). It pins no contract line number         |
| `#1250` | open, `HOLD`                                                                           | Untouched                                                                                                                                                                |

- **The contract past its `9b06be3f` stamp — measured and restamped here.** Intersecting every
  path cited in `docs/architecture-contract.md` (177 distinct backticked paths with a file
  extension) with the 87 files that `git diff --name-only 9b06be3f 4ddb2322` lists finds three:
  - `config/required-status-checks.json` (`#1708`). AC-9.1's claim that the published-migration
    integrity check is neither required nor in `mustBeGreen` **still holds** (35 required, 7
    `mustBeGreen`, none of them that check).
  - `src/components/genetics/BreedingLogContainer.tsx` (`#1661`). AC-7.3 cited `:141` for the
    `create-breeding-suggestions` invocation; at `4ddb2322` that string is on **`:143`**, a T1
    failure the restamp re-points.
  - `docs/codebase-map.md` (`#1703`). Three lines inserted at `:289` moved AC-3.2's cite
    `:466-467` to **`:469-470`**, same text; the restamp re-points it.

  The carry to `7266acd6` intersects the same paths with the 56 files that
  `git diff --name-only 4ddb2322 7266acd6` lists and finds five, all from `#1343`: `package.json`,
  `bun.lock`, `package-lock.json`, `scripts/check-bun-lockfile-policy.mjs` and its test. AC-8.1's
  checker cite `:175-180` moves to **`:186-191`** and its test cite `:387` to **`:492`**, same text;
  every `package.json` line cite holds.

  The carry to `dccaf732` does the same over the 161 files that
  `git diff --name-only 7266acd6 dccaf732` lists (`#1720` and `#1683`; no migration) and finds six,
  all from `#1683`. `supabase/functions/ai-doctor-review/index.ts` gained 29 lines net, so every
  contract cite into it past `:44` is re-pointed, same text; the grounding rules, `ci.yml`,
  `writeFeedingTypedEvent.ts` and `PlantDetail.tsx` cites hold. §6.1 row 5 keeps its `:65`, `:307`
  and `:502`: that table is dated to `c9bc1df3` by its heading. The contract's own §15.1 row records
  the restamp, both carries and every re-measured count (AT-6).

The collision audit the assignment asked for also covered work on signup and migration hardening
(`#1703` and `#1701` open; `#1704` merged), CI runners (`#1221` and `#1708` merged), Quick Log
remembered-target recovery and billing. No open PR changes `src/lib/entitlements/`, an
`ai_credit_*` path, `quickLogTargetResolutionRules` or a remembered-target file (path grep over all
48 diffs). None of this touches this document.

### 2.5 The Rolling Releases amendment — 2026-09-26

`established fact`, GitHub API, `git` and Vercel reads, 2026-09-26 between 15:20 and 16:05 UTC. The
last of them is the Actions-runs read behind C.2's provenance column. One Vercel call in that window
was **not** a read. After the owner granted authority in-session, the amendment's session sent one
`rolling-release/start` request for the tip build at 15:50:03 UTC. Vercel refused it with `422`,
and nothing changed (C.7).

- **Why.** `#1718` merged this document as `2ca7b250`. The Vercel reads for the next stamp showed
  that the build of that commit had not been promoted. They also showed that, since 01:27 UTC,
  production has been moved by **Rolling Releases**, which §5.7 did not model. The spec's
  promotion model therefore covered auto-assignment, promote, Instant Rollback and alias moves, but
  not the path in actual use. The slice owner is unchanged; this is a correction to the merged
  text, on the same branch restarted from the tip (the merged-PR rule), in a new PR.
- **Board at the amendment: 41 open PRs at 15:32 UTC.** Every head was fetched as
  `refs/pull/N/head` and its files listed against its merge-base with the deploy tip `d510eb56`.
  **None touches this document**, the contract, `docs/codebase-map.md`, or any file §12 names as a
  follow-up, except as follows.
  - `#1717` edits `CLAUDE.md`. That is the governance slice §12 names, so it is not a collision
    with this amendment, and this amendment does not duplicate it.
  - `#1643` pins `docs/architecture-contract.md` lines. This amendment does not touch the contract,
    so its stamp `dccaf732` stands.
  - `#1696` remains the sole writer of `docs/agents/CURRENT_STATE.md`, which is not edited here.
  - `#1715` merged during the reads (`d510eb56`, committed 15:20 UTC). It changes CI configuration
    and one e2e spec, none of them a file this document cites by line. `#1701` closed at 15:30
    UTC, superseded by `#1703`.
- **What changes.** The header, §1, §3, §4, §5.6, §5.7, a §6.2 row, D-RT-12, D-RT-13, M10, M11,
  AT-10, AT-14, AT-15, §10, §12, §14, §15, the closing verdict, and a new Appendix C with its M4 and
  M11 results and the refused rollout start (C.7), plus §13. Appendices A and B are not edited
  (D-RT-11).

### 2.6 The blocked-account and build-integration amendment — 2026-10-06

`established fact`, GitHub API, `git`, Vercel and Lovable reads, 2026-10-06 from 21:02:08 to 21:04:26
UTC, plus the PR-branch check-run follow-up from 21:12 to 21:20 UTC (D.3) and the 2026-10-07
03:37:39–03:39:56 UTC first-parent tip scan (D.5), one attempt each (Appendix D). Every call was a read; nothing was promoted, rolled out, redeployed
or reconfigured.

- **Why.** The owner asked for a restamp once `#1892`, `#1895` and `#1896` had resolved. All three are
  merged: `#1892` added the rollback-procedure questions to §14 (`952f7155`), `#1895` the go-live run
  sequence for when the Vercel `402` clears (`be1d3c56`), and `#1896` the hosting failover plan
  (`2ffe78cc`). Those two runbooks are operating documents, not method. The failover plan cites this document and says a new host needs equivalents of its promotion paths and of the promote runbook's verify step before go-live (`docs/release/hosting-failover-plan.md`, §3 and
  §6). Reads for this amendment found two changes §§3–8 did not model: a blocked publisher account,
  and a build integration that is not Vercel or Lovable. The slice owner is unchanged. This is a
  correction to the merged text, on a new branch from the tip, in a new PR.
- **Board at the amendment: 39 open PRs at about 20:58 UTC.** Every PR's file list was read. **None
  touches this document.** The ones bearing on its subject:
  - **`#1904`** (Codex, draft, claimed): `docs/release/cloudflare-workers-migration-plan.md`, a plan to
    move the apex and `www` from Vercel to Cloudflare Workers. Critical Mass returned **FAIL, 1 P1** at
    `5ddcd1ce`. The P1 is that Workers Builds is already connected to the repository and posting
    checks. That is the build integration this amendment records from GitHub's side. This amendment
    does not plan, endorse or reject the migration. It names the reads a Cloudflare primary would need
    (§12) and leaves the plan to `#1904`'s owner.
  - **`#1901`** (Grok, draft): extends the merged-but-unshipped migration-order document. Database
    axis (§5.4); committed is not applied. No overlap.
  - **`#1899` and `#1878`** (Claude, drafts): `docs/architecture-contract.md` only. This amendment
    does not touch the contract, so neither its stamp nor those PRs move.
  - `#1858`, `#1853`, `#1844`, `#1830` edit `docs/agents/CURRENT_STATE.md`, which this document never
    edits (AT-5).
- **What changes.** The header, §1, this section, §3 (diagram),
  §4.1, §5.1–§5.5 (line moves, the sixth `prebuild` step, an eleventh applier, the pinned smoke host),
  D-RT-4, D-RT-9, D-RT-10, a new D-RT-15, M4, M5 and M8, AT-4 and a new AT-16, §10, §11, §12, §13, §14,
  §15.2, Appendix D and the closing verdict. Appendices A, B and C are not edited (D-RT-11).
- **Line moves at `cfe09322`, same text.** `package.json` `build`/`postbuild` `:11-12` → `:12-13`;
  `test:legal-seo` `:101` → `:102`; `deploy:functions` `:20-21` → `:21-22`; `sb:functions:deploy`
  `:218` → `:225`. `required-money-migrations.yml:124,201` → `:133,210`. `auto-tag-release.yml`'s
  `unavailable` fallback is on `:56`, and was already there at `c9bc1df3`: the `:55` cite was one line
  off. Every other cite in §§3–5, §7 and §8 holds at `cfe09322`. Cites in §2, §6.1, §6.2, §15.1 and
  the appendices stay dated to the trees their headings name.

### 2.7 The evidence-status and hosting-timeline note — 2026-10-07

`practical observation`, every call a read: GitHub check runs and commit statuses on the six
first-parent tips since Appendix D, Vercel project, domain and deployment reads, and one attempted
live read. One session took them, except two tip reads a second session added (E.2). Times are
UTC. Appendix E holds the readings and a consolidated hosting timeline.

- **Why.** The owner asked for this PR's evidence and hosting timeline to be brought up to date in
  place, with inherited claims labelled, and for `#1857`'s failed review to be accounted for. This
  note re-reads nothing in §§3–8. Their cites stay at `cfe09322` (§2.6) and are **inherited** here.
  The base branch was merged in (`e0bb3930`) with a normal merge. Between `cfe09322` and `e0bb3930`,
  three cited files changed, and every changed line falls outside the cited lines. `package.json`
  changed only in `overrides`, below `:455`, and every cite into it is above `:400`.
  `scripts/check-bun-lockfile-policy.mjs` gained security floors below `:22`, and `:5` holds.
  `package-lock.json` is cited by name only. (`git diff`, `VERIFIED`)
- **Labels in Appendix E.** `VERIFIED` means read by this session on 2026-10-07. `INHERITED` means
  recorded by an earlier session in Appendices A–D and not re-read; for this session that is a
  `source claim`. `SOURCE CLAIM` means text in a PR, a bot comment or a review, not a measurement.
- **What changed since Appendix D, from the readings.** Apex and `www` no longer resolve to any
  Vercel deployment (`404 not_found`). Appendix D bound both to `dpl_2Mog…` (`ebc8f82e`), and that
  deployment no longer appears in the production list. The Vercel project's `updatedAt` moved to
  2026-10-07 01:08:19, after D.4's reads. Every first-parent tip since D's read still carries
  `Vercel: Account is blocked.`, two passing Workers Builds runs and a failing `Supabase Preview`.
  What any production hostname serves is still `BLOCKED` from this session (egress `403`).
- **`#1857`.** It touches no file this document cites, so it is not a topology change. Its review
  history is recorded on `#1857` itself. `#1899` proposes removing PR status from the contract,
  and is still open, so this section records that history on `#1857`: a clean Blue Dream PASS at
  `4ee43c6e`, then a Codex **FAIL** (one P1) at the same SHA. One line of that FAIL review is
  topology evidence and is carried into E.4 as a `SOURCE CLAIM`. It says that one of three Workers
  checks on that head reported "This Worker does not exist on your account".
- **Board.** The open PRs bearing on hosting since §2.6 are `#1904` (the Cloudflare Workers
  migration plan, unchanged at `5ddcd1ce`), `#1937` (response headers "on the Worker and static
  assets", which edits `src/server.ts`), `#1938` (client error reporting) and `#1939` (a real 404
  status). None touches this document. Their titles are `SOURCE CLAIM`s about intent, not evidence
  of which host serves production.

### 2.8 Review follow-up — 2026-10-08

`#1928` merged at 17:42 UTC on 2026-10-08 with two Codex findings unanswered, both posted at 17:23
UTC on its head `c26ed835`. This note answers them. No measurement is re-taken; every cite and
every appendix stays as dated.

- **P1, restoration ordering (§12, D-RT-15).** The sequence restored the account after recording
  which build first serves, but before anything enforced it. D-RT-15 itself says the next Git build
  may be promoted or rolled out automatically, so the decision alone could not stop an automatic
  build of the current tip from serving first. D-RT-15 and §12 now require a no-auto-promotion
  fence, or a restoration pinned to the chosen SHA, with its read-back recorded before the account
  is restored. The fence is an owner step; agents never publish, promote or roll back.
- **P2, bindings during a block (D-RT-15).** D-RT-15 promised that bindings and the rollout record
  keep their last values and that M10 still answers. E.3 contradicts that. The rule now says they
  may or may not persist, and M10 is re-run at every stamp, never carried forward.
- **Operational checklist.** The same order is carried into
  `docs/release/go-live-checklist-after-402.md` step 0.1 (fence, read-back, restore, M4, a
  serving-state re-read, then promote) and §14's sequence row, so the runbook an owner follows
  closes the same window. M4 only shows what was built, so the step that rules out an
  intervening promote, rollback or alias move is the pre-promotion serving-state re-read from
  `docs/agents/RUNBOOK_VERCEL_PROMOTE.md` ("Manual promotion — Matthew only"), M10's hostname
  reads. Because the checklist's later runs pin the deploy tip, its chosen first build is the
  frozen tip.
- **Pointer.** §2.7 said `#1857`'s review history is in the architecture contract. `#1899` proposes removing
  PR status from the contract, and is still open, so §2.7 now points at `#1857` itself.

### 2.9 Review follow-up — 2026-10-13

`#1944` merged on 2026-10-11 as `9bd31166` with two findings unanswered, both posted on its head `d765bfb4`. This note
answers them. No measurement is re-taken; every cite and every appendix stays as dated.

- **P2, a lookup result read as a hostname response (D-RT-15).** D-RT-15 said apex and `www`
  "returned `404`". That `404 not_found` came from Vercel's `get_deployment` lookup (E.3). The
  public reads of both hostnames were refused by the session proxy with `403` (E.1), so what the
  hostnames returned is `BLOCKED`. D-RT-15 now says the lookup found no deployment for either
  hostname, and that the hostname response was `BLOCKED`.
- **P2, proof runs not bound to the receipt SHA (§2.8, checklist steps 1, 3 and 4).** §2.8 says the
  checklist's later runs pin the deploy tip. They pin whatever SHA `verdant-grow-diary` points at
  when each one is dispatched (`github.sha`, read back by `git rev-parse HEAD` in each job), not the
  SHA the owner recorded in step 0.1(a). None of those jobs reads an expected-SHA input:
  `quicklog-smoke.yml` declares `expected_sha`, but only its `one_tent_proof` job uses it, not the
  `quicklog_smoke` job step 4 runs. If the branch advances, a run measures a different commit. So a
  run is evidence for the chosen build only when its `headSha` equals the receipt SHA. Checklist
  step 1 now has the owner check the branch tip before each dispatch and the run's `headSha` after
  it, stop on a mismatch, and record each `headSha` in the receipt. Steps 3 and 4 carry the same
  check. A required `expected_sha` input that fails closed would replace the manual check. That is
  a workflow change, outside this document, and needs its own assigned slice.

### 2.10 Worker host-routing amendment — 2026-10-14

Three PRs merged after §2.7 listed them as open. Together they move the host rules from
`vercel.json` into the application. This note records what that does to M7 and D-RT-5. It is
read from source at `3700d1ee`. No live, DNS or platform read is taken, and no appendix changes.

**What the source now does** (`established fact`, read at `3700d1ee`):

- **`#1943`** (`3412513b`, merged 2026-10-08 17:49 UTC) ported `vercel.json`'s redirects and
  headers into the SSR entry. `src/server.ts:55-56` answers a redirect before the app runs, and
  `:64` and `:67-73` add the host headers to every SSR response, including the error page. The
  rules live in `src/lib/cloudflareHostRoutingRules.ts`:
  - the seven exact `308` aliases (`:55-63`) and the `/strains/:slug` `308` (`:167-171`, `:189-190`);
  - `/~oauth` as a `307` to the Lovable host (`:146-165`, `:181-182`), which `vercel.json:15-18`
    declares with `permanent: false`;
  - the five global headers with `vercel.json:33-42`'s values (`:32-38`), the `/unsubscribe`
    headers (`:40-44`, `:115-117`) and the asset `Cache-Control` (`:46`, `:118-120`).

  The SPA rewrite of `vercel.json:28` is recorded (`:22-25`) but deliberately not applied
  (`:13-16`). Exact aliases also match with one trailing slash (`:95-98`, `:184`), and the query
  string is carried to the `Location` (`:81-86`, `:186`). The same PR added `public/_headers`
  for files the Workers assets binding serves without the Worker (`public/_headers:1-4`), with
  the same values (`:6-28`).

- **`#1937`** (`eaf0b092`, merged 2026-10-08 19:17 UTC) added a report-only CSP
  (`src/lib/securityHeadersRules.ts`, ten lines in `cloudflareHostRoutingRules.ts`). Its PR body
  also describes an HSTS and `Permissions-Policy` set of its own (`source claim`). That set is not
  what ships: the SSR entry applies `vercel.json`'s values (`:32-38`). The SSR entry sends the CSP
  on every response it shapes (`cloudflareHostRoutingRules.ts:109`; header name at
  `src/lib/securityHeadersRules.ts:38`). Neither `vercel.json` nor `public/_headers` declares that header.
- **`#1939`** (`f9c31295`, merged 2026-10-09 15:23 UTC) makes an unmatched path a real `404`. The
  catch-all's loader throws `notFound()` (`src/routes/$.tsx:14-20`). Its PR reports `200` before the
  change (`source claim`).
- **Build target.** The preset defaults Nitro to `cloudflare-module` and forces that preset only
  inside a Lovable sandbox (`vite.config.ts:4` imports it; `source claim` for the package: read in an
  installed copy of `@lovable.dev/vite-tanstack-config` 2.8.5, the version `bun.lock:341` pins, whose
  `dist/index.js` sets `defaultPreset: "cloudflare-module"` and, in the sandbox branch,
  `preset = "cloudflare-module"`. The package file is not tracked at `3700d1ee`, and that install
  was resolved by npm from the public registry, so its bytes are not proven against `bun.lock`'s
  hash). `vite.config.ts:35` points the server entry at
  `src/server.ts`. Which preset a Vercel build resolves is unchanged from §10: `NOT_MEASURED`.

**What it means for the measurement** (`inference` from the source above, until M7 runs):

- **Two layers can now produce the same answer.** On Vercel, `vercel.json` redirects are applied
  before any function runs (`source claim`, Vercel's routing order). Wherever the SSR entry runs,
  it applies the same aliases itself. On Cloudflare, `vercel.json` is inert, and the SSR entry
  and `public/_headers` carry the rules. So A.6's `308` on `/strains` showed `vercel.json` in
  effect on 2026-09-25, before `#1943` existed. Today the same `308` shows only that an alias was
  applied somewhere.
- **One header tells the layers apart on a redirect.** A redirect from the SSR entry carries
  `Content-Security-Policy-Report-Only` (`cloudflareHostRoutingRules.ts:109`, `:142`, `:277-280`). A
  redirect from `vercel.json` cannot carry it, because no `vercel.json` rule declares it. The
  status and `Location` match in both cases, so they don't tell the layers apart.
- **The header does not tell hosts apart on a document.** On `/` and `/unsubscribe`, the report-only
  CSP shows only that the SSR entry shaped the response, and it does that on every host. The five
  global headers are byte-identical in all three sources. So M7's header reads now prove that the
  headers are served, not which file served them.
- **Assets can be attributed only as SSR or static.** `/assets/…` responses carry the same
  `Cache-Control` from `vercel.json:54-57`, `public/_headers:13-14` and the SSR rule. The SSR rule
  also adds the report-only CSP to an asset path (`cloudflareHostRoutingRules.ts:106-121`, CSP at
  `:109` before the asset rule at `:118-120`); neither static file declares it. So CSP present means
  the SSR entry answered the request (even a `404` or `500` carries it), and CSP absent means a
  static layer did, not which file; asset delivery needs a `2xx` with the expected type (M7).
- **`#1939`'s 404 can be masked on Vercel.** If Vercel applies `vercel.json:28`'s rewrite to an
  unmatched path, the client gets `/` with `200` and never sees the router's `404`. Whether it does
  depends on how Vercel orders that rewrite against the build's function output. That order is
  `NOT_MEASURED` (§10). A read-only `HEAD` on a path that matches no route answers it (M7).

**Changed in this amendment:** D-RT-5 (the host layer is every layer that answers around the app,
and a response is credited to the layer that produced it), M7 (per-response attribution, plus an
unmatched-path probe), three §10 rows, AT-17, one §12 follow-up and §15.3. §§3–6, Appendices A–E
and §6.1 rows 1–14 stay as dated. `#1873` retired `package-lock.json` after §6.1 row 4 cited it at
`c9bc1df3`. That row is dated and is left as written. The current lockfile clause is the
contract's AC-8.1. `#1878`, which restamped it, closed unmerged; `#2073` carries that restamp now.

**Collision audit** (`established fact`, GitHub API, 2026-10-14 about 01:05 UTC): the 50
most recently updated open PRs against `verdant-grow-diary`. None edits this document. `#2057` (open, ready for
review) adds
`docs/specs/proof-dispatch-expected-sha.md` only. Its §3.5 names a later edit to §2.9 of this
document, so this amendment leaves §2.9 untouched. `#1878` edits the architecture contract, not
this file.

### 2.11 Source re-verification at the deploy tip — 2026-10-27

This amendment re-reads the document against deploy tip `27991451a756d2521df08e26e504776a43c7bbb8` (`#2283`),
174 first-parent merges after the contract's `c8523adc` stamp and 13 days after §2.10's
`3700d1ee`. It is the second slice of the assignment that restamped the architecture contract
at the same tip (`#2564`, `docs/architecture-contract.md` §15.1, 2026-10-27). It adds no
appendix: no live, DNS or platform read was possible.

**What was checked** (`established fact`, `git show` at `27991451`):

- Every `path:line` cite in the durable sections (§§3–5, §8, §9, §12) was compared, by line text,
  against the tree it was dated to and against `27991451`, with a session script that relocates a
  moved line by its earlier text. Dated sections (§2.4–§2.10, §6.1, §6.2, the appendices) keep
  the cites of the tree they name; they are history, not current pointers.
- Re-pointed in this amendment: `package.json:225` → `:226` (`sb:functions:deploy`, §5.3);
  `scripts/lib/tree-hash.mjs:43-70` → `:43-66` (§5.2); `quicklog-smoke.yml` trigger cites
  (§5.5) to the lines at `27991451`; `docs/codebase-map.md:419-423` → `:419-426` (§5.4). Every other
  durable cite holds: `package.json:9`, `:12-13`, `:21-22`, `:102`; `scripts/stamp-version.mjs`
  (unchanged since §2.6); `apply-pinned-production-migrations.yml:4`, `:59`, `:73`, `:94-95`,
  `:113`; `quicklog-smoke.yml:485`; `seo-monitoring.yml:23-26`; `lighthouse-ci.yml:13-17`;
  `Makefile:77`; `supabase/config.toml:1`.
- The deploy-command re-grep of §5.3, repeated at `27991451` over `.github/workflows/` for
  `supabase functions deploy`, `supabase db push`, `supabase link`, `vercel deploy`,
  `vercel --prod`, `wrangler deploy` and `wrangler publish`: three hits, all comment or quoted
  instruction text (`mcp-local-rls-integration.yml:11-12`, `required-money-migrations.yml:137`).
  Nine workflows install the Supabase CLI; none runs a remote command. No `wrangler.*` file is
  tracked and `package.json` carries no `wrangler` script, so the repository still shows no
  Workers deploy path (D-RT-8 holds; the deployer stays `NOT_MEASURED`).
- The operator apply paths of §5.4: eleven `apply-*.yml` workflows at `27991451`, the same eleven
  §5.4 lists. `#2538` added `served-build-monotonic.yml` (every 30 minutes and on dispatch): it
  reads the public `/version.json` and git ancestry and is a live-host signal under D-RT-10, never
  a gate. `#2555` added a draft guard and `max-parallel: 16` to `ci.yml`'s required shard matrix;
  the 35 required context names and `config/required-status-checks.json` are unchanged.
- `src/lib/cloudflareHostRoutingRules.ts` moved its `/welcome`, `/features` and `/demo`
  aliases to `/` (`#2023`; `:55-63`), and `src/lib/appRouteManifest.ts` now declares `/welcome`
  as a redirect. §2.10's cites into that file are dated at `3700d1ee` and are left as written;
  the current lines for the rules §2.10 names are `:32-38` (global headers), `:40-44`
  (`/unsubscribe`), `:46` (asset cache), `:55-63` (exact aliases), `:147` (`oauthLocation`),
  `:168` (`strainSlugLocation`), `:110` (report-only CSP on every shaped response; header name
  now `src/lib/securityHeadersRules.ts:44`), `:252-263` (`healthResponseFor`), `:265-282`
  (`redirectResponseFor`) and `:284-300` (`withHostHeaders`). The SSR entry's order is unchanged:
  redirect, then health, then the app, every non-redirect response through `withHostHeaders`
  (`src/server.ts:55-68`).

**What could not be checked** (`BLOCKED`, 2026-10-27 22:20–22:40 UTC): M1, M2's DNS read and M7.
The session's container proxy refuses `verdantgrowdiary.com`, its fetch tool cannot resolve the
host, and the external fetcher it holds had no credits. One attempt each, nothing routed around.
What the apex serves, which layer answers a redirect, and whether the served revision carries
`#1937` and `#1939` stay as the last dated reads in `docs/agents/CURRENT_STATE.md`. This
document asserts nothing new about production.

**Changed in this amendment:** the header, this section, the §5 re-cites above, §6.3 (the
fourteen conclusions re-read from source at `27991451`, superseding §6.1's dated verdicts for rows 4
and 5), one §10 row, one §12 follow-up, one §13 bullet, AT-18 and §15.4. §§3–4, §7, §8, D-RT-1–15,
M1–M11, the appendices and §6.1–§6.2 stay as dated.

**Collision audit** (`established fact`, GitHub API, 2026-10-27 21:50–22:25 UTC): 105 open PRs
against `verdant-grow-diary` read over two pages. None edits this document. `#1904` (Cloudflare
Workers migration plan) adds `docs/release/cloudflare-workers-migration-plan.md` only; `#1972`
adds `docs/release/vercel-config-removal-inventory-2026-10-10.md` only, and names this document
as a cleanup candidate that needs Matthew's per-item yes, which this amendment does not take.
`#2221` (Paddle wire normalisation) touches `payments-webhook` only. `#2555`, `#2553`, `#1971` and
`#2538`, which the owner named as gates for this slice, merged on 2026-10-27 before it started.

### 2.12 Source re-verification at the deploy tip — 2026-11-04

This amendment is slice C of the architecture work. Matthew chose it on 2026-11-04, after the
three PRs it waited on had resolved: `#2539` merged, and `#2609` and `#2589` closed unmerged
(GitHub API, 2026-11-04). The contract restamp it follows (`#2622`) also merged. It re-reads this
document against deploy tip `776ff8d62d87309c08b1ac9e261c108cb99e679a` (`#2828`). Like §2.11, it
adds no appendix.

**What was checked** (`established fact`, `git show` at `27991451` and at the tip):

- Every durable `path:line` cite that §2.11 checked, plus `required-money-migrations.yml:133,210`,
  `scripts/resolve-release-provenance.mjs:70`, `scripts/stamp-version.mjs:23-26`,
  `auto-tag-release.yml:56` and `docs/codebase-map.md:419-428`. Each cited line's text was
  compared at both trees, and **all of them hold**, so this amendment re-points nothing in
  §§3–5, §8, §9 or §12.
- The §5.3 deploy-command re-grep over `.github/workflows/` returned the same three hits as
  §2.11, all comments or quoted instructions (`mcp-local-rls-integration.yml:11-12`,
  `required-money-migrations.yml:137`). No `wrangler.*` file is tracked, and `package.json` has
  no `wrangler` script. D-RT-8 holds, and the Workers deployer stays `NOT_MEASURED`.
- The operator apply paths of §5.4: still the same eleven `apply-*.yml` workflows. The workflow
  count went from 111 to 116. The five added are `badge-pgtap-disposable.yml`,
  `checkout-disabled-rollback-artifact.yml`, `ecowitt-custom-upload-claims-pgtap.yml`,
  `secret-scan.yml` and `stripe-test-mode-sink-pgtap.yml`. None of them runs a deploy, publish or
  remote migration command (the re-grep above).
- The required checks: `config/required-status-checks.json` still lists 35 `required` contexts.
  `mustBeGreen` went from seven to eight entries with `badge pgTAP (disposable local DB)`
  (`#2681`). That is the required-check audit's own list; the 35 ruleset contexts are unchanged.
- The edge functions: 35 directories besides `_shared`, up from 34. `#2669` (Stripe test mode)
  added `create-checkout-session` and `stripe-webhook`, declared in `supabase/config.toml` with
  `verify_jwt = true` and `false`. `#2570` removed `founder-slots-remaining` and its `config.toml`
  block. This count is dated: open `#2811` retires the Stripe path, and open `#2751` registers an
  EcoWitt custom-upload function. Which of these are deployed is `NOT_MEASURED` (§5.3).
- The Worker's host routing (`src/lib/cloudflareHostRoutingRules.ts`): `#2028` added `/founder`
  → `/pricing` to the exact permanent redirects, so the alias block is now `:55-66`. The current
  lines for the rules §2.11 listed are `:32-38` (global headers), `:40-44` (`/unsubscribe`), `:46`
  (asset cache), `:55-66` (exact aliases), `:149` (`oauthLocation`), `:170`
  (`strainSlugLocation`), `:112` (report-only CSP on every shaped response; the header name is now
  at `src/lib/securityHeadersRules.ts:50`), `:254-265` (`healthResponseFor`), `:267-284`
  (`redirectResponseFor`) and `:286-302` (`withHostHeaders`). §2.11's list is dated at
  `27991451`.
- The SSR entry (`src/server.ts`): the order is unchanged. The redirect comes first (`:60`), then
  health (`:63`), then the app, and every non-redirect response still goes through
  `withHostHeaders`. `#2777` added `ServiceUnavailablePage.present` around the normalised SSR
  response (`:71`). Separately, `installRequestHostnameReader()` now runs at module load (`:15`)
  (it arrived with the `#2539` merge) so server renders resolve checkout against the request host. Neither changes which layer
  answers a request, so §4 and D-RT-3 stand.

**What could not be checked** (`BLOCKED`, 2026-11-04 05:28 UTC): M1. A read-only request for the
apex `/version.json` was refused before it left the session, by a network-egress hook in this
session's tool harness. One attempt, nothing routed around. M2's DNS read, M7 and M10 were not
attempted, because they need the same egress. The served revision, the publisher and the
promotion state stay as the last dated reads in `docs/agents/CURRENT_STATE.md`. This document
asserts nothing new about production.

**`#2853`, noted and left alone:** open `#2853` edits `CLAUDE.md` to say the npm compatibility lock
is retired, which is the wording §6.3 row 4 and §13 call for. It is a governance-file change with
its own Sentinel bump, so this amendment does not duplicate it.

**Changed in this amendment:** the header, this section, one sentence in §6.1, §6.4 and §15.5.
§§3–5, §7, §8, D-RT-1–15, M1–M11, the appendices, §6.1's table, §6.2 and §6.3 stay as dated.

**Collision audit** (`established fact`, GitHub REST and `refs/pull/*/head`, 2026-11-04
05:20–05:30 UTC): 36 open PRs against `verdant-grow-diary`. Each head was diffed against its merge
base, and none edits this document or `docs/architecture-contract.md`. Three touch
topology-adjacent files: `#2811` and `#2751` change `supabase/config.toml` (the edge-function
inventory above), and `#2853` changes `CLAUDE.md` (above). None of them competes with this
specification or the contract.

**After the stamp** (`established fact`, `git ls-tree` and GitHub REST at deploy tip
`f071075d10d1036253879d91d3ccadd0a044cb78`, 2026-11-04 19:50 UTC). The counts above stay dated at
`776ff8d6`. Since then, `#2811` and `#2751` have merged. At `f071075d` there are 34 edge-function
directories besides `_shared`: `create-checkout-session` and `stripe-webhook` were removed and
`ecowitt-custom-upload` was added. There are 115 workflows, because `stripe-test-mode-sink-pgtap.yml`
was removed. `#2864` merged a contract restamp at `af6a416d`. Open `#2870` adds three lines to
`docs/architecture-contract.md` and does not touch this document.

---

## 3. The topology model — six axes, one owner each

```text
  PR ──merge queue (merge, 39 required contexts)───▶ verdant-grow-diary tip
                                                          │
            ┌─────────────────────────────────────────────┼──────────────────────────────┐
            │ (A) GitHub Actions on push                   │ (B) Publishers that watch the branch
            │   auto-tag-release → v<date>-<sha> + Tree-Hash│   Vercel git integration → production
            │   quicklog-smoke, seo-monitoring (signals)    │     deployment for the apex domain
            │   NO deploy step (frontend or edge)           │   Lovable project sync → same commit,
            │                                               │     publishes to an unmeasured URL
            │                                               │   Cloudflare Workers Builds (since
            └───────────────────────────────────────────────│     2026-10-05) → target NOT_MEASURED
                                                            │
  (C) Build inside the publisher:  prebuild chain (package.json:9) → vite build (Nitro) → stamp
  (D) Edge functions:  supabase functions deploy — deployer NOT_MEASURED; no Actions path
  (E) Database:  supabase/migrations/** (append-only) → operator-dispatched apply workflows;
                 applied state NOT_MEASURED here (CURRENT_STATE axis)
                 `supabase` GitHub App → Supabase Preview check on every tip against a remote
                 project (D.5); can it apply or deploy? BLOCKED — a D-RT-4 candidate
  (F) Promotion:  which READY deployment each production hostname resolves to.
                  Git auto-assignment ─┐
                  promote / redeploy ──┤
                  rolling release ─────┼──▶ apex, www, verdant-grow-diary.vercel.app
                  instant rollback ────┘    (any platform token can move them; no repository gate)
                  (rolling release: current → canary by staged traffic %, then complete | abort)
```

The diagram's 39 is the live read of 2026-12-04 (rulesets `24445196` and `26731444`; see the merge path in `CLAUDE.md`). Earlier editions showed 35, the 2026-08-10 pinned snapshot of the since-deleted ruleset `20421416` (§5.1).

**Building is not serving.** Axis (B) produces READY production deployments; axis (F) decides which
of them the production hostnames resolve to. They are separate. Appendix A observed six builds
and saw only the newest served (A.1); whether the five earlier builds were ever served was not
recorded. Appendix B observed one out-of-band promotion and then thirteen builds that (F) never
picked up. Appendix C observed (F) become a staged rollout: two of eight READY builds were rolled
out, and six were never picked up.

| Axis                   | Owner of the truth                                                                                                                                     | Proof that counts                                                                                                                                                  | Never counts as proof                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source                 | The `verdant-grow-diary` tip; rulesets `24445196` and `26731444` (39 contexts); `config/required-status-checks.json` mirrors only the 35 of `24445196` | `git rev-parse origin/verdant-grow-diary`; a live `gh api repos/verdant-os/verdant-grow-diary/rules/branches/verdant-grow-diary` read (the pinned list is partial) | `main`; a green PR; a merged PR ("a merge is not a deployment")                                                                                         |
| Frontend / SSR publish | The platform whose project holds the apex domain and whose deployment produced the served stamp                                                        | The §4 chain: domain binding → project ↔ repo → deployment ↔ commit → served `/version.json` inside the build window                                               | `server:` headers alone; `vercel.json` presence; a vendor SDK; Make or script comments; tip-equals-live parity                                          |
| Build                  | `package.json` `prebuild`/`build`/`postbuild` and the publisher's build settings                                                                       | The served stamp's fields; the publisher's build log where readable                                                                                                | The preset's default Nitro target (build target ≠ serving target)                                                                                       |
| Edge functions         | Whoever runs `supabase functions deploy` against `knkwiiywfkbqznbxwqfh`                                                                                | A read of the production project's function versions, or the deployer's own log                                                                                    | The `Makefile:77` comment; the Lovable knowledge note; committed source                                                                                 |
| Database               | The operator apply paths (`apply-*.yml`, §5.4) and Lovable-authored exports                                                                            | `supabase_migrations.schema_migrations` on production, or the drift probe's output                                                                                 | A merged migration file; a green `Published migration integrity` run                                                                                    |
| Promotion              | The platform's alias records and its rolling-release record: which deployment each production hostname resolves to, and at what share of traffic       | M10: the rollout state first, then resolve **each hostname** to its deployment; the team event log for the action and actor (M11)                                  | "Newest production deployment"; a deployment's own `alias` array; a READY build; a merge; a green check; the canary of a rollout that is not `COMPLETE` |

---

## 4. The measured chain for the frontend and SSR publisher

Each step names its read, its label, and its status. The values are in Appendix A; the method is
here. A future restamp re-runs the same steps in the same order.

| Step | Question the step answers                                                                  | Read (tool or command)                                                                                                                                     | Label at A                                                                                                         | Status                                                                                          |
| ---- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| 1    | Which platform project holds the apex domain?                                              | DNS first, to name the platform; then, on that platform, every team project's domain bindings, cross-checked with the served deployment's `projectId` (M2) | `established fact` for the candidate's verified binding; that it is the only holder is a `source claim` (A.3 note) | `PASS` for the binding; sole holder `NOT_MEASURED` at A                                         |
| 2    | Is that project bound to this repository?                                                  | Vercel `list_projects` filtered by this repository's URL; deployment `meta.githubOrg/Repo`                                                                 | `established fact`                                                                                                 | `PASS`                                                                                          |
| 3    | Which deployment does **each production hostname** serve, and did it build the deploy tip? | Vercel `get_deployment <hostname>` for the apex, `www`, `verdant-grow-diary.vercel.app` and the project alias (M10); then git info for each                | `established fact`                                                                                                 | Apex and `www` `PASS` at A (A.1); both `vercel.app` aliases `NOT_MEASURED` at A; `FAIL` at B    |
| 4    | Are the served bytes that deployment's bytes?                                              | `GET https://verdantgrowdiary.com/version.json`; compare `commit` and `buildTime` with the deployment's `githubCommitSha`, `buildingAt`, `ready`           | `established fact` for the fields; `inference` for attribution                                                     | `PASS` at A; `BLOCKED` at B                                                                     |
| 5    | Is this one publish or a standing behaviour?                                               | The previous N production deployments against the previous N deploy-branch tips, **and** which of them each hostname resolved to                           | `established fact`                                                                                                 | Builds `PASS` at A; promotion `NOT_MEASURED` at A for all but the newest; `FAIL` from 09:45 UTC |
| 6    | What triggered the observed deployments?                                                   | Deployment `source` (`git`) and `meta.githubCommitRef`; latency from commit to deployment                                                                  | `established fact` + `inference`                                                                                   | `PASS`                                                                                          |

**Conclusion at the Appendix A instant.** The publisher of `verdantgrowdiary.com` is Vercel's Git
integration for project `verdant-grow-diary`. On the six observed production deployments the
trigger was a push to `verdant-grow-diary`; the project's configured trigger setting is
`NOT_MEASURED`. The builds ran inside Vercel (`ciRunId: null`, `commitSource: "git"`, real branch
ref). This satisfies contract
§14's rule — the publisher was **measured**, not read off a header — and it is exactly the kind
of statement §14 said must not live in the contract.

**Step 3 was the wrong question, and the amendment replaces it.** The founding chain asked for the
_newest_ production deployment. Twice on 2026-09-25 that returned a different deployment from the
one the apex served: after the 09:45 rollback the newest was the stale 08:28 redeploy, and from
12:03 onwards it was each new tip build that the custom domains never received. A deployment's own
`alias` array is not a substitute either: at 23:29 UTC the `9b06be3f` deployment still listed the
project alias, while resolving that hostname returned the `c9bc1df3` build (Appendix B.2). The only
reading that answers "what is served" is **hostname → deployment**, per hostname (M10). A split
between hostnames is itself a finding (D-RT-12).

**Under Rolling Releases, hostname → deployment is necessary but not sufficient.** While a rollout
is `ACTIVE`, one hostname serves two deployments, the current one and the canary, by traffic
percentage. What `get_deployment <hostname>` returns in that state has not been observed: no rollout
was active during any read in Appendices A–C (`uncertainty`). M10 therefore reads the rollout
record first and the hostnames second, and a stamp taken mid-rollout records both (D-RT-12).

**What the chain does not establish**, stated so silence is not read as agreement:

- The project's configured production branch. The tool does not return it; six consecutive
  production deployments with `githubCommitRef: verdant-grow-diary` make it an `inference`, not a
  reading. `NOT_MEASURED` as a setting.
- Which Nitro preset the Vercel build ran. The Lovable preset defaults Nitro to `cloudflare-module`
  (contract §14); Vercel reports the framework as `tanstack-start-lovable` and the deployment type
  as `LAMBDAS`. Something reconciles those two; what, is `NOT_MEASURED`.
- The project's build and install settings. `vercel.json:3-5` declares `bunVersion 1.x`,
  `bun install --frozen-lockfile` and `bun run build`; project settings can override a file, and the
  build log was not read. `NOT_MEASURED`.
- Whether the served bytes came from the deployment's build rather than a cache of an identical
  earlier build. The stamp's `buildTime` inside the deployment's `[buildingAt, ready]` window makes
  that an `inference` of high strength, not a byte comparison.

### 4.1 The second publishers

| Fact                                                                                                                                                                                                                                                                                                                            | Label              | Status         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------------- |
| Lovable project `66255e7b-892c-4be5-8686-ab1cfc3666db` exists in workspace `Verdant` and is the target of `vercel.json:16`'s `/~oauth` redirect                                                                                                                                                                                 | `established fact` | `PASS`         |
| Its `latest_commit_sha` equals the deploy tip and `last_edited_at` is 19 s after the merge commit — it syncs the branch                                                                                                                                                                                                         | `established fact` | `PASS`         |
| It reports `is_published: true`, `publish_audience: public`                                                                                                                                                                                                                                                                     | `established fact` | `PASS`         |
| The URL it publishes to                                                                                                                                                                                                                                                                                                         | `missing evidence` | `NOT_MEASURED` |
| Whether it deploys edge functions on its publish (its knowledge note says "Publish deploys frontend + edge only")                                                                                                                                                                                                               | `source claim`     | `NOT_MEASURED` |
| At 2026-10-06 21:03 UTC it still synced the tip (`latest_commit_sha` = `cfe09322`), `is_published: true`, audience `public`; the URL is still not returned (D.4)                                                                                                                                                                | `established fact` | `PASS`         |
| Cloudflare Workers Builds posts check runs for deploy-branch tips from the `cloudflare-workers-and-pages` GitHub App: one project from 2026-10-05 17:44 UTC, two (`verdant-grow-diary1`, `verdant-grow-diary2`) on every tip from `851a02a2` (D.3)                                                                              | `established fact` | `PASS`         |
| It also builds PR branches: both projects posted failed check runs on this PR's head `e10b66ec` (21:11 UTC) and on `#1904`'s head `5ddcd1ce` (D.3)                                                                                                                                                                              | `established fact` | `PASS`         |
| Its bot calls those PR builds "Preview Deployments", while each check's link opens the Worker's `/production/builds/` page; neither settles where a PR build goes                                                                                                                                                               | `source claim`     | `NOT_MEASURED` |
| What those Cloudflare builds deploy, to which routes or hostnames, and under whose account                                                                                                                                                                                                                                      | `missing evidence` | `BLOCKED`      |
| The `supabase` GitHub App posts a `Supabase Preview` check run on every deploy-branch first-parent tip scanned: all 104 from 2026-09-26 15:49 to 2026-10-01 20:51, and `cfe09322` and `c5b1d1c3`; 89 of the 104 concluded `failure`, the newest with "Remote migration versions not found in local migrations directory." (D.5) | `established fact` | `PASS`         |
| What that integration is connected to (which Supabase project or branch), and whether it can apply migrations or deploy edge functions anywhere                                                                                                                                                                                 | `missing evidence` | `BLOCKED`      |

**Rule (D-RT-4).** Two publishers watching one branch is a hazard, not redundancy: whichever holds
the apex serves growers; the other still builds, may still deploy edge functions, and can be
re-pointed at the apex by a DNS or domain change that no repository gate sees. This document does
not pick one. It records that the choice is open and gives it to Cheek (§7, §15). A build
integration that posts checks for deploy-branch commits is a candidate under the same rule until
what it deploys is measured. The Cloudflare one is the third (D.3). Discovering it from GitHub's
side needs no platform access, which is why M5 now starts there.

---

## 5. The remaining axes

### 5.1 Source of truth and merge path — `established fact` at the tip

- Deploy branch `verdant-grow-diary`; `main` is divergent and never establishes production
  (`CLAUDE.md`, contract §9). Vercel's `git.deploymentEnabled` disables `main` and `master` only
  (`vercel.json:7-11`); the deploy branch is not named there, so the file does not suppress it. The
  six observed production deployments show it being deployed; whether the project's
  production-branch setting names it is `NOT_MEASURED` (§4). Whether `main` pushes are in fact
  suppressed was not observed (the deployment list was filtered to `target=production`):
  `NOT_MEASURED`.
- On 2026-08-10, `config/required-status-checks.json` was the pinned mirror of ruleset `20421416`
  (`capturedAt: 2026-08-10`) and listed 35 required contexts, all produced by `ci.yml` (`#1221`
  added `mustBeGreen` entries and `#1708` a seventh, leaving `required` at 35 — parsed at
  `c9bc1df3`). That was the snapshot, not the live ruleset: a live read then needed an admin token
  (`:6-10`), so whether the ruleset still required those 35 was `NOT_MEASURED` here, as contract
  AC-9.1 recorded. `CLAUDE.md` then said merges were squash through the merge queue (a
  `source claim`). Both are history: the 2026-12-04 live read in `CLAUDE.md`'s merge path found
  39 required contexts across rulesets `24445196` and `26731444`, and merge method MERGE.
- **A merge produces a production build, not a promotion.** Everything in this subsection sits
  upstream of axis (F). Whether a merged tip is served is answered only by M10 (§5.7).
- `auto-tag-release.yml` runs on every push to `main` or `verdant-grow-diary` (`:15-17`) and tags
  the commit `v<yyyy>.<mm>.<dd>-<12-char SHA>` with a `Tree-Hash:` annotation (`:91-94`) **only when
  the commit carries no tag yet**. The annotation reads `unavailable` when hashing fails (`:56`);
  the tag is still pushed. A commit that already has any tag (manual, semver or an earlier
  run) exits successfully with neither a dated tag nor an annotation; only the run summary records
  its tree hash (`:58-72`). Tags exist for the last four deploy tips (Appendix A.7). A 64-hex
  annotation, the only form the resolver accepts (`scripts/resolve-release-provenance.mjs:70`), is
  the fast path from a served `treeHash` back to a commit when a stamp has no git identity;
  without one, `scripts/resolve-release-provenance.mjs` recomputes over a bounded window
  (`--scan`, default 30, `:41`), so an unannotated commit older than that window resolves as
  `NO_MATCH` (`docs/release-provenance-runbook.md`).

### 5.2 Build — `established fact` from source, `NOT_MEASURED` inside the publisher

- `prebuild` (`package.json:9`) runs, in order: `restore-env-production-from-head.mjs`,
  `assert-paddle-production-sandbox.mjs`, `verify-edge-shared-in-sync.mjs`,
  `check-no-src-lib-imports.mjs`, `stamp-version.mjs` and, since `#1175` merged (`0a6210c1`,
  2026-09-30), `verify-publish-provenance.mjs`, which fails the build closed on a provenance
  failure (§11). `build` is `vite build`; `postbuild` runs the SEO validators against `dist`
  (`:12-13`).
- `stamp-version.mjs` writes `public/version.json` and `src/generated/buildInfo.ts`, both tracked
  (`:11-15`, `:67`). It never exits non-zero for provenance reasons (`:41-42`). `commitSource` is
  `github-env` | `git` | `none` (`:148`); `ref` prefers `GITHUB_REF_NAME`, then
  `VERCEL_GIT_COMMIT_REF`, then the git ref (`:126-135`); `ciRunId` is `GITHUB_RUN_ID` or `null`
  (`:283`). A Vercel build (`:70-71`) changes `dirty` in one way only: the builder rewrites
  `vercel.json` before `prebuild`, so on Vercel `.vercel/` and `vercel.json` are excluded from the
  porcelain that decides `dirty` (`:109-113`, rationale `:96-103`). Beyond that exclusion the
  detection is diagnostic and never turns a dirty tree clean (`:165-171`). _Corrected at the
  amendment; the founding text said the detection was diagnostic only._
- **The tracked stamp is lineage, never identity** (`:37-39`, `:196-198`). At the tip,
  `public/version.json` still says `686fef4d`, `dirty: true`, from 2026-09-12 — 54 commits behind
  at `e1d541e2` (founding count; the amendment's clone is shallow and did not re-count it).
  That is expected: the file is overwritten inside the publisher's build, and its committed copy
  surfaces only as `inherited` (`trusted: false`) when a build has no git identity.
- `treeHash` covers `TREE_HASH_ROOTS` (`scripts/lib/tree-hash.mjs:43-66`): `src`, `public`,
  `supabase`, `scripts`, `config`, the four committed env files, `index.html`, `package.json`, both
  lockfiles, `vite.config.ts`, the tsconfigs, `tailwind.config.ts`, `postcss.config.js`,
  `components.json` and `eslint.config.js`. Docs, `e2e/`, and `.github/` do not move it, so one
  hash can name several commits.
- **Rule (D-RT-3).** The preset's Nitro target is the configured build target and says nothing
  about the serving target (contract §14). Record the two separately and never derive one from the
  other.

### 5.3 Edge functions — `NOT_MEASURED` deployer, `BLOCKED` state

- No workflow under `.github/workflows/` deploys edge functions. Re-grepped at `c9bc1df3` for
  `supabase functions deploy`, `supabase db push`, `supabase link`, `vercel deploy`,
  `vercel --prod` and the common deploy actions: the hits are two header comments in
  `mcp-local-rls-integration.yml:11-12` and two quoted instruction strings in
  `required-money-migrations.yml:133,210` (`:124,201` at `c9bc1df3`). Eight workflows install the Supabase CLI at `cfe09322`
  (`supabase/setup-cli`), and all eight drive disposable local or replay stacks only; none runs
  `link`, `db push`, `functions deploy` or `--project-ref`. `established fact`.
- `package.json:21-22` and `:226` carry `deploy:functions`, `deploy:functions:all` and
  `sb:functions:deploy` (`supabase functions deploy`); `Makefile:77` carries `functions-deploy`
  with a help comment ("production deployer: docs/agents/CURRENT_STATE.md" since `#1728`; "Lovable
  does this automatically" before it). The comment is comment text (contract §9).
- `docs/lovable/verdant-project-knowledge-2026-08-18.md:33` says "Publish deploys frontend + edge
  only". That is a `source claim` about Lovable's publish. Whether Lovable's publish still runs for
  this project, and whether any edge deploy accompanies a Vercel deployment (Vercel has no Supabase
  deploy step in this repository), is `NOT_MEASURED`.
- The Supabase tool attached to this session lists only `bzatgtgjvuojpoxcknaa` (sandbox). Reading
  the production project's function versions through it is **`BLOCKED`**. The measurement that
  would close this axis is M6 (§8), run by someone holding production read access.
- **Rule (D-RT-8).** A frontend publish is never evidence of an edge deploy, and `#1683`-style PRs
  that change an edge function and the `_shared` mirror together are not deployed by merging.

### 5.4 Database — operator path, `NOT_MEASURED` applied state

- Migrations are append-only and immutable once merged (`AGENTS.md`); the `Published migration
integrity` gate compares SHA-256 against the base and is not a required context (contract
  AC-9.1, §13).
- **There are eleven repository apply paths, not one.** At `c9bc1df3`, `.github/workflows/` held
  eight `apply-*.yml` workflows, each `workflow_dispatch`-only and each running in GitHub
  environment `verdant-production-solo-founder`: the general
  `apply-pinned-production-migrations.yml` and seven pinned single-purpose appliers
  (`action-queue-transition-forward-repair`, `agreement-acceptance-insert-forward-repair`,
  `candidate-number-maintenance-migrations`, `pinned-breeding-reconciliation`,
  `quicklog-corrections-retractions`, `quicklog-manual-delegate-forward-repair`,
  `signup-acquisition-forward-repair`). `#1703`, merged after, adds two more of the same shape
  (`plants-health-unassessed-default`, `quicklog-revision-idempotent-replay`: each
  `workflow_dispatch`-only in the same environment, `:4` and `:140`), for ten at `4ddb2322`;
  `#1701` proposed another at the amendment's read. `#1742` (`a8af664c`, 2026-10-01) adds an
  eleventh, `apply-linked-quicklog-diary-client-write-fence.yml`, of the same shape
  (`workflow_dispatch`-only, `:4`; environment `verdant-production-solo-founder`, `:163`). The
  founding text named only the first; `established fact` by listing at `cfe09322`.
- The general apply path is `apply-pinned-production-migrations.yml`: `workflow_dispatch` with
  `expected_head_sha`, `confirm_project_ref` (must equal `knkwiiywfkbqznbxwqfh`, `:59`) and
  `confirm_apply`; it runs in GitHub environment `verdant-production-solo-founder` (`:73`) with the
  `SUPABASE_DB_URL` secret (`:94-95`) and executes `scripts/apply-pinned-production-migrations.mjs`
  (`:113`). `migration-drift-probe.yml` is the read-only counterpart (`workflow_dispatch`,
  environment `verdant-production`, `psql`). `supabase/config.toml:1` pins the same project ref.
- Lovable authors migrations under its own naming (157 UUID-slug exports in the ledger per
  `docs/codebase-map.md:419-426`) and, as a `source claim`, applies what it authors through its
  Cloud. Nothing in this repository shows that path.
- Applied state on production is a `docs/agents/CURRENT_STATE.md` axis (contract AC-9.3) and stays
  `NOT_MEASURED` here; through this session's Supabase tool it is `BLOCKED` (sandbox only). The
  standing locks hold: **No APPLY. No production SQL.**

### 5.5 Live-host and independently targeted signals — never gates

| Workflow             | Trigger at the tip                                                                                                                                                                                                                                                                   | What it can say                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quicklog-smoke.yml` | `push`/`pull_request` on `verdant-grow-diary`, path-filtered to `e2e/**`, `playwright.config.ts`, `scripts/check-playwright-failure-media.mjs` and itself (`:102-114`); a daily cron at 09:17 UTC (`:117-118`, `#1861`); dispatch (`:57`). A `pull_request` run precedes publication | Authenticated smoke against `vars.E2E_BASE_URL`, which is now pinned: the file documents it as `https://verdantgrowdiary.com` only (`:27`), and its `quicklog-smoke` job (`:479`) refuses any other host (`:585-590`). The `one_tent_proof` dispatch sets the same host (`:142`). It probes whatever the apex serves, so it is a live-host signal like the two rows below. `blocked` without owner credentials |
| `seo-monitoring.yml` | `workflow_run` after `ci` on `verdant-grow-diary` (`:23-26`); dispatch                                                                                                                                                                                                               | Public-surface probes of `verdantgrowdiary.com`, timed by `ci`, not by the publisher — the host may lag the tip (§5.7)                                                                                                                                                                                                                                                                                         |
| `lighthouse-ci.yml`  | daily `cron`, dispatch (`:13-17`)                                                                                                                                                                                                                                                    | Performance of the live host, not of a commit                                                                                                                                                                                                                                                                                                                                                                  |
| `test:legal-seo`     | required context; Vitest over source (`package.json:102`)                                                                                                                                                                                                                            | Nothing about production — the Playwright probe is `test:legal-seo:e2e`, not required                                                                                                                                                                                                                                                                                                                          |

**Rule (D-RT-10).** A live-host signal (`seo-monitoring.yml`, `lighthouse-ci.yml`, the
`one_tent_proof` dispatch) probes whatever `verdantgrowdiary.com` serves when it runs. None waits
for the publisher: `seo-monitoring.yml` fires when the `ci` workflow completes (`:22-26`) and
`lighthouse-ci.yml` on a daily cron, so a green result can describe the previously served build, or
a build that was never the merged commit (it reads the host, not the commit). `quicklog-smoke.yml`
used to be an independently targeted run. Since `#1777` and `#1861` it pins the apex in every
mode and runs daily, so it reads the host on the same terms. A deploy-branch `push` run of it
measures the build the apex served then, not the commit that triggered it. A `pull_request` run
measures nothing: the `quicklog-smoke` job requires `github.ref == 'refs/heads/verdant-grow-diary'`
(`quicklog-smoke.yml:485`) and the other job is dispatch-only, so both skip and the run is
`NOT_MEASURED`, never production evidence. None of these
certifies a release, and none says anything while the apex serves a blocked-account response
(D-RT-15).

### 5.6 Previews — `established fact` where stated

- The Vercel project builds non-production deployments as well (`latestDeployment.target: null` at
  01:14:20 UTC, four minutes after the production one). `inference`: pull-request and branch
  previews. Deployment protection is SSO for everything except custom domains (`ssoProtection:
all_except_custom_domains`), so preview URLs are not public while the apex is.
- `deployment-preview.yml` certified buildability and mirror consistency for the **Lovable** preview
  and said publishing was "a manual action from the Lovable UI" (`:4-12`) until `#1728`; since
  `#1732` it certifies the CI build only, names no publisher, and keeps a skipped build distinct
  from a failed one. The old comment described the Lovable path only.
- `docs/preview-deployment-verification.md` names a Vercel project `verdant-command-center-preview`
  with npm commands and an `/index.html` rewrite. That project did not appear in the repository-URL
  filtered listing, and the team-wide listing of Appendix C.6 does not contain it either: the team
  holds one project, `verdant-grow-diary`. Whether it exists under another account is
  `NOT_MEASURED`. The document predates SSR and is a retirement candidate (§14).

### 5.7 Promotion — which build the production hostnames serve

This axis was missing from the founding text. The 2026-09-25 incident (Appendix B) is its worked
example. Every bullet is `established fact` from Vercel reads unless labelled.

- **Five ways a deployment reaches the production hostnames, and only one can pass a repository
  gate.**
  1. _Git auto-assignment_: a push to the deploy branch builds a production deployment, and the
     platform assigns the production domains to it when auto-assignment is in effect. For a merge
     through the queue, the queue and its required contexts (35 in the pinned snapshot) sit
     upstream of this path. A direct push, or a PR merged directly by an administrator or
     ruleset-bypass actor, takes the same path with no gate, which is why M4 requires a
     `merge_group` run at the tip and treats a tip without one as out-of-band.
  2. _Promote or redeploy_: any READY deployment, including a preview built from an unmerged PR
     branch, can be made production through the dashboard, the CLI (`vercel promote`,
     `vercel --prod`) or the REST API. No repository gate is involved; the authority is whatever
     platform credential issued the call.
  3. _Instant Rollback_: the production domains move to an earlier production deployment. Also no
     repository gate.
  4. _Manual alias assignment_ (`vercel alias set`) and domain moves: the same class as 2 and 3.
  5. _Rolling release_: a READY production deployment becomes the **canary**, and production
     traffic shifts to it from the **current** deployment through the project's configured stages.
     Each stage advances automatically after its duration, or on an `approve` call where the stage
     requires approval. `complete` sends 100 % to the canary, and `abort` returns all traffic to
     the current deployment. The rollout is started, approved, completed or aborted through the
     dashboard, the CLI (`vercel rolling-release …`) or the REST API
     (`/v1/projects/{id}/rolling-release/…`). No repository gate is involved: the same class as 2
     to 4, spread over minutes instead of one step. The mechanics are a `source claim` from
     Vercel's documentation, searched for this amendment. It also states two more things. The
     project configuration is a template that affects only the next rollout, never one in flight.
     And enabling Rolling Releases also enables Skew Protection. Whether a production Git build
     starts a rollout on its own is **not** settled by that documentation: its CLI walkthrough says
     a production deploy "triggers rolling release automatically" and then issues an explicit
     `start`. What this project did is measured below.
- **The event log distinguishes the actor classes.** In the two windows read (B.3), the
  Git-integration deployment events carry no token identifier and no `via` application. The 08:28:39
  UTC production deployment of PR-branch commit `7053af8f` carried an **API-token identifier and no
  `via` application**. The 09:45:15 UTC `instant-rollback-created` event carried
  **`via: Claude.ai`**, a different token, and the reason text "Owner-authorized rollback …". Every
  event records the owner's Vercel identity as the principal, so the principal alone never
  identifies the actor (Appendix B.3). The identifier values themselves are deliberately not
  recorded here (AT-10).
- **The same token that promoted the PR build also changed production settings.** Within 90 seconds
  it enabled Skew Protection (08:28:52) and disabled "include files outside root directory"
  (08:29:43). At 08:26:14 it had attached the project to a GitHub connector for all environments.
  A production-setting change is a publish action in its own right (D-RT-13).
- **Who held that token is `NOT_MEASURED`.** The event's `github_login` attribution is
  `cursoragent`, but that is the **author of the commit being deployed**, not proof of the caller.
  `#1696` records the actor as the Cursor agent, which stays a `source claim` here.
- **After the rollback, auto-assignment stopped taking effect.** Thirteen consecutive deploy-branch
  merges, from `c10c095e` at 12:03 UTC to `c9bc1df3` at 23:17 UTC, each built a READY
  production-target deployment from `verdant-grow-diary`. None received the apex, `www` or
  `verdant-grow-diary.vercel.app`, and all three still resolved to the `9b06be3f` rollback target
  at 23:29 UTC. `list_promote_aliases` reported all three `pending`. The effect over thirteen
  builds is `established fact`. That an Instant Rollback pauses auto-assignment until an explicit
  promote is `inference`: Vercel's documentation searched for this amendment describes
  `promote`, `rollback` and `--skip-domain` but did not state the pause.
- **Skew Protection changes what a rollback ends.** With it enabled, a client that already loaded
  one deployment's assets keeps being served from that deployment for the configured window, so a
  rollback or promote stops _new_ loads of the old build, not necessarily sessions already open.
  The effect is a `source claim` from Vercel's product description; the configured window is
  `NOT_MEASURED`.
- **From 01:27 UTC on 2026-09-26 the path in use is path 5** (Appendix C). The measured facts are:
  - `project-rolling-release-enabled` at 01:27:21 UTC. Its actor class is a token identifier with
    no `via` application, the same class as the 08:28 promotion's token. Whether it is the same
    token is not recorded (AT-12).
  - The configuration is 10 % for five minutes, then 100 %, with advancement `automatic` and no
    stage requiring approval.
  - Nine deploy-branch production builds were created from 01:47 to 15:27 UTC: one `ERROR` and
    eight `READY`. Two became a rollout's canary. The rollout of `4ddb2322` (`#1703`) started at
    02:11:24 `via: Claude.ai` and completed at 02:17:18. The rollout of `408c966c` (`#1714`) started
    at 06:15:47 and completed at 06:21:02, and its start event carries neither a token identifier
    nor a `via` application.
  - The completions came 5 min 54 s and 5 min 15 s after their starts, with no token. That is
    consistent with automatic advancement (`inference`).
  - The other six `READY` builds (`d2306359`, `7266acd6`, `b38990f9`, `dccaf732`, `2ca7b250`,
    `d510eb56`) were never a canary. The rollout record at 15:26 showed `queuedDeploymentId: null`.
  - **Six of eight `READY` builds never became a canary**, which is `established fact` over that
    window. A start event proves that a rollout started, not what started it. The 02:11 start was
    an API call (a token, `via: Claude.ai`), but the 06:15 start is not attributable from the log
    (below). So whether a deploy-branch build can start a rollout on its own in this project is
    `NOT_MEASURED` (§10). So is whether the six unrolled builds reflect the project's setting or
    a consequence of the 2026-09-25 Instant Rollback.
- **Rolling-release events carry no reason text.** Instant Rollback does. The 09:45 rollback's
  reason sat on the event, but a rollout's reason can live only in the report of whoever started
  it and in the next `CURRENT_STATE.md` stamp (D-RT-13).
- **The 06:15:47 start is indistinguishable in the log from the Git integration's own events.**
  Neither carries a token identifier or a `via` application. The log alone therefore does not say
  whether a person in the dashboard or an automation started it (`uncertainty`, §10).
- **Rule (D-RT-12), (D-RT-13), (D-RT-14)** — §7.

---

## 6. Corrections to repository statements

Two kinds of correction. **§6.1** corrects the assumptions the assignment lists as "non-negotiable
conclusions to verify from source". The assignment calls that list the Optimal Tech Stack
Evaluation; no file in the repository carries that title (`grep -rlI "Optimal Tech Stack"` at the
tip returns nothing), so the corrections are made against the listed conclusions themselves.
**§6.2** corrects repository text that the topology measurement contradicts.

### 6.1 The evaluation's conclusions — rows 1–10 verified from source at `c9bc1df3`

The founding text left five of these rows as `source claim` because they were carried from the
contract. The assignment says to verify them from source rather than assume them, so the amendment
re-read each one in the `c9bc1df3` blobs (`git show c9bc1df:<path>`). "Source" here means the
repository, and the claim covers **rows 1–10 only**: none of them says anything about what
production runs. Rows 11–14 are production assertions; they rest on §4, §5.7 and the appendices,
not on source, and cite those instead. This table is dated: §6.3 re-read it at `27991451`, where
rows 4 and 5 turned to `FAIL`, and §6.4 re-reads rows 1–10 at `776ff8d6`. Do not quote rows 4 or 5
below as current.

| #   | Conclusion                                                                                                  | Status                     | Evidence at `c9bc1df3`                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | TanStack Start SSR, TanStack Router, Vite, Nitro                                                            | `PASS`                     | `src/server.ts:14` (Start server entry), `src/start.ts:28` (`createStart`), `src/router.tsx:2` (`createRouter`); `package.json:365-366` (Router, Start), `:426` (`nitro` `3.0.260603-beta`), `:431` (`vite`); resolved `bun.lock:722` Start 1.168.34, `:720` Router 1.170.18, `:2040` Vite 8.2.0, `:1638` Nitro. Nitro reaches the build through the Lovable preset (`vite.config.ts:4,12`; contract AC-1.4)                                                                                 |
| 2   | React 19, Tailwind 4, shadcn/Radix, TanStack Query current                                                  | `PASS`                     | `package.json:380,382` React `^19.2.0` → `bun.lock:1764,1768` 19.2.8; `package.json:388,363` Tailwind `^4.2.1` → `bun.lock:1934,702` 4.3.3; `src/styles.css:1` CSS-first import; `components.json:3` `new-york`; 27 direct `@radix-ui/*` dependencies (`package.json:334-360`); `package.json:364` Query `^5.101.1` → `bun.lock:718` 5.101.4                                                                                                                                                 |
| 3   | Supabase Postgres, Auth, RLS, RPC and Edge Functions current                                                | `PASS` in source           | `package.json:362` → `bun.lock:668` supabase-js 2.111.0; `src/integrations/supabase/client.ts:6,18` (client, `sessionStorage`); 34 function directories besides `_shared`; 284 migrations, 93 of them enabling RLS (case-insensitive match); `src/hooks/useHasRole.ts:35` (`.rpc("has_role")`); `supabase/config.toml:1` project ref. Applied schema and deployed functions stay `NOT_MEASURED` (§5.3, §5.4)                                                                                 |
| 4   | Bun canonical; npm compatibility may remain                                                                 | `PASS`                     | `bun.lock:2` present, **no `bun.lockb`**, `package-lock.json:4` present; `bunfig.toml:2,4`; `scripts/check-bun-lockfile-policy.mjs:5` ("Bun and bun.lock are canonical"), `:53` forbids `bun.lockb`; `config/dependency-lockfile-transition.json:3,5`. `CLAUDE.md:77` still calls `bun.lockb` authoritative: stale (§6.2)                                                                                                                                                                    |
| 5   | AI Doctor inference through the Lovable AI gateway                                                          | `PASS`                     | `supabase/functions/ai-doctor-review/index.ts:65` (`GATEWAY_URL`), `:307` (`LOVABLE_API_KEY` read server-side), `:502` (fetch)                                                                                                                                                                                                                                                                                                                                                               |
| 6   | Server-pinned model selection                                                                               | `PASS`                     | same file `:66` (`MODEL`), `:69` (`MODEL_TIER`), `:510` (`model: MODEL`), `:282-284` (user from `auth.getUser()`), `:13` (the server-side rule). The pinned value is dated evidence; the invariant is contract AC-5.2                                                                                                                                                                                                                                                                        |
| 7   | Validated tool output, credit and idempotency controls, evidence receipts, no Action Queue or device writes | `PASS`                     | Forced tool `:515,518`; `JSON.parse` `:575`, `validateAiDoctorReviewResult` `:581`, grounding `:586`; `ai_credit_spend` `:382` with `p_idempotency_key` `:388`, refund `:405,408`; receipt `:364`, `ai_doctor_finalize_review` `:595,599`. Prohibition `:8-9`. In that file, `action_queue`, `device` and `sensor_readings` occur only in the `:8-9` comment, and there is no `.insert(`, `.upsert(`, `.update(` or `.delete(`                                                               |
| 8   | Canonical sources `live/manual/csv/demo/stale/invalid`; vendor and transport are provenance                 | `PASS`, two known limits   | `src/lib/sensor/sensorSourceRules.ts:16` (`SENSOR_SOURCES`), `:82` (unknown → `invalid`); `src/constants/sensorIngestProvenance.ts:15,26,39`; webhook keeps vendor and transport in `raw_payload` (`storageMapping.ts:161,177`). Limits, both already contract clauses: `pi_bridge` → `live` (`sensorSourceRules.ts:28`, AC-4.4), and the generic webhook maps an unknown label to the **candidate** `live` (`storageMapping.ts:71,77`), later narrowed by confidence and freshness (AC-4.2) |
| 9   | VPD EWMA exists                                                                                             | `PASS`                     | `src/lib/vpdDriftRules.ts:56` (α `0.3`), `:57` (minimum 6 readings), `:65` (out-of-range α falls back), `:86` (the recurrence). α is documented, not test-pinned (contract AC-10.1, T6)                                                                                                                                                                                                                                                                                                      |
| 10  | Modified Z-Score / MAD and Nelson Rules not implemented                                                     | `PASS`                     | `git grep -i -P` over `src/` and `supabase/` at `c9bc1df3`: zero hits for each of `nelson`, `modified z`, `modifiedZ`, `median absolute deviation`, `\bMAD\b`, `z-?score`, `zscore`, `robust ?z`. Must never be described as implemented (contract AC-10.2)                                                                                                                                                                                                                                  |
| 11  | **Lovable Cloud is the production publisher** (wherever the evaluation says "Lovable")                      | **`FAIL`**                 | §4: Vercel's Git integration published the apex at the Appendix A instant; §5.7: promotion is a separate axis. Lovable remains a second, unmeasured publisher (§4.1)                                                                                                                                                                                                                                                                                                                         |
| 12  | **`vercel.json` is inert in production**                                                                    | **`FAIL`**                 | A.6: `/strains` → `308 /cultivars`, `/terms-of-service` → `308 /terms`, and the five `vercel.json:33-42` headers served on `/`                                                                                                                                                                                                                                                                                                                                                               |
| 13  | The Nitro build target is Cloudflare, therefore production is served on Cloudflare                          | `FAIL` as an inference     | Contract §14; the deployment type is Vercel `LAMBDAS` (A.4, and every Appendix B read). Which preset the Vercel build ran is `NOT_MEASURED`                                                                                                                                                                                                                                                                                                                                                  |
| 14  | **A merge to the deploy branch goes live**                                                                  | **`FAIL`** since 09:45 UTC | §5.7 and Appendix B: thirteen merges built READY production deployments and none reached the production hostnames. A merge is not a deployment, and a production build is not a promotion                                                                                                                                                                                                                                                                                                    |

### 6.2 Repository text contradicted by the measurement

| File and lines                                                  | Statement                                                                                                                  | Status         | Correction and owner                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE.md:130`                                                 | "**Lovable is the production publisher**"                                                                                  | `FAIL`         | **Corrected by `#1717`** (`ea361665`, merged 2026-09-26): the Platform row now calls the production publisher operating state. Twelve-file `Sentinel-Version` bump to `2026-09-25.1`                                                                                                                                                                                             |
| `CLAUDE.md:138-144`                                             | "`vercel.json` does not govern production … Never reason about production redirect or header behaviour from `vercel.json`" | `FAIL`         | **Corrected by `#1717`** (`ea361665`): the paragraph now says never to assume the publisher. The durable form remains D-RT-5: a host file governs when the measured publisher applies it                                                                                                                                                                                         |
| `CLAUDE.md:77`                                                  | "`bun.lockb` authoritative"                                                                                                | `FAIL`         | **Corrected by `#1717`** (`ea361665`): `CLAUDE.md` now names `bun.lock` and says there is no `bun.lockb`                                                                                                                                                                                                                                                                         |
| `README.md:67`                                                  | "`bun.lockb` is authoritative"                                                                                             | `FAIL`         | **Amended in this slice** (not a governance file): the README now names `bun.lock`                                                                                                                                                                                                                                                                                               |
| `docs/architecture-contract.md` §12                             | "Treating `vercel.json` as production configuration — REJECTED — measured as not applied"                                  | `FAIL`         | **Amended in this slice** to the durable form; §15.1 records why                                                                                                                                                                                                                                                                                                                 |
| `docs/architecture-contract.md` §9 prose, §13 row, §14 pointers | "release topology deferred — #1221 / #1175"                                                                                | `FAIL`         | Stale since `#1221` merged. **Amended in this slice** to point here                                                                                                                                                                                                                                                                                                              |
| `docs/codebase-map.md:87-93`                                    | "Those redirects do not fire in production. Lovable is the production publisher …"                                         | `FAIL`         | **Amended in this slice** to the durable rule and a pointer; the eight-entry inventory is kept                                                                                                                                                                                                                                                                                   |
| `README.md:88`                                                  | "SSL/TLS certificates are managed by the Lovable hosting platform"                                                         | `FAIL`         | **Amended in this slice**: certificates belong to whichever platform the measured apex binding names                                                                                                                                                                                                                                                                             |
| `scripts/stamp-version.mjs:23-26`                               | "the production publisher (Lovable) sometimes builds from a history-less snapshot"                                         | `FAIL`         | Stale comment: it named Lovable as the production publisher, which §4 contradicts. **Fixed in `#1728`** (`376ea7c6`): the comment now says a production publisher can build from a history-less snapshot and points at `docs/agents/CURRENT_STATE.md`; the 2026-08-05 observation stays as history                                                                               |
| `.github/workflows/deployment-preview.yml:4-12`                 | "Publishing to Lovable's published URL is a manual action from the Lovable UI"                                             | `NOT_MEASURED` | Partial: it described the Lovable path only, whose publish mechanism is not measured, and omitted the measured Vercel publisher (§4). **Fixed in `#1728`** (`376ea7c6`) and `#1732` (`66ea7bd3`): the header names no publisher and points at `docs/agents/CURRENT_STATE.md`; the posted status certifies the CI build only and keeps a skipped build distinct from a failed one |
| `Makefile:77`                                                   | "Lovable does this automatically"                                                                                          | `NOT_MEASURED` | Comment text (contract §9). **Fixed in `#1728`** (`376ea7c6`): now "production deployer: docs/agents/CURRENT_STATE.md"                                                                                                                                                                                                                                                           |
| `docs/preview-deployment-verification.md:3-8, 14-27`            | preview-only Vercel project `verdant-command-center-preview`, npm, `/index.html` rewrite                                   | `NOT_MEASURED` | Stale: it predates SSR. The project it names is absent from the Vercel team that holds the apex (Appendix C.6); whether it exists under another account is not measured. Retirement candidate (§14); not edited here                                                                                                                                                             |
| `docs/seo/lighting-launch-verification.md:157-161`              | "redirects … return HTTP 200 … Lovable is the production publisher"                                                        | `FAIL`         | Dated record, generated 2026-08-02: A.6 measured `308` redirects, and §4 names the publisher. Historically consistent with contract §14's earlier measurement, so left as a dated record                                                                                                                                                                                         |
| `docs/lovable/verdant-project-knowledge-2026-08-18.md:33`       | "Publish deploys frontend + edge only"                                                                                     | `NOT_MEASURED` | `source claim` from a dated Lovable knowledge snapshot; left, and cited as a claim in §5.3                                                                                                                                                                                                                                                                                       |
| `.github/workflows/lighthouse-ci.yml:4-6`                       | "Verdant publishes locally from Windows"                                                                                   | `FAIL`         | Stale comment, found at the amendment. Contradicted by §4 and Appendix B. **Fixed in `#1728`** (`376ea7c6`): "the publisher of the surface is operating state (docs/agents/CURRENT_STATE.md)"                                                                                                                                                                                    |
| `.github/workflows/auto-tag-release.yml:86-87`                  | "Production builds may lack git context (history-less Lovable snapshots …)"                                                | `NOT_MEASURED` | Dated, found at the amendment. It hedges ("may lack") about the Lovable path, whose builds are not measured; the measured Vercel builds carry git identity (A.1). Tagging is unaffected. **Fixed in `#1728`** (`376ea7c6`): "a history-less publisher snapshot"                                                                                                                  |
| `docs/agents/CURRENT_STATE.md:186`                              | "Release Topology Specification stays deferred: `#1175` and `#1221` are both still open"                                   | `FAIL`         | Stale: `#1221` merged and this document exists. **Handed to `#1696`'s owner** (§15); not edited here                                                                                                                                                                                                                                                                             |

### 6.3 The evaluation's conclusions re-read from source at `27991451` — 2026-10-27

§6.1 stays as the dated verdicts at `c9bc1df3`. This table is the same fourteen rows read again
at `27991451a756d2521df08e26e504776a43c7bbb8`. Rows 1–10 are source claims about the repository and
were re-read in that tree; rows 11–14 are production assertions and rest on the last dated
measurement, which this session could not repeat (§2.11), so they carry no new status. Two
source rows change verdict.

| #   | Conclusion                                                                                                  | Status at `27991451`             | Evidence at `27991451`                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | TanStack Start SSR, TanStack Router, Vite, Nitro                                                            | `PASS`                           | `src/server.ts:20` (Start server entry), `src/start.ts:28` (`createStart`), `src/router.tsx:2` (`createRouter`); `package.json:378-379` (Router `^1.170.41`, Start `^1.168.60`), `:440` (`nitro` `3.0.260603-beta`), `:445` (`vite` `^8.3.3`); resolved `bun.lock:753` Start 1.168.60, `:751` Router 1.170.41, `:2057` Vite 8.3.4, `:1661` Nitro. Nitro reaches the build through the Lovable preset (`vite.config.ts:1-5`, server entry `:31-35`)    |
| 2   | React 19, Tailwind 4, shadcn/Radix, TanStack Query current                                                  | `PASS`                           | `package.json:393,395` React `^19.2.0` → `bun.lock:1787,1791` 19.2.8; `package.json:401,376` Tailwind `^4.2.1` → `bun.lock:1955,733` 4.3.3; `src/styles.css:1` CSS-first import; `components.json:3` `new-york`; 27 direct `@radix-ui/*` dependencies; `package.json:377` Query `^5.101.1` → `bun.lock:749` 5.101.4. Validation moved from `zod` 3 to 4 (`package.json:406` `^4.6.6`, `bun.lock:2123` 4.6.7; `#2505`), recorded in contract AC-1.8    |
| 3   | Supabase Postgres, Auth, RLS, RPC and Edge Functions current                                                | `PASS` in source                 | `package.json:375` → `bun.lock:699` supabase-js 2.111.0; `src/integrations/supabase/client.ts:6,3` (client, `sessionStorage`); 34 function directories besides `_shared`; 301 migrations, 95 of them enabling RLS (case-insensitive match; six added since `c8523adc`, none cited); `src/hooks/useHasRole.ts:35` (`.rpc("has_role"`); `supabase/config.toml:1` project ref. Applied schema and deployed functions stay `NOT_MEASURED` (§5.3, §5.4)    |
| 4   | Bun canonical; npm compatibility may remain                                                                 | **`FAIL` for the second clause** | `bun.lock:2` present, no `bun.lockb`, **no `package-lock.json`**: `#1873` retired it on 2026-10-04 and `scripts/check-bun-lockfile-policy.mjs:75-80` (`FORBIDDEN_LOCKFILES`) rejects it, gated by `src/test/check-bun-lockfile-policy.test.ts`. "npm compatibility may remain" was true at `c9bc1df3` and is false now. Contract AC-8.1 is the current clause                                                                                         |
| 5   | AI Doctor inference through the Lovable AI gateway                                                          | **`FAIL`**                       | `supabase/functions/ai-doctor-review/index.ts:103` resolves `lookupGeminiDirectRoute(FEATURE, MODEL_TIER)`; `:107` `GATEWAY_URL = doctorRoute.url`, a Google Generative Language endpoint (`supabase/functions/_shared/geminiDirectChat.ts:21`); `:611` `fetch(GATEWAY_URL, …)`; `:10` `GEMINI_API_KEY` server-only. The Lovable gateway path §6.1 cited is gone (`#2070`-era change; contract AC-5.1). Which build production runs is `NOT_MEASURED` |
| 6   | Server-pinned model selection                                                                               | `PASS`                           | `:101-102` (`FEATURE`, `MODEL_TIER` constants), `:108` (`MODEL`, the recorded id), `:109` (`WIRE_MODEL`, the native id, sent at `:215` and by `geminiDirectChat.ts:108`), `:345` (user from `auth.getUser()`), `:13` (the server-side rule). The pinned values are dated evidence; the invariant is contract AC-5.2                                                                                                                                   |
| 7   | Validated tool output, credit and idempotency controls, evidence receipts, no Action Queue or device writes | `PASS`                           | Forced tool `:604-608` (`tool_choice`); `JSON.parse` `:675`, `validateAiDoctorReviewResult` `:681`; `ai_credit_spend` `:475` with `p_idempotency_key` `:481`, refund `:498`; `ai_doctor_finalize_review` `:695`. Prohibition `:6-9`. `action_queue`, `device` and `sensor_readings` occur only in the `:8-9` comment; no `.insert(` in the file; the one `.from(` is a receipt read. Contract AC-5.3–5.5, 5.8 (re-read by `#2149`)                    |
| 8   | Canonical sources `live/manual/csv/demo/stale/invalid`; vendor and transport are provenance                 | `PASS`, two known limits         | `src/lib/sensor/sensorSourceRules.ts:16` (`SENSOR_SOURCES`), `:45` (unknown → `invalid`); `src/constants/sensorIngestProvenance.ts:15,26`; webhook folds the transport label into `raw_payload` (`sensor-ingest-webhook/storageMapping.ts:82-86`). Limits unchanged: `pi_bridge` → `live` (`sensorSourceRules.ts:28`, AC-4.4) and the generic webhook's unknown-label mapping (AC-4.2)                                                                |
| 9   | VPD EWMA exists                                                                                             | `PASS`                           | `src/lib/vpdDriftRules.ts:56` (α `0.3`), `:57` (minimum 6 readings), `:64-65` (out-of-range α falls back), `:86` (the recurrence). α is documented, not test-pinned (contract AC-10.1, T6)                                                                                                                                                                                                                                                            |
| 10  | Modified Z-Score / MAD and Nelson Rules not implemented                                                     | `PASS`                           | Case-insensitive grep at `27991451` over `src/`, `supabase/`, `scripts/`, `e2e/`, `tools/`, `plugins/` and `spikes/`: zero hits for each of `nelson`, `modified z`, `modifiedZ`, `median absolute deviation`, `\bMAD\b`, `z-?score`, `zscore`, `robust ?z` (contract AC-10.2, same result)                                                                                                                                                            |
| 11  | Lovable Cloud is the production publisher                                                                   | `NOT_MEASURED` here              | No platform read this amendment. Last dated status: `FAIL` (§6.1, Appendix A); the 2026-10-10 hosting note names Cloudflare Workers; the measured publisher is a `docs/agents/CURRENT_STATE.md` axis                                                                                                                                                                                                                                                  |
| 12  | `vercel.json` is inert in production                                                                        | `NOT_MEASURED` here              | No M7 read this amendment. Source at `27991451`: the same aliases and headers now also ship in the SSR entry and `public/_headers` (§2.10), so a `308` alone no longer attributes the layer                                                                                                                                                                                                                                                           |
| 13  | The Nitro build target is Cloudflare, therefore production is served on Cloudflare                          | `FAIL` as an inference           | Unchanged rule: contract §14 and D-RT-3. The preset still defaults Nitro to `cloudflare-module` (`vite.config.ts:4`, `source claim` for the package); the serving host is measured, never derived                                                                                                                                                                                                                                                     |
| 14  | A merge to the deploy branch goes live                                                                      | `NOT_MEASURED` here              | No M10 read this amendment. The rule stands (D-RT-12, §5.7): a merge is not a promotion. The only new repository signal is `served-build-monotonic.yml` (`#2538`), a read-only comparison of the served `/version.json` with git ancestry, which is a signal under D-RT-10, not a gate                                                                                                                                                                |

### 6.4 Rows 1–10 re-read from source at `776ff8d6` — 2026-11-04

§6.3 stays as the dated verdicts at `27991451`. This pass re-read rows 1–10 at
`776ff8d62d87309c08b1ac9e261c108cb99e679a`. **No verdict changes.** The table lists only the
evidence that moved; every §6.3 cite not named here reads the same text at the tip. Rows 11–14
are production assertions. This session could not take a live read (§2.12), so they keep §6.3's
`NOT_MEASURED here` and `FAIL as an inference`, unchanged.

| #   | Conclusion                                                   | Status at `776ff8d6`             | Evidence that moved since `27991451`                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------ | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | TanStack Start SSR, TanStack Router, Vite, Nitro             | `PASS`                           | Start server entry `src/server.ts:20` → `:25`; `package.json` `nitro` `:440` → `:441`, `vite` `:445` → `:446` (`posthog-js 1.444.0` was added at `:392`); `bun.lock` Start `:761`, Router `:759`, Vite 8.3.4 `:2079`, Nitro `:1677`. Versions unchanged     |
| 2   | React 19, Tailwind 4, shadcn/Radix, TanStack Query current   | `PASS`                           | `package.json` React `:394,396`, Tailwind `:402,376`; `bun.lock` React 19.2.8 `:1809,1813`, Tailwind 4.3.3 `:1977`, Query 5.101.4 `:757`. Still 27 direct `@radix-ui/*` dependencies. Versions unchanged                                                    |
| 3   | Supabase Postgres, Auth, RLS, RPC and Edge Functions current | `PASS` in source                 | `bun.lock:707` supabase-js 2.111.0. 35 function directories besides `_shared` (§2.12). 305 migrations, 98 of them enabling RLS (the same case-insensitive match as §6.3). `client.ts:6` and `:18` (`sessionStorage`), and `useHasRole.ts:35`, are unchanged |
| 4   | Bun canonical; npm compatibility may remain                  | **`FAIL` for the second clause** | Still no `package-lock.json` and no `bun.lockb`. `FORBIDDEN_LOCKFILES` now starts at `scripts/check-bun-lockfile-policy.mjs:76`. Open `#2853` fixes the stale `CLAUDE.md` wording                                                                           |
| 5   | AI Doctor inference through the Lovable AI gateway           | **`FAIL`**                       | Unchanged: `ai-doctor-review/index.ts:103` (`lookupGeminiDirectRoute`), `:107` (`GATEWAY_URL = doctorRoute.url`), `:611` (fetch), and `_shared/geminiDirectChat.ts:21` (the Google Generative Language endpoint)                                            |
| 6   | Server-pinned model selection                                | `PASS`                           | Unchanged: `:101-102`, `:108-109`, `:345`                                                                                                                                                                                                                   |
| 7   | Validated tool output, credit and idempotency controls, …    | `PASS`                           | Unchanged: `ai_credit_spend` `:475`, `validateAiDoctorReviewResult` `:681`, `ai_doctor_finalize_review` `:695`                                                                                                                                              |
| 8   | Canonical sources `live/manual/csv/demo/stale/invalid`       | `PASS`, two known limits         | Unchanged: `src/lib/sensor/sensorSourceRules.ts:16`                                                                                                                                                                                                         |
| 9   | VPD EWMA exists                                              | `PASS`                           | Unchanged: `src/lib/vpdDriftRules.ts:56` (α `0.3`), `:64`                                                                                                                                                                                                   |
| 10  | Modified Z-Score / MAD and Nelson Rules not implemented      | `PASS`                           | The same case-insensitive grep at `776ff8d6`, over the same seven trees, returns zero files                                                                                                                                                                 |

---

## 7. Architecture decisions

Durable. Each is a rule a future slice can be held to; none carries a date.

- **D-RT-1 — One source.** Production is built from the `verdant-grow-diary` tip and nothing
  else. A build that reports a different `ref` or a `commit` not on that branch is a finding, not
  a variant.
- **D-RT-2 — Topology is measured or it is `NOT_MEASURED`.** Repository files (`vercel.json`, the
  preset, comments, scripts, SDK dependencies) are inputs to the measurement, never its result.
  Green CI and a merged PR say nothing about what is served (contract §14, restated).
- **D-RT-3 — Build target and serving target are recorded separately.** The Nitro preset the build
  ran with and the platform that serves the output are two readings. Neither is derived from the
  other.
- **D-RT-4 — A second publisher is a hazard until retired or fenced.** Any platform that syncs the
  deploy branch and can publish must be either (a) retired from publishing, or (b) bound to a
  non-production URL and recorded as such in `docs/agents/CURRENT_STATE.md`. Choosing between (a)
  and (b) for Lovable is Cheek's decision; this document does not make it. A build integration
  counts as a platform here: any GitHub App that posts build checks for deploy-branch commits
  (Cloudflare Workers Builds since 2026-10-05, D.3; `Supabase Preview`, D.5) is a candidate until what it deploys, and to
  which hostnames, is measured, and then it is retired, fenced or named the primary by the owner.
- **D-RT-5 — A host configuration file governs when the measured publisher applies it.** While
  Vercel serves the apex, `vercel.json` is production configuration: reviewed like one, and
  measured after each change (M7). The contract's §12 row now says this in its durable form.
  The host layer is every layer that answers around the application: the measured publisher's
  configuration file (`vercel.json` on Vercel; `public/_headers` for Workers static assets) and,
  on every host, the SSR entry's routing (`src/server.ts` through
  `src/lib/cloudflareHostRoutingRules.ts`, §2.10). A response is credited to the layer that
  produced it, by a signal on that response. Never credit it to a file just because the file
  declares the same rule.
- **D-RT-6 — What is live is proved by what is served, never by what was built.** The primary proof
  is `/version.json` on the apex, read at a stated instant, with `commit`, `dirty`, `commitSource`,
  `ref`, `buildTime` and `treeHash` recorded. When session egress blocks that read, the
  hostname → deployment reading of M10 is the platform-side proof, and the stamp stays `BLOCKED`,
  not inferred. A stamp with `commitSource: "none"` is resolved through `treeHash` and the tag
  annotations (`docs/release-provenance-runbook.md`), never through `inherited`.
- **D-RT-7 — Tags are the provenance anchor, not the release.** A dated `auto-tag-release` tag
  proves that a push reached GitHub and records its `Tree-Hash`, or `unavailable` when hashing
  failed. A commit that already carried a tag gets neither (§5.1). Without a 64-hex annotation the
  tree hash is recoverable only through the resolver's bounded rescan, and outside that window it
  resolves as `NO_MATCH`. No tag proves anything about a
  publish.
- **D-RT-8 — Edge functions are a separate release.** No frontend publish implies an edge deploy.
  Until M6 is run by someone with production read access, the production function versions are
  **`BLOCKED`** wherever the session lacks that access (as in §5.3), the edge deployer's identity
  stays `NOT_MEASURED`, and release notes say both.
- **D-RT-9 — Migrations reach production through operator apply paths, and every path counts
  until it is measured or retired.** Committed is not applied. The repository-verified paths are
  the dispatch workflows with their confirmations (§5.4 lists eleven). The Lovable Cloud apply path
  for Lovable-authored exports is a `source claim`, neither measured nor fenced, so an audit of
  production database changes includes it until Cheek retires or fences it and a measurement
  confirms that (the D-RT-4 decision, applied to the database axis). `No APPLY` is the standing
  lock until Cheek lifts it.
- **D-RT-10 — Live-host probes are signals.** They inform a restamp and never gate a merge or
  certify a release.
- **D-RT-11 — Dated values never enter a durable document twice.** They live in
  `docs/agents/CURRENT_STATE.md`; this document's Appendix A is the founding measurement and is not
  updated in place — a later measurement is a stamp, not an edit here. Appendix B is not an update
  of A: it records a separate event that the durable rules below were written from.
- **D-RT-12 — Serving is resolved per hostname, and a split is a finding.** Every production
  hostname in the current inventory — the domains bound to the apex-holding project (M2) and that
  project's production aliases, never fewer than the apex, `www`, `verdant-grow-diary.vercel.app`
  and the project alias, plus every earlier-inventoried hostname until its owner-recorded
  retirement is verified — is resolved to a deployment (M10). Other projects' domains in the team
  are not part of this inventory.
  "Newest production deployment" and a deployment's own `alias` array are never used as the
  answer. If the hostnames resolve to different deployments, or the deployment they resolve to is
  anything other than a `READY`, `target: production`, `source: git` build of the current deploy
  tip (a preview build of the tip's commit included), the release state is **`FAIL`** until the
  owner closes it, and every `CURRENT_STATE.md` stamp says so.
  **A rollout in flight is not `PASS`.** While the rolling-release record is `ACTIVE`, the
  hostnames serve two deployments, so the rule above cannot hold. The release state is `FAIL`, and
  the stamp records the rollout's state, substate, active stage, canary percentage and canary build,
  so a reader sees a rollout rather than an incident. It becomes `PASS` only once the rollout is
  `COMPLETE`, its canary is a build of the current tip, and the per-hostname reads then agree. An
  `ABORTED` rollout leaves the current deployment serving, and that deployment is judged by the rule
  above like any other. A `READY` tip build that is neither the canary nor queued is recorded by
  name as **built, not rolled out**. It is the most common form of this `FAIL` since 01:27 UTC on
  2026-09-26 (§5.7).
- **D-RT-13 — Every change to what production serves is a publish action.** A promote, redeploy,
  Instant Rollback, manual alias assignment, domain move, DNS record change for a production
  hostname, or production-setting change (Skew Protection, build settings, connectors,
  auto-assignment, Rolling Releases) needs the same authority as Publish. So does every
  rolling-release action. Starting a rollout, approving a stage, completing (a forced complete
  included) or aborting one each change what production serves. So does enabling, disabling or
  reconfiguring Rolling Releases, since that decides how the next build reaches growers. With
  automatic advancement the **start** is the whole decision, because the later stages need no
  further action. The start is therefore recorded as the publish action, and the automatic
  completion is recorded as its consequence. Rolling-release events carry no reason text, so the
  report of the session that starts one is the only place its reason is recorded.
  An agent session issues one only on the owner's explicit instruction for that action, records
  the action, the deployment IDs, the actor class and the reason in its report, and the next
  `CURRENT_STATE.md` stamp records the same. The 09:45 rollback is the model: owner-instructed,
  reason text on the event, confirmed by per-hostname reads afterwards. The 08:28 promotion is the
  counter-example: no owner instruction found in this slice's reads, no reason text, and a
  PR-branch commit.
- **D-RT-14 — A production-scoped platform credential is a publish path.** Any token that can
  promote, redeploy, roll back or change project settings is part of the release topology, like a
  publisher. Which sessions and agents hold one is a topology fact. The owner records it and scopes
  or revokes it; this document cannot measure it (§10). Until it is recorded, D-RT-13 is held by
  convention only.
- **D-RT-15 — The publisher's account state is part of the topology.** A blocked, suspended or unpaid publisher account can stop every path of §5.7 at once: no Git build, no promote, no rollout, no rollback. What is observed is the correlation: no Vercel build since 2026-10-01 while every tip carries the block status (D.2). That the block caused it, and its effect on the other paths, are `inference`. The platform's domain bindings and rolling-release record **may** keep their last values
  (Appendix D: at 21:02 UTC on 2026-10-06 apex, `www` and the project alias were still bound to the
  2026-10-01 build) **or may not** (Appendix E.3: that deployment was no longer listed, Vercel's
  `get_deployment` lookup found no deployment for apex or `www` (`404 not_found`), and M10 was a
  `BLOCKED` partial run; what the hostnames themselves returned was `BLOCKED`, E.1). So M10 is re-run at every stamp, never
  carried forward. A value it does return is recorded with its read time and describes the binding,
  not what the hostname returns; a binding not re-read is not measured topology. While the account state is not `active` (or the platform's equivalent), what the
  hostnames serve is answered only by M1 and the per-hostname `/version.json` and status reads, and
  is `BLOCKED` where those cannot run; the release state is `FAIL` for the owner. A commit status
  that reports the block (Vercel's `Account is blocked.`) is a `practical observation` of the
  state, never its proof; the owner's billing record is the proof. A rollback or DNS repoint to a
  blocked publisher restores nothing, which is why a rollback plan names an unblocked target first
  (`docs/release/hosting-failover-plan.md`, §6). Restoring the account is a production-setting
  change under D-RT-13: the next Git build may be promoted or rolled out by the platform's own
  settings. Before the account comes back the owner therefore does two things, in order: decides
  which build first serves, then puts in place a control that enforces it. That control is either a
  **no-auto-promotion fence** (automatic production promotion and automatic rollout turned off for
  the project, read back to confirm) or a **restoration pinned to the chosen SHA**. Recording the
  decision alone is not a control: if the chosen build has no production deployment yet, an
  automatic build of the current tip could reach production before M4 and the promotion handoff.
  Setting or lifting the fence is an owner step; agents only read it back.

---

## 8. Measurement procedures

Each procedure names what it proves, how, and the status it reports when it cannot run. A restamp
that cites this document runs M1–M5 and **M10** at minimum and records M6–M9 and M11 as `BLOCKED`
(no access), `SKIPPED` (deliberately not run, with the reason) or `NOT_MEASURED` when it does not
run them. M4 alone never answers "what is served": since the
amendment it answers "what was built", and M10 answers "what is served".

**Windows resume from the last successful read.** Where a procedure reads "since the last stamp"
(M4's `<last>` and deployment window, M11's event window), the boundary is the last stamp at which
**that procedure** ran, not the last stamp of any kind. A stamp that records the procedure
`BLOCKED`, `SKIPPED` or `NOT_MEASURED` does not move its boundary, so the next successful run covers
the whole gap. Each stamp records the boundary and the cursor or time each windowed procedure used.

**The platform-specific reads are written for Vercel**, the platform measured at A and B. M3, M4,
M10 and M11 name Vercel calls. When M2 names another serving platform, each of those four reports
**`BLOCKED` for the primary chain** until that platform's equivalent read is added to this table by
a §15 amendment; a Vercel read is never substituted for it, and a stale Vercel binding is never
audited in its place. M3's Vercel project listing still runs for M5 whenever Vercel is readable: a
Vercel project still linked to this repository is then a second-publisher candidate (D-RT-4), not
the primary.

| ID  | Proves                                        | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | If it cannot run                                                                                                                                                                                     |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | What is served                                | `GET https://verdantgrowdiary.com/version.json` once; record UTC time, HTTP status, `commit`, `ref`, `dirty`, `commitSource`, `buildTime`, `treeHash`, `ciRunId`, and the `server`/`x-vercel-id` headers as observations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `BLOCKED` (egress)                                                                                                                                                                                   |
| M2  | Which project holds the apex                  | **Platform first:** resolve DNS `A`, `AAAA` and `CNAME` for the apex and `www`; that identifies the serving platform, never the project. Every record that exists must name the same platform: a split (an `AAAA` that sends IPv6 clients to another publisher, say) is `FAIL`, and a proxy that hides the platform is `NOT_MEASURED`. A record type the authoritative answer lacks (`NODATA`, such as no `AAAA`) is recorded `NO_DATA` and the others are reconciled; only a failed lookup (timeout, `SERVFAIL`, no reachable resolver) is `BLOCKED`. A split, a hidden platform or a failed lookup stops the chain. **When DNS names Vercel**, enumerate the domain bindings of **every** project in the team (`list_projects`, then `list_project_domains` per project); the holder is the project that lists the apex as verified. Cross-check it against the `projectId` of the deployment that `get_deployment verdantgrowdiary.com` returns (M10). More than one verified holder, or a holder that disagrees with the served deployment's `projectId`, is a measured topology defect: `FAIL`, for the owner. No holder anywhere in the team is `NO_DATA`. Either way the chain stops at step 1. **When DNS names another platform** (Lovable, for example), a Vercel binding that still lists the apex as verified is stale, not the holder, and is recorded as a finding; the holder is found on the platform DNS names, and is `BLOCKED` when that platform's projects cannot be read. M3 and M10 then run against the platform M2 names, never against a stale binding elsewhere                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `BLOCKED` (no account access)                                                                                                                                                                        |
| M3  | Project ↔ repository                          | Vercel `list_projects` with `repoUrl = https://github.com/Verdant-OS/verdant-grow-diary`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `BLOCKED`                                                                                                                                                                                            |
| M4  | What was built, and the trigger               | List the deploy-branch first-parent commits since the last stamp (`git rev-list --first-parent <last>..<tip>`) and the Vercel `list_deployments` rows (`target=production`) created since the last stamp. **Missing builds:** each listed tip needs a READY build from `verdant-grow-diary`; a tip without one is a missing build. The tip's commit statuses and check runs from that publisher are read with it, and a missing build whose publisher status reports a blocked account (Vercel's `Account is blocked.`) records that status and the first tip that carried it as an observation, with the block as the cause labelled `inference` until an authoritative account-state read confirms it (D-RT-15, D.2). **Every row is classified** by `source`, `githubCommitRef` and ancestry: a `source: git` row from `verdant-grow-diary` whose commit is on the deploy branch's first-parent history **and has merge-queue provenance (below)** is a normal build, even when its commit predates the window (a delayed build of `<last>`, whose provenance is checked the same way); any other row, a Git build of a tip without provenance included, is an out-of-band publish (M11). **Provenance:** each listed tip needs evidence that the merge queue produced it: a `ci.yml` run with `event: merge_group` whose `head_sha` is the tip, on a `gh-readonly-queue/verdant-grow-diary/pr-<N>-<parent>` branch whose `<parent>` is the previous first-parent tip, concluded `success` (Actions runs API, `event=merge_group`). A merged PR associated with the tip (`commits/{sha}/pulls`) is not that evidence, because an administrator or ruleset-bypass actor can merge a PR directly. A tip without a queue run is a direct push or a bypass merge, and its build is out-of-band (M11) even though it is `source: git` on the deploy branch. Without read access to the runs, provenance is `BLOCKED`, never assumed, and so is that row's classification. `practical observation`, 2026-09-26: `7266acd6` and `d2306359` are each the `head_sha` of a successful `merge_group` run, on `…/pr-1343-d2306359…` and `…/pr-1712-4ddb2322…`. **Carry-forward:** a tip whose build was not READY at the last stamp (queued, building, errored or missing) is listed again in this run, its deployment is re-queried by commit SHA, and the deployment query starts at the earliest such tip's push rather than at the stamp, so a build that finished after the stamp is still observed. **Status:** `PASS` only when every listed tip has a READY normal build and no row is out-of-band; each missing build and each out-of-band publish is a measured defect, `FAIL`, named in the stamp for the owner; a row whose provenance cannot be read leaves the run `BLOCKED`, never `PASS`. Answers "was every tip built", not "what is served"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `BLOCKED`                                                                                                                                                                                            |
| M5  | The second publishers' inventory and state    | **Build integrations from GitHub's side first:** read the check runs and commit statuses on every deploy-branch first-parent tip since the last stamp at which M5 ran (`git rev-list --first-parent <last>..<tip>`; `commits/{sha}/check-runs`, `commits/{sha}/status`), not only the current tip, and keep every GitHub App or status context that reports a build or deployment, grouped by app slug and check name; each one on a platform other than the primary is a candidate below, and one that appears for the first time is named in the stamp. A candidate found on any tip in the window is carried forward to later stamps even when the current tip shows none of its checks (D.3: Workers checks on `1d12e5a5`–`d234da75`, none on `e83b0015`), until it is measured retired or fenced. This needs only repository read access, so it runs even when a platform cannot be read. **Then the platform inventory:** list the Lovable workspace's projects (`list_projects`) and every Vercel team project (M3), and keep each one linked to this repository or its deploy branch, minus the apex-holding project M2 identified (the primary publisher is never its own second publisher); the known Lovable project `66255e7b-…` is one candidate, not the list. Then, for each Lovable candidate, `get_project`: `latest_commit_sha`, `is_published`, `publish_audience`, and — when the tool exposes it — the published URL. For each Vercel candidate, `get_project` for its persistent publishing state (the Git link, its production branch, and whether Git deployments are enabled), plus `list_deployments` (`target=production`, since the last stamp at which M5 ran) and `list_project_domains`. It can publish (D-RT-4) when its production branch is the deploy branch with Git deployments enabled, when it built a production deployment in that window, or when it holds a verified custom domain or production alias; a quiet window is never evidence of retirement. A candidate whose settings a readable response omits keeps the state the previous M5 stamp recorded, and its capability is `NOT_MEASURED`, until it is verified retired or fenced. A candidate that can publish and is neither retired nor fenced is a D-RT-4 hazard, `FAIL` for the owner. Where a listing does not expose the linked repository, the inventory is `NOT_MEASURED`, and a read of the known project alone never proves there is no other. A candidate found only from GitHub's side, on a platform this table has no read for (Cloudflare at Appendix D), stays a D-RT-4 candidate with its capability `BLOCKED` until a §15 amendment adds that platform's read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `BLOCKED` when a workspace or project cannot be read (no account access); `NOT_MEASURED` for the inventory when listings omit the repository link, and for the URL when a readable response omits it |
| M6  | Deployed edge-function versions on production | Supabase `list_edge_functions` against `knkwiiywfkbqznbxwqfh` (per-function `version`/`updated_at`), or the deployer's own log                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `BLOCKED` when only the sandbox is reachable                                                                                                                                                         |
| M7  | Host routing in effect, per layer             | **Per-probe binding:** Apply [M7 probe-to-revision binding](#m7-probe-to-revision-binding) to every request below. Each actual response must be bound to the immutable deployment and commit whose source is checked; an earlier M1 stamp alone is insufficient. `HEAD` on **every** permanent redirect source in `vercel.json:19-26` (`/strains`, `/features`, `/demo`, `/refunds`, `/refund-policy`, `/terms-of-service`, `/privacy-policy`, plus one sample under `/strains/:slug`), each expecting `308` and its declared `Location`; then `HEAD /` for the five headers of `vercel.json:33-42`; then `HEAD /unsubscribe`, with no query parameters, for the three headers of its rule (`:46-53`); then `HEAD` one existing `/assets/…` file for the `Cache-Control` of `:54-57`. `PASS` or routing `FAIL` only for eligible, response-bound probes: a partial run names the paths and rules it covered, and the rest stay `NOT_MEASURED`. Deployment drift or an unverifiable response binding leaves the affected probe's interpretation `NOT_MEASURED`. The SPA rewrite at `:28` is not probed by M7 and stays `NOT_MEASURED` here. The `/~oauth/*` redirect is excluded as an auth surface (§10). **Attribution (§2.10) — served-revision prerequisite:** First run M1 against the same hostname and record its served `commit`. Resolve that commit in repository history and verify `git merge-base --is-ancestor eaf0b092257af57acb724dfe9f817d6c8881943b <served-commit>` exits `0` (`#1937`'s merge commit). Read `src/server.ts`, `src/lib/cloudflareHostRoutingRules.ts` and `src/lib/securityHeadersRules.ts` at that served revision to confirm the active SSR response path applies `Content-Security-Policy-Report-Only` to both redirects and SSR-served assets; a declared header or ancestry alone does not establish that wiring. An older build, a missing or unresolvable commit, an inherited or dirty stamp, or an ancestry/source check that cannot establish this behavior leaves layer attribution `NOT_MEASURED` for both redirects and assets. Record the status, `Location` and header presence or absence as observations only, without identifying a layer from that fingerprint. Once this source prerequisite and the per-probe binding procedure are verified, record whether each response carries `Content-Security-Policy-Report-Only` and use the following attribution rules. On a redirect, present means the SSR entry answered and absent means a host layer ahead of the app answered (`vercel.json` when M2 names Vercel). On `/assets/…`, present means the SSR entry answered the request and absent means a static layer did; which static file is `NOT_MEASURED`. Credit asset delivery only on a `2xx` with the asset's expected `Content-Type`; otherwise record the status and headers, keep the layer attribution, and mark delivery `NOT_MEASURED`. Headers on `/` and `/unsubscribe` show that the rule is served, not which file served it: attribution there is `NOT_MEASURED`. An eligible, response-bound `308` with the right `Location` is `PASS` for the alias; the layer behind it is a separate reading. **Unmatched path — served-revision prerequisite:** First run M1 against the same hostname and record its served `commit`. Resolve that commit in repository history and verify `git merge-base --is-ancestor f9c312954a522aea7c0e55af82416001c9f0119d <served-commit>` exits `0` (`#1939`'s merge commit); also read `src/routes/$.tsx` at that served revision to confirm the catch-all still throws `notFound()`. The repository tip or a green PR is not the served revision. An older build, a missing or unresolvable commit, an inherited or dirty stamp, or an ancestry/source check that cannot establish the fix leaves this unmatched-path check `NOT_MEASURED`; record any HTTP status only as an observation, without attributing a `200` to a host rewrite. Once that source prerequisite is verified, obtain a response-bound `HEAD` on one path that matches no route, under a non-reserved prefix with the stamp time in it (for example `/__m7-unmatched-<UTC stamp>`). Expect `404` (`#1939`). Only for that verified, response-bound build does a `200` mean a host rewrite (`vercel.json:28` on Vercel) masks the router's `404`: `FAIL`, for the owner. It writes nothing and is read-only | `BLOCKED` (egress)                                                                                                                                                                                   |
| M8  | Tag anchor for the tip                        | `git ls-remote --tags origin`, keeping lines whose SHA (the peeled `^{}` line for an annotated tag) is the tip's, once that push's `auto-tag-release.yml` run has finished. `PASS` for the anchor when a tag points at the tip. `ls-remote` shows object IDs only, so read the tag's message by fetching the tag object (`git fetch origin tag <tag>`, then `git cat-file -p <tag>`) or through the GitHub tag API; without that read the fast-path status is `NOT_MEASURED`. The provenance fast path is usable only when the dated tag's `Tree-Hash:` line is 64 hex, the only form the resolver accepts (`resolve-release-provenance.mjs:70`). A `Tree-Hash: unavailable` line (written when hashing fails, `auto-tag-release.yml:56`) or a tag that pre-dated the run (`:58-72`, no line at all) is recorded as a degraded fast path whose `treeHash` link depends on the resolver's scan window (§5.1). No tag at the tip is `FAIL`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `BLOCKED` when the remote or the GitHub tag API cannot be read (credentials or egress); `NOT_MEASURED` for the fast path only when the tag was reachable but its message was not read                |
| M9  | Applied migrations on production              | `migration-drift-probe.yml` output, which runs `scripts/probe-migration-drift.mjs` reading both `version` and `name` (`:156-157`); or, by an operator, `select version, name from supabase_migrations.schema_migrations`, reconciled one to one by name or version and never by a time window (`docs/codebase-map.md:423-428`: Lovable records its migrations under a later version with the filename stem in `name`). Version-only output is not proof                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `BLOCKED` without production read access (A.8); `SKIPPED` from an agent session, whose standing `No production SQL` lock is the reason. The value is a `CURRENT_STATE.md` axis                       |
| M10 | What each production hostname serves          | **Rollout first:** Vercel `get_rolling_release` (any state) and `get_rolling_release_config`. Record the state, substate, current and canary deployments (truncated ID and commit), `currentCanaryPercentage`, active stage, `queuedDeploymentId`, `startedAt` and `updatedAt`, and the configuration's stages and advancement type. A `null` record with the feature enabled means no rollout has run. An `ACTIVE` record puts the release state under D-RT-12's in-flight clause, and the hostname reads below are recorded but never used alone. A `READY` tip build that is neither the canary nor queued is recorded as built, not rolled out. **Then the deploy tip:** `git fetch origin verdant-grow-diary`, then `git rev-parse origin/verdant-grow-diary`, with the read's UTC time. This opening tip is what each hostname below is compared against. **Then the hostnames:** Vercel `get_deployment <hostname>` for every production hostname in the current inventory: the domains bound to the project M2 identifies as the apex holder, plus that project's production aliases. Domains M2 finds on other projects in the team are not Verdant's inventory and are never checked against its tip. If M2 names no single holder, the inventory is the baseline four below and its completeness is `NOT_MEASURED`. Before `get_deployment`, each custom hostname's `A`, `AAAA` and `CNAME` are resolved as M2 does for the apex: a hostname whose DNS names another platform is `FAIL` here and is audited on that platform, never passed through a stale Vercel alias (platform-owned `*.vercel.app` names need no DNS step). The baseline four (`verdantgrowdiary.com`, `www.verdantgrowdiary.com`, `verdant-grow-diary.vercel.app`, `verdant-grow-diary-verdantgrowdiary.vercel.app`) are a floor, not the list; a hostname the inventory adds is resolved too, and one the inventory lacks is itself a finding. The inventory also carries every hostname in M10's inventory at the last stamp at which M10 ran that the current bindings no longer hold, until a retirement the owner recorded in `CURRENT_STATE.md` is verified (no `A`, `AAAA` or `CNAME` record, or a permanent redirect to an inventoried hostname); until then it is resolved and read like the rest, and one that still resolves but is bound to no Verdant deployment is `FAIL`, because a public name that serves no tip build is part of the production surface. When that previous inventory was not recorded, the inventory's completeness is `NOT_MEASURED`. Record `id`, `target`, `readyState`, `source`, `githubCommitRef`, `githubCommitSha` per hostname; then `list_promote_aliases` for pending or failed alias moves. `PASS` only when every inventoried hostname resolves to one `READY` deployment with `target: production` and `source: git`, built from the current tip. A preview deployment (`target: null`, §5.6) on a production hostname is `FAIL` even at the tip's SHA: a manual alias assignment can put it there (§5.7), and it may carry preview environment settings. **Close by repeating the reads:** after the hostname reads, take a closing reading of every input: the rollout record (`get_rolling_release`), the inventory (the apex holder's production domains and aliases), each custom hostname's DNS, each hostname's `get_deployment`, and the deploy tip (`git rev-parse origin/verdant-grow-diary`). **`PASS` requires the opening and closing readings to agree on every value.** Any difference means the reads spanned a change: a rollout, promote, redeploy, Instant Rollback, alias or domain move, DNS change or new merge. M10 then reports no status for that run (`NOT_MEASURED`) and is run again. **A `FAIL` needs no bracket, but it needs the opening tip.** A hostname that serves neither the opening tip nor a commit merged between the opening and closing tip reads was not serving the tip at its read time. It is a `FAIL` at that time, whatever changed around it. A hostname that serves a commit merged mid-run is not a `FAIL`: the run reports it `NOT_MEASURED` and M10 runs again. So does a run whose closing tip does not descend from the opening tip, because the branch was rewound mid-run                                                                                                                         | `BLOCKED` (no account access); never replaced by M4                                                                                                                                                  |
| M11 | Out-of-band publish actions and their actors  | Vercel `list_user_events` from M11's own boundary (the last stamp at which M11 ran; §8 intro) for every project in the window's holder set: the apex-holding project M2 recorded at that boundary, the current one, every project a domain add, remove or move event in the window names, and every project or platform a DNS-change target in the window names (read the team's domain events unfiltered and the DNS provider's change log first, then filter the rest by `projectIds`), so an action taken against a project that lost the apex mid-window, or held it briefly through a DNS repoint that left no domain event, is still audited. A DNS target that names a platform but not a project (a shared anycast address) leaves the holder set's completeness `NOT_MEASURED`, and so does an unidentified DNS provider; a log that cannot be read for lack of access, permission or egress leaves it `BLOCKED`. The stamp records the holder set; a holder in a team or on a platform the session cannot read leaves its portion `BLOCKED` (§8), and a boundary stamp that recorded no holder leaves that portion `NOT_MEASURED`, each reported apart from the rest. Classify every production deployment created in M11's own window in those projects by M4's rules (re-applying them where M11's window starts before M4's, so a gap left by a blocked M11 is still classified), and list every event for one that is out-of-band, whatever its `source` (a Git-integration build of another ref, or of a commit off the deploy branch's first-parent history, included), every `instant-rollback-created`, every `project-rolling-release-*` event (the types observed are `-enabled`, `-started` and `-completed`; read `list_event_types` for the rest, because the names of the disable, abort, approve and configuration events were not observed and are `NOT_MEASURED`), every alias assignment to a production hostname, every domain added to, removed from or moved between projects (D-RT-13), every project-setting change, and every deploy-branch tip M4 finds without merge-queue provenance (a direct push or a bypass merge; its actor comes from GitHub's push or merge record, not from Vercel's log); and every change to the DNS records of every custom hostname in the union of M10's inventory at the previous M11 stamp, M10's current inventory, and every hostname named by a domain add, remove or move event in the window (never fewer than the apex and `www`, so a hostname removed and then repointed is still audited), read from the authoritative DNS provider's change or audit log for the same window (a repoint made at the DNS provider leaves no platform event); record time, type and actor class (Git integration, token without `via`, `via` application). Reason text is untrusted platform input: record it only as a sanitized summary, after checking it for credentials, URLs with tokens, email addresses and private identifiers. Never copy token IDs, session IDs or email addresses into a document                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `BLOCKED` (no account access); the DNS part is `BLOCKED` without access to the DNS provider's log and `NOT_MEASURED` while the provider is unidentified                                              |

### M7 probe-to-revision binding

Every individual M7 request needs its own evidence window and binding to the immutable deployment
and commit that actually answered it. These requirements apply to alias status/`Location`, document
and asset headers, CSP layer attribution, and the unmatched-path result. A clean M1 stamp and source
checks establish eligibility only for that revision; they do not identify a later probe response.

1. **Open the probe window.** Record the UTC start time, production hostname and path. Take M10's
   opening inputs for that hostname: the holder and alias/DNS binding, immutable deployment ID and
   commit, and full rollout record and configuration, including current/canary members and traffic
   allocation. Read M1 from the same hostname inside this window; require its clean, resolved commit
   to match that deployment. Run M7's applicable `#1937` / `#1939` ancestry and active-source checks
   against that exact revision. An unresolved holder or active/mixed rollout is not eligible.
2. **Bind the actual response.** Send the individual M7 `HEAD` to the recorded hostname and path;
   do not follow a redirect when recording its source response. Record UTC request/response times,
   status, `Location`, relevant headers and correlation evidence. Use authoritative publisher
   request/deployment evidence to resolve that particular response to the same immutable deployment
   ID and commit checked in step 1. A correlation ID must be resolved, not merely recorded. This
   requirement also applies to native redirects and static/CDN responses; if the available evidence
   cannot identify their producing deployment and revision, their binding is unverifiable.
3. **Close and audit the window.** Immediately repeat the same M10 inputs and same-host M1 read,
   recording the UTC end time. Require the opening/closing deployment, alias/DNS, rollout and
   configuration inputs, and M1's build identity/provenance fields (`commit`, `ref`, `dirty`,
   `commitSource`, `buildTime`, `treeHash`, `ciRunId`) to agree, not only the commit or rollout start
   time. UTC timestamps and per-request correlation IDs are separate receipts and may differ; resolve
   each ID to its own response rather than comparing IDs across requests. Use M11's complete relevant
   holder/platform and authoritative DNS event
   coverage over the entire window to exclude intervening rollout, promote, redeploy, rollback,
   alias/domain, routing/configuration or DNS changes. Include all pages and account for logging
   delay: an incomplete window or no proof that the audit is complete is insufficient. Equal
   endpoints do not exclude an intervening `A → B → A` change.
4. **Decide eligibility before interpretation.** The actual response binding, both M1 build
   identity/provenance readings, both M10 input sets and source-checked revision must all agree. Any changed input or intervening
   relevant event, active/mixed rollout, unresolved revision, missing correlation, mismatched
   deployment, incomplete audit coverage or unavailable required platform read leaves the affected
   M7 interpretation **`NOT_MEASURED`**. Keep status and header observations, but derive no routing
   `PASS` or `FAIL`, CSP layer attribution or host-rewrite conclusion from them. Re-run that probe
   in a new window and revalidate its revision before interpreting it.
5. **Interpret only an eligible response.** Apply the M7 alias/header expectations and the applicable
   CSP or unmatched-path rule only after steps 1–4 establish the response's binding and stability.
   One probe's evidence cannot authorize another request or hostname.

A separate `/version.json` response, generic `server` / `x-vercel-id` headers, an alias lookup,
a second probe, or a different hostname's immutable deployment URL does not bind the original
response. A matching bracket and event audit support response binding; they never replace the
mandatory response-specific publisher evidence. Keep the requested production hostname fixed.
If that proof is unavailable, report `NOT_MEASURED`; this docs-only procedure adds no runtime
instrumentation. The existing §8 platform-equivalent restrictions still apply. M10/M11 release-state
findings and access blockers retain their own statuses; M7's `NOT_MEASURED` does not erase them.

Reads only. No procedure publishes, deploys, promotes, rolls back, applies, or writes. A procedure
that finds the release state `FAIL` reports it to the owner; closing it (a promote, a rollback, a
setting change) is a publish action under D-RT-13 and is never taken by the measuring session on its
own initiative.

---

## 9. Acceptance tests for this specification

Reviewable by reading; no runner is added in this slice (a T1-style pin for the cited lines is a
candidate follow-up, §14).

| ID    | Assertion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Result at authoring                                                                                                                                                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AT-1  | Every topology claim in §4, §5 and §6 carries one status from the constitution's vocabulary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `PASS` (by reading)                                                                                                                                                                                                     |
| AT-2  | Every `PASS` or `established fact` in §4 names the read that produced it, and the dated appendix that carries that read records it with a UTC time: Appendix A for the founding measurement, Appendix D (D.2–D.5) for §4.1's 2026-10-06 and 2026-10-07 rows                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `PASS`                                                                                                                                                                                                                  |
| AT-3  | No production behaviour is asserted from repository presence or a green check (D-RT-2); each such input is labelled as an input                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `PASS`                                                                                                                                                                                                                  |
| AT-4  | Every `path:line` cite resolves to its quoted content at the tree it is dated to: `c9bc1df3` for the founding text and the amendment (the founding text also held at `e1d541e2`), `4ddb2322` for the cites added after `#1703` — its two `apply-*.yml` (`:4`, `:140`) do not exist at `c9bc1df3`, and `docs/codebase-map.md:419-423` and `:423-428` are `:416-420` and `:420-425` there. Every other cited file is byte-identical at both SHAs. The 2026-10-06 amendment re-reads every cite in §§3–5, §7 and §8 at `cfe09322` and lists the moves in §2.6                                                                                                                                                                 | `PASS` (re-read per tree; no runner)                                                                                                                                                                                    |
| AT-5  | `docs/agents/CURRENT_STATE.md` is not edited by this slice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `PASS`                                                                                                                                                                                                                  |
| AT-6  | `docs/architecture-contract.md` edits are confined to the header restamp, its re-verification (AC-3.2 count and re-point, AC-4.3 note, AC-7.3 re-point, AC-8.1 re-points), AC-9.3's pointer, §12, §13, §14 and a §15.1 row; no AC clause statement changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `PASS`                                                                                                                                                                                                                  |
| AT-7  | `node scripts/assert-docs-safety.mjs` and `node scripts/assert-release-docs-safety.mjs` exit 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | recorded in the PR body                                                                                                                                                                                                 |
| AT-8  | Prettier (`.prettierrc.json`) reports the touched files clean                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | recorded in the PR body                                                                                                                                                                                                 |
| AT-9  | The corrections table (§6.2) names a file and line for every contradicted statement and an owner for every deferred edit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `PASS`                                                                                                                                                                                                                  |
| AT-10 | The document contains no secret, token, connection string, or private environment value. The platform identifiers it records are locators, not credentials: team and project IDs (A.3), the Lovable workspace and project IDs (A.5), and truncated deployment IDs (Appendices A, B and C)                                                                                                                                                                                                                                                                                                                                                                                                                                  | `PASS`                                                                                                                                                                                                                  |
| AT-11 | The promotion axis is present end to end: a §3 row, §4 step 3 asking per hostname, §5.7, D-RT-12–14, M10 and M11                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `PASS` (by reading)                                                                                                                                                                                                     |
| AT-12 | No token identifier, session identifier or email address from the platform event log appears in this document (M11's rule)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `PASS`: an email-shaped pattern (`[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`) and the event log's token and session identifier values return no match; the `@` characters in Appendix B are `ref @ sha` separators |
| AT-13 | Rows 1–10 of §6.1 each carry at least one `path:line` cite read at `c9bc1df3` and none is a `source claim`; rows 11–14 cite the section or appendix measurement they rest on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `PASS` (by reading)                                                                                                                                                                                                     |
| AT-14 | Every figure in Appendices B and C names the read that produced it and a UTC time; nothing there is copied from another session without a label                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `PASS`                                                                                                                                                                                                                  |
| AT-15 | Rolling Releases is present end to end: path 5 in §5.7 and the §3 diagram, D-RT-12's in-flight clause, D-RT-13's rolling-release actions, M10's rollout-first read, M11's `project-rolling-release-*` events, and the §10 rows it opens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `PASS` (by reading)                                                                                                                                                                                                     |
| AT-16 | The blocked account, the third build integration and the `Supabase Preview` candidate (D.5) are present end to end: §1, §2.6, the §3 diagram, §4.1's rows, D-RT-4's build-integration sentence, D-RT-15, M4's account-state cause, M5's GitHub-side inventory, the §10 rows, the §12 follow-ups and Appendix D                                                                                                                                                                                                                                                                                                                                                                                                             | `PASS` (by reading)                                                                                                                                                                                                     |
| AT-17 | Worker host-routing is present end to end: the §1 `vercel.json` bullet, §2.10, D-RT-5's host-layer sentence, M7's attribution and unmatched-path probe with their served-revision prerequisites (verified `#1937` CSP wiring for redirect/asset attribution and a verified `#1939` catch-all for unmatched paths, plus per-response immutable deployment/commit binding with opening/closing stability and complete event coverage; older or unknown builds, drift or unverifiable bindings stay `NOT_MEASURED`), the three §10 rows it opens, the §12 follow-up and §15.3. Every repository `path:line` cite in §2.10 resolves at `3700d1ee`; the preset package cite is a labelled `source claim`, not a resolvable cite | `PASS` (by reading) for the repository cites; the package cite stays a `source claim`                                                                                                                                   |
| AT-18 | The 2026-10-27 re-verification is present end to end: the header's fifth amendment, §2.11, the §5 re-cites it lists, §6.3 (fourteen rows, rows 4 and 5 `FAIL`, rows 11–14 `NOT_MEASURED` here), the §10 `BLOCKED` row, the §12 follow-up, the §13 bullet and §15.4; every new `path:line` cite resolves at `27991451a756d2521df08e26e504776a43c7bbb8`                                                                                                                                                                                                                                                                                                                                                                      |

---

## 10. Known unknowns

Stated so nobody reads silence as agreement.

| Unknown                                                                                                                                          | Status                      | What would close it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The URL the Lovable project publishes to, and whether it is reachable without authentication                                                     | `NOT_MEASURED`              | Owner reads the Lovable project's publish settings, or an unauthenticated probe of that URL; records it in `CURRENT_STATE.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| The Lovable project's configured publish audience                                                                                                | `PASS` at A (dated)         | Measured, not unknown: `get_project` read `is_published: true`, `publish_audience: public` (A.5). M5 re-reads it at each stamp; listed so the URL row above is not read as covering it                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| When the apex moved from Lovable to Vercel                                                                                                       | `NOT_MEASURED`              | Vercel domain history (`createdAt` 2026-09-01 19:06 UTC is the earliest bound); DNS change record                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| What version each edge function runs on production                                                                                               | `BLOCKED`                   | M6 (`list_edge_functions`, per-function `version` and `updated_at`) with production read access                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Who deploys edge functions to production                                                                                                         | `NOT_MEASURED`              | The deployer's own log, or the owner naming who runs `supabase functions deploy`; `list_edge_functions` does not name the actor, so M6 alone cannot close it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Applied migrations on production                                                                                                                 | `BLOCKED`                   | M9 with production read access, by an operator; `CURRENT_STATE.md` axis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Which Nitro preset the Vercel build runs                                                                                                         | `NOT_MEASURED`              | The Vercel build log, or a `nitro` preset line in it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The Vercel project's production-branch and build settings                                                                                        | `NOT_MEASURED`              | Project settings read by the owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Whether `main` pushes are suppressed on the Vercel project                                                                                       | `NOT_MEASURED`              | `list_deployments` unfiltered, or a `main` push observed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Whether `verdant-command-center-preview` still exists                                                                                            | `NOT_MEASURED`              | Absent from this Vercel team: the team-wide listing at 15:38:43 UTC on 2026-09-26 holds one project (Appendix C.6). That team-scoped check passes, but existence under another Vercel account is not measured. The owner confirms before the retirement slice                                                                                                                                                                                                                                                                                                                                                                                          |
| Whether `vercel.json:16`'s `/~oauth/*` redirect to the Lovable project host is still correct for OAuth callbacks now that Vercel serves the apex | `NOT_MEASURED`              | Owner check of the OAuth callback path; a probe of `/~oauth/` was not made (auth surface)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| The publisher of the 2026-08-05 and 2026-08-28 stamps (`commit: "unknown"`, `ref: "__orphan__"`)                                                 | `NOT_MEASURED`              | `inference`: those were Lovable builds, consistent with `stamp-version.mjs:23-26` as it read before `#1728` and with `#1175`'s body. Closed by a Lovable build record for either stamp; not re-measured here                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Why the production hostnames stopped following deploy-branch builds after the 09:45 Instant Rollback**                                         | `NOT_MEASURED`              | `inference` so far: an Instant Rollback pauses auto-assignment until an explicit promote (§5.7). Closed when the owner reads the project's production-domain auto-assignment state, or promotes the tip build and watches whether the next merge follows on its own (M10 before and after). From 01:27 UTC on 2026-09-26 the question also takes the form of the next row                                                                                                                                                                                                                                                                              |
| **Whether a deploy-branch production build starts a rolling release on its own in this project**                                                 | `NOT_MEASURED` as a setting | Observed: six of the eight `READY` builds after 01:27 UTC on 2026-09-26 never became a canary. The two that did each have a start event, and the 06:15 one carries no actor attribution (Appendix C). Vercel's documentation is ambiguous (§5.7). A missing start event would not prove an automatic trigger, and M10 does not read events. Closed by reading the project's rollout-trigger setting, or by a controlled observation: the owner records that no one will act on the rollout after the next merge, M10's rollout record is read across that window, and a complete M11 audit of the same window accounts for every rolling-release event |
| **Who or what started the 06:15:47 UTC rollout of `408c966c`**                                                                                   | `NOT_MEASURED`              | Its event carries no token identifier and no `via` (§5.7). Closed by the owner naming the actor                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Whether the 02:11:24 UTC rollout of `4ddb2322` (`via: Claude.ai`) was owner-instructed, and why**                                              | `NOT_MEASURED`              | The starting session's report, or the owner's statement. Rolling-release events carry no reason text (D-RT-13)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| What `get_deployment <hostname>` returns while a rollout is `ACTIVE`                                                                             | `NOT_MEASURED`              | M10 run during the next rollout's first stage, recording the rollout record and the hostname reads together                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Which credential enabled Rolling Releases at 01:27 UTC on 2026-09-26 (a token, no `via`)                                                         | `NOT_MEASURED`              | Part of the D-RT-14 inventory: the owner reads the token's name and holder                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Who held the API token that promoted `7053af8f` at 08:28 UTC**                                                                                 | `NOT_MEASURED`              | Owner reads the token's name and owner in the Vercel account settings; `#1696`'s "Cursor agent" stays a `source claim` until then                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Which sessions and agents hold production-scoped Vercel credentials (D-RT-14)**                                                                | `NOT_MEASURED`              | Owner inventory of Vercel tokens and connected apps; recorded in `CURRENT_STATE.md`, then scoped or revoked                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The Skew Protection window, and whether sessions opened during 08:28–09:45 kept loading `7053af8f` assets after the rollback                     | `NOT_MEASURED`              | Project settings read by the owner; the served-bytes question is not measurable after the fact                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `/version.json` on the apex at the amendment                                                                                                     | `BLOCKED`                   | M1 from a session whose egress reaches the apex (23:28:47 UTC read refused with a proxy `403`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **What the apex and `www` return while the Vercel account is blocked**                                                                           | `BLOCKED`                   | M1 and a per-hostname `/version.json` read from a session whose egress reaches them; 21:02:08 UTC read refused with a proxy `403` (D.1). The `402` in the go-live and failover runbooks stays a `source claim` until then                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **The apex's and `www`'s DNS records, and the DNS provider**                                                                                     | `BLOCKED`                   | M2's `A`/`AAAA`/`CNAME` reads from a session with DNS egress (`dig` absent; DNS-over-HTTPS refused, D.1). `#1904`'s review reports the nameservers moved to Cloudflare on 2026-10-05: a `source claim` here                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **What Cloudflare Workers Builds deploys, to which routes or hostnames, and under whose account, for deploy-branch and PR-branch builds alike**  | `BLOCKED`                   | A read of the Cloudflare account's Workers, their routes and custom domains, and their Git connections, by the owner or a session with that access; recorded in `CURRENT_STATE.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| On the measured publisher, which layer answers M7's redirects: the host configuration or the SSR entry (§2.10)                                   | `NOT_MEASURED`              | M7 with same-host M1 evidence, verified `#1937` ancestry and active redirect/asset CSP wiring, plus the per-probe response-binding and stability procedure before attribution; older/unknown builds, drift or unverifiable bindings stay `NOT_MEASURED`                                                                                                                                                                                                                                                                                                                                                                                                |
| Whether an unmatched path on the apex returns `#1939`'s `404`, or `vercel.json:28`'s rewrite turns it into `/` with `200` while Vercel serves    | `NOT_MEASURED`              | M7's same-host M1 stamp, verified `#1939` ancestry and catch-all, then the response-bound unmatched-path `HEAD` and stability procedure, read-only; older/unknown builds, drift or unverifiable bindings stay `NOT_MEASURED`                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Whether a Workers deployment applies `public/_headers` and the SSR entry's routing in production                                                 | `BLOCKED`                   | The Cloudflare account reads listed in the "What Cloudflare Workers Builds deploys" row above, plus M7 against any hostname a Worker serves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **What the `Supabase Preview` integration is linked to, and whether it can apply migrations or deploy edge functions**                           | `BLOCKED`                   | A read of the Supabase project's GitHub integration settings (linked project, branching, what runs on push or merge) by the owner; recorded in `CURRENT_STATE.md` under the production database lock                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **When the Vercel account block began, and its cause**                                                                                           | `NOT_MEASURED`              | The first tip carrying `Account is blocked.` is `5fbaa96b` at 2026-10-01 03:42:34 UTC (D.2); that dates the status, not the block. The owner's billing record                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Whether `verdant-grow-diary.vercel.app` was retired**                                                                                          | `NOT_MEASURED`              | `get_deployment` returned `404` at 21:02 UTC (D.4), and the project now lists two other `*.vercel.app` aliases. Under M10's inventory rule it stays in the inventory until the owner records its retirement in `CURRENT_STATE.md` and a read confirms it                                                                                                                                                                                                                                                                                                                                                                                               |
| What the apex served, and which layer answered, at `27991451` (2026-10-27)                                                                       | `BLOCKED`                   | M1, M2 and M7 from a session whose egress reaches the apex; the 2026-10-27 session had none (§2.11)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

---

## 11. `#1175` — disposition, for Cheek

`established fact` from its body and files: `#1175` adds `scripts/verify-publish-provenance.mjs` as
the last `prebuild` step, fail-closed on `dirty !== false`, `ref === "__orphan__"`, or an unknown
commit, and says it "will FAIL Lovable production prebuild on `stamp_orphan` until the publisher
stamps a real ref". Its base is `aabbd2b3`; its head `b082c010` is 8 commits; no independent
reviewer is named in its own text.

What the measurement changes:

- The premise (`ref: "__orphan__"`, live 2026-08-28) does not reproduce on the measured publisher.
  The served stamp is `ref: "verdant-grow-diary"`, `dirty: false`, `commitSource: "git"`. The gate
  would `PASS` on a Vercel build.
- The gate would still fail-close a Lovable build that stamps an orphan ref. Whether Lovable still
  builds this project for publishing is `NOT_MEASURED` (§4.1). If it does, the gate protects the
  second publisher, not the apex.

Options, none chosen here: (a) rebase onto the tip and re-scope the body to "any publisher", keep
fail-closed, name a reviewer; (b) close as superseded by the measured topology and reopen if a
publisher regresses; (c) keep parked. This slice does not push to, review, or enqueue `#1175`.

**Resolved, 2026-09-30.** `#1175` merged as `0a6210c1` at 23:26:50 UTC, so
`verify-publish-provenance.mjs` is now the sixth `prebuild` step at `cfe09322` (`package.json:9`,
§5.2). It runs inside every publisher that runs `bun run build`, the third build integration's
builds included if they do (`NOT_MEASURED`). Whether it has ever failed a production build is
`NOT_MEASURED`: no Vercel build has run since 2026-10-01 (D.2).

---

## 12. File-level plan

### This slice — docs only, one branch, one PR

| File                                           | Change                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/specs/release-topology-specification.md` | New — this document, including the amendment: promotion axis, §5.4 appliers, §6.1 verified at `c9bc1df3`, D-RT-12–14, M10–M11, AT-11–14, §10 rows, Appendix B                                                                                                                                                                                |
| `docs/architecture-contract.md`                | §9 prose pointer; §12 `vercel.json` row to its durable form; §13 row from "blocked … #1175 and #1221" to the follow-ups this document names; §14 pointers; §15.1 row. The AC-9.3 pointer touches a clause, so the header is restamped at `4ddb2322` with AC-3.2's count and `codebase-map.md` re-point, an AC-4.3 note and AC-7.3's re-point |
| `docs/codebase-map.md`                         | Replace the "do not fire in production / Lovable is the production publisher" paragraph with the durable rule and a pointer to M7; keep the eight-entry inventory and the paragraph's 11-line span, so the contract's AC-3.2 cite `docs/codebase-map.md:466-467` still resolves                                                              |
| `README.md`                                    | One bullet: certificates belong to the measured apex platform, with a pointer                                                                                                                                                                                                                                                                |

The 2026-09-26 Rolling Releases amendment (§2.5) and the 2026-10-06 amendment (§2.6) touch only
this document.

### Follow-ups this document names

Owners are Cheek's to assign; each needs an independent reviewer.

| Follow-up                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Kind                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governance correction: `CLAUDE.md:130` and `:138-144`, with the twelve-file `Sentinel-Version` bump                                                                                                                                                                                                                                                                                                                                                                                                                                          | **Done**: merged as `ea361665` (`#1717`), 2026-09-26 15:49 UTC                                                                                                                                                                                                                                                                                                                                                |
| Stale comments: `scripts/stamp-version.mjs:23-26`, `deployment-preview.yml:4-12`, `Makefile:77`, `lighthouse-ci.yml:4-6`, `auto-tag-release.yml:86-87`                                                                                                                                                                                                                                                                                                                                                                                       | **Done**: merged as `376ea7c6` (`#1728`) and `66ea7bd3` (`#1732`), 2026-09-26; no test pin needed renegotiating; the contract's §11 and §14 quotes re-pointed at its `66ea7bd3` re-verification                                                                                                                                                                                                               |
| Retire or rewrite `docs/preview-deployment-verification.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Docs slice                                                                                                                                                                                                                                                                                                                                                                                                    |
| M6 run with production read access; record the edge-function versions in `CURRENT_STATE.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Operator measurement                                                                                                                                                                                                                                                                                                                                                                                          |
| Cheek's D-RT-4 decision on the Lovable publisher, recorded in `CURRENT_STATE.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Owner decision                                                                                                                                                                                                                                                                                                                                                                                                |
| `#1175` disposition (§11)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | **Done**: merged as `0a6210c1`, 2026-09-30 (§11)                                                                                                                                                                                                                                                                                                                                                              |
| `#1696`: carry the live `PASS`, the publisher measurement pointer, and drop the "stays deferred" line                                                                                                                                                                                                                                                                                                                                                                                                                                        | `#1696`'s owner                                                                                                                                                                                                                                                                                                                                                                                               |
| A T1-style pin for this document's `path:line` cites                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Test slice                                                                                                                                                                                                                                                                                                                                                                                                    |
| Close the release-state `FAIL` (D-RT-12). Superseded as written ("start a rolling release of the current tip build"): while the account is blocked no Vercel deployment of the tip exists. Appendix D's newest was `ebc8f82e`; at E.3 it is no longer listed and apex and `www` resolve to no deployment                                                                                                                                                                                                                                     | **BLOCKED** on the account (D-RT-15). Sequence, decision and fence first: owner picks the first build to serve (row below); owner sets a no-auto-promotion fence or a restoration pinned to that SHA, and its read-back is recorded (D-RT-15); only then owner restores the account; M4 confirms a Vercel build of that target exists, at its SHA; then one promotion step is handed over (D-RT-13); then M10 |
| Record the 08:28 token's holder and the holders of the tokens that enabled Rolling Releases and started rollouts, then scope or revoke production-scoped platform credentials (D-RT-14)                                                                                                                                                                                                                                                                                                                                                      | Owner action                                                                                                                                                                                                                                                                                                                                                                                                  |
| Close `#1699` as superseded once this carry-forward is reviewed                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | **Done**: `#1699` closed unmerged at 2026-09-26 06:05 UTC; `#1718` carried it                                                                                                                                                                                                                                                                                                                                 |
| A promotion-drift probe: a scheduled read-only job that runs M10 (rollout record first) and reports a split, a stale apex, or a tip built but not rolled out                                                                                                                                                                                                                                                                                                                                                                                 | Workflow slice; a signal under D-RT-10, never a gate                                                                                                                                                                                                                                                                                                                                                          |
| `docs/codebase-map.md` "Seven … appliers" → the current count                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | **Done** by `#1703` (`4ddb2322`): it lists ten. Not edited here                                                                                                                                                                                                                                                                                                                                               |
| **Inventory every Cloudflare Worker connected to this repository, and disconnect or fence each one until it is named the primary (D-RT-4)**                                                                                                                                                                                                                                                                                                                                                                                                  | **Owner action now** — the same step `#1904`'s review requires before any Workers configuration lands                                                                                                                                                                                                                                                                                                         |
| **Inventory the `supabase` GitHub integration (D.5): record what it is linked to and whether it can apply migrations or deploy functions, then disconnect or fence it unless it is named a sanctioned path (D-RT-4)**                                                                                                                                                                                                                                                                                                                        | **Owner action now** — under the production database lock; no agent changes it                                                                                                                                                                                                                                                                                                                                |
| Cloudflare equivalents of M2 (holder), M3, M4, M10 and M11, added by a §15 amendment before a Cloudflare build may hold the apex (§8)                                                                                                                                                                                                                                                                                                                                                                                                        | Spec slice, sequenced with `#1904`; the promote runbook needs the same for the new host (`docs/release/hosting-failover-plan.md`, §3)                                                                                                                                                                                                                                                                         |
| Decide which build first serves when the Vercel account is restored, and fence auto-promotion or pin the restore to it, before it is restored (D-RT-15)                                                                                                                                                                                                                                                                                                                                                                                      | Owner decision; `docs/release/go-live-checklist-after-402.md` step 0                                                                                                                                                                                                                                                                                                                                          |
| M1, M2's DNS reads and M7 from a session whose egress reaches the apex and a resolver                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Any session with that egress; this one has neither (D.1)                                                                                                                                                                                                                                                                                                                                                      |
| M7 with attribution and the unmatched-path probe (§2.10), at the next stamp whose egress reaches the apex; record the layer behind each redirect in `CURRENT_STATE.md`; verify the same-host served revision includes active `#1937` CSP wiring before layer attribution and the `#1939` catch-all before interpreting the unmatched-path response; bind each actual probe response to that immutable deployment/commit and complete its stability/event checks, leaving older/unknown builds, drift or unverifiable bindings `NOT_MEASURED` |
| Record whether `verdant-grow-diary.vercel.app` is retired                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Owner, in `CURRENT_STATE.md`                                                                                                                                                                                                                                                                                                                                                                                  |
| §6.1 rows 4 and 5 are superseded by §6.3 at `27991451`: `package-lock.json` is retired and AI Doctor reaches Gemini directly. Downstream text that still quotes "npm compatibility may remain" or "Lovable AI gateway" as current (the assignment text itself does) needs the §6.3 wording                                                                                                                                                                                                                                                   |

---

## 13. Safety verdict

- **No schema, RLS, auth, edge-function, migration, or application code** is touched. Files are
  `docs/**` and one `README.md` bullet.
- **No publish, deploy, or apply took effect.** The founding measurement and the first amendment
  used only reads (`list_*`, `get_*`, `GET`/`HEAD`), one attempt each, and issued no promote,
  rollback, redeploy or setting change.
- **The Rolling Releases amendment made one publish attempt, and it was refused.** Its session found
  the release state `FAIL` (D-RT-12). After the owner granted authority in-session, it sent one
  `rolling-release/start` request for the tip build at 15:50:03 UTC. Vercel refused it with
  `422`. The rollout record read straight afterwards was unchanged, and the session made no
  further attempt (C.7). Every other call in that session was a read. Closing the `FAIL` stays with
  the owner.
- **The 2026-10-06 amendment made no publish attempt.** Its platform calls were reads only
  (`list_*`, `get_*`), one attempt each; it read no event log, decrypted nothing and changed no
  setting. The blocked account and the release-state `FAIL` stay with the owner.
- **Event-log data is minimised.** The Vercel event log returns the owner's email address, token
  identifiers and session identifiers. None is copied here (AT-12); actor classes are recorded
  instead.
- **No secret** is recorded. Platform identifiers in Appendix A are team, project, deployment and
  domain identifiers; the `.env.production` token is referred to by class (`test_`) only, as the
  prebuild scripts themselves do.
- **Sensor truth, AI Doctor, Action Queue, device control:** unchanged and not discussed beyond the
  carried contract clauses.
- **Standing locks honoured:** `HOLD #1250`; No Publish; No APPLY; `#1460` and `#1545` parked;
  Never KEEP on fixture walks; no owner email recorded.
- **`docs/agents/CURRENT_STATE.md` is not edited.** `#1696` owns the restamp; the dated measurement
  is handed to it (§15) and lives in Appendix A until then.

- **The 2026-10-27 amendment made no live, DNS or platform read and no publish attempt.** Every
  such read was `BLOCKED` from its session (§2.11); its only inputs were `git show` at the tip and
  the GitHub REST API for the collision audit, one attempt each.

Verdict: **safe to merge as documentation.** It changes what readers believe, not what runs.

---

## 14. Deferred and rejected

**Deferred — sequenced, not rejected**

| Item                                                                                                                             | Gate                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CLAUDE.md` publisher and `vercel.json` corrections                                                                              | **Done** by `#1717` (`ea361665`)                                                                                                                                                                                                                                                                                                           |
| `stamp-version.mjs`, `deployment-preview.yml`, `Makefile` comment corrections                                                    | **Done** by `#1728` (`376ea7c6`) and `#1732` (`66ea7bd3`); no test pin needed renegotiating                                                                                                                                                                                                                                                |
| `docs/preview-deployment-verification.md` retirement                                                                             | Docs slice; the project is absent from the team (C.6), and the owner confirms no other account holds it                                                                                                                                                                                                                                    |
| Edge-function deployer measurement (M6) and applied-migration measurement (M9)                                                   | Need production read access this session does not hold; `No APPLY` stands regardless                                                                                                                                                                                                                                                       |
| The Lovable publisher decision (D-RT-4)                                                                                          | Cheek                                                                                                                                                                                                                                                                                                                                      |
| `#1175`                                                                                                                          | **Done**: merged as `0a6210c1`, 2026-09-30 (§11)                                                                                                                                                                                                                                                                                           |
| A runner for AT-4                                                                                                                | Test slice, alongside the contract's T1                                                                                                                                                                                                                                                                                                    |
| Closing the release-state `FAIL` (superseded as "roll out the tip build": no tip deployment exists while the account is blocked) | **BLOCKED** (D-RT-15): owner picks the first build to serve, then sets and reads back a no-auto-promotion fence or a restore pinned to that SHA, then restores the account, then M4 confirms that target's deployment exists, then the owner's promotion step (D-RT-13), which first re-reads each hostname's serving deployment, then M10 |
| Credential inventory and scoping (D-RT-14)                                                                                       | Owner                                                                                                                                                                                                                                                                                                                                      |
| A scheduled M10 promotion-drift probe                                                                                            | Workflow slice after this merges; signal only (D-RT-10)                                                                                                                                                                                                                                                                                    |
| Rollback-procedure gaps found by `#1892`'s doubt check (list below)                                                              | Owner decides each design question; then a spec slice and a runbook PR                                                                                                                                                                                                                                                                     |
| Cloudflare reads for M2–M4, M10, M11 (§12)                                                                                       | A §15 amendment, sequenced with `#1904`; not written here because no Cloudflare read was possible                                                                                                                                                                                                                                          |
| M11 for the window since Appendix C                                                                                              | `SKIPPED` in the 2026-10-06 amendment (no event log read); the next stamp's window starts at Appendix C                                                                                                                                                                                                                                    |

The rollback-procedure gaps are open design questions for the `Rollback — Matthew only`
section of `docs/agents/RUNBOOK_VERCEL_PROMOTE.md`. They are `NOT_MEASURED` against a
live project and none is closed by `#1892`:

1. **Serving identity.** Step 2 records the M2 apex holder and the rollback target's
   project but checks neither against the project `vercel rollback` acts on. If the apex or `www` has moved to another project or
   platform, a project-scoped `vercel rollback` changes routing nobody is served from.
   The question is what the rollback checks first: that this project holds every
   production hostname, and that the target is in this project (contract §14, no
   identically named substitute).
2. **A queued deployment.** The rolling-release record can show a deployment queued
   behind the aborted rollout, which can start a new rollout as soon as the abort lands.
   How a queued deployment is resolved, and which record states count as "no active
   rollout", is not defined.
3. **An abort that fails.** The runbook does not say whether a rollback may run, or
   whom to escalate to, when an abort is refused or the record never leaves the active
   state.
4. **DNS equality.** Step 3 compares each custom hostname's DNS with the step 2
   record. Resolver order, TTL and anycast variance can differ with no production
   change. The comparison needs a definition: record set by type, unordered, without
   TTL, from a named source.
5. **Is it still the failure?** Nothing checks that the serving deployment is the
   failed release. If a fixed build was promoted after the decision, or step 1 aborted
   a rollout whose canary was the fix, the rollback reverses the fix.
6. **The no-op exit.** When an abort already left the known-good build serving, no
   rollback runs, so the later auto-assignment check written for "after rollback"
   does not apply. A queued deployment or the next deploy-branch build can return the
   failed version.
7. **Known-good provenance.** A selected known-good artifact is not required to carry
   M4 merge-queue provenance, so an earlier out-of-band publish can be selected.

**Rejected — decided, with a reason**

| Alternative                                                                                                                       | Verdict      | Why                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Writing the measured values into `docs/architecture-contract.md`                                                                  | **REJECTED** | The contract's header forbids production axes; §14 exists to keep them out. This document and `CURRENT_STATE.md` carry them                                                                                                                            |
| Editing `docs/agents/CURRENT_STATE.md` in this slice                                                                              | **REJECTED** | `#1696` is the open restamp; two writers on the shift report is the collision the constitution forbids                                                                                                                                                 |
| Inferring the publisher from `server: Vercel` and the `@vercel/*` SDKs                                                            | **REJECTED** | Contract §14; the chain in §4 was closed precisely so this inference is never needed                                                                                                                                                                   |
| Declaring Lovable retired as a publisher                                                                                          | **REJECTED** | `is_published: true` is measured; the published URL is not. A retirement is Cheek's action, then a measurement, then a `CURRENT_STATE.md` row                                                                                                          |
| Adding a Vercel deploy step, a Supabase deploy step, or a migration apply to GitHub Actions                                       | **REJECTED** | Out of scope (production deployment, migration application); it would also create a third publisher                                                                                                                                                    |
| Treating `#1175`'s gate as current behaviour while it was an open PR                                                              | **REJECTED** | Historical: it was an open PR on a stale base with no reviewer, so describing it as current would have inferred production from repository presence. Superseded 2026-09-30, when it merged as `0a6210c1` (§11, §5.2)                                   |
| Leaving the contract stamp at `9b06be3f` while rewriting AC-9.3's pointer                                                         | **REJECTED** | Contract §15 rule 2: a touched clause requires a restamp and re-verification. An earlier revision rejected the restamp on the mistaken ground that no clause was touched                                                                               |
| Promoting the tip build or rolling back from the measuring session                                                                | **REJECTED** | A publish action (D-RT-13). The owner has not instructed one in this slice; the session reports the `FAIL` and stops                                                                                                                                   |
| Starting, approving, completing or aborting a rolling release from the measuring session without the owner's explicit instruction | **REJECTED** | The same publish action (D-RT-13), taken over minutes. A second hand on a rollout the owner is running is the collision the constitution forbids. With the owner's in-session grant, one start was attempted on 2026-09-26 and refused by Vercel (C.7) |
| Writing the Cloudflare migration's topology into this amendment                                                                   | **REJECTED** | `#1904` owns the plan and its review is open; this document records what is measured and the reads a new primary needs, not the move                                                                                                                   |
| Writing a second topology specification beside `#1699`                                                                            | **REJECTED** | The constitution's one-implementation rule. The amendment carries `#1699`'s commits forward instead (§2.4)                                                                                                                                             |
| Pushing to `#1699`'s branch                                                                                                       | **REJECTED** | This session may push only to its designated branch; `#1699`'s owning session is archived. Carry-forward keeps one lineage without that push                                                                                                           |
| Adding a merge gate that fails when the apex is not the tip                                                                       | **REJECTED** | The apex is moved after merge by the platform; a pre-merge gate cannot observe it and would red every PR during an owner-held promotion (D-RT-10)                                                                                                      |

---

## 15. Handoff

```text
HANDOFF
from_agent: Claude
to_agent: Grok (independent reviewer); then Cheek for the owner actions in §12 and the §7, §11 decisions
sentinel_version: 2026-09-01.5
date: 2026-09-25

slice_owner: Claude (the #1699 slice, carried forward on claude/clever-davinci-hk7o03)
independent_reviewer: Grok, the peer the assignment names. Fallback seat: CodeRabbit under the
  owner's strict rule (finding-free, no files under "not reviewed"; a new content commit restarts
  it). CodeRabbit is not a constitution peer; whether it satisfies peer review is Cheek's decision.
  No Claude session can fill this seat.

completed:
  - Founding text (#1699, commits 3ec3578f and cdc0559f, unchanged): topology model, measured
    frontend/SSR chain, remaining axes, corrections, D-RT-1–11, M1–M9, AT-1–10, unknowns, #1175
  - Forward merge of c9bc1df3 with the §15.1 conflict resolved (both rows kept, re-pointed)
  - Amendment: promotion axis (§3 row F, §4 step 3, §5.7), operator appliers (§5.4: eight at
    c9bc1df3, ten at 4ddb2322),
    §6.1 verified from source at c9bc1df3 (14 rows, no source claims left), CLAUDE.md:77 row in
    §6.2, D-RT-12–14, M4 re-scoped and M10–M11 added, AT-11–14, five §10 rows, owner actions
    in §12 and §14, Appendix B (the promotion incident), verdict re-calibrated
  - docs/architecture-contract.md: #1699's §9/§12/§13/§14 edits; the AC-9.3 pointer carries no
    dated observation. Because that pointer is inside AC-9.3, the header is restamped at 4ddb2322
    and carried to 7266acd6: AC-7.3 re-pointed :141 -> :143 (#1661), AC-3.2 521 -> 522 and its
    codebase-map cite :466-467 -> :469-470 (#1703), AC-8.1 re-pointed :175-180 -> :186-191 and
    :387 -> :492 (#1343), an AC-4.3 method note (all three figures reproduce), §15.1 row; then
    carried to dccaf732: every ai-doctor-review/index.ts cite past :44 re-pointed (#1683),
    AC-3.2 522 -> 530, AC-3.4 751 -> 761
  - docs/codebase-map.md, README.md: #1699's two publisher corrections, unchanged

verified_by:
  - git: deploy tip c9bc1df37b6f0ae1494cf02dffb6a122b39a6f77 fetched 2026-09-25 ~23:05 UTC
  - every repository path:line cite re-read at the tree it is dated to: c9bc1df3, or 4ddb2322
    for the #1703 additions (two apply-*.yml, codebase-map.md:419-423 and :423-428); every other
    cited file is byte-identical at both SHAs (§2.4, AT-4)
  - contract cites into the five files #1343 changed re-read at 7266acd6; AC-3.4, AC-4.3 and
    AC-9.3's workflow grep re-run there
  - contract cites into the six files #1683 changed re-read at dccaf732; AC-3.2, AC-3.4, AC-4.3
    and AC-10.2 re-run there, and §13's Quick Log caller lists re-derived
  - §6.1: each row's cites read from the c9bc1df3 blobs; the counts and zero-hit greps re-run
  - Vercel reads 23:28–23:37 UTC (Appendix B): get_deployment per hostname ×4 plus the 08:28 one,
    list_deployments (production, since 08:25 UTC), list_promote_aliases, list_user_events ×2
  - GitHub: 48 open PR heads fetched and merge-tested against this branch (§2.4)
  - prettier --check, assert-docs-safety, assert-release-docs-safety: results in the PR body

review_asks (for Grok):
  - Is §5.7's actor-class reading of the event log sound, and is anything identifying leaked
    (AT-12)?
  - Does D-RT-13 draw the line between a read-only measuring session and a publish action at
    the right place?
  - Is the per-hostname rule (D-RT-12, M10) sufficient, or does it need a DNS step as well?
  - Does §6.1's 14-row table overstate anything that was verified only in source?
  - Re-run AT-4 on any five cites of your choice at c9bc1df3

not_done:
  - No CURRENT_STATE.md edit (#1696 is its sole writer); no governance-file edit (twelve-file bump)
  - No promote, rollback, redeploy or setting change — the release-state FAIL is the owner's to close
  - M1 /version.json BLOCKED (session egress 403 at 23:28:47 UTC); M5, M6, M7, M9 not re-run
  - No push, review, or enqueue on #1175 or #1699

unknowns:
  - §10 in full; above all: why auto-assignment stopped, who held the 08:28 token, which sessions
    hold production-scoped platform credentials, the Lovable published URL, the edge deployer

blocked:
  - M1 from this session (egress); M6/M9 (production read access)

assumptions:
  - A1–A5 in §2.2; A5 is that the archived #1699 session will not push again

next_slice:
  - Cheek, now: close the release-state FAIL (promote the tip build or restore auto-assignment),
    then have someone run M10; record the 08:28 token holder; close #1699 once this is reviewed
  - #1696's owner: cite this document for the promotion axis; carry Appendix B's per-hostname
    reading as the latest live row (a CURRENT_STATE stamp outranks it for the value)
  - Next Claude slice after merge: the governance slice for CLAUDE.md:77, :130 and :138-144.
    The contract is restamped at dccaf732 in this slice; a later stamp starts from there

files_touched:
  - docs/specs/release-topology-specification.md
  - docs/architecture-contract.md
  - docs/codebase-map.md
  - README.md
```

### 15.1 Amendment handoff — Rolling Releases, 2026-09-26

```text
HANDOFF
from_agent: Claude
to_agent: Grok (independent reviewer); then Cheek for the owner actions below
sentinel_version: 2026-09-25.1 (the base since the e9639ac3 merge; the Appendix C reads began
  under 2026-09-01.5, before #1717 merged at 15:49 UTC)
date: 2026-09-26

slice_owner: Claude (same slice; branch claude/clever-davinci-hk7o03 restarted from d510eb56)
independent_reviewer: Grok. Fallback seat and its rule unchanged from the block above.

completed:
  - Path 5 (rolling release) in §5.7 and the §3 diagram; §4 note that hostname -> deployment
    is necessary but not sufficient mid-rollout
  - D-RT-12 in-flight clause (ACTIVE is not PASS; "built, not rolled out" named)
  - D-RT-13 extended to every rolling-release action and to Rolling Releases configuration
  - M10 reads the rollout record first; M11 audits project-rolling-release-* events
  - AT-15; five §10 rows; §12 and §14 rows; Appendix C
  - The preview-project unknown closed for this team (C.6): §5.6, the §6.2 row, §10, §14

verified_by:
  - Vercel reads from 15:21:47 to 15:50:20 UTC (Appendix C): get_rolling_release (opening,
    closing and post-attempt reads), get_rolling_release_config, get_runtime_errors (15:49:58),
    list_deployments (production, since 00:00 UTC), list_user_events (rolling-release, rollback
    and alias types), list_project_domains, get_deployment per hostname x4, list_promote_aliases
  - GitHub: 41 open PR heads fetched and file-listed against their merge-bases with d510eb56;
    ci.yml merge_group runs (two pages, 30 runs) at 16:04:26–16:05:49 UTC for C.2's provenance
  - git: deploy-tip reads (fetch, then log) at 15:29:30–15:29:33 and 15:49:30–15:49:33 UTC;
    git log --first-parent at 16:04:15–16:04:21 UTC for C.2's tips
  - Vercel documentation search for rolling-release mechanics (source claims, §5.7 path 5)

review_asks (for Grok):
  - Is D-RT-12's in-flight clause right to call an ACTIVE rollout FAIL rather than add a status?
  - Is "the start is the publish action" (D-RT-13) the right line under automatic advancement?
  - Does Appendix C leak anything identifying (AT-12)? Token, session and email values were read
    and deliberately not copied
  - Re-run M10 yourself; the values will have moved, the method should not

not_done:
  - One rolling-release start for the tip build was attempted after the owner's in-session grant,
    at 15:50:03 UTC. Vercel refused it (422) and nothing changed (C.7). No other rollout,
    promote, rollback or setting change was made. The release state is FAIL (Appendix C.4)
  - No CURRENT_STATE.md edit (#1696); no contract edit; no governance edit (#1717 owns it)
  - M1 /version.json not re-run from this session

next_slice:
  - Cheek, now: roll out the tip build d510eb56 (or the next tip) and record the reason; then
    someone runs M10. Record which credentials enabled Rolling Releases and started each rollout
  - #1696's owner: carry Appendix C.4 as the latest per-hostname reading, and the rolling-release
    configuration as operating state

files_touched:
  - docs/specs/release-topology-specification.md
```

### 15.2 Amendment handoff — blocked account and third build integration, 2026-10-06

```text
HANDOFF
from_agent: Claude
to_agent: Critical Mass (independent reviewer, docs-only routing); then Matthew for the owner
  actions in §12
sentinel_version: 2026-09-28.3 (deploy tip cfe09322)
date: 2026-10-06

slice_owner: Claude (same slice; new branch claude/release-topology-restamp-cfe0932 from cfe09322)
independent_reviewer: Critical Mass. No Claude session can fill this seat.

completed:
  - §2.6 collision audit (39 open PRs; none touches this document; #1904 and #1901 bear on it)
  - Durable cites in §§3–5, §7, §8 re-read at cfe09322; six line moves and one off-by-one fixed
  - §5.2 sixth prebuild step (#1175 merged), §5.4 eleventh applier (#1742), §5.5 smoke host pinned
  - D-RT-4 build-integration sentence; D-RT-15 (account state); M4 account-state cause; M5's
    GitHub-side build-integration inventory; AT-16; §10, §12, §14 rows; Appendix D

verified_by:
  - Vercel reads 21:02:3x–21:04:2x UTC: list_teams, list_projects, list_project_domains,
    get_rolling_release (opening and closing), list_deployments (production), get_project,
    get_deployment per hostname x4 opening and x2 closing, list_promote_aliases
  - Lovable get_project for 66255e7b at about 21:03 UTC
  - GitHub REST: check runs and statuses on the tip and on every first-parent tip since
    2026-10-02; ci.yml merge_group run for the tip; open PRs' file lists
  - GitHub REST, 2026-10-07 03:37:39–03:39:56 UTC (D.5): check runs and statuses on the 104
    first-parent tips from the previous M5 boundary (C.6, 2026-09-26 15:38:43 UTC) to 2026-10-02,
    closing the gap between that boundary and the 2026-10-02 scan
  - git: tip read at the start and 21:04:26 UTC (unchanged); git ls-remote --tags

review_asks (for Critical Mass):
  - Does D-RT-15 put the line between "binding" and "serving" in the right place?
  - Is M5's GitHub-side inventory sufficient to discover a build integration without platform access?
  - Re-run AT-4 on any five cites of your choice at cfe09322

not_done:
  - M1, M2's DNS reads and M7: BLOCKED (egress). M6, M9: BLOCKED (no production access; locks).
    M11: SKIPPED (event log not read). Cloudflare: BLOCKED (no read access).
    Supabase Preview capability: BLOCKED (no Supabase read)
  - No CURRENT_STATE.md edit, no contract edit, no governance edit
  - No promote, rollout, rollback, redeploy, DNS or setting change

next_slice:
  - Matthew: inventory and disconnect or fence the Cloudflare Workers connections; decide which build
    first serves when the Vercel account returns
  - Matthew: inventory the `supabase` GitHub integration (Supabase Preview, D.5) and fence or retire it
    under the production database lock (D-RT-4)
  - #1904's owner: the Cloudflare reads for M2–M4, M10, M11 arrive as a §15 amendment before cutover

files_touched:
  - docs/specs/release-topology-specification.md
```

### 15.3 Amendment handoff — Worker host routing, 2026-10-14

```text
HANDOFF
from_agent: Claude
to_agent: Grok (peer review the owner requested); acceptance by Graft or Critical Mass under the
  docs-only routing; then Matthew for the M7 run in §12
sentinel_version: 2026-10-13.1 (deploy tip 3700d1ee)
date: 2026-10-14

slice_owner: Claude (branch claude/release-topology-worker-routing from 3700d1ee)
independent_reviewer: Graft or Critical Mass, exact-head PASS. No Claude session can fill this
  seat, and a peer observation from Grok is not acceptance.

completed:
  - §2.10: what #1943, #1937 and #1939 changed, read from source at 3700d1ee, and what it means
    for M7 and D-RT-5
  - D-RT-5 host-layer sentence; M7 renamed, with per-response attribution and an unmatched-path
    probe; three §10 rows; AT-17; one §12 follow-up; header and §1 bullet
  - Collision audit: no open PR edits this document; §2.9 left for #2057's follow-through

verified_by:
  - git: every §2.10 cite read at 3700d1eea14ee480c288d2924a15987f21473e92
  - GitHub REST: open PRs against verdant-grow-diary and #2057's file list, about 01:05 UTC

review_asks:
  - Does the report-only CSP header really separate the SSR entry from vercel.json on a redirect?
    Check cloudflareHostRoutingRules.ts:109, :142 and :277-280 against vercel.json:29-58
  - Is the unmatched-path probe safe and read-only as written?
  - Re-run AT-4 on any five §2.10 cites at 3700d1ee

not_done:
  - M7 itself: not run. Live egress was not attempted, and attribution stays NOT_MEASURED
  - No CURRENT_STATE.md, contract, checklist or governance edit
  - No publish, promote, rollback, DNS or setting change

next_slice:
  - Matthew, or a session whose egress reaches the apex: run M7 with attribution (§12)
  - #2057's implementing PR: the §2.9 edit it names

files_touched:
  - docs/specs/release-topology-specification.md
```

---

### 15.4 Amendment handoff — source re-verification, 2026-10-27

```text
HANDOFF
from_agent: Claude (session_017UoYKz1FZZdZu9afTV2RhP)
to_agent: an available eligible non-contributing Grok or Codex session (OWNERSHIP.md §4.3) for
  exact-head acceptance; then Matthew for the live reads this session could not take
sentinel_version: 2026-10-26.2 (deploy tip 27991451)
date: 2026-10-27

slice_owner: Claude (branch claude/amazing-darwin-km8ehw, stacked on the contract restamp, PR #2564)
independent_reviewer: a non-contributing session; this session authored and cannot PASS

completed:
  - §2.11: durable-section cites checked against 27991451 and re-pointed where moved; deploy-command
    re-grep; apply-path count; the two new workflows; host-routing current lines
  - §6.3: fourteen conclusions re-read from source; rows 4 and 5 FAIL; rows 11-14 NOT_MEASURED here
  - header, §10 row, §12 follow-up, §13 bullet, AT-18
  - Collision audit over 105 open PRs; none edits this document

verified_by:
  - git: every new cite read at 27991451a756d2521df08e26e504776a43c7bbb8
  - a session script comparing each cited line's text at the dated tree and at the tip
  - GitHub REST: open PRs (two pages) and the file lists of #1904, #1972, #2221

review_asks:
  - Re-run AT-4 on any five §6.3 cites at 27991451
  - Confirm row 5's verdict against ai-doctor-review/index.ts:103-109 and geminiDirectChat.ts:21
  - Confirm row 4's verdict against check-bun-lockfile-policy.mjs:75-80

not_done:
  - M1, M2 DNS, M7, M10: BLOCKED (no egress to the apex from this session; §2.11)
  - No CURRENT_STATE.md, contract clause, checklist or governance edit in this amendment
  - No publish, promote, rollback, DNS or setting change

next_slice:
  - Matthew, or a session whose egress reaches the apex: M1, M2, M7 with attribution and M10,
    recorded in CURRENT_STATE.md
  - The §12 follow-up on downstream text that still quotes §6.1 rows 4 and 5 as current

files_touched:
  - docs/specs/release-topology-specification.md (this amendment only)
  - docs/agents/HANDOFF_LOG.md (the ARCH-CONTRACT-RESTAMP-20261027 block)
```

### 15.5 Amendment handoff — source re-verification, 2026-11-04

```text
HANDOFF
from_agent: Claude (session_017UoYKwUSLxBTGDKmDQqxii)
to_agent: an available eligible non-contributing session (OWNERSHIP.md §4.3) for exact-head
  acceptance. Grok, the reviewer this document first named, is unavailable (out of tokens, per
  Matthew, 2026-11-04). Then Matthew, for the live reads this session could not take
sentinel_version: 2026-10-31.1 (deploy tip 776ff8d62d87309c08b1ac9e261c108cb99e679a)
date: 2026-11-04

slice_owner: Claude (branch claude/blissful-pasteur-ntlsw7)
independent_reviewer: a non-contributing session; this session authored and cannot PASS

completed:
  - §2.12: every durable cite re-read at the tip (all hold, none re-pointed); deploy-command
    re-grep; apply-path, workflow, required-check and edge-function counts; host-routing and
    SSR-entry current lines
  - §6.4: rows 1-10 re-read from source; no verdict change; rows 4 and 5 still FAIL
  - §6.1: one sentence marking the table as dated, so row 5's old PASS is not quoted as current
    (the gotcha recorded in the ARCH-CONTRACT-RESTAMP-20261029 handoff block)
  - header; collision audit over 36 open PRs, none of which edits this document or the contract

verified_by:
  - git: each cited line's text compared at 27991451 and 776ff8d6
  - GitHub REST: open PRs; refs/pull/*/head diffed against their merge bases

review_asks:
  - Re-run AT-4 on any five §2.12 or §6.4 cites at 776ff8d6
  - Confirm the edge-function delta (create-checkout-session and stripe-webhook added,
    founder-slots-remaining removed) against supabase/functions/ and supabase/config.toml
  - Confirm src/server.ts:60, :63 and :71 keep the order redirect, then health, then the app

not_done:
  - M1: BLOCKED (a network-egress hook refused the read). M2 DNS, M7, M10: not attempted
  - No CURRENT_STATE.md, contract clause, CLAUDE.md or governance edit
  - No publish, promote, rollback, DNS or setting change

next_slice:
  - Matthew, or a session whose egress reaches the apex: M1, M2, M7 with attribution and M10,
    recorded in CURRENT_STATE.md
  - Re-count the edge functions after #2811 and #2751 resolve

files_touched:
  - docs/specs/release-topology-specification.md (this amendment only)
  - docs/agents/handoffs/TOPOLOGY-RESTAMP-20261104.md and
    docs/agents/handoffs/ARCH-CONTRACT-RESTAMP-20261029.md (per-file handoff entries;
    HANDOFF_LOG.md is unchanged, per AGENTS.md §12)
```

## Appendix A. Baseline measurement — 2026-09-25, dated, superseded by later stamps

All `established fact` unless labelled. One attempt each. Times UTC.

### A.1 Served stamp — M1, 01:20:53

| Field          | Value                                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------------------- |
| URL / status   | `https://verdantgrowdiary.com/version.json` → HTTP `200`                                                             |
| `commit`       | `e1d541e2559eb42d5e452035e79b1d796c91c0f9` = the deploy tip                                                          |
| `ref`          | `verdant-grow-diary`                                                                                                 |
| `dirty`        | `false`                                                                                                              |
| `commitSource` | `git`                                                                                                                |
| `ciRunId`      | `null`                                                                                                               |
| `commitTime`   | `2026-09-24T20:10:00-05:00` (= 01:10:00 UTC)                                                                         |
| `buildTime`    | `2026-09-25T01:10:14.123Z`                                                                                           |
| `treeHash`     | `7091e361b3998796a2cb427bd0d00205b9ff4784568ce68d4b92f71ffcd81cb1`                                                   |
| Headers        | `server: Vercel`, `x-vercel-cache: MISS`, `x-vercel-id: iad1::…` (observations, not publisher evidence on their own) |
| `www`          | `HEAD https://www.verdantgrowdiary.com/version.json` → `308`, `location: https://verdantgrowdiary.com/version.json`  |

### A.2 DNS — M2, 01:23

| Name                       | Answer                                                                          |
| -------------------------- | ------------------------------------------------------------------------------- |
| `verdantgrowdiary.com`     | `A 216.150.1.1`                                                                 |
| `www.verdantgrowdiary.com` | `CNAME 526d96436dc18b4c.vercel-dns-017.com` → `216.150.16.193`, `216.150.1.193` |

Resolver: this container's. `inference`: the apex `A` is Vercel anycast (same `216.150.0.0/16`
as the `www` targets); the domain's `verified: true` on the project (A.3) is the stronger fact. No
`AAAA` record was queried at A, so the IPv6 path M2 now checks is `NOT_MEASURED` there.

### A.3 Vercel project and domains — M2/M3, 01:21–01:22

| Field              | Value                                                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Team               | `Verdant Grow Diary`, slug `verdantgrowdiary`, `team_tj5u4U2DViLW29AVVG0OP1NT`                                                                                                                               |
| Project            | `verdant-grow-diary`, `prj_i2IbBKEA9K2rLLaAO3nrBeJkTXTy`, created 2026-09-01 15:44:38, framework `tanstack-start-lovable`, Node `24.x`                                                                       |
| Repository filter  | `list_projects` with `repoUrl = https://github.com/Verdant-OS/verdant-grow-diary` returns exactly this project                                                                                               |
| Domains            | `verdantgrowdiary.com` — verified, no redirect, created 2026-09-01 19:06:11, updated 2026-09-18 00:19:07; `www.verdantgrowdiary.com` — verified, `308` redirect to the apex; `verdant-grow-diary.vercel.app` |
| Protection         | `ssoProtection: enabled, all_except_custom_domains`; password protection off; trusted IPs off                                                                                                                |
| `latestDeployment` | `dpl_CXeL5CpM…`, created 01:14:20.661, `target: null` (non-production)                                                                                                                                       |

Scope note (no value changed): this read listed the candidate project's domains only; no
team-wide enumeration was run. The verified apex binding on the candidate identifies the holder
only if Vercel binds a domain to one project at a time, which is a `source claim` about the
platform, not measured here. M2 now enumerates every project in the team.

### A.4 Production deployments — M4, 01:22 (history since 08:28 UTC; see Appendix B)

Six newest with `target=production`, all `source: git`, `meta.githubCommitRef: verdant-grow-diary`,
`meta.githubOrg/Repo: Verdant-OS/verdant-grow-diary`, state `READY`, creator `cheekhimself-1647`
(the Git integration's attribution):

| Deployment      | `githubCommitSha` | = deploy-branch tip (PR) | Commit (committer)  | Deployment created | Latency |
| --------------- | ----------------- | ------------------------ | ------------------- | ------------------ | ------- |
| `dpl_2oFBjfm9…` | `e1d541e2`        | yes (`#1691`)            | 01:10:00            | 01:10:04.726       | 4.7 s   |
| `dpl_EHU1vv49…` | `cb6c3288`        | yes (`#1221`)            | 00:12:50            | 00:28:03.387       | 913 s   |
| `dpl_GAjCVWAs…` | `08994aa8`        | yes (`#1687`)            | 2026-09-24 22:03:31 | 22:10:01.671       | 391 s   |
| `dpl_Cyb13tZn…` | `69aca5e7`        | yes (`#1686`)            | 11:28:22            | 11:37:28.363       | 546 s   |
| `dpl_4dQ88BFi…` | `b0bfdb02`        | yes (`#1685`)            | 10:33:01            | 10:39:17.409       | 376 s   |
| `dpl_As8TnYL5…` | `ef15b2c1`        | yes (`#1664`)            | 09:06:57            | 09:26:18.719       | 1162 s  |

Newest deployment detail (`get_deployment`, git info): `type: LAMBDAS`, region `iad1`,
`buildingAt 01:10:06.030`, `ready 01:10:38.738`, aliases
`verdant-grow-diary-verdantgrowdiary.vercel.app` and
`verdant-grow-diary-git-verdant-grow-diary-verdantgrowdiary.vercel.app`. The served
`buildTime` (A.1) `01:10:14.123` lies inside that window.

Latency spread is `established fact`; its cause is `inference` (the project also builds
non-production deployments, A.3).

### A.5 Lovable project — M5, 01:22–01:23

| Field               | Value                                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| Workspace           | `Verdant`, `i6eoyXRFGkZhDJAydAll` (owner role)                                   |
| Project             | `Verdant Grow Diary`, `66255e7b-892c-4be5-8686-ab1cfc3666db`, created 2026-05-13 |
| `latest_commit_sha` | `e1d541e2559eb42d5e452035e79b1d796c91c0f9` = the deploy tip                      |
| `last_edited_at`    | `2026-09-25T01:10:19.009Z` (19 s after the merge commit)                         |
| `is_published`      | `true`; `publish_audience: public`; `publish_audience_targets: []`               |
| Published URL       | not returned by `get_project` — `NOT_MEASURED`                                   |
| `preview_url`       | `https://id-preview--66255e7b-892c-4be5-8686-ab1cfc3666db.lovable.app`           |

Scope: only the known project was read. No workspace enumeration was made, so at A the
second-publisher inventory that M5 now asks for is `NOT_MEASURED`.

### A.6 `vercel.json` in effect — M7, 01:24:11

| Probe                     | Result                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HEAD /strains`           | `308`, `location: /cultivars` (`vercel.json:19`)                                                                                                                                                                                                                                                              |
| `HEAD /terms-of-service`  | `308`, `location: /terms` (`vercel.json:25`)                                                                                                                                                                                                                                                                  |
| `HEAD /` response headers | `x-content-type-options: nosniff`, `x-frame-options: SAMEORIGIN`, `referrer-policy: strict-origin-when-cross-origin`, `strict-transport-security: max-age=63072000; includeSubDomains; preload`, `permissions-policy: geolocation=(), camera=(), microphone=(), payment=()` — all five of `vercel.json:33-42` |

Scope, added at the amendment without changing any value above: two of the eight permanent redirect
sources were probed at this instant. The other six (`/strains/:slug`, `/features`, `/demo`,
`/refunds`, `/refund-policy`, `/privacy-policy`) were `NOT_MEASURED`. M7 as amended probes all
eight.

### A.7 GitHub — M8 and the board, 01:19–01:24

| Item                       | Value                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Deploy tip                 | `e1d541e2559eb42d5e452035e79b1d796c91c0f9`, `fix(sensors): reject future timestamps as healthy evidence (#1691)`           |
| Release tags on the remote | `v2026.09.25-e1d541e2559e`, `v2026.09.25-cb6c3288bab8`, `v2026.09.24-ef15b2c1be94`, `v2026.09.24-f6b2fb97ad96` (annotated) |
| Open PRs                   | 48 (§2.3)                                                                                                                  |
| Actions deploy steps       | none (`grep` at the tip over `.github/workflows/*.yml`; two comment/string hits only)                                      |
| Tracked stamp at the tip   | `public/version.json`: `686fef4d`, `dirty: true`, built 2026-09-12 — 54 commits behind; lineage only                       |

### A.8 Supabase tool reach — M6/M9, 01:24

`list_projects` returns one project: `bzatgtgjvuojpoxcknaa` (`Verdant`, sandbox). Production
`knkwiiywfkbqznbxwqfh` is not reachable from this session: M6 and M9 are **`BLOCKED`** here.

---

## Appendix B. The promotion incident and the unpromoted tip — 2026-09-25, dated

Measured by the amendment's session with Vercel reads, one attempt each, at 23:28–23:37 UTC. Every
row is `established fact` unless labelled. Deployment IDs are truncated. Per M11's rule, the event
log's token identifiers, session identifiers and email address are not copied (AT-12). Like
Appendix A, this appendix is a dated record. A later `CURRENT_STATE.md` stamp outranks it for any
value.

### B.1 The out-of-band production deployment — M4 and `get_deployment`

| Field           | Value                                                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deployment      | `dpl_BhuJT6qq…`, `target: production`, **`source: redeploy`**, `READY`, created 08:28:39, ready 08:29:16                                                                                           |
| Git metadata    | `githubCommitRef: cursor/missing-test-coverage-b7df`, `githubCommitSha: 7053af8f` — a commit on `#1692`'s branch that never reached the deploy branch                                              |
| Held the apex   | From the 08:29:17 `aliases-assigned` event (B.3) until the 09:45:15 rollback, whose alias move followed at 09:45:16: about 76 minutes. Creation (08:28:39) and `READY` (08:29:16) precede the hold |
| Rollback target | `dpl_6fVRiJ3X…`: `source: git`, `verdant-grow-diary` @ `9b06be3f` (`#1680`), created 06:22:23                                                                                                      |

### B.2 What each hostname served at 23:28–23:29 — M10

| Hostname                                                   | Deployment      | `source` | Ref @ commit                                                |
| ---------------------------------------------------------- | --------------- | -------- | ----------------------------------------------------------- |
| `verdantgrowdiary.com`                                     | `dpl_6fVRiJ3X…` | `git`    | `verdant-grow-diary` @ `9b06be3f` (`#1680`)                 |
| `www.verdantgrowdiary.com`                                 | `dpl_6fVRiJ3X…` | `git`    | same                                                        |
| `verdant-grow-diary.vercel.app`                            | `dpl_6fVRiJ3X…` | `git`    | same                                                        |
| `verdant-grow-diary-verdantgrowdiary.vercel.app` (project) | `dpl_GChM9WA1…` | `git`    | `verdant-grow-diary` @ `c9bc1df3` (`#1713`), ready 23:17:55 |

- **Split: `FAIL` under D-RT-12.** The three production hostnames serve a build 13 first-parent
  commits behind the tip (`git rev-list --first-parent --count 9b06be3f..c9bc1df3`). The project
  alias serves the tip.
- **A deployment's alias array misleads.** `dpl_6fVRiJ3X…`'s own `alias` array still lists the
  project alias, while resolving that hostname returns `dpl_GChM9WA1…`. This is why M10 resolves
  hostnames rather than reading alias arrays.
- `list_promote_aliases`: apex, `www` and `verdant-grow-diary.vercel.app` are all **`pending`**.
- `GET https://verdantgrowdiary.com/version.json` at 23:28:47: **`BLOCKED`**. The session proxy
  refused the CONNECT with `403`.

**Production deployments created since 08:25 UTC** (`list_deployments`, `target=production`, 14
rows). Each row after the first has ref `verdant-grow-diary`, is `READY`, and holds none of the
apex, `www` and `verdant-grow-diary.vercel.app`; the last row's build (`c9bc1df3`) holds the project
alias, as above:

| Created  | Commit     | PR      | Application files this merge changed (non-test `src/`, edge; per merge, not cumulative)            |
| -------- | ---------- | ------- | -------------------------------------------------------------------------------------------------- |
| 08:28:39 | `7053af8f` | —       | (the B.1 deployment; ref `cursor/missing-test-coverage-b7df`)                                      |
| 12:03:29 | `c10c095e` | `#1702` | none                                                                                               |
| 13:30:59 | `b099bbf7` | `#1708` | none                                                                                               |
| 13:46:40 | `5a5094cc` | `#1709` | none                                                                                               |
| 13:51:10 | `054a4e3e` | `#1692` | none                                                                                               |
| 14:13:21 | `db0f3d73` | `#1700` | `src/lib/sensorChartExport.ts`                                                                     |
| 20:21:45 | `f9f697ae` | `#1711` | none                                                                                               |
| 20:30:39 | `0f7b12db` | `#1704` | none; its migration is an operator apply, independent of promotion (§5.4)                          |
| 20:31:07 | `84814341` | `#1705` | none                                                                                               |
| 20:32:15 | `b77d28a8` | `#1661` | `src/components/genetics/BreedingLogContainer.tsx`                                                 |
| 20:33:35 | `2f67a545` | `#1657` | four Blueprint files (`blueprintEvidenceRules.ts`, `blueprintOverlayViewModel.ts`, two components) |
| 23:01:39 | `4ca764c1` | `#1716` | `src/components/FounderOwnerPrefsForm.tsx`                                                         |
| 23:04:04 | `7d58a904` | `#1710` | none                                                                                               |
| 23:17:25 | `c9bc1df3` | `#1713` | none                                                                                               |

**Reconciled both ways (M4).** Each of the 13 first-parent tips from `c10c095e` to `c9bc1df3` has
exactly one READY production deployment from `verdant-grow-diary`, and the only production
deployment in the window without a tip is the B.1 row.

The last column is **per merge**: `git diff --name-only` of each first-parent commit against its
first parent, restricted to `src/` and `supabase/functions/` minus tests. **What the served build
lacks is cumulative.** `git diff --name-only 9b06be3f c9bc1df3` with the same filter gives seven
application files: `src/components/FounderOwnerPrefsForm.tsx`,
`src/components/PlantBlueprintOverlaySection.tsx`, `src/components/ProBlueprintOverlay.tsx`,
`src/components/genetics/BreedingLogContainer.tsx`, `src/lib/blueprintEvidenceRules.ts`,
`src/lib/blueprintOverlayViewModel.ts` and `src/lib/sensorChartExport.ts`. The window also adds
one migration, which reaches production only through an operator apply (§5.4). Neither list says
what growers experienced (`NOT_MEASURED`).

**Correction to an earlier self-check:** the 21:36 UTC pass on `#1699` said `#1704`'s
`src/lib/db.ts` change ships with the frontend. `#1704` changes no file under `src/` except a test,
so that does not reproduce.

### B.3 The team event log — M11, `list_user_events`, windows 08:25–08:35 and 09:40–09:50

| Time     | Event type                                            | Actor class                             | What happened                                                                                                                                                                      |
| -------- | ----------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 08:26:14 | `connect-attach-project`                              | API token **T1**, no `via` application  | Project attached to a GitHub connector for Production, Preview and Development                                                                                                     |
| 08:28:39 | `deployment` (target production)                      | API token **T1**, no `via` application  | `7053af8f` from `cursor/missing-test-coverage-b7df` to production; `github_login` attribution `cursoragent`                                                                        |
| 08:28:52 | `project-skew-protection-max-age-updated`             | API token **T1**                        | Skew Protection enabled                                                                                                                                                            |
| 08:29:17 | `aliases-assigned`                                    | attribution `cursoragent`               | Five aliases assigned to the `7053af8f` deployment                                                                                                                                 |
| 08:29:43 | `project-source-files-outside-root-directory-updated` | API token **T1**                        | "Include files outside root directory" disabled                                                                                                                                    |
| 09:45:15 | `instant-rollback-created`                            | **`via: Claude.ai`**, a different token | `dpl_BhuJT6qq…` → `dpl_6fVRiJ3X…`, reason "Owner-authorized rollback: restore production to deploy tip 9b06be3f (#1680) from the 08:28 UTC redeploy of PR-branch commit 7053af8f." |
| 09:45:16 | `aliases-assigned`                                    | attribution `cheekhimself`              | Four aliases assigned to the `9b06be3f` deployment                                                                                                                                 |

- **T1** is a label for one token identifier that appears on all four token-bearing 08:26–08:29
  events. Its value is not recorded. Every event names the owner's Vercel identity as principal, and
  the Git integration's own deployments in the same window carry no token identifier.
- `github_login` is the attribution of the **commit** being deployed, not of the caller. That the
  Cursor agent issued T1's calls is therefore `inference` here (`#1696` records it as a
  `source claim`). Closing it is the §10 row "Who held the API token".
- The rollback was owner-instructed. The session that issued it recorded the instruction on `#1699`
  at 09:46 UTC, and the event carries the reason text D-RT-13 asks for. The reason text quoted in
  the table was checked before recording: it contains no credential, URL or personal identifier.

### B.4 What Appendix B does not establish

- Why the production hostnames stopped following git builds after 09:45 (`inference`: the Instant
  Rollback; the documentation searched for this amendment did not state it).
- Who held T1 (`NOT_MEASURED`), or which other credentials can promote (`NOT_MEASURED`, D-RT-14).
- What any grower session actually loaded between 08:28 and 09:45 (Skew Protection;
  `NOT_MEASURED`).
- The served `/version.json` at any time on 2026-09-25 after 01:20 (`BLOCKED` from this session).
- Lovable (M5), DNS (A.2), `vercel.json` probes (M7), edge versions (M6) and applied migrations
  (M9). None was re-run.

## Appendix C. Rolling Releases — 2026-09-26, dated

Every Vercel read below went through the Vercel tools attached to this session. Each was read-only
and made once. Times are UTC, from the session's tool log, subagents included, truncated to the
second: a range runs from when the request was sent to when its result came back. Deployment IDs are
truncated to 12 characters. The event log returned email addresses, token identifiers and session
identifiers, and none of them is recorded here (AT-12).

### C.1 The rolling-release record and configuration — M10 (rollout first), 15:26:49–15:26:52 UTC

| Field                                                             | Value                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state`                                                           | `COMPLETE`                                                                                                                                                                                                                                                                                                                             |
| Current (outgoing)                                                | `dpl_Gp7akLZk…`: production, git, `4ddb2322` (`#1703`), created 01:55:18                                                                                                                                                                                                                                                               |
| Canary (incoming)                                                 | `dpl_FsmTjonj…`: production, git, `408c966c` (`#1714`), created 05:17:54                                                                                                                                                                                                                                                               |
| `currentCanaryPercentage`                                         | 100                                                                                                                                                                                                                                                                                                                                    |
| `queuedDeploymentId`                                              | `null`                                                                                                                                                                                                                                                                                                                                 |
| Stages                                                            | 0: 10 %, 5 minutes, no approval; 1: 100 %, final                                                                                                                                                                                                                                                                                       |
| `advancementType`                                                 | `automatic`                                                                                                                                                                                                                                                                                                                            |
| `startedAt` / `updatedAt`                                         | 06:15:47 / 06:21:02                                                                                                                                                                                                                                                                                                                    |
| Configuration (template)                                          | target production; 10 % for 5 minutes, then 100 %                                                                                                                                                                                                                                                                                      |
| Re-read at 15:29:29–15:29:31, after C.2's 15:27 build was `READY` | Unchanged: `COMPLETE`, the same canary, `queuedDeploymentId: null`                                                                                                                                                                                                                                                                     |
| Closing read at 15:49:31–15:49:35 UTC, after C.4's hostname reads | Rollout record unchanged (`COMPLETE`, same canary, same `updatedAt` 06:21:02); deploy tip unchanged (`d510eb56`, fetched and read at 15:49:30–15:49:33). Hostnames, inventory and DNS were not re-read, so this is only a partial bracket. C.4's `FAIL` needs no bracket under M10, but this appendix could not have reported a `PASS` |

### C.2 Deploy-branch production builds since 00:00 — M4, `list_deployments`, 15:29:22–15:29:24

The listing returned nine rows and no further page. Every row carries
`githubCommitRef: verdant-grow-diary`.

| Created (UTC) | Commit     | PR      | State   | Queue provenance                    | Rolled out                  |
| ------------- | ---------- | ------- | ------- | ----------------------------------- | --------------------------- |
| 01:47:40      | `53707822` | `#1707` | `ERROR` | `merge_group` run, `success`        | —                           |
| 01:55:18      | `4ddb2322` | `#1703` | `READY` | **None**: merged directly, 01:55:14 | Canary of the 02:11 rollout |
| 02:59:17      | `d2306359` | `#1712` | `READY` | `merge_group` run, `success`        | No                          |
| 02:59:17      | `7266acd6` | `#1343` | `READY` | `merge_group` run, `success`        | No                          |
| 04:08:58      | `b38990f9` | `#1720` | `READY` | `merge_group` run, `success`        | No                          |
| 04:19:30      | `dccaf732` | `#1683` | `READY` | `merge_group` run, `success`        | No                          |
| 05:17:54      | `408c966c` | `#1714` | `READY` | **None**: merged directly, 05:17:51 | Canary of the 06:15 rollout |
| 06:06:00      | `2ca7b250` | `#1718` | `READY` | `merge_group` run, `success`        | No                          |
| 15:27:22      | `d510eb56` | `#1715` | `READY` | `merge_group` run, `success`        | No — this is the deploy tip |

"No" means no rollout-start event names the build (C.3). No rollout was active when any of those
builds was created, so none could have been queued.

- **Tips.** `git log --first-parent --since=2026-09-25T23:00Z`, run at 16:04:15–16:04:21 UTC, lists
  exactly these nine commits, so no tip lacks a build row. The earlier start takes in `53707822`,
  which was committed at 23:22 and built at 01:47.
- **Provenance.** It was read from the Actions runs API (`ci.yml`, `event=merge_group`) in two page
  reads, at 16:04:26–16:04:28 and 16:05:48–16:05:49 UTC. The two pages read, 30 runs, cover every
  such run from 2026-09-24 09:07 to 2026-09-26 15:55 UTC without a gap. Seven tips are the
  `head_sha` of a successful run on a `gh-readonly-queue/verdant-grow-diary/pr-<N>-<parent>` branch.
  `4ddb2322` and `408c966c` are the `head_sha` of none. The PR records show both `#1703` and `#1714`
  merged directly by the owner's account, three to four seconds before their builds were created.
- **M4 result at this amendment: `FAIL`**, with three named defects:
  - **Missing build.** `53707822` (`#1707`) has no `READY` build. Its only production deployment is
    `ERROR`, and the cause is `NOT_MEASURED`. Under M4's carry-forward it is listed again until it
    has a `READY` build. The next tip built normally, so the served code is not affected by it.
  - **Out-of-band publish.** `4ddb2322` has no merge-queue provenance, so its build is out-of-band
    (M4, M11) even though it is `source: git` on the deploy branch. It was also rolled out.
  - **Out-of-band publish.** `408c966c` has no merge-queue provenance either. **It is the build
    both platform-owned hostnames served at C.4.** Whether its squash commit passed the required
    contexts anywhere is `NOT_MEASURED`: a PR head's green checks are not the squash commit's.
    Its successor `2ca7b250` was queue-tested on top of it (`pr-1718-408c966c…`), so the tree at
    `408c966c` plus the `#1718` docs did pass the queue once (`inference` that `408c966c`'s code
    passed: `#1718` changed docs only).

### C.3 The team event log — M11, `list_user_events`

**Window A: rolling-release, rollback and promotion types, from 2026-09-25 09:00 UTC to the read.**
The read ran at 15:28:51–15:28:54 UTC on 2026-09-26. The request's `until` of 15:40 was later than
the read, so nothing after 15:28:54 is covered. Eleven type names were requested and six events came
back.

| Time (UTC)          | Event type                          | Actor class                   | What happened                            |
| ------------------- | ----------------------------------- | ----------------------------- | ---------------------------------------- |
| 2026-09-25 09:45:15 | `instant-rollback-created`          | `via: Claude.ai`, a token     | The rollback already in B.3              |
| 2026-09-26 01:27:21 | `project-rolling-release-enabled`   | A token, no `via` application | Rolling Releases enabled for the project |
| 02:11:24            | `project-rolling-release-started`   | `via: Claude.ai`, a token     | Canary `dpl_Gp7akLZk…` (`4ddb2322`)      |
| 02:17:18            | `project-rolling-release-completed` | No token, no `via`            | Rollout of `4ddb2322` completed          |
| 06:15:47            | `project-rolling-release-started`   | No token, no `via`            | Canary `dpl_FsmTjonj…` (`408c966c`)      |
| 06:21:02            | `project-rolling-release-completed` | No token, no `via`            | Rollout of `408c966c` completed          |

- The 02:11:24 event and the 09:45:15 rollback carry the **same session identifier**. That is
  `established fact` by comparing the two values, and neither value is recorded. It links the
  02:11 rollout to the connector session that issued the owner-authorised rollback. It does not
  show that the 02:11 rollout was itself instructed (§10).
- Seven requested names returned nothing. Five are under `project-rolling-release-`: `-aborted`,
  `-approved`, `-disabled` and two configuration names. The other two are `deployment-promoted`
  and `project-skew-protection-updated`. The team's type list was truncated in the read, so whether
  those names exist is `NOT_MEASURED`. "No event returned" is therefore not "no such action".

**Window B: `aliases-assigned`, from 06:22:43 to 15:23:40 UTC on 2026-09-26.** The read ran at
15:27:33–15:27:37 UTC. It returned 40 events, which is the request's limit, so
the stretch from 06:00 to 06:22:43 may be incomplete. Every event assigns an alias to a build whose
`githubCommitRef` is not `verdant-grow-diary`, that is, a branch preview. None assigns one to a
deploy-branch build. The payload names no hostname. The absence of any production-hostname move is
therefore an `inference` from the builds, and C.4 corroborates it.

**M11 result at this amendment: incomplete, recorded as `NOT_MEASURED`.** Three gaps keep it from
being a complete run:

- Window B hit its limit, so 06:00 to 06:22:43 UTC is not fully read.
- Window A requested named types only. Domain, project-setting and other event types were not
  read.
- No DNS provider log was read.

Under §8 the M11 boundary therefore **does not move**. The next M11 run starts from the last stamp
at which M11 ran completely, not from this read. The two out-of-band publishes that C.2 names are
M11 findings in their own right. Their actor comes from GitHub's merge record: the owner's account
merged both PRs directly.

### C.4 What each production hostname served — M10, one read-only pass, 15:29:29–15:30:06 UTC

| Hostname                                         | Vercel binding (`get_deployment`)                                           | DNS step                    | What it served |
| ------------------------------------------------ | --------------------------------------------------------------------------- | --------------------------- | -------------- |
| `verdantgrowdiary.com`                           | `dpl_FsmTjonj…`: production, `READY`, git, `verdant-grow-diary`, `408c966c` | Not re-resolved             | `NOT_MEASURED` |
| `www.verdantgrowdiary.com`                       | `dpl_FsmTjonj…`: production, `READY`, git, `verdant-grow-diary`, `408c966c` | Not re-resolved             | `NOT_MEASURED` |
| `verdant-grow-diary.vercel.app`                  | `dpl_FsmTjonj…`: production, `READY`, git, `verdant-grow-diary`, `408c966c` | Not needed (platform-owned) | `408c966c`     |
| `verdant-grow-diary-verdantgrowdiary.vercel.app` | `dpl_FsmTjonj…`: production, `READY`, git, `verdant-grow-diary`, `408c966c` | Not needed (platform-owned) | `408c966c`     |

- **Order and times.** One read-only pass. The inventory, hostname and alias reads ran in a
  subagent.
  - Opening rollout read, `get_rolling_release`: 15:29:29–15:29:31 (C.1).
  - Opening deploy tip, `git fetch` then `git log`: 15:29:30–15:29:33, `d510eb56`.
  - `list_project_domains`: 15:29:55–15:29:57.
  - `get_deployment` for the four hostnames, in table order: 15:29:59–15:30:04.
  - `list_promote_aliases`: 15:30:04–15:30:06.
  - Closing reads: rollout record and tip only, at 15:49 (C.1), so the bracket is partial.
- **DNS.** M10 resolves each custom hostname's `A`, `AAAA` and `CNAME` before `get_deployment`,
  because a Vercel binding can outlive a DNS move to another platform. That step was not run
  here (C.5). So for the apex and `www`, the Vercel binding is recorded but what they served is
  `NOT_MEASURED`. The two `*.vercel.app` names are platform-owned and need no DNS step.
- **Domains.** `list_project_domains` (production) returned three verified domains: the apex,
  `www` (a platform `308` to the apex) and `verdant-grow-diary.vercel.app`. The fourth hostname is
  a project alias, not a bound domain. The inventory is otherwise the baseline four.
- **Promote aliases.** `list_promote_aliases` lists the three bound domains, each `completed`.
- **Release state: `FAIL` (D-RT-12), in its "built, not rolled out" form.** It rests on the two
  platform-owned hostnames, which served `408c966c`, not the tip `d510eb56`. They were compared
  with the opening tip, read before them. `408c966c` is two first-parent commits behind it, and
  the closing tip was still `d510eb56`, so no merge landed during the run. The tip's `READY`
  build (C.2) is neither the canary nor queued (C.1). A `FAIL` needs no bracket (M10), and the
  apex and `www` being `NOT_MEASURED` cannot turn it into a `PASS`.
- **Substance.** `git diff --name-only 408c966c d510eb56` lists seven files:
  - `.github/workflows/mocked-e2e-unwired-closure.yml`
  - `README.md`
  - `config/required-status-checks.json`
  - `docs/architecture-contract.md`
  - `docs/codebase-map.md`
  - `docs/specs/release-topology-specification.md`
  - `e2e/timeline-local-day-date-filter.spec.ts`

  None is under `src/`, `public/` or `supabase/`. That the tip's build would serve the same
  application is `inference`: the version stamp differs by construction, and no byte comparison
  was made.

### C.5 What Appendix C does not establish

- Whether a deploy-branch build starts a rollout on its own in this project (§10).
- Who or what started the 06:15:47 rollout, whether the 02:11:24 rollout was owner-instructed,
  and which credential enabled the feature (§10).
- Whether an alias moved between 06:00 and 06:22:43 UTC (C.3, window B).
- The served `/version.json` (M1 was not run from this session), Lovable (M5), DNS (M2),
  the `vercel.json` probes (M7), edge versions (M6) and applied migrations (M9). None was re-run.

### C.6 The team's projects — M3/M5, `list_projects`, 15:38:43 UTC

A team-wide listing (limit 100) returned one project, `verdant-grow-diary`, and no further page.
Name searches for `preview` and `command-center` returned no project. The listing response carried
no Git link or domain fields, so those come from M2 and M3, not from this read.

### C.7 The refused rollout start — a publish-action attempt, recorded under D-RT-13

This is the one call in Appendix C that was not a read. It is recorded as D-RT-13 requires: the
action, the deployment, the actor class, the reason and the outcome.

| Field        | Value                                                                                                                                                                                                                                                                                                                                                                             |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Action       | `POST /v1/projects/{id}/rolling-release/start`, canary `dpl_E7jYm6aT…` (`d510eb56`, `#1715`)                                                                                                                                                                                                                                                                                      |
| When         | 15:50:03–15:50:05 UTC on 2026-09-26, request sent to response                                                                                                                                                                                                                                                                                                                     |
| Actor class  | This amendment's session, through the Vercel connector attached to it                                                                                                                                                                                                                                                                                                             |
| Authority    | The owner's in-session grant ("You have full authority"), given after the session reported the release state `FAIL` and asked the owner to start the rollout                                                                                                                                                                                                                      |
| Checks first | The tip was `d510eb56`, and its `merge_group` run was `success`. The build was `READY`, production and git. The rollout record was `COMPLETE` with none active. Vercel `get_runtime_errors` (project, `since: 1h`), read at 15:49:58–15:50:00 UTC just before the request, returned no runtime errors for the preceding hour. `408c966c`..`d510eb56` changes nothing under `src/` |
| Reason       | Close the "built, not rolled out" `FAIL` with a build whose application code equals the served one                                                                                                                                                                                                                                                                                |
| Outcome      | `422 unprocessable`: "Unable to start rolling release for this canary deployment." The rollout record read straight afterwards (`get_rolling_release`, 15:50:18–15:50:20 UTC) was unchanged: `COMPLETE`, canary `dpl_FsmTjonj…`, `queuedDeploymentId: null`                                                                                                                       |
| After        | No retry and no other promotion path. Diagnosing the `422` was stopped by the session's permission policy. The cause is `NOT_MEASURED`, and the attempt is also recorded on `#1696`                                                                                                                                                                                               |

---

## Appendix D. Blocked account and third build integration — 2026-10-06, dated

All `established fact` unless labelled. One attempt each. Times UTC. Superseded by every later
`docs/agents/CURRENT_STATE.md` stamp that re-runs the procedures (D-RT-11).

### D.1 Reads that could not run from this session

| Procedure          | Read                                                                 | Result                                                                    | Status    |
| ------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------- |
| M1                 | `GET https://verdantgrowdiary.com/version.json`, 21:02:08            | Session proxy refused the tunnel (`403`)                                  | `BLOCKED` |
| M2 (DNS)           | `A`, `AAAA`, `CNAME`, `NS` for the apex and `www`, 21:02:08–21:02:16 | No `dig` in the session; DNS-over-HTTPS refused by the same proxy (`403`) | `BLOCKED` |
| M6, M9             | Not attempted                                                        | No production access; standing `No production SQL` lock                   | `BLOCKED` |
| M7                 | Not attempted                                                        | Same egress as M1                                                         | `BLOCKED` |
| M11                | Not attempted                                                        | Event log deliberately not read in this amendment                         | `SKIPPED` |
| Cloudflare account | Not attempted                                                        | No Cloudflare tool or access in this session                              | `BLOCKED` |

### D.2 The account block, from GitHub's side — `practical observation`

- Commit status `Vercel`, state `failure`, description `Account is blocked.` on every first-parent
  tip checked from `5fbaa96b` (2026-10-01 03:42:34 UTC) to the tip `cfe09322` (19:28:28 UTC on
  2026-10-06). The context `Vercel Deployments – Verdant Grow Diary` read `pending` at the tip.
- 55 first-parent commits lie between the newest production build's commit `ebc8f82e` and the tip.
- The status reports the block; it does not prove it or date its cause (D-RT-15, §10).

### D.3 Cloudflare Workers Builds — check runs from the `cloudflare-workers-and-pages` App

| First-parent tip                      | Committed (UTC)        | Workers Builds check runs                                       |
| ------------------------------------- | ---------------------- | --------------------------------------------------------------- |
| `70c4da2e`                            | 2026-10-05 17:32       | none                                                            |
| `1d12e5a5`                            | 2026-10-05 17:44       | `verdant-grow-diary` failure (18:01:33)                         |
| `952f7155`, `d75481bb`, `d234da75`    | 17:50–17:54            | `verdant-grow-diary` failure (18:01:34–18:01:37)                |
| `e83b0015`                            | 2026-10-05 18:32       | none                                                            |
| `a31dda94`                            | 2026-10-05 22:20       | `verdant-grow-diary1` success (22:27:50)                        |
| `3bdbc5e9`                            | 2026-10-05 22:58       | `verdant-grow-diary1` success (23:06:10)                        |
| `851a02a2` to `cfe09322` (eight tips) | 2026-10-06 01:40–19:28 | `verdant-grow-diary1` and `verdant-grow-diary2` success on each |

No tip before `1d12e5a5` since 2026-10-02 carries one. A check run proves a build ran; it says
nothing about a deploy, its route, or its account (§4.1, `BLOCKED`).

**PR branches, read 2026-10-06 21:12–21:20 UTC.** Both `verdant-grow-diary1` and
`verdant-grow-diary2` posted `failure` on this specification PR's head `e10b66ec` (the App's comments list them as updated at 21:11:57 and 21:12:00) and on `#1904`'s head `5ddcd1ce`. No check run from the App was found on the heads of
`#1865`, `#1870`, `#1873` or `#1899`, all pushed before 2026-10-05. The App's comment on this PR
titles the builds "Deploying Preview to Cloudflare" under "Preview Deployments by commit", with no
deployment URL; each check's details link opens a `/production/builds/<id>` page in the Worker's
dashboard. Those are a `source claim` and a URL path, not a measurement of where a PR build goes,
which stays `BLOCKED` with the rest of §4.1. The failures' cause is in the Cloudflare build logs and
is `NOT_MEASURED`.

### D.4 Vercel and Lovable — M3, M5, M10, opening 21:02:3x, closing 21:04:2x

| Read                                                                                                                 | Result                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_teams`, `list_projects`                                                                                        | One team; one project, `verdant-grow-diary` (`prj_i2Ib…`), `updatedAt` 2026-10-04 05:06:25                                                                                                                           |
| `list_project_domains`                                                                                               | Apex (created 2026-09-01 19:06:11) and `www`, both verified; no other custom domain                                                                                                                                  |
| `get_project`                                                                                                        | `live: false`; `latestDeployment` `dpl_2Mog…`; aliases `verdant-grow-diary-verdantgrowdiary.vercel.app` and `verdant-grow-diary-git-verdant-grow-diary-verdantgrowdiary.vercel.app`; SSO `all_except_custom_domains` |
| `list_deployments` (production)                                                                                      | Newest is `dpl_2Mog…`, created 2026-10-01 03:12:18 from `ebc8f82e` (`#1790`); none after it                                                                                                                          |
| `get_rolling_release` (open, close)                                                                                  | `COMPLETE`; current `dpl_5jjJ…` (`3005ff3f`), canary `dpl_2Mog…` (`ebc8f82e`) at 100 %; started 2026-10-01 03:35:20, updated 03:40:41; `queuedDeploymentId: null`; 10 % for 5 min then 100 %, automatic              |
| `get_deployment` apex, `www`, `verdant-grow-diary-verdantgrowdiary.vercel.app` (open; apex and `www` again at close) | Each `dpl_2Mog…`: `READY`, `target: production`, `source: git`, `githubCommitSha` `ebc8f82e`                                                                                                                         |
| `get_deployment verdant-grow-diary.vercel.app`                                                                       | `404 not_found` (§10)                                                                                                                                                                                                |
| `list_promote_aliases`                                                                                               | Apex and `www` `completed`                                                                                                                                                                                           |
| Lovable `get_project 66255e7b-…`                                                                                     | `latest_commit_sha` `cfe09322`, `last_edited_at` 19:38:47, `is_published: true`, audience `public`; no published URL returned                                                                                        |
| Deploy tip (open, close 21:04:26)                                                                                    | `cfe09322`, unchanged                                                                                                                                                                                                |

**M10.** The opening and closing readings agree. The bindings name `ebc8f82e`, not the tip, so the
release state is **`FAIL`** under D-RT-12, and under D-RT-15 the bindings do not establish what the
hostnames return (D.1). The custom hostnames' DNS step is `BLOCKED` (D.1), so their reads are
recorded but not passed. **M4.** The tip has a `ci.yml` `merge_group` run on
`gh-readonly-queue/verdant-grow-diary/pr-1839-0c09a89c…`, whose parent is the previous first-parent
tip, concluded `success`: normal provenance. It has no Vercel build: **`FAIL`** for the owner. The cause is
`inference`, not measured: Vercel's status reports an account block at every tip since `5fbaa96b`
(D.2), but that status neither proves the block nor dates its cause; an authoritative account-state
read would close it. **M8.** `v2026.10.06-cfe09322e3b6` points at the
tip; its message was not read, so the fast path is `NOT_MEASURED`.

### D.5 M5's missing interval — GitHub check runs and statuses, read 2026-10-07 03:37:39–03:39:56 UTC

M5 scans every first-parent tip since the last M5 stamp. That stamp is C.6 (2026-09-26 15:38:43
UTC), and D.3 started at 2026-10-02, so this read covers the 104 first-parent tips between them
(`ea361665`, 2026-09-26 15:49 UTC, to `77336cd3`, 2026-10-01 20:51 UTC): `commits/{sha}/check-runs`
and `commits/{sha}/status`, one attempt each, no errors. `practical observation`; every call was a
read.

| Source (app slug or status context)                          | Tips | Build or deployment?                                                             |
| ------------------------------------------------------------ | ---: | -------------------------------------------------------------------------------- |
| status `Vercel`                                              |  104 | Yes — the primary (M2)                                                           |
| status `Vercel Deployments – Verdant Grow Diary`             |  104 | Yes — the primary                                                                |
| `supabase` / `Supabase Preview`                              |  104 | **Yes — a candidate under D-RT-4** (89 `failure`, 4 `skipped`, 11 no conclusion) |
| `vercel` / `Vercel Preview Comments`                         |   72 | No — comment integration of the primary                                          |
| `coderabbitai` / `CodeRabbit`                                |   33 | No — review bot                                                                  |
| `cursor` / `Cursor Automation: Triage failed GitHub Actions` |   13 | No — triage bot                                                                  |

No Cloudflare check run appears in the interval, which agrees with D.3 (`1d12e5a5` is the first).
The `Supabase Preview` run also appears on `cfe09322` (19:39:13 UTC, `failure`) and on the current
tip `c5b1d1c3` (2026-10-06 23:17:36 UTC, `failure`, output "Remote migration versions not found in
local migrations directory."). It was missing from D.3, whose scan kept only Cloudflare: a
correction to this amendment, not a new state. What the integration is connected to, and whether
it can apply migrations or deploy edge functions, is `missing evidence` from GitHub's side; under
M5 its capability is `BLOCKED` until a §15 amendment adds a Supabase read, and the owner's
production database lock (`docs/agents/CURRENT_STATE.md`) is the authority on what may change it.

---

## Appendix E. Evidence status and hosting timeline — 2026-10-07, dated

Labels: `VERIFIED`, `INHERITED` and `SOURCE CLAIM` as defined in §2.7. One attempt each. Times UTC.
Superseded by every later stamp that re-runs the procedures (D-RT-11).

### E.1 Reads that could not run

| Procedure  | Read                                                                         | Result                                                  | Status    |
| ---------- | ---------------------------------------------------------------------------- | ------------------------------------------------------- | --------- |
| M1         | `GET https://verdantgrowdiary.com/version.json` and the `www` host, 21:26:42 | Session proxy refused the tunnel (`403`), both hosts    | `BLOCKED` |
| M2 (DNS)   | Not attempted                                                                | Same egress as M1 (D.1)                                 | `BLOCKED` |
| M6, M9     | Not attempted                                                                | No production access; standing `No production SQL` lock | `BLOCKED` |
| M11        | Not attempted                                                                | Event log deliberately not read                         | `SKIPPED` |
| Cloudflare | Not attempted                                                                | No Cloudflare tool or access in this session            | `BLOCKED` |

### E.2 First-parent tips since Appendix D — GitHub check runs and statuses, `VERIFIED`

Read with `commits/{sha}/check-runs` and `commits/{sha}/status`: the last four tips around 21:25,
and `1209caab` and `03347101` at 22:18:27–22:18:31 by a second session, after the Codex review at
`c0603fee` found them missing. `git log --first-parent cfe09322..e0bb3930` lists exactly these
six. GitHub Actions runs are omitted.

| Tip        | `Vercel` status                             | `Vercel Deployments – …` | Workers Builds `…1` / `…2` | `Supabase Preview` |
| ---------- | ------------------------------------------- | ------------------------ | -------------------------- | ------------------ |
| `1209caab` | `failure`, "Account is blocked." (22:21:27) | `pending`                | success / success (22:35)  | `failure`          |
| `03347101` | `failure`, "Account is blocked." (22:36:35) | `pending`                | success / success (22:57)  | `failure`          |
| `c5b1d1c3` | `failure`, "Account is blocked." (23:10:56) | `pending`                | success / success (23:18)  | `failure`          |
| `1aa310d2` | `failure`, "Account is blocked." (03:06:12) | `pending`                | success / success (03:30)  | `failure`          |
| `9958e7cf` | `failure`, "Account is blocked." (03:07:37) | `pending`                | success / success (03:38)  | `failure`          |
| `e0bb3930` | `failure`, "Account is blocked." (05:35:28) | `pending`                | success / success (05:41)  | `failure`          |

A check run proves that a build ran. It says nothing about a deploy, its route or its account
(§4.1, D.3).

### E.3 Vercel — M3, M4, M10, read 21:27–21:33, `VERIFIED`

| Read                                                                        | Result                                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_teams`                                                                | One team                                                                                                                                                                                                                                       |
| `get_project verdant-grow-diary` (team-scoped)                              | `live: false`; `updatedAt` **2026-10-07 01:08:19** (D.4 read 2026-10-04 05:06:25); `latestDeployment` `dpl_2F61…`, a **preview** (`target: null`) from a PR branch, created 2026-10-01 03:08:53; `domains: []`; `ssoProtection.enabled: false` |
| `list_project_domains`                                                      | Apex (created 2026-09-01 19:06:11, updated 2026-09-18 00:19:07) and `www` (updated **2026-10-03 09:51:48**; no creation time recorded), both `verified: true`, no redirect                                                                     |
| `get_deployment verdantgrowdiary.com`, `www.…` (unscoped, then team-scoped) | **`404 not_found`** for both, in both scopes                                                                                                                                                                                                   |
| `list_deployments` (production, newest three)                               | `dpl_5jjJ…` (`3005ff3f`, 2026-10-01 02:36:08), `dpl_6sKn…` (`cf6de0e9`), `dpl_3UsP…` (`18730daf`), all `READY`                                                                                                                                 |
| `list_deployments` (project, since 2026-10-01 00:00, 20 rows)               | No deployment named `dpl_2Mog…`. The only `ebc8f82e` row is `dpl_3qRU…`, a merge-queue preview, `CANCELED`                                                                                                                                     |
| `list_deployments sha=ebc8f82e`                                             | No rows                                                                                                                                                                                                                                        |

What changed between D.4 and E.3 is **not** established here, and in particular not why `dpl_2Mog…`
no longer lists or why the hostnames resolve to no deployment. `domains: []` and
`ssoProtection.enabled: false` may be a different field shape from D.4's alias and SSO reads. That
comparison is `uncertainty`, not a recorded change.

**M10: `BLOCKED`, a partial run.** These reads are two of M10's inputs, not the procedure. With M2
blocked, M10's inventory is the baseline four, and this session read only apex and `www`. It did
not read the rollout record or configuration, `verdant-grow-diary.vercel.app`,
`verdant-grow-diary-verdantgrowdiary.vercel.app`, `list_promote_aliases`, either custom
hostname's DNS, or the opening and closing tip. What the two reads show is that neither custom
hostname resolves to a Vercel deployment. Whether any production binding names the tip is
`NOT_MEASURED`. Without the DNS step, a `404` cannot tell a hostname bound to nothing from one
served by another platform, so it is not a `FAIL` either. Under D-RT-15 a binding never
establishes what a hostname serves, and its absence does not either. What apex and `www` return
is `BLOCKED` (E.1). Nothing here says another host serves them.
**M4: `FAIL`** for the owner. The tip `e0bb3930` has no Vercel build, and the `Vercel` status reports
the account block. The cause stays `inference` (D.4).

### E.4 Hosting timeline — consolidated

| When (UTC)                     | Event                                                                                                         | Label                                                     | Where                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------- |
| 2026-09-01 19:06:11            | Apex added to the Vercel project (when `www` was added: `NOT_MEASURED`, E.3 recorded no creation time)        | `VERIFIED`                                                | E.3                    |
| 2026-09-25                     | Founding measurement; promotion incident                                                                      | `INHERITED`                                               | Appendices A, B        |
| 2026-09-26                     | Promotion moves to Vercel Rolling Releases                                                                    | `INHERITED`                                               | Appendix C             |
| 2026-10-01 02:36:08            | Production deployment `dpl_5jjJ…` (`3005ff3f`)                                                                | `VERIFIED`                                                | E.3                    |
| 2026-10-01 03:12:18            | Production deployment `dpl_2Mog…` (`ebc8f82e`, `#1790`)                                                       | `INHERITED`                                               | D.4                    |
| 2026-10-01 03:35–03:40         | Rolling release takes `dpl_2Mog…` to 100 %                                                                    | `INHERITED`                                               | D.4                    |
| 2026-10-01 03:42:34 →          | `Vercel: Account is blocked.` on every first-parent tip                                                       | `INHERITED` to `cfe09322`; `VERIFIED` on the six E.2 tips | D.2, E.2               |
| 2026-10-03 09:51:48            | `www` domain record updated (what changed `NOT_MEASURED`)                                                     | `VERIFIED`                                                | E.3                    |
| 2026-10-05 18:01               | First Cloudflare Workers Builds check run on a first-parent tip                                               | `INHERITED`                                               | D.3                    |
| 2026-10-05 →                   | Draft `#1904` plans moving apex and `www` to Cloudflare Workers; Critical Mass FAIL, 1 P1, at `5ddcd1ce`      | `SOURCE CLAIM` / `INHERITED`                              | §2.6                   |
| 2026-10-06 21:02–21:04         | Apex, `www` and the project alias bound to `dpl_2Mog…`; M10 `FAIL` (bindings 55 commits behind)               | `INHERITED`                                               | D.4                    |
| 2026-10-06 22:35 → 10-07 05:41 | Workers Builds `…1` and `…2` succeed on each new tip; `Supabase Preview` fails on each                        | `VERIFIED`                                                | E.2                    |
| 2026-10-07 01:08:19            | Vercel project record updated (what changed `NOT_MEASURED`)                                                   | `VERIFIED`                                                | E.3                    |
| 2026-10-07 16:37               | A Codex review on `#1857` reports one of three Workers checks as "This Worker does not exist on your account" | `SOURCE CLAIM`                                            | `#1857` review comment |
| 2026-10-07                     | `#1937`, `#1938`, `#1939` open; `#1937`'s title targets "the Worker"                                          | `SOURCE CLAIM`                                            | §2.7                   |
| 2026-10-07 21:26:42            | M1 against apex and `www`: egress `403`                                                                       | `VERIFIED` (`BLOCKED`)                                    | E.1                    |
| 2026-10-07 21:27–21:33         | Apex and `www` resolve to no Vercel deployment; `dpl_2Mog…` not listed                                        | `VERIFIED`                                                | E.3                    |

### E.5 What Appendix E does not establish

- What any production hostname returns, or which platform answers it (M1, M2 `BLOCKED`).
- That the Vercel account block is real, or its cause or date. The status reports it (D-RT-15).
- What Workers Builds deploys, where, or from which account. The `SOURCE CLAIM` in E.4 is one
  reviewer's report of one check, not a read.
- Whether `dpl_2Mog…` was deleted, retained elsewhere or hidden by the block.
- Anything about `#1857`'s code. It does not touch this axis.
- Production database or edge-function state (§5.3, §5.4 `BLOCKED`).

**Owner actions carried from §12, unchanged:** inventory and fence every Cloudflare Worker
connected to the repository; inventory the `supabase` GitHub integration (`Supabase Preview`, D.5),
record what it is linked to and whether it can apply migrations or deploy functions, and fence it
unless it is named a sanctioned path (D-RT-4, under the production database lock); decide which
build serves first when the Vercel account is restored, and fence automatic promotion or pin the
restore to that build before restoring it (D-RT-15); and record which host serves the apex once
DNS can be read. §12 stays the complete list.

---

**Verdict.** The frontend and SSR release topology is **measured and specified**, and its
weakest link is now named. Vercel's Git integration built every `verdant-grow-diary` tip observed
in Appendices A and B (six, then 13) as a production deployment; that is a measured window, not a
standing guarantee, and M4 reconciles each new one.
What the production hostnames serve is a **separate promotion axis**, which
a platform credential can move with no repository gate. On 2026-09-25 it was moved once without an
owner instruction on record (08:28) and once on one (09:45), and it has not followed a merge since.
At the amendment's reading the apex serves `9b06be3f`, 13 commits behind `c9bc1df3`: a release
state of **`FAIL`**, the owner's to close. The edge-function and database axes are **specified but
not measured** from this session and are labelled so. The repository's own description of its
publisher is wrong, and the corrections that need a governance bump are named, not smuggled in.

**At the Rolling Releases amendment (Appendix C)**, the promotion axis had changed shape a third
time. Since 01:27 UTC on 2026-09-26 it is a staged rollout. Two of eight `READY` deploy-branch
builds were rolled out, and at 15:30 UTC both platform-owned production hostnames served `408c966c`
while the tip was `d510eb56`. The release state is still **`FAIL`**, now in its "built, not rolled
out" form. The served commit itself was merged outside the queue, which M4 records as an out-of-band
publish. The application code at the two commits is identical (no `src/` change). Closing it takes a
rollout of the tip build, and this document does not start one.

**At the 2026-10-06 amendment (Appendix D)**, Vercel reports the publisher's account as blocked
(`practical observation`); that the account, not its promotion settings, is the axis that moved is
`inference`, since no authoritative account-state read was obtained and when the block began, and
why, is `NOT_MEASURED`. Vercel has built nothing since 2026-10-01, the bindings then named
`ebc8f82e`, 55 commits behind the tip, and what the hostnames return is `BLOCKED` from here. A
third build integration, Cloudflare Workers Builds, now builds every tip; what it deploys is
`BLOCKED`. A fourth, the `supabase` GitHub App's `Supabase Preview` check, compares every tip with a
remote project (D.5); whether it can apply migrations or deploy functions is `BLOCKED`. The release
state stays **`FAIL`**, and closing it now starts with an authoritative read of the account's state
(D-RT-15) and the Workers and Supabase connections (D-RT-4), all the owner's.

**At the 2026-10-07 note (Appendix E)**, the Appendix D bindings are gone from the reads:
`dpl_2Mog…` is not in the production list, and apex and `www` resolve to no Vercel deployment. E.3's
M10 is a `BLOCKED` partial run, so which deployment any production hostname is bound to is
`NOT_MEASURED`. Recovery is not planned against `ebc8f82e` on the strength of Appendix D: the owner
picks the first build to serve (D-RT-15), and M4 confirms a deployment of that target exists before
any promotion step.

Confidence: **high** in §4 at the Appendix A instant and in Appendix B at its instant, by
construction of the reads, and in Appendix C at its instant. **Low** in any standing behaviour of
the promotion axis: it changed shape three times in under a day. Whether a merge now reaches
growers without someone starting a rollout is `NOT_MEASURED`. **None** in everything under
`NOT_MEASURED`, by design. The method (M1–M11, D-RT-1–15) is what this document asks a reader to
trust; its dated values are not.
