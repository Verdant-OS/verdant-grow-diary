# AI-AGENT-PROMPTS-20261225

```text
TASK AI-AGENT-PROMPTS-20261225  priority: P2  status: OPEN
goal: Align developer prompts with active review ownership and make evidence and output requirements explicit.
why: The builder named retired reviewers and requested a disabled action. The synthetic reviewers could omit required JSON fields. The other prompts lacked specific verification examples.
branch: codex/verdant-agent-prompts-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin codex/verdant-agent-prompts-20261225 verdant-grow-diary && git switch codex/verdant-agent-prompts-20261225 && git rev-parse HEAD
pr: NOT_MEASURED at local preparation
head_sha: NOT_MEASURED until pushed. Verify the branch on GitHub before review.
state: local only at preparation
current_step: Local prompt checks complete except for the four shell-dependent Grok tests.
next_action: Codex verifies the scoped diff, opens the draft and records the GitHub head. The Coordinator routes independent workflow review.
post_merge_check: Re-run the prompt and workflow tests on Linux and verify the builder routes through the Coordinator and the Grok hold is unchanged. Do not trigger model jobs for this check.
active_writer: Codex
decisions: Keep trigger conditions, commands, permissions, budgets, model choices and holds unchanged. Use current seat routing. Give each synthetic role an example validated against its output contract.
tried_and_rejected: A named reviewer and a comment from the read-only builder would go stale or conflict with permissions. No permission expansion.
commands: git diff --check. Run bunx vitest run src/test/claude-slice-path-guard.test.ts src/test/grok-review-workflow-safety.test.ts src/test/coderabbit-review-controls-contract.test.ts --reporter=dot and in spikes/cursor-sdk-local-orchestration run bunx vitest run test/agent-prompts.test.ts --reporter=dot.
local_evidence: Vitest 4.1.12 in Node mode with the four files and js-yaml resolved from the sibling checkout, 30 passed, 4 failed. Windows Git Bash failed at startup with NtCreateDirectoryObject 0xC0000022 in all four Grok shell tests. Parsed YAML comparison against the base passed for all three files after excluding only the edited instructions. git diff --check passed. Full suite, hosted CI and model outputs NOT_MEASURED.
files_touched: .github/workflows/claude-slices.yml, .github/workflows/grok-review.yml, .coderabbit.yaml, docs/agents/claude-slices.md, docs/lovable-prompt-bank.md, spikes/cursor-sdk-local-orchestration/src/agentFactory.ts, spikes/cursor-sdk-local-orchestration/test/agent-prompts.test.ts, docs/agents/handoffs/AI-AGENT-PROMPTS-20261225.md
files_remaining: none planned
blockers: Linux CI must verify the shell tests. Workflow changes require independent review and the founder's applicable per-head approval. Only the Merge Steward can enqueue.
open_questions: none for the prompt scope
gotchas: Grok review remains held. No live Cursor proof, Claude invocation, posting, spend or deployment is part of this slice.
links: https://github.com/Verdant-OS/verdant-grow-diary/tree/c981bbcb4156ca15e73e664894a001db76910333
artifacts: spikes/cursor-sdk-local-orchestration/test/agent-prompts.test.ts
reviewer_seat: pending Coordinator assignment to an available independent reviewer under OWNERSHIP section 4.3
reviewer_sha: NOT_MEASURED
session_state: Codex developer prompt workstream. No new routines or workflow runs initiated.
claimed_by: Codex, 2026-12-25 10:01 UTC
owner: Codex
last_updated: 2026-12-25 04:05 CT, by Codex
```
