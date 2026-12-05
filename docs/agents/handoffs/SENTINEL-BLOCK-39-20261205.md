# SENTINEL-BLOCK-39-20261205

```text
TASK SENTINEL-BLOCK-39-20261205  priority: P3  status: OPEN
goal: the remaining operative docs outside #3201 and #3204 stop saying 35/35 required checks or that the queue squashes, including docs/agents/SENTINEL_BLOCK.md.
why: Cheek picked "Separate PR" (main chat, 2026-12-05 02:59 UTC) for the SENTINEL_BLOCK.md fix and "wider" (2026-12-05 05:20 UTC) for its scope. Live (read 2026-12-04, established fact): rulesets 24445196 (35 ci.yml contexts, merge queue method MERGE) and 26731444 (4 more) require 39 contexts; 20421416 returns 404.
branch: claude/sentinel-block-39-1796448079
base: verdant-grow-diary at 4f576bfdf486cd6842923f262dc144bf04afd651 (#3197)
pr: opened as a draft right after this commit; read the number from the branch.
head_sha: the commit that adds this line. Re-read the head from the PR before resuming.
state: ready for review. Phase 1 (no locked file): docs/agents/constitution/roster.md :112 and the merge-gate bullet (39, both rulesets), docs/agents/loop-engineering.md :131 (39), docs/production-only-verification-runbook.md :51 (39), and the close of REQUIRED-CHECKS-39-20261204.md (#3201 merged as 31766d98). Phase 2, per Cheek's spec (main chat 2026-12-05 05:24 UTC), is in this head: SENTINEL_BLOCK.md :24 :56 :92 and the SENTINEL_BLOCK_PINS in the parity script and its test (35/35 -> all 39); CURRENT_STATE.md bounded-merge grant (squash -> merge method MERGE; 35/35 -> the 39 required checks) with its contract test; HANDOFF_PROTOCOL.md :211 (all 39); release-topology spec :182 and :834-839 now past tense; Sentinel-Version 2026-12-05.1 on the 18 governance files and SENTINEL_BLOCK.md with an AGENTS.md section 17 entry.
current_step: CI at the head, then review.
next_action: (1) Cheek's typed [UNLOCK] at this head SHA naming scripts/check-sentinel-version-parity.mjs, scripts/check-sentinel-version-parity.test.mjs and src/test/current-state-claude-grants-contract.test.ts; (2) an eligible non-author reviewer at the exact head; (3) Cheek's merge yes at that SHA; the Merge Steward queues.
active_writer: Claude thread session (main chat task "Update the required-check list to the live 39")
decisions: (1) HANDOFF_PROTOCOL.md :211 changed on Cheek's spec although it sits under "the prior routing text, kept word for word"; README.md :111 is left (he did not name it). (2) roster.md :155 (Harvest's recorded gates) and roles chemdawg.md, harvest.md are history. (3) docs/agents/grok-bots/merge-steward.md :8 and grok-bot-fleet.md :111 are left on purpose: the Merge Steward bot checks the 35 pinned contexts by name, and making it require all 39 green would block every PR outside claude-slice/ because "Claude locked paths" always skips there. That is the open AGENTS.md section 11 skip question, Cheek's to settle. (4) RUNBOOK_CODEX_SCOPED_IDENTITY.md :67 tells an admin how to edit the deleted ruleset 20421416 (strict checks, squash); rewriting it is ruleset policy, not a count fix, so it is flagged, not changed. (5) CURRENT_STATE.md :38 (Matthew's 2026-10-03 merge rule: 35/35 and --squash) is outside the 2026-10-20 grant record Cheek named, so it is left and flagged. (6) Dated records (CURRENT_STATE blocks, HANDOFF_LOG, PUBLISH_READINESS, audits, architecture-contract, Chemdawg-era specs) stay as written.
tried_and_rejected: whole-file prettier on roster.md and loop-engineering.md (both already non-compliant on the base); AGENTS.md, GEMINI.md and the parity script and test were already non-compliant on the base too and were not reformatted.
not_in_scope: #3204's files; the rulesets; code, schema, RLS, edge, auth; the guard hook strings in plugins/verdant-claude-mods/verdant-guard/hooks/rules.ts (code, Chemdawg-era).
commands: npx prettier@3 --check (runbook clean; roster and loop-engineering unformatted on the base, unchanged by this edit); git grep for pins on the edited lines in src/test, scripts, e2e (none in phase 1)
tests: RED: with SENTINEL_BLOCK.md changed and the old pins, the parity check failed on 3 missing moved copies; with the old CURRENT_STATE text and the new contract test, bun test failed 2 of 4. GREEN: parity check OK at 2026-12-05.1 across 18 files; node --test parity test 38/38; contract test 4/4 (bun test, no node_modules here); loop-engineering-doc 17/17. Full vitest in CI.
files_touched: docs/agents/constitution/roster.md, docs/agents/loop-engineering.md, docs/production-only-verification-runbook.md, docs/agents/handoffs/REQUIRED-CHECKS-39-20261204.md, docs/agents/SENTINEL_BLOCK.md, scripts/check-sentinel-version-parity.mjs, scripts/check-sentinel-version-parity.test.mjs, docs/agents/CURRENT_STATE.md, src/test/current-state-claude-grants-contract.test.ts, docs/agents/HANDOFF_PROTOCOL.md, docs/specs/release-topology-specification.md, AGENTS.md and the 18-file Sentinel-Version bump, this file
files_remaining: none
blockers: Cheek's typed [UNLOCK] at the pushed head for the 3 locked files
open_questions: the AGENTS.md section 11 skip question (decides merge-steward.md and grok-bot-fleet.md)
gotchas: SENTINEL_BLOCK.md's three copies are pinned verbatim; changing one without the pins breaks the parity check. A change to SENTINEL_BLOCK.md needs the same Sentinel-Version bump as the 18 governance files.
links: #3201, #3204
artifacts: none
reviewer_seat: an eligible non-author reviewer seat per OWNERSHIP.md section 4.3; governance scope
```
