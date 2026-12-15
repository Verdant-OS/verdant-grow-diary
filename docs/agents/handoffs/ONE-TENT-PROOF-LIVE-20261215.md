# ONE-TENT-PROOF-LIVE-20261215

```text
TASK ONE-TENT-PROOF-LIVE-20261215  priority: publish-gate  status: OPEN
goal: Make the authenticated One-Tent proof match the current manual snapshot and live pricing display while prohibiting checkout and approval.
why: The hosted proof expects missing manual VPD and sandbox pricing. The card derives VPD and the deployment preflight permits only a live bundle. A failed walk can leave its own test records.
branch: codex/one-tent-proof-live-contract-20261215
base: verdant-grow-diary @ 7a0eac1a34b27c3f9163dd4e995f934f827f13b3
checkout: git fetch origin codex/one-tent-proof-live-contract-20261215 verdant-grow-diary && git switch codex/one-tent-proof-live-contract-20261215 && git rev-parse HEAD
pr: see the open draft for this exact branch at https://github.com/Verdant-OS/verdant-grow-diary/pulls?q=head%3Acodex/one-tent-proof-live-contract-20261215
head_sha: read the draft head and verify against the current remote branch. This entry is part of the change itself.
state: draft only. No dispatch or production operation.
current_step: Independent review of all files and CI verification required. The older release checklist is not a current hosted receipt.
next_action: UK Cheese coordinates independent review of the changed test expectations and receipt schema at the full draft SHA. Execute the commands below on that SHA.
post_merge_check: Wait for the reviewed merge to be served. Owner verifies the separate empty disposable account before any separately approved proof. Only a first-attempt dispatch with that exact expected_sha is admissible. Capture every stage and cleanup. Reopen on a failure.
active_writer: Codex
decisions: Assert the calculated value from the manual pair before sensor seeding, including the source and origin. Require live pricing disclosure with no sandbox text. Receipt v5 rejects v4 results. Keep the checkout, approval, paid-model and device request fences.
tried_and_rejected: Do not bypass fixtures, edit payment mode, substitute the read-only account or count intercepted AI as model behavior.
commands: bunx vitest run src/test/one-tent-golden-path-objective-contract.test.ts src/test/one-tent-browser-proof-receipt.test.ts src/test/one-tent-authenticated-proof-workflow.test.ts src/test/tents-list-canonical-vpd.test.tsx src/test/tents-list-stored-and-calculated-vpd.test.tsx
commands: bun run typecheck && bun run lint && bunx vitest run
files_touched: e2e/one-tent-loop-golden-path-ui.spec.ts, src/test/one-tent-golden-path-objective-contract.test.ts, e2e/helpers/oneTentBrowserProofReceipt.ts, scripts/e2e/verify-one-tent-browser-proof-log.mjs, src/test/one-tent-browser-proof-receipt.test.ts, docs/one-tent-loop-golden-path.md, docs/agents/handoffs/ONE-TENT-PROOF-LIVE-20261215.md
review_followup: Require visible manual data and origin plus both pricing paragraphs. Hidden evidence must fail. Local assertion adapter 52 passed, simulated display cases 34 passed including uppercase manual badge and incorrect source, receipt CLI 55 passed. Recheck the new remote head. No independent acceptance yet.
files_remaining: none planned pending findings
blockers: Real CI and independent acceptance pending. Matthew owns test identity alignment and authorization for isolated production fixture creation, pending suggestion and cleanup. Do not run this walk on the owner or ordinary smoke accounts.
open_questions: Which empty test identity is confirmed for this run? Do not include account values in the review.
gotchas: Use an empty disposable profile displaying Fahrenheit. The AI response is intercepted and the approval control is observed only. Separate evidence is required for model behavior and the grower decision.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/2857 and https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/49600789249
artifacts: docs/one-tent-loop-golden-path.md and draft checks. No hosted acceptance artifact produced.
reviewer_seat: eligible non-contributing reviewer to be confirmed by UK Cheese
reviewer_sha: NOT_MEASURED
session_state: No running production jobs initiated. No publication or merge authorization.
claimed_by: Codex, 2026-12-15 18:03 UTC
owner: Codex
last_updated: 2026-12-15 12:10 CT, by Codex
```
