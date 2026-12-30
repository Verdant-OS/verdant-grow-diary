# AI-AGENT-PROMPTS-20261225

```text
TASK AI-AGENT-PROMPTS-20261225  priority: P2  status: OPEN
goal: Align developer prompts with active review ownership and make evidence and output requirements explicit.
why: The builder named retired reviewers and requested a disabled action. The synthetic reviewers could omit required JSON fields. The other prompts lacked specific verification examples.
branch: codex/verdant-agent-prompts-20261225
base: merged verdant-grow-diary at 0693726d8e1b7e83392f07832f9c31a11a3a01ff. Live base tip at this handoff write is 50010d838bcb6472ec34cacaef7a2e3828328881, committed 2026-12-30T05:20:32Z, before the second merge. GitHub reports the PR mergeable against that tip. The branch is not remerged solely because base moved.
checkout: git fetch origin codex/verdant-agent-prompts-20261225 verdant-grow-diary && git switch codex/verdant-agent-prompts-20261225 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3291
head_sha: verify on GitHub after this handoff commit is pushed. Reviewed head was da0f3093c7b6828ae31fef4af66fff59b0a15bb6. Second merge was 707bc1c9ff181df9ab2cb3224fe7a3013dabaf1d. First merge was 648f7c4d32644ac27e280727abb80b149d21ca43. Original expected head before bring-current was f64879477781761bf6dabbcafe923e6299c41b13.
state: Two normal merge commits, no conflicts. First merge at 2026-12-30T05:14:50Z took 36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c. 0693726d8e1b7e83392f07832f9c31a11a3a01ff was already committed on base at 2026-12-30T05:08:48Z, so that merge did not take the tip of the time. Second merge at 2026-12-30T05:50:28Z took 0693726d8e1b7e83392f07832f9c31a11a3a01ff. 50010d838bcb6472ec34cacaef7a2e3828328881 was already committed on base at 2026-12-30T05:20:32Z, so that merge also did not take the tip of the time. Not superseded: the eight PR files still differ from the merged base.
current_step: Seat C pre-review at 95a52d0a7aa45fb8bf085be019c97488ae1ce02a found last_updated later than that commit, and docs/agents/claude-slices.md still said the builder can post through the tracking comment. This commit drops the clock time and makes that doc match the no-comment rule. Push this correction, then wait for required CI at the new head.
next_action: After the new head is pushed and required CI is green, freeze the branch. Coordinator routes a new exact-head review. This PR is gated because it edits .github/workflows. Assignment: Seat A (Sour Diesel) for routine PRs and Seats A + C (Durban Poison) for gated PRs. Seat D is retired for this assignment. Never let a writer review its own change. Do not queue, merge, approve, or deploy from this slice. Do not merge base again unless GitHub reports the PR not mergeable.
post_merge_check: Re-run the prompt and workflow tests on Linux and verify the builder routes through the Coordinator and the Grok hold is unchanged. Do not trigger model jobs for this check.
active_writer: bring-current session on 2026-12-30, assigned to update this branch. Original slice writer remains Codex.
decisions: Keep trigger conditions, commands, permissions, budgets, model choices and holds unchanged. Do not edit the gated workflows beyond the prompt text already in this PR. Point routing at the Coordinator, OWNERSHIP.md section 4.3, and the roster. Do not name seats inside the gated workflow prompts. Do not edit src/test. Do not change lockfiles. Do not add the optional P3 workflow-text pin in this correction.
tried_and_rejected: A named reviewer and a comment from the read-only builder would go stale or conflict with permissions. No permission expansion. No further workflow edits after either merge. No base remerge after the freeze instruction, because GitHub reports MERGEABLE.
commands: bun run typecheck. bun run lint. bunx vitest run src/test/claude-slice-path-guard.test.ts src/test/grok-review-workflow-safety.test.ts src/test/coderabbit-review-controls-contract.test.ts src/test/cursor-sdk-production-isolation-fence.test.ts --reporter=dot. In spikes/cursor-sdk-local-orchestration: bun run validate.
local_evidence: 2026-12-30 after second merge 707bc1c9ff181df9ab2cb3224fe7a3013dabaf1d. bun run typecheck PASS. bun run lint PASS with 0 errors and 3999 warnings. Spike validate PASS: 11 files, 95 tests. Locked workflow and isolation tests PASS: 4 files, 39 tests. Hosted CI at da0f3093c7b6828ae31fef4af66fff59b0a15bb6: required checks 38 passed, 0 failed, 1 skipped (Claude locked paths). All checks 92 total, 77 successful, 0 failed, 15 skipped. Hosted CI at the correction head is NOT_MEASURED until that push.
files_touched: .github/workflows/claude-slices.yml, .github/workflows/grok-review.yml, .coderabbit.yaml, docs/agents/claude-slices.md, docs/lovable-prompt-bank.md, spikes/cursor-sdk-local-orchestration/src/agentFactory.ts, spikes/cursor-sdk-local-orchestration/test/agent-prompts.test.ts, docs/agents/handoffs/AI-AGENT-PROMPTS-20261225.md
files_remaining: none planned
blockers: Workflow changes require independent review and the founder's applicable per-head approval. Only the Merge Steward can enqueue. Roster and OWNERSHIP.md on base still list Reviewer D as active; this assignment says Seat D is retired. Report that conflict. Do not rewrite roster or OWNERSHIP in this slice. Seat A FAIL at da0f3093c7b6828ae31fef4af66fff59b0a15bb6 does not carry forward.
open_questions: none for the prompt scope
gotchas: Grok review remains held. No live Cursor proof, Claude invocation, posting, spend or deployment is part of this slice. src/test is scorer-locked. Gated workflow diffs versus base remain prompt-text only. A fetch of origin/verdant-grow-diary can lag the commit already on the remote, so "latest" must be checked against commit times, not only the SHA a fetch returned.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3291
artifacts: spikes/cursor-sdk-local-orchestration/test/agent-prompts.test.ts
reviewer_seat: Seat A reviewed da0f3093c7b6828ae31fef4af66fff59b0a15bb6 and returned FAIL, P0:0 P1:0 P2:3 P3:1. A new exact-head review is required after this correction. Gated PR: Seats A + C if available and independent.
reviewer_sha: da0f3093c7b6828ae31fef4af66fff59b0a15bb6 FAIL. New head NOT_MEASURED.
session_state: Bring-current on 2026-12-29/30. No new routines or workflow runs initiated. No paid APIs called.
claimed_by: Codex, 2026-12-25 10:01 UTC; bring-current assigned 2026-12-30
owner: Codex
last_updated: 2026-12-30, docs corrected after Seat C pre-review
```
