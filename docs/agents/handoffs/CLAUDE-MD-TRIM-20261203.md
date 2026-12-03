# CLAUDE-MD-TRIM-20261203

```text
TASK CLAUDE-MD-TRIM-20261203  priority: other  status: OPEN
goal: Stop loading content into every Claude session that `ls` reproduces. CLAUDE.md drops the top-level directory map, the `src/` layout table and a repeated lockfile sentence; the two tables move to docs/codebase-map.md §0. No rule, gate, trap or prohibition changes.
why: Matthew ran /doctor on 2026-12-03 and asked for this trim. CLAUDE.md is always loaded; the cut is 27,725 → 24,232 bytes (about 870 est. tokens per session). #2939 had already removed the file counts and the duplicated Sentinel paragraph, so this is the remainder.
branch: claude/claude-md-trim
base: verdant-grow-diary
checkout: git fetch origin claude/claude-md-trim verdant-grow-diary && git switch claude/claude-md-trim
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3161
head_sha: 4856a0b834eef9a7264f631de19bf57edf53c909 (content checkpoint, observed on origin/claude/claude-md-trim 2026-12-03 after push; base f1f57990a926c1cbf631fa80c73ea63782447b43). The next commit changes only this handoff entry; its own SHA cannot be written here, so compare the fetched head against this checkpoint as its parent.
state: implemented, pushed as draft.
current_step: draft PR open; CI pending.
next_action: route an independent exact-head review (not this Claude session); then Matthew's per-item yes at that exact head.
post_merge_check: NOT_APPLICABLE (instruction-file change; no runtime behavior). Next Claude session start loads the shorter CLAUDE.md and returns a SENTINEL_ACK at 2026-12-03.1.
active_writer: Claude (this /doctor session)
decisions: Kept the Stack table, publisher warning, layering drift notes, routing, compat shim, daily commands block, testing conventions, traps and merge path, because each carries a gotcha the code does not teach. Moved, not deleted, the two maps so docs/codebase-map.md stays the inventory home. Sentinel bumped to 2026-12-03.1 across all eighteen files plus SENTINEL_BLOCK.md via sync-sentinel-mirror.mjs; changelog entry added to AGENTS.md §17.
tried_and_rejected: The /doctor estimate of ~5k tokens came from a stale local checkout; #2939 had already landed most of it. Matthew chose the smaller trim.
commands: node scripts/sync-sentinel-mirror.mjs --set-version=2026-12-03.1; node scripts/check-sentinel-version-parity.mjs origin/verdant-grow-diary; node --test scripts/check-sentinel-version-parity.test.mjs; node scripts/sync-sentinel-mirror.mjs --check; node scripts/assert-docs-safety.mjs
files_touched: CLAUDE.md; AGENTS.md; GEMINI.md; .grok/rules/verdant-grok-role.md; docs/agents/README.md; docs/agents/HANDOFF_PROTOCOL.md; docs/agents/SENTINEL_BLOCK.md; docs/agents/roles/*.md (12, version line only); docs/codebase-map.md; this file
files_remaining: none
blockers: Independent exact-head review and Matthew's per-item yes. Vitest (src/test/sentinel-mirror-prettier-fence.test.ts, src/test/required-check-audit-rules.test.ts) was not run locally because the checkout has no node_modules; CI covers it.
open_questions: none
gotchas: A change to SENTINEL_BLOCK.md or START_HERE.md also needs the bump (2026-11-20.2); START_HERE.md was not changed.
links: none
artifacts: local results: parity OK 18 files at 2026-12-03.1; sentinel governance node tests 38 passed / 0 failed / 0 skipped; mirror --check in sync; docs safety PASS (3 scanners).
reviewer_seat: not requested
reviewer_sha: NOT_MEASURED
session_state: no production access; no merge, queue or publish authority used.
claimed_by: Claude, 2026-12-03
owner: Claude
last_updated: 2026-12-03, by Claude
```
