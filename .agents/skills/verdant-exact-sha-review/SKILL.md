---
name: verdant-exact-sha-review
description: The review and merge loop for Verdant-OS/verdant-grow-diary. Use when you review a pull request, hand one to a reviewer, or decide whether one may merge. Every verdict is tied to one exact head SHA, and only a clean PASS merges.
---

# Verdant exact-SHA review loop

This skill writes down the Verdant review and merge loop as the rule from 2026-10-03 on, so authors, reviewers and the merge-queue owner all work from one copy. Where it differs from what some earlier merges did, this skill is the rule.

The shared box skill `code-review-and-quality` (on the agents' box at `/home/box/agent-data/workflows/code-review-and-quality/SKILL.md`; not in this repo, not pinned) supplies the review axes only: correctness, readability, architecture, security, performance. Its approval standard (approve a change that isn't perfect) does not apply here; sections 2–4 govern verdicts, and any P2 blocks a merge. Before asking for review, authors run the checklist in [docs/agents/recurring-review-findings.md](../../../docs/agents/recurring-review-findings.md).

## Roles

| Role                            | Who                                                                                                                                                                                                                               | Does                                                                                | Never                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Merge-queue owner | Matthew's current explicit assignment under OWNERSHIP.md and the roster; OG Kush for PR #1971, with Codex repair-only and merge held | Routes PRs to reviewers, sends findings back to authors, and merges under section 4 only after all approvals and holds clear | Reviews its own work |
| Independent acceptance reviewer | Actually available eligible session under OWNERSHIP.md §4.3: Codex on non-Codex-authored work Codex did not repair; non-contributing Claude/Grok review sessions, including for Codex-authored work; Durban Poison when available | Reviews the complete scope and required evidence at one full head SHA               | Writes or repairs while serving as independent reviewer; accepts its own work; merges, publishes or applies SQL |
| Low-risk reviewer               | Graft, only within the existing OWNERSHIP.md allowlist                                                                                                                                                                            | Exact-head PASS on allowlisted work Graft neither authored nor repaired             | Accepts governance, protected or mixed scopes outside its lane                                                  |
| Author                          | Claude, Codex, Grok, or another assigned implementation session                                                                                                                                                                   | One active writer implements and fixes findings under a valid claim                 | Accepts its own work                                                                                            |

Blue Dream and Critical Mass are retired from future routing. Keep historical receipts
with their original reviewer, scope, SHA and verdict. Eligible outside sessions review
all of a PR's scope, including `.tsx`/UI, lib/logic, docs, CI and protected work as
applicable. Migrations, billing, workflows, security/auth, dependencies, lockfiles,
locked scorers and all other protected paths retain their gates and supplemental evidence.
Graft's low-risk allowlist is unchanged. Missing availability, independence or scope
coverage is BLOCKED. Reviewer eligibility changes no merge-actor assignment or powers.

[OWNERSHIP.md](../../../docs/agents/OWNERSHIP.md) controls routing and merge ownership.
The [roster's PR #1971 assignment](../../../docs/agents/constitution/roster.md#pr-1971-merge-actor-assignment-and-hold)
records Matthew's latest direct instruction: **OG Kush merges #1971; Jack Herer
gives the independent PASS; Codex is repair-only.** It supersedes the earlier
Codex merge-actor exception. Codex must not ready, enqueue, enable auto-merge or
merge this PR. Every contributing Codex session and subagent remains excluded
from independent acceptance. Jack Herer must be an actually available, eligible
non-contributing outside session with verified provenance and a complete-scope
exact-head receipt; the name alone is not acceptance. OG Kush's pre-check does
not supply Jack Herer's PASS. The retired merge-actor name (Chemdawg/Grok 91) routes nowhere and Harvest does not
inherit this assignment. The current **do-not-merge-or-deploy hold** remains:
OG Kush needs Matthew's later explicit hold release and per-item yes at the
final reviewed full SHA after all gates pass. This skill and operating state
do not override that ownership or hold.

Ownership is temporary accountability, not permanent dibs. Keep one active implementation
writer with explicit claim/release safeguards under AGENTS.md. Preserve fresh claims,
named locks and explicit assignments; reviewer fallback never transfers implementation.
An author or repairer remains excluded after a task transfer. Record reviewer session
and role, contributor exclusions and how checked, full 40-character head SHA, complete
scope, evidence and verdict. A shared GitHub identity alone is not evidence of independence.

### One current request per PR/full head

Before pinging, read the existing request and receipt and verify the current full head.
Preserve a still-valid independent PASS and avoid duplicate requests. Use one canonical
ledger entry per PR/full head under OWNERSHIP.md §4.3: request owner, reviewer session/role,
contributor exclusions, scope, evidence, request/receipt permalinks, timestamps,
fallback-transfer count and `requested`, `running`, `blocked`, `verdict`, or `superseded`.
A missing authorized transport/permalink is BLOCKED, not successful delivery.

If the reviewer declines, is unavailable or is silent for 60 minutes, supersede that
assignment and transfer the existing request once to an actually available eligible
fallback. Recheck head and exclusions first; never keep parallel active requests. If no
eligible fallback is available, or it becomes unavailable, record BLOCKED and its owner.
A new head supersedes the old request and invalidates its verdict; fully review the new
head. Pending requests, acknowledgments and silence are not PASS. Review claims are
separate from the implementation writer's claim; the latter is not released by a push.

## 1. Exact SHA or BLOCKED

- Every handoff names the PR URL, the **full 40-character head SHA**, and any stay-draft constraints.
- The reviewer checks the head at the start and at the end of the review (`gh pr view <N> --json headRefOid,isDraft` or `git ls-remote`).
- If the head is missing, has moved, or doesn't match the handoff, the verdict is **BLOCKED** and the reviewer does not review.
- A verdict covers that SHA only. It never carries over to a later commit.

## 2. Verdicts

Return exactly one:

| Verdict        | Meaning                                                                                 | What happens next                               |
| -------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `PASS`         | No P1, no P2                                                                            | Eligible to merge, subject to the gates below   |
| `PASS-with-P2` | No P1, at least one P2                                                                  | Goes back to the author. **It does not merge.** |
| `FAIL`         | At least one P1                                                                         | Goes back to the author                         |
| `BLOCKED`      | The review couldn't start: missing or moved SHA, missing access, a broken precondition  | Fix the precondition and re-send                |
| `NOT_MEASURED` | The claim couldn't be measured (for example production behaviour, or CI that never ran) | Say exactly what wasn't measured                |

## 3. Findings

- **P1:** a code defect: wrong behaviour, a safety, security or data-integrity break, or a fail-open guard.
- **P2:** a fixable gap that doesn't break behaviour today. That includes every wrong or overstated statement in a doc, PR body or handoff (it is P2 even when the code contradicts it), an unpinned guard, duplicated logic and untested doc wording.
- Every finding gives `file:line`, the evidence (a command, a mutation, or a quoted line), and a concrete fix.
- Nits are optional and never block.
- Each verdict ends with what it does **not** claim (for example production behaviour, a full `tsc`, test suite or build run).

## 4. Only a clean PASS merges

- `PASS-with-P2` and `FAIL` both go back to the author. The author pushes a new commit with a normal push (hooks on, no `--no-verify`, no force-push of reviewed history).
- The new head gets a **full re-review**, not a diff-only skim. Earlier verdicts don't carry over.
- A PR stays **draft** until it merges.
- Before merge, **every required check must be green at the merge head** (39 contexts across two rulesets; the merge path in `CLAUDE.md` lists them and describes how `Claude locked paths` reports outside `claude-slice/` branches) (`gh pr checks <N> --required`). Checks from an older head don't count. The Vercel "Account is blocked." status (and "Vercel Deployments") is not a required check and doesn't block.
- **The merge queue is the rule.** **Matthew's decision (2026-10-03, 10:53 PM CT):** all merges go through the merge queue, and the `--admin` bypass is emergency-only, at his call. The `verdant-grow-diary merge queue` ruleset (id 20421416) was active when read on 2026-10-03: squash, all-green grouping, the 35 required checks, linear history, with a bypass for the repository admin role. That ruleset no longer exists. Read live on 2026-12-04: ruleset 24445196 holds the queue (merge method MERGE, all-green grouping) and 35 required checks, and ruleset 26731444 requires 4 more, 39 in all (see the merge path in `CLAUDE.md`).
- **Matthew's standing merge-when-green rule covers non-migration PRs:** once a non-migration PR has a clean `PASS` at its exact head SHA and every required check is green at that same SHA, the merge-queue owner marks it ready and enqueues it at that SHA with `gh pr merge <N> --auto --match-head-commit <SHA>` (the queue applies its own merge method, MERGE). On this branch a plain `gh pr merge <N>` also joins the queue rather than merging directly. The queue re-runs the required checks against the latest tip before the PR lands (see [docs/agents/merge-queue.md](../../../docs/agents/merge-queue.md)). Matthew's per-item yes must also cover that exact head before ready/enqueue; green checks and a PASS establish eligibility, not merge approval. If the head moves first, the PASS no longer applies.
- **Bypass:** Skipping the queue takes the repository-admin bypass. In gh that is `gh pr merge --admin`; because the bypass belongs to the admin role, any admin merge path (the UI bypass option, or a REST or MCP merge by an admin) likely skips the queue too (untested). merge-queue.md line 9 calls that emergency-only, and whether a bypass on green is ever allowed is Matthew's call.
- Dated note (2026-10-03): #1867, #1869, #1887, #1888 and #1890 merged 5–28 s after being marked ready; #1889 (ready since 2026-10-03 11:13 UTC) merged 53 s after #1890. None has a merge-queue event, so (an inference from the GitHub events, not measured directly) they used the admin bypass. All six merged before the 10:53 PM CT decision above.
- **Migration PRs need Matthew's explicit decision** (section 6), even after a clean PASS.
- `PASS-with-P2` is never merged "as is". It always goes back to the author.
- **Never merge #1740.**

## 5. Re-review triggers

The reviewer lists them in every verdict. At minimum:

- Any new commit on the PR.
- A base-branch move that touches the files, routes, schemas or docs the verdict relied on.
- A change to the PR description's claims (counts, scope, safety statements).
- A required check that turns red, or a check set that changes.

## 6. Held for Matthew

- **Migration PRs** (anything under `supabase/migrations/`) are held for Matthew's decision even after a clean PASS. A reviewer PASS is not permission to apply SQL.
- Production database writes, Publish, Edge deploys, device control and the automatic Action Queue need Matthew to name the exact action.
- **GitHub comments** (PR comments, reviews, issue comments) need Matthew's approval. Verdicts go in a handoff packet and in chat, not in a GitHub comment, unless he approved that comment.

## 7. Standing gates

These stand until Matthew lifts them. The live list is kept on the agents' shared box at `/workspace/shared/context/fleet-locks.md`; when this list and that file disagree, the file wins.

- **No Publish** without Matthew.
- **knk production database lock:** no writes, no drive-by queries.
- **HOLD #1250:** PR #1250 merged on 2026-09-29 as `d2e8dbc3`, so there's nothing left to ready or merge. The "don't touch" part still stands until Matthew clears it: don't edit its 4 files (`.github/workflows/migration-drift-probe.yml`, `.github/workflows/money-migration-drift-alert.yml`, `src/test/migration-drift-probe.test.ts`, `src/test/money-migration-drift-alert.test.ts`).
- Migration PRs held for Matthew (section 6).
- **Never merge #1740.**
- **GitHub comments need Matthew's approval** (section 6).
- **No staging or sandbox site.** Smoke tests run on production only, and only on the test fixture grow.
- The Vercel "Account is blocked." status is not a required check (section 4).
- Off-limits to agents unless Matthew names the action: auth, RLS, migrations, Edge functions, `supabase/`, lockfiles.

## Verdict template

```text
[VERDICT] <reviewer session/role>: #<N> @ <full 40-character SHA>: <PASS|PASS-with-P2|FAIL|BLOCKED|NOT_MEASURED>, <n> P1, <n> P2. Required checks <x>/39. Head unchanged start and end; draft=<true|false>.
Reviewer session/role: <identity and role; shared GitHub identity alone is insufficient>
Contributor exclusions: <authors/repairers; how independence checked>
Scope: <complete changed scope; protected gates and supplemental evidence>
Request: <owner; permalink; state; fallback-transfer count>
Receipt: <verdict evidence permalink; BLOCKED if unavailable>
P1: <file:line> <evidence> <fix>
P2-1: <file:line> <evidence> <fix>
Re-review triggers: <list>
Not claimed: <list>
Packet: /workspace/shared/handoffs/<N>-<short sha>-<reviewer>.md
```
