# AI evidence and response contracts

```text
TASK AI-EVIDENCE-20261225  priority: P1  status: OPEN
goal: Keep historical evidence separate, prevent ambiguous tent claims, and return validated views with human approval.
why: Duplicated history, mismatched output shapes and unguided source selection can waste credits or make the app show contradictory claims.
branch: codex/verdant-ai-evidence-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin codex/verdant-ai-evidence-20261225 verdant-grow-diary && git switch codex/verdant-ai-evidence-20261225 && git rev-parse HEAD
pr: see draft on this branch. Verify the pull request head SHA and checks again before further work.
head_sha: c981bbcb4156ca15e73e664894a001db76910333 before first push. The PR body records the pushed head.
active_writer: Codex
owner: Codex
claimed_by: Codex, 2026-12-25 10:15 UTC
state: Local synthetic verification complete. No deployed changes or provider calls.
current_step: Publish as draft for independent review. Keep behind #3271 until reconciled.
next_action: Coordinator checks for duplicate requests and routes a full independent review. Re-run after any change to either overlapping handler, especially #3271.
reviewer_seat: pending assignment by UK Cheese to an eligible non-contributor under OWNERSHIP section 4.3
reviewer_sha: NOT_MEASURED
merge_owner: Merge Steward only after independent full-head approval, all required checks and applicable founder gates
post_merge_check: Re-run targeted cases on merged source, verify mirrored hashes. Separately authorized deployment must verify function versions, manual-source labeling, two-tent separation, Q&A citations, refund on failure and pending approval only.
decisions: Preserve provider defaults and wire contracts for clients. Compare model settings separately with the AI-PROMPT-PILOT-20261225 harness. The stricter selection and safety gates can abstain more often.
tried_and_rejected: A second model-generated diagnosis could disagree with the summary. Do not repeat the historical JSON or let the selector write its own public citations. No change to the signed request contract.
files_touched: src/lib/ai/postGrowReflectionPrompt.ts, aiDoctorDiagnosisRules.ts, aiDoctorImportedHistoryPromptRules.ts, aiDoctorPromptAssembly.ts, cultivarQaFacts.ts, cultivarQaGrounding.ts, src/test/verdant-ai-evidence.test.ts, Edge handlers ai-coach, ai-cultivar-qa and ai-doctor-review, ai-coach/coachViews.test.ts, _shared/providerBody.ts, _shared/cultivarQaGrounding.ts, generated _shared/lib files and this handoff.
files_remaining: none pending review
blockers: Gated Edge and AI changes. No ready, merge or deployment authority. Live model quality, paid cost and latency NOT_MEASURED.
gotchas: The original allowance and daily cap still apply to templated replies. Approval drafts never actuate equipment. Never use a production key for a pilot.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3271
artifacts: tests below. No raw provider data.
last_updated: 2026-12-25 10:15 UTC, Codex
```

## Reproduction

```sh
node node_modules/vitest/vitest.mjs run --maxWorkers=4 --reporter=dot ai-doctor-prompt ai-doctor-imported-history ai-doctor-packet-csv-history ai-doctor-golden-eval post-grow-reflection cultivar-qa ai-coach- gemini-direct-review-fixes ai-doctor-review-grounding-edge ai-credit-replay-provider-boundary ai-doctor-diagnosis posthog-ai- verdant-ai-evidence v0-operating-loop-contract
deno test --no-lock --allow-env --allow-read --unstable-sloppy-imports supabase/functions/ai-doctor-review/providerUsageWiring.test.ts supabase/functions/ai-doctor-review/stageTargetGrading.test.ts supabase/functions/_shared/geminiDirectChat.test.ts supabase/functions/ai-coach/photoDownloadRefund.test.ts supabase/functions/ai-cultivar-qa/grounding.test.ts scripts/ai-doctor-eval/runner_test.ts supabase/functions/ai-coach/coachViews.test.ts
node --max-old-space-size=8192 node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
node node_modules/eslint/bin/eslint.js src/lib/ai/postGrowReflectionPrompt.ts src/lib/aiDoctorDiagnosisRules.ts src/lib/aiDoctorImportedHistoryPromptRules.ts src/lib/aiDoctorPromptAssembly.ts src/lib/cultivarQa*.ts src/test/verdant-ai-evidence.test.ts supabase/functions/_shared/cultivarQaGrounding.ts supabase/functions/_shared/providerBody.ts supabase/functions/ai-coach/index.ts supabase/functions/ai-coach/coachViews.test.ts supabase/functions/ai-cultivar-qa/index.ts supabase/functions/ai-doctor-review/index.ts
node scripts/verify-edge-shared-in-sync.mjs
node scripts/check-no-src-lib-imports.mjs
git diff --check
```

545 Vitest and 71 Deno tests passed locally. Type checking and targeted lint passed. Regenerate the manifest only through `node scripts/sync-edge-shared.mjs`. The declared scorer change is the generated manifest for the new helper dependencies and source hashes. No existing test was relaxed. The full build and production verification remain NOT_MEASURED.

A local application check of the two handler patches from #3271 at 6e23d55d14e3d4ccc8d2db045f2025e022c9616f passed. The patch was not applied. This does not prove that the combined behavior passes.
