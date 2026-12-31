# AGENTS-MD-SPLIT-PR1

```text
TASK AGENTS-MD-SPLIT-PR1  priority: other  status: OPEN
goal: lock, version-check and govern nested instruction files before any AGENTS.md split moves rule text.
why: PR 1 of the AGENTS.md split is protection only. Nested AGENTS.md / CLAUDE.md / GEMINI.md files and four planned constitution docs must be path-locked and bump-checked like the root eighteen.
branch: cursor/agents-md-split-pr1-8f59
base: verdant-grow-diary
checkout: git fetch origin cursor/agents-md-split-pr1-8f59 verdant-grow-diary && git switch cursor/agents-md-split-pr1-8f59
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3351
head_sha: 77e00642012cf3b121e6862cc15e4f0c493956cc (handoff commit; YAML fix is b70efe37e6a9726c1af46f1efcf7fd99a1f9974e)
state: ready for review (owner marked ready)
current_step: YAML indent fix pushed; required CI must re-run at this head
next_action: wait for required CI at the pushed tip; do not queue or merge
post_merge_check: node scripts/check-sentinel-version-parity.mjs still reports Sentinel-Version OK across 18, and lockedPath("src/AGENTS.md") is true
active_writer: Cursor cloud agent on cursor/agents-md-split-pr1-8f59
decisions: (1) General any-depth lock for AGENTS.md, CLAUDE.md and GEMINI.md. (2) Explicit list for the four constitution docs, because a constitution/** glob would also lock roster.md, handoff-procedure.md and testing-standard.md. (3) Skip docs/agents/roles when discovering nested instruction files, because roles/claude.md and roles/gemini.md are already in the eighteen. (4) Nested CLAUDE.md bridges must be exactly @AGENTS.md. (5) GEMINI core appends nested AGENTS.md and existing constitution docs; none exist today, so the mirror stays byte-identical to AGENTS.md. (6) Version bump 2026-12-31.1 with no rule-text change.
tried_and_rejected: treating docs/agents/roles/claude.md as a nested CLAUDE.md bridge; that would fail the current tree.
not_changed: no nested AGENTS.md or CLAUDE.md files created; no rule text moved; src/test/claude-slice-path-guard.test.ts, src/test/check-bun-lockfile-policy.test.ts and src/test/sentinel-mirror-prettier-fence.test.ts untouched.
commands: node scripts/check-sentinel-version-parity.mjs; bun run test:sentinel-governance; bunx vitest run src/test/claude-slice-path-guard.test.ts src/test/claude-slice-nested-instruction-lock.test.ts src/test/sentinel-mirror-prettier-fence.test.ts --reporter=dot; bun run typecheck
files_touched: scripts/claude-slice-path-guard.cjs; .github/workflows/claude-slices.yml; scripts/check-sentinel-version-parity.mjs; scripts/check-sentinel-version-parity.test.mjs; scripts/sync-sentinel-mirror.mjs; .github/workflows/sentinel-version-parity.yml; docs/agents/OWNERSHIP.md; the eighteen governed files plus docs/agents/SENTINEL_BLOCK.md (version bump only); src/test/claude-slice-nested-instruction-lock.test.ts (new); this handoff
files_remaining: later split PRs create nested files and move rule text
blockers: none
open_questions: later split PRs that create nested AGENTS.md will make GEMINI.md's core include those files; src/test/sentinel-mirror-prettier-fence.test.ts currently requires GEMINI core to equal AGENTS.md and was out of scope for this PR
gotchas: owner unlock is for this PR only. Scorer unlocks live in git-ignored .claude/scorer-unlock.json
links: none yet
artifacts: none
reviewer_seat: none routed yet
reviewer_sha: none
session_state: owner marked the PR ready; do not queue or merge. Previous head ea943d609 failed required shards because claude-slices.yml was unparsable.
claimed_by: Cursor cloud agent, 2026-12-31
owner: Cursor cloud agent
last_updated: 2026-12-31
```
