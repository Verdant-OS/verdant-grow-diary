# AI-AGENT-PROMPTS-20261225

```text
TASK AI-AGENT-PROMPTS-20261225  priority: P2  status: OPEN
goal: Align developer prompts with active review ownership and make evidence and output requirements explicit.
why: The builder named retired reviewers and requested a disabled action. The synthetic reviewers could omit required JSON fields. The other prompts lacked specific verification examples.
branch: codex/verdant-agent-prompts-20261225
base: verdant-grow-diary at 0693726d8e1b7e83392f07832f9c31a11a3a01ff
checkout: git fetch origin codex/verdant-agent-prompts-20261225 verdant-grow-diary && git switch codex/verdant-agent-prompts-20261225 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3291
head_sha: verify on GitHub after this handoff commit is pushed. Second merge head was 707bc1c9ff181df9ab2cb3224fe7a3013dabaf1d. Previous remote head was 41efc6d9594a64c47be0fc578d40d1cebb90faa0. Original expected head before bring-current was f64879477781761bf6dabbcafe923e6299c41b13.
state: Merged latest verdant-grow-diary twice with normal merge commits. First merge brought 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c. Base then advanced with dashboard redesign #3323 and Edit Plant tent fix #3326. Second merge brought 0693726d8e1b7e83392f07832f9c31a11a3a01ff. No conflicts either time. Not superseded: the eight PR files still differ from base.
current_step: Local typecheck, lint, spike validate, and locked workflow tests passed after the second merge. Push the second merge and this handoff, then wait for required CI at the new head.
next_action: Coordinator routes independent review at the new head. This PR is gated because it edits .github/workflows. Assignment for this bring-current: Seat A (Sour Diesel) for routine PRs and Seats A + C (Durban Poison) for gated PRs. Seat D is retired for this assignment. Never let a writer review its own change. Do not queue, merge, approve, or deploy from this slice.
post_merge_check: Re-run the prompt and workflow tests on Linux and verify the builder routes through the Coordinator and the Grok hold is unchanged. Do not trigger model jobs for this check.
active_writer: bring-current session on 2026-12-30, assigned to update this branch. Original slice writer remains Codex.
decisions: Keep trigger conditions, commands, permissions, budgets, model choices and holds unchanged. Do not edit the gated workflows beyond the prompt text already in this PR. Point routing at the Coordinator, OWNERSHIP.md section 4.3, and the roster. Do not name seats inside the gated workflow prompts. Do not edit src/test. Do not change lockfiles.
tried_and_rejected: A named reviewer and a comment from the read-only builder would go stale or conflict with permissions. No permission expansion. No further workflow edits after either merge.
commands: bun run typecheck. bun run lint. bunx vitest run src/test/claude-slice-path-guard.test.ts src/test/grok-review-workflow-safety.test.ts src/test/coderabbit-review-controls-contract.test.ts src/test/cursor-sdk-production-isolation-fence.test.ts --reporter=dot. In spikes/cursor-sdk-local-orchestration: bun run validate.
local_evidence: 2026-12-30 after second merge 707bc1c9ff181df9ab2cb3224fe7a3013dabaf1d. bun run typecheck PASS. bun run lint PASS with 0 errors and 3999 warnings. Spike validate PASS: 11 files, 95 tests. Locked workflow and isolation tests PASS: 4 files, 39 tests. Hosted CI at the new head NOT_MEASURED until the push. At previous head 41efc6d9594a64c47be0fc578d40d1cebb90faa0, required checks were 0 failed and 0 pending; the non-required push Secret scan failed on a base-range leak in src/test/ecowitt-http-receiver-guard.test.ts at commit 8f3bc0ad97121bcf49d5c66cf0844436e5a3b751, which this slice cannot edit.
files_touched: .github/workflows/claude-slices.yml, .github/workflows/grok-review.yml, .coderabbit.yaml, docs/agents/claude-slices.md, docs/lovable-prompt-bank.md, spikes/cursor-sdk-local-orchestration/src/agentFactory.ts, spikes/cursor-sdk-local-orchestration/test/agent-prompts.test.ts, docs/agents/handoffs/AI-AGENT-PROMPTS-20261225.md
files_remaining: none planned
blockers: Workflow changes require independent review and the founder's applicable per-head approval. Only the Merge Steward can enqueue. Roster and OWNERSHIP.md on base still list Reviewer D as active; this assignment says Seat D is retired. Report that conflict. Do not rewrite roster or OWNERSHIP in this slice.
open_questions: none for the prompt scope
gotchas: Grok review remains held. No live Cursor proof, Claude invocation, posting, spend or deployment is part of this slice. src/test is scorer-locked. Gated workflow diffs versus base remain prompt-text only. Push-event Secret scan re-scans the merge range and can fail on a leak already on base.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3291
artifacts: spikes/cursor-sdk-local-orchestration/test/agent-prompts.test.ts
reviewer_seat: pending Coordinator assignment. Gated PR: Seats A + C if available and independent. Previous exact-head verdicts at f64879477781761bf6dabbcafe923e6299c41b13 and 41efc6d9594a64c47be0fc578d40d1cebb90faa0 do not carry forward.
reviewer_sha: NOT_MEASURED at the new head
session_state: Bring-current on 2026-12-29/30. No new routines or workflow runs initiated. No paid APIs called.
claimed_by: Codex, 2026-12-25 10:01 UTC; bring-current assigned 2026-12-30
owner: Codex
last_updated: 2026-12-30 05:55 UTC, bring-current after second merge of verdant-grow-diary
```
