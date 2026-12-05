# SENTINEL-BLOCK-39-20261205

```text
TASK SENTINEL-BLOCK-39-20261205  priority: P3  status: OPEN
goal: the remaining operative docs outside #3201 and #3204 stop saying 35/35 required checks or that the queue squashes, including docs/agents/SENTINEL_BLOCK.md.
why: Cheek picked "Separate PR" (main chat, 2026-12-05 02:59 UTC) for the SENTINEL_BLOCK.md fix and "wider" (2026-12-05 05:20 UTC) for its scope. Live (read 2026-12-04, established fact): rulesets 24445196 (35 ci.yml contexts, merge queue method MERGE) and 26731444 (4 more) require 39 contexts; 20421416 returns 404.
branch: claude/sentinel-block-39-1796448079
base: verdant-grow-diary at 4f576bfdf486cd6842923f262dc144bf04afd651 (#3197)
pr: opened as a draft right after this commit; read the number from the branch.
head_sha: the commit that adds this line. Re-read the head from the PR before resuming.
state: draft. Phase 1 (no locked file) is in: docs/agents/constitution/roster.md :112 and the merge-gate bullet (39, both rulesets), docs/agents/loop-engineering.md :131 (39), docs/production-only-verification-runbook.md :51 (39), and the close of REQUIRED-CHECKS-39-20261204.md (#3201 merged as 31766d98).
current_step: waiting on Cheek's [UNLOCK] for the phase-2 locked files.
next_action: after his [UNLOCK] naming them: (1) docs/agents/SENTINEL_BLOCK.md :24, :56, :92 "35/35" -> 39, with the same text in SENTINEL_BLOCK_PINS in scripts/check-sentinel-version-parity.mjs (:232-234) and its test (:655-657), in one commit; (2) docs/agents/CURRENT_STATE.md bounded-merge grant (:41 "squash", :42 "35/35 required checks green") with src/test/current-state-claude-grants-contract.test.ts, only if his unlock says he is changing his 2026-10-20 grant record; (3) node scripts/sync-sentinel-mirror.mjs --set-version=<next> and node scripts/check-sentinel-version-parity.mjs origin/verdant-grow-diary, plus an AGENTS.md section 17 entry; (4) CI, then an eligible non-author reviewer at the exact head.
active_writer: Claude thread session (main chat task "Update the required-check list to the live 39")
decisions: (1) HANDOFF_PROTOCOL.md :211 and README.md :111 are left: each sits under "the prior routing text, kept word for word" and assigns no current seat. (2) roster.md :155 (Harvest's recorded gates) and roles chemdawg.md, harvest.md are history. (3) docs/agents/grok-bots/merge-steward.md :8 and grok-bot-fleet.md :111 are left on purpose: the Merge Steward bot checks the 35 pinned contexts by name, and making it require all 39 green would block every PR outside claude-slice/ because "Claude locked paths" always skips there. That is the open AGENTS.md section 11 skip question, Cheek's to settle. (4) RUNBOOK_CODEX_SCOPED_IDENTITY.md :67 tells an admin how to edit the deleted ruleset 20421416 (strict checks, squash); rewriting it is ruleset policy, not a count fix, so it is flagged, not changed. (5) Dated records (CURRENT_STATE blocks, HANDOFF_LOG, PUBLISH_READINESS, audits, architecture-contract, Chemdawg-era specs) stay as written.
tried_and_rejected: whole-file prettier on roster.md and loop-engineering.md (both already non-compliant on the base).
not_in_scope: #3204's files; the rulesets; code, schema, RLS, edge, auth; the guard hook strings in plugins/verdant-claude-mods/verdant-guard/hooks/rules.ts (code, Chemdawg-era).
commands: npx prettier@3 --check (runbook clean; roster and loop-engineering unformatted on the base, unchanged by this edit); git grep for pins on the edited lines in src/test, scripts, e2e (none in phase 1)
tests: phase 1 is docs only; phase 2 changes the pins in the same commit as the text.
files_touched: docs/agents/constitution/roster.md, docs/agents/loop-engineering.md, docs/production-only-verification-runbook.md, docs/agents/handoffs/REQUIRED-CHECKS-39-20261204.md, this file
files_remaining: phase 2 above (SENTINEL_BLOCK.md, the parity script and its test, CURRENT_STATE.md and its contract test, the 18-file Sentinel bump, AGENTS.md section 17)
blockers: Cheek's [UNLOCK] for scripts/check-sentinel-version-parity.mjs, scripts/check-sentinel-version-parity.test.mjs and, if he wants the grant record changed, src/test/current-state-claude-grants-contract.test.ts
open_questions: the AGENTS.md section 11 skip question (decides merge-steward.md and grok-bot-fleet.md)
gotchas: SENTINEL_BLOCK.md's three copies are pinned verbatim; changing one without the pins breaks the parity check. A change to SENTINEL_BLOCK.md needs the same Sentinel-Version bump as the 18 governance files.
links: #3201, #3204
artifacts: none
reviewer_seat: an eligible non-author reviewer seat per OWNERSHIP.md section 4.3; governance scope
```
