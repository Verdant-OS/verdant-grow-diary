# AI evidence and response contracts

```text
TASK AI-EVIDENCE-20261225  priority: P1  status: OPEN
goal: Keep historical evidence separate, prevent ambiguous tent claims, and return validated views with human approval.
why: Duplicated history, mismatched output shapes and unguided source selection can waste credits or make the app show contradictory claims.
branch: codex/verdant-ai-evidence-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
checkout: git fetch origin codex/verdant-ai-evidence-20261225 verdant-grow-diary && git switch codex/verdant-ai-evidence-20261225 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3289 (draft)
head_sha: 8994d746d9babc83feb9077d77ddaa2cbb289e35 before the final replay repair. Use the full updated PR head for review.
active_writer: Codex
owner: Codex
claimed_by: Codex, 2026-12-25 10:15 UTC
state: Local synthetic verification complete. No deployed changes or provider calls.
current_step: Advisory findings repaired. Rerun full independent review at the new head. Hold for #3271 reconciliation.
next_action: Coordinator checks for duplicate requests and routes a full independent review. Re-run after any change to either overlapping handler, especially #3271.
reviewer_seat: pending assignment by UK Cheese to an eligible non-contributor under OWNERSHIP section 4.3
reviewer_sha: NOT_MEASURED
merge_owner: Merge Steward only after independent full-head approval, all required checks and applicable founder gates
post_merge_check: Re-run targeted cases on merged source, verify mirrored hashes. Separately authorized deployment must verify function versions, manual-source labeling, two-tent separation, Q&A citations, refund on failure and pending approval only.
decisions: Preserve provider defaults and wire contracts for clients. Compare model settings separately with the AI-PROMPT-PILOT-20261225 harness. The stricter selection and safety gates can abstain more often.
tried_and_rejected: A second model-generated diagnosis could disagree with the summary. Do not repeat the historical JSON or let the selector write its own public citations. No change to the signed request contract.
files_touched: src/lib/ai/postGrowReflectionPrompt.ts, postGrowReflectionAdapter.ts, aiDoctorReviewGroundingRules.ts, aiDoctorDiagnosisRules.ts, aiDoctorImportedHistoryPromptRules.ts, aiDoctorPromptAssembly.ts, cultivarQaFacts.ts, cultivarQaGrounding.ts, src/test/verdant-ai-evidence.test.ts, Edge handlers ai-coach, ai-cultivar-qa and ai-doctor-review, ai-coach/coachViews.test.ts, _shared/providerBody.ts, _shared/cultivarQaGrounding.ts, generated _shared/lib files and this handoff.
files_remaining: none pending review
blockers: Dependency security gate fails at the original draft and the clean deploy base. The Coordinator must route the shared dependency repair. Gated Edge and AI changes. No ready, merge or deployment authority. Live model quality, paid cost and latency NOT_MEASURED.
gotchas: The original allowance and daily cap still apply to templated replies. Approval drafts never actuate equipment. Never use a production key for a pilot.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3271
artifacts: tests below. No raw provider data.
last_updated: 2026-12-25 10:24 UTC, Codex
```

## Reproduction

```sh
node node_modules/vitest/vitest.mjs run --maxWorkers=4 --reporter=dot ai-doctor-prompt ai-doctor-imported-history ai-doctor-packet-csv-history ai-doctor-golden-eval post-grow-reflection cultivar-qa ai-coach- gemini-direct-review-fixes ai-doctor-review-grounding-edge ai-credit-replay-provider-boundary ai-doctor-diagnosis posthog-ai- verdant-ai-evidence v0-operating-loop-contract ai-doctor-review-grounding ai-doctor-review-request-packet ai-doctor-review-result
deno test --no-lock --allow-env --allow-read --unstable-sloppy-imports supabase/functions/ai-doctor-review/providerUsageWiring.test.ts supabase/functions/ai-doctor-review/stageTargetGrading.test.ts supabase/functions/_shared/geminiDirectChat.test.ts supabase/functions/ai-coach/photoDownloadRefund.test.ts supabase/functions/ai-cultivar-qa/grounding.test.ts scripts/ai-doctor-eval/runner_test.ts supabase/functions/ai-coach/coachViews.test.ts
node --max-old-space-size=8192 node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
node node_modules/eslint/bin/eslint.js src/lib/ai/postGrowReflectionPrompt.ts src/lib/aiDoctorDiagnosisRules.ts src/lib/aiDoctorImportedHistoryPromptRules.ts src/lib/aiDoctorPromptAssembly.ts src/lib/cultivarQa*.ts src/test/verdant-ai-evidence.test.ts supabase/functions/_shared/cultivarQaGrounding.ts supabase/functions/_shared/providerBody.ts supabase/functions/ai-coach/index.ts supabase/functions/ai-coach/coachViews.test.ts supabase/functions/ai-cultivar-qa/index.ts supabase/functions/ai-doctor-review/index.ts src/lib/aiDoctorReviewGroundingRules.ts src/lib/ai/postGrowReflectionAdapter.ts
node scripts/verify-edge-shared-in-sync.mjs
node scripts/check-no-src-lib-imports.mjs
git diff --check
```

671 Vitest and 73 Deno tests passed locally. Six synthetic pilot checks also passed on the repaired source. Type checking and targeted lint passed. Regenerate the manifest only through `node scripts/sync-edge-shared.mjs`. The declared scorer change is the generated manifest for the new helper dependencies and source hashes. No existing test was relaxed. The full build and production verification remain NOT_MEASURED.

A local application check of the two handler patches from #3271 at 6e23d55d14e3d4ccc8d2db045f2025e022c9616f passed. The patch was not applied. This does not prove that the combined behavior passes.

## Review follow-up

The advisory review identified missing finite-reading validation, old credited drafts without a reason and additional equipment instructions. The repaired path requires real numeric evidence, preserves safe historic drafts, drops unsafe optional drafts, and shares the clause-level safety guard. A negative caution and a command are tested separately. The second review flagged a factual irrigation log being treated as a command. The injected replay test now verifies that factual notes remain visible, commands are withheld, and a display-only guard never reverses a completed spend. The local reflection prompt follows the adapter's evidence minimum and directs the model to abstain when publication would fail the existing validator.

At the initial head, https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51769124709 failed the dependency scan. On an unmodified detached checkout of the pinned base, node scripts/check-dependency-security.mjs returned the same findings for axios, domutils, hono and parse5. No dependency, exception or gate changes in this PR.
