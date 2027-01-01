# AGENTS-MD-SPLIT-PR1

```text
TASK AGENTS-MD-SPLIT-PR1  priority: other  status: OPEN
goal: lock, version-check and govern nested instruction files before any AGENTS.md split moves rule text.
why: PR 1 of the AGENTS.md split is protection only. Nested AGENTS.md / CLAUDE.md / GEMINI.md files and four planned constitution docs must be path-locked and bump-checked like the root eighteen.
branch: cursor/agents-md-split-pr1-8f59
base: verdant-grow-diary
checkout: git fetch origin cursor/agents-md-split-pr1-8f59 verdant-grow-diary && git switch cursor/agents-md-split-pr1-8f59
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3351
head_sha: 215d5a95b0816a2e845f87ad5cadf1b8965dcb39. Confirm the live PR head after push; a commit cannot name the SHA created by writing that SHA into this file. Seat A reviewed 6954ebe4f78f7501fd82e83f66d0abe079264b7a.
state: ready for review (owner marked ready)
current_step: required CI at 6954ebe4f78f7501fd82e83f66d0abe079264b7a settled at 38 success and 1 expected skip (Claude locked paths). Seat A failed that head on stale PR-body and handoff text only. This commit updates that text. Required CI on the new head must be read after it settles.
next_action: require Seat A and Seat C exact-head PASS at the new head, then Cheeko's own-words yes naming #3351 and the full SHA, plus mcheekostick-web approval. No queue or merge without those.
post_merge_check: node scripts/check-sentinel-version-parity.mjs still reports Sentinel-Version OK across 18, and lockedPath("src/AGENTS.md") is true
active_writer: Cursor cloud agent on cursor/agents-md-split-pr1-8f59
decisions: (1) General any-depth lock for AGENTS.md, CLAUDE.md and GEMINI.md. (2) Explicit list for the four constitution docs, because a constitution/** glob would also lock roster.md, handoff-procedure.md and testing-standard.md. (3) Skip docs/agents/roles when discovering nested instruction files, because roles/claude.md and roles/gemini.md are already in the eighteen. (4) Nested CLAUDE.md bridges must be exactly @AGENTS.md. (5) GEMINI core appends nested AGENTS.md and existing constitution docs; none exist today, so the mirror stays byte-identical to AGENTS.md. (6) Version bump 2026-12-31.1 with no rule-text change.
tried_and_rejected: treating docs/agents/roles/claude.md as a nested CLAUDE.md bridge; that would fail the current tree.
not_changed: no nested AGENTS.md or CLAUDE.md files created; no rule text moved; src/test/claude-slice-path-guard.test.ts, src/test/check-bun-lockfile-policy.test.ts and src/test/sentinel-mirror-prettier-fence.test.ts untouched. This follow-up changes only this handoff file.
commands: node scripts/check-sentinel-version-parity.mjs; bun run test:sentinel-governance; bunx vitest run src/test/claude-slice-path-guard.test.ts src/test/claude-slice-nested-instruction-lock.test.ts src/test/sentinel-mirror-prettier-fence.test.ts --reporter=dot; bun run typecheck
files_touched: scripts/claude-slice-path-guard.cjs; .github/workflows/claude-slices.yml; scripts/check-sentinel-version-parity.mjs; scripts/check-sentinel-version-parity.test.mjs; scripts/sync-sentinel-mirror.mjs; .github/workflows/sentinel-version-parity.yml; docs/agents/OWNERSHIP.md; the eighteen governed files plus docs/agents/SENTINEL_BLOCK.md (version bump only); src/test/claude-slice-nested-instruction-lock.test.ts (new); this handoff
files_remaining: later split PRs create nested files and move rule text
blockers: none
open_questions: later split PRs that create nested AGENTS.md will make GEMINI.md's core include those files; src/test/sentinel-mirror-prettier-fence.test.ts currently requires GEMINI core to equal AGENTS.md and was out of scope for this PR
gotchas: owner unlock is for this PR only. Scorer unlocks live in git-ignored .claude/scorer-unlock.json. Base verdant-grow-diary moved to 979571dd84d3051f52522552bb3c2dc4fa40ea2b; the branch still merges cleanly, so the base was not merged in.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3351#pullrequestreview-6583757078
artifacts: none
reviewer_seat: Seat A FAIL at 6954ebe4f78f7501fd82e83f66d0abe079264b7a (P2:4, P3:1). Seat C exact-head PASS is still required at the new head.
reviewer_sha: 6954ebe4f78f7501fd82e83f66d0abe079264b7a
session_state: owner marked the PR ready; do not queue or merge. mcheekostick-web APPROVED 6954ebe4f78f7501fd82e83f66d0abe079264b7a; that approval does not carry to a new head. Cheeko's own-words yes naming #3351 and the full SHA is still required.
claimed_by: Cursor cloud agent, 2026-12-31
owner: Cursor cloud agent
last_updated: 2027-01-01
```
