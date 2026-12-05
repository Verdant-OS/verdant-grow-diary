# REQUIRED-CHECKS-39-FOLLOWUP-20261204

```text
TASK REQUIRED-CHECKS-39-FOLLOWUP-20261204  priority: P3  status: OPEN
goal: operative docs outside #3201 stop telling agents that 35 checks are required, that ruleset 20421416 exists, or that the queue squashes.
why: Cheek's "Do the follow-up PR" (main chat, 2026-12-04 22:54 UTC), after Seats A and C listed leftover stale references on #3201. Live (read 2026-12-04, established fact): ruleset 24445196 holds the queue (merge_method MERGE) and 35 ci.yml contexts; ruleset 26731444 requires 4 more; 39 in all; 20421416 returns 404.
branch: claude/required-checks-39-followup
base: verdant-grow-diary at ff464222acb7592cfcfc333dff04996323ae7626 (#3184)
pr: #3204 https://github.com/Verdant-OS/verdant-grow-diary/pull/3204 (draft)
head_sha: the commit that adds this line; the previous head 08401ffbf091047db60de449d158a014523dfb23 was observed on the PR at 2026-12-04 23:13 UTC with 38 required green + 1 expected skip. Re-read the head from the PR before resuming.
state: draft PR open, docs only. No overlap with #3201's files.
current_step: required CI, then an outside reviewer
next_action: (1) CI green at the head; (2) eligible non-author reviewer PASS at that exact head; (3) Cheek's yes naming the PR and full SHA.
active_writer: Claude thread session (main chat task "Update the required-check list to the live 39")
decisions: (0) The skill now says every required check must be green and points at CLAUDE.md for how `Claude locked paths` reports outside claude-slice/; it grants no skip exception (AGENTS.md section 11 and OWNERSHIP.md section 2 treat a skip as not green; that conflict with the always-skipped context is Cheek's to settle, not this PR's). (1) Changed only operative text: .agents/skills/verdant-exact-sha-review/SKILL.md (39 checks, the 2026-10-03 ruleset record kept and a 2026-12-04 live note added, enqueue command without --squash, verdict template x/39); .handoff/config.md (39); docs/specs/release-topology-specification.md model diagram and Source-axis row (rulesets 24445196 and 26731444, merge); docs/specs/grow-circle-build-spec.md and csv-import-multi-file-and-time-zone-hint.md (39). (2) Left dated measurements as they are: release-topology spec lines that record a 2026-08-10 or c9bc1df3 snapshot, CURRENT_STATE and its archive, handoffs and audits. (3) Left tent-garden-production-readiness.md and dashboard-single-log-entry-readiness-marker.md: their slice rules name the retired Chemdawg merger and are historical. (4) scripts/audit-required-checks.mjs:170 "the 35 contexts" is about the pinned ruleset's 35, which is still right.
tried_and_rejected: whole-file prettier on the skill and the grow-circle spec (both were already unformatted on the base; reformatting would rewrap unrelated lines).
not_in_scope: config/required-status-checks.json and its test; any logic in the audit or workflows; the rulesets; code, schema, RLS, edge, auth.
commands: npx prettier@3 --check on the edited files (release-topology, handoff config, csv-import clean; skill and grow-circle were non-compliant on the base, unchanged by this edit) ; git grep for pins on the edited docs in src/test, scripts, e2e, .github (none)
tests: docs only; no test reads these files. CI runs the suite.
files_touched: the five files above; this file
files_remaining: Needs #3201 merged first (it bumps the same governance files): docs/agents/SENTINEL_BLOCK.md "35/35", whose text scripts/check-sentinel-version-parity.mjs and its test pin, plus a Sentinel-Version bump on the 18 governance files. Done here under Cheek's "Unlock the 3 comments" (main chat, 2026-12-04 23:59 UTC; node scripts/scorer-lock.mjs --unlock on this branch): comment-only fixes in .github/workflows/required-check-audit.yml:5-8, .github/workflows/checkout-disabled-rollback-artifact.yml:5 and scripts/lib/requiredCheckAuditRules.mjs:3-6 (the old ruleset described in the past tense, 39 now required, the pin mirrors 24445196). No logic changed. The unlock is local and git-ignored; on GitHub it needs an [UNLOCK] naming these three files at the reviewed head.
blockers: none for this PR
open_questions: Cheek's call on AGENTS.md section 11 (a skip is not green) versus the always-skipped Claude locked paths context
gotchas: release-topology spec and the exact-SHA skill keep their dated records on purpose; only current-state wording moved.
links: #3201
artifacts: none
reviewer_seat: an eligible non-author reviewer seat per OWNERSHIP.md section 4.3; docs only
```
