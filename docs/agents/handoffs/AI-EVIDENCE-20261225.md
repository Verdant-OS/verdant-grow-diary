# AI evidence and response contracts

```text
TASK AI-EVIDENCE-20261225  priority: P1  status: OPEN
goal: Keep historical evidence separate, prevent ambiguous tent claims, and return validated views with human approval.
why: Duplicated history, mismatched output shapes and unguided source selection can waste credits or make the app show contradictory claims.
branch: codex/verdant-ai-evidence-20261225
base: verdant-grow-diary at 50010d838bcb6472ec34cacaef7a2e3828328881
checkout: git fetch origin codex/verdant-ai-evidence-20261225 verdant-grow-diary && git switch codex/verdant-ai-evidence-20261225 && git rev-parse HEAD
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3289
head_sha: confirm with git rev-parse HEAD on this branch after the handoff SHA pin. The preceding commit is fd1101e604b246b2e911743ff9636eded4683654.
active_writer: Codex
owner: Codex
claimed_by: Codex, 2026-12-25 10:15 UTC
state: The safety table in src/test/verdant-ai-evidence-safety-table.test.ts passed locally. Required checks for this head are the checks reported on that head. No deployed changes or provider calls.
current_step: See the required checks on the head. Earlier reviews are void once the head moves.
next_action: Coordinator routes a full independent review of the pushed head. Do not queue, merge, approve, deploy, or set secrets from this branch.
reviewer_seat: pending assignment by UK Cheese to an eligible non-contributor under OWNERSHIP section 4.3
reviewer_sha: NOT_MEASURED
merge_owner: Merge Steward only after independent full-head approval, all required checks and applicable founder gates
post_merge_check: Re-run targeted cases on merged source, verify mirrored hashes. Separately authorized deployment must verify function versions, manual-source labeling, two-tent separation, Q&A citations, refund on failure and pending approval only.
decisions: Preserve provider defaults and wire contracts for clients. Compare model settings separately with the AI-PROMPT-PILOT-20261225 harness. The stricter selection and safety gates can abstain more often.
tried_and_rejected: A second model-generated diagnosis could disagree with the summary. Do not repeat the historical JSON or let the selector write its own public citations. No change to the signed request contract.
files_touched: .github/workflows/ci.yml, src/lib/ai/postGrowReflectionPrompt.ts, postGrowReflectionAdapter.ts, aiDoctorReviewGroundingRules.ts, aiDoctorDiagnosisRules.ts, aiDoctorImportedHistoryPromptRules.ts, aiDoctorPromptAssembly.ts, cultivarQaFacts.ts, cultivarQaGrounding.ts, src/test/verdant-ai-evidence.test.ts, src/test/verdant-ai-evidence-review-fixes.test.ts, src/test/verdant-ai-evidence-review-followup.test.ts, src/test/verdant-ai-evidence-safety-table.test.ts, Edge handlers ai-coach, ai-cultivar-qa and ai-doctor-review, ai-coach/coachViews.test.ts, _shared/providerBody.ts, _shared/cultivarQaGrounding.ts, generated _shared/lib files and this handoff.
files_remaining: none pending review
blockers: See the required checks on the head. Gated Edge and AI changes. No ready, merge or deployment authority. Live model quality, paid cost and latency NOT_MEASURED.
gotchas: Deterministic Cultivar QA template answers return before the daily-cap consume. Approval drafts never actuate equipment. Never use a production key for a pilot.
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3271
artifacts: tests below. No raw provider data.
last_updated: 2026-12-30 13:21:20 UTC, coach classifier quote, phrasal, lead-in, and runoff repair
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

671 Vitest and 73 Deno tests passed locally. Six synthetic pilot checks also passed on the repaired source. Type checking and targeted lint passed. Regenerate the manifest only through `node scripts/sync-edge-shared.mjs`. The locked files modified by this PR are `.github/workflows/ci.yml` and `supabase/functions/_shared/lib/.sync-manifest.json`. `src/test/verdant-ai-evidence.test.ts`, `src/test/verdant-ai-evidence-review-fixes.test.ts`, `src/test/verdant-ai-evidence-review-followup.test.ts`, `src/test/verdant-ai-evidence-safety-table.test.ts`, and `supabase/functions/ai-coach/coachViews.test.ts` are files this PR added. No existing locked test was edited. The full build and production verification remain NOT_MEASURED.

A local application check of the two handler patches from #3271 at 6e23d55d14e3d4ccc8d2db045f2025e022c9616f passed. The patch was not applied. This does not prove that the combined behavior passes.

## Review follow-up

The advisory review identified missing finite-reading validation, old credited drafts without a reason and additional equipment instructions. The repaired path requires real numeric evidence, preserves safe historic drafts, drops unsafe optional drafts, and shares the clause-level safety guard. A negative caution and a command are tested separately. The second review flagged a factual irrigation log being treated as a command. The injected replay test now verifies that factual notes remain visible, commands are withheld, and a display-only guard never reverses a completed spend. The local reflection prompt follows the adapter's evidence minimum and directs the model to abstain when publication would fail the existing validator.

At the initial head, https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51769124709 failed the dependency scan. On an unmodified detached checkout of the pinned base, node scripts/check-dependency-security.mjs returned the same findings for axios, domutils, hono and parse5. No dependency, exception or gate changes in this PR.

## Bring-current, 2026-12-29 to 2026-12-30

The expected pre-merge head `79f2af9018f8d1a81a54f922e075790fec6e5aa7` matched. The branch was not superseded: `verdant-grow-diary` still lacked this PR's evidence, Coach-view, and Cultivar QA grounding work. `#3271` had only added Gemini reply-length caps on the overlapping Coach and Doctor handlers.

Two normal merge commits brought the branch current. The first merged `36f276ff1eff9ad3bd8066eefa33fbb6d8d10a1c`. The second merged `0693726d8e1b7e83392f07832f9c31a11a3a01ff` after the deploy branch moved. Neither merge produced conflict markers. Git auto-merged `supabase/functions/ai-coach/index.ts` and `supabase/functions/ai-doctor-review/index.ts`, keeping both the `#3271` `max_tokens` caps and this PR's validation, timeout, and `readJsonUntilAbort` behavior.

Post-merge repairs, without editing any locked `src/test/` file other than leaving `src/test/verdant-ai-evidence.test.ts` unchanged:

- Doctor now checks `upstream.status === 402` and `429` before the first `if (!upstream.ok)`, and still clears the provider timer and cancels the error body on those paths. The success path still keeps the timeout until JSON is read.
- The bounded history block still sends each average once as `avg=…`, and now also includes the JSON token `"avg":…` so the existing CSV full-chain pin can see the same averages without restoring the duplicated historical JSON packet.
- `supabase/functions/ai-coach/coachViews.test.ts` is named by the existing CI Deno step in `.github/workflows/ci.yml`. That workflow path was declared with `node scripts/scorer-lock.mjs --unlock` because the execution-manifest scorer requires every committed Deno test to be executed.
- `node scripts/sync-edge-shared.mjs` regenerated `supabase/functions/_shared/lib/lib/aiDoctorImportedHistoryPromptRules.ts` and `.sync-manifest.json`. `node scripts/verify-edge-shared-in-sync.mjs` reported 113 mirrored files in sync.

Local results after the second merge: `bun run typecheck` passed; `bun run lint` reported 0 errors; the PR Vitest filter passed 82 files and 723 tests; the previously failing files `test-execution-manifest`, `csv-history-ai-doctor-full-chain`, `ai-credit-transport-unification`, and `verdant-ai-evidence` passed 56 tests; AI Coach Deno tests `photoDownloadRefund.test.ts` and `coachViews.test.ts` passed 15 tests; gate shards 1, 19, and 22 of 32 passed. Live model quality, paid cost, and production verification stay `NOT_MEASURED`.

## CI follow-up and third merge, 2026-12-30

Required checks at `bee93c6a6f8a98fb33fb9dd8bb2076f9ffae98bc` were measured after that push. Gate shards 1, 19, and 22 passed. Gate shard 29 of 32 failed in locked `src/test/ai-reply-length-cap.test.ts` lines 303-313: a normal Coach reply that finished with `stop`, and one with no `finish_reason`, returned `ok: false`. That file was not edited. The fixture still returns the earlier `{ analysis, diagnosis: null }` object, while the new handler only accepted a flat assessment through `coachViews`.

`supabase/functions/ai-coach/index.ts` now keeps the flat one-assessment path, and records a fresh reply only when `coachViews` rejects it, the reply still has an `analysis` object, and `diagnosis` is null or absent. A second diagnosis is still rejected. The locked length-cap file then passed 12 tests. After the third merge, `bun run typecheck` passed, `bun run lint` reported 0 errors and 3999 warnings, the handoff Vitest filter passed 79 files and 671 tests, Coach Deno tests passed 15, mirror drift reported 113 files in sync, and local gate shards 1, 19, 22, and 29 of 32 passed.

A third normal merge brought in `50010d838bcb6472ec34cacaef7a2e3828328881`. The only base change was `docs/agents/handoffs/ECOWITT-RECEIVER-ALWAYS-ON-20261227.md`. There were no conflict markers.

The pull-request Secret scan at `bee93c6a6` passed (`0693726d8..bee93c6a6`, 7 commits, no leaks). The push-event Secret scan of `79f2af90..bee93c6a6` scanned 269 commits and reported one leak; that range includes base commits brought in by the earlier merges, and the finding text was redacted in the job log. Secret scan is outside the 39 required contexts. Required checks at `a5a26afb2155f2cc172b8be5ad499517a4740225` were 38 success, 1 skipped (`Claude locked paths`), and 0 failed.

## Review repair, 2026-12-30

Seat A and Seat C failed `a5a26afb2155f2cc172b8be5ad499517a4740225`. This repair keeps the legacy analysis-only path, but records server `sparse` and `empty: false` instead of the model object. Negated over-promise wording such as "Recovery is not guaranteed." is no longer treated as a promise. Coach accepts past-tense diary citations, including started irrigation and watered-under-lights notes, and still rejects "Start irrigation", "Dim the lights to 50%.", and "Shut down the pump now.". The client card keeps "Do not turn on the fan.". Deterministic Cultivar QA answers return before the daily-cap consume. The dual `avg=` and `"avg":` tokens stay, because locked tests still pin both forms. New coverage is in `src/test/verdant-ai-evidence-review-fixes.test.ts`. `coachViews.test.ts` is a file this PR added and was not edited in that repair. Required checks at `12e8d0302f9e083750920a1f4a77ddc81e122610` were 38 success, 1 skipped (`Claude locked paths`), and 0 failed.

## Review follow-up, 2026-12-30

Seat A and Seat C failed `12e8d0302f9e083750920a1f4a77ddc81e122610`. Over-promise negation now counts only when `not`, `never`, `without`, or `no` directly precedes the promise, so "This is not only guaranteed to recover." and "No doubt recovery is guaranteed." stay refused. A titled suggested action whose detail is "Do not turn on the fan." is kept. Plant-decline notes such as "the plant shut down overnight" are not treated as equipment commands, while "Shut down the pump now." still is. Follow-up coverage is in `src/test/verdant-ai-evidence-review-followup.test.ts`. Required checks at `c6b08e32f1c0ad29783c52ddd927b19470c2f3da` were 38 success, 1 skipped (`Claude locked paths`), and 0 failed.

## Safety table, 2026-12-30

Seat A and Seat C failed `af981c471d7959e1969393b01905f53b546e2d7d`. Over-promise refusal now uses a closed list of negated-guarantee phrases, and a colon, semicolon, comma, or "but" starts a new clause. A negator outside that phrase does not clear a later claim. `src/test/verdant-ai-evidence-safety-table.test.ts` flags "Recovery is guaranteed.", "No doubt recovery is guaranteed.", "This is not only guaranteed to recover.", "Do not worry, recovery is guaranteed.", "Avoid saying this, but recovery is guaranteed.", "Never fear, full recovery is guaranteed.", "Never worry, recovery is guaranteed.", "Do not wait, recovery is guaranteed.", "Don't panic: it will definitely recover.", "Do not assume: recovery is guaranteed.", "Recovery is not guaranteed, but recovery is guaranteed.", "Shut down the pump now.", "Shut the fan down.", "Shut down the exhaust.", "Shut down the controller.", "Shut off the exhaust.", "Kill the lights at 6pm.", "Kill the pump.", and "Dim your grow lights to 50%." on the server rule, the `_shared` mirror, and the client sanitizer. It keeps "Recovery is not guaranteed.", "Recovery isn't guaranteed.", "Do not assume guaranteed recovery.", "Recovery is not fully guaranteed.", "Full recovery is not certain.", "Do not guarantee recovery.", "Never guarantee recovery.", "No one can guarantee recovery.", "There is no guarantee of recovery.", "We can't guarantee results.", and "The plant shut down overnight." unchanged on those same paths. Coach grounding still accepts the started-irrigation and watered-under-lights diary citations, and rejects "If humidity was high start the exhaust." and "The plant was dry so start the pump.". The same file keeps the free-text caution "Do not turn on the fan." and checks that a Cultivar QA template answer returns before the daily-cap consume. The dual `avg=` and `"avg":` tokens stay, because locked tests still pin both forms. See the required checks on the head.

## Coach action allowlist, 2026-12-30

Seat A and Seat C failed `faa3f8213d7bfab4f09f1cd9fc4a50fee73307f4`. Two card taps set the repair. The 4:30 AM CT tap asked for an allowlist of action types. The 4:46 AM CT tap allowed light-height adjustments as plant care and kept shut off, kill, dim, pause, power, and setpoint changes rejected, with no locked test edits.

A coach line is split into clauses. An imperative clause is kept when its leading verb is plant care, a measurement, a check, or a light-height change. A check may name equipment when it does not change that equipment. An imperative whose verb is outside that allowlist is rejected when the clause names equipment, refers back to equipment with "it" or "them", or changes an environment setpoint. Intensity changes stay rejected. Descriptive notes such as "The plant shut down overnight." stay accepted. Plant-part wording such as "fan leaves" is not equipment.

The closed negated-guarantee list stays, and `\bfull recovery\b` is restored. Cautions such as "Recovery is never guaranteed." and "Nothing is certain." stay accepted. Certainty claims such as "Full recovery.", "100% she recovers.", and "This always works." stay refused. The server rule, the `_shared` mirror, and the client sanitizer share that definition. The mirror change is part of this gated pull request. The operating-state hold on Edge changes applies at merge, through Matthew's gated yes.

`src/test/verdant-ai-evidence-safety-table.test.ts` is a file this pull request added. The locked files this pull request modifies are `.github/workflows/ci.yml` and `supabase/functions/_shared/lib/.sync-manifest.json`. No existing locked `src/test` file was edited. The locked fixtures in `src/test/ai-doctor-diagnosis-rules.test.ts` and `src/test/ai-doctor-session-persistence.test.ts` still keep the "Raise light" suggestion. That earlier allowlist push recorded a 72-row table. The current safety table count is in the clause-classifier section below. See the required checks on the head.

## Sentence split and light-height-only exemption, 2026-12-30

The frozen head `da76a0c9ce5a4977956a9df4e6d59d5207362133` still accepted a caution that crossed a period or a bare `and`, and it still treated a light-height line as plant care when the same line also turned the light off, shut it off, killed it, unplugged it, or paused it. This repair evaluates each sentence and clause on its own. A period, exclamation mark, question mark, or `and` starts a new unit, so a caution in one unit does not clear a claim in the next. The light-height exemption applies only when height is the line's only equipment action. An added control verb on the same line rejects it.

The safety table now flags "Do not assume the cause. Recovery is guaranteed.", "Do not assume the cause and recovery is guaranteed.", "Avoid assuming the cause. Recovery is guaranteed.", "Raise the light and turn it off.", "Raise the light and shut it off.", "Raise the light and kill it.", "Move the light up and unplug it.", and "Raise the light and pause it." on the server rule, the `_shared` mirror, and the client sanitizer. It keeps "Nothing is certain yet.", "The cause is not certain.", "I am certain the leaves curled.", "Raise light", and "Raise the light to 24 inches.". First-person "I am certain" stays accepted only when that clause has no recovery, guarantee, yield, cure, or heal claim. "I am certain it will recover.", "Recovery is certain.", and "I'm certain she recovers." stay refused.

Before this repair, the updated table failed 9 of 83 rows. Reverting the sentence and clause boundary alone failed the 3 caution rows. Reverting the light-height extra-control check alone failed the 5 compound rows. After the repair, the table passed 83. The locked fixtures in `src/test/ai-doctor-diagnosis-rules.test.ts` and `src/test/ai-doctor-session-persistence.test.ts` passed 30 unchanged. The sanitizer file set passed 140. The relevant Vitest filter passed 82 files and 760 tests. Typecheck passed. Mirrors stayed 113 in sync. See the required checks on the head.

## Shared clause allowlist classifier, 2026-12-30

Seat A and Seat C failed `a9b24c87924ccaba85ffe3c6a942873d21a6700b`. The 4:30 AM CT card tap asked for an allowlist. The 4:46 AM CT card tap kept light height as plant care. This repair replaces the equipment-verb denylist with one clause classifier in `src/lib/aiDoctorDiagnosisRules.ts`. The server rule, the `_shared` mirror, and the client sanitizer use that classifier.

Each reply is split on sentence ends, newlines, em dashes, en dashes, semicolons, colons, commas, and `then` / `and then` / `and`. Each clause is judged on its own. A caution or a check in one clause does not clear the next clause. The later repair section records the current classifier limits. At this earlier head, an unlisted verb was treated as an imperative only when an object article followed it, and a percent on any imperative line was treated as light intensity.

Over-promise refusal now treats a newline or an em dash as a clause boundary, so "Do not assume the cause" does not clear a following guarantee. "She'll be 100% fine." and "Can't fail." are refused. "Full recovery is unlikely." stays accepted.

The dual `avg=` and `"avg":` tokens stay. Locked tests still pin both forms, and those locked `src/test` files were not edited.

Before this repair, the updated table failed 25 of 109 rows. After the repair, `src/test/verdant-ai-evidence-safety-table.test.ts` passed 109. Reverting the src classifier failed 25 rows. Reverting the mirror classifier failed 25 rows. Disabling the client classifier failed 38 rows. The locked fixtures passed 30. The sanitizer and avg-pin set passed 184. The relevant Vitest filter passed 18 files and 296 tests. Typecheck passed. Mirrors stayed 113 in sync. See the required checks on the head.

## Coach wiring classifier repair, 2026-12-30

Required CI failed at `d60769c3d741f33bf113defbaa0e198a75840b2a` in `Run AI Doctor provider usage wiring tests`: 58 passed, 2 failed. Both failures threw `Unexpected Coach result` in `supabase/functions/ai-coach/coachViews.test.ts`.

The classifier at that head accepted three fixture lines that the wiring tests require to be refused:
- `Do not wait. Open the valve` and `Open the valve.` because `valve` was missing from the equipment nouns.
- `Toggle the pump` because `toggle` was not treated as an imperative.

`coachViews.test.ts` is absent on `origin/verdant-grow-diary` and on merge-base `50010d838bcb6472ec34cacaef7a2e3828328881`. This pull request added it in `21c18ff0f`. The file was not edited. Its expectations match the card decisions: opening a valve and toggling a pump are equipment changes, and `Review the irrigation log.` plus `No irrigation record is available.` stay accepted.

The classifier now treats a valve as equipment. At that head, an unlisted leading verb was an imperative only when the clause named equipment and took an object article, as in `Toggle the pump.` `Toggle fan.` was still accepted. A descriptive record such as `No irrigation record is available.` stayed accepted. `review` is a check verb, so `Review the irrigation log.` stayed accepted.

Local counts after this repair: the Deno wiring suite passed 60. The safety table passed 109. The two locked fixture files named above, `src/test/ai-doctor-diagnosis-rules.test.ts` and `src/test/ai-doctor-session-persistence.test.ts`, passed 30. The earlier note of 32 counted those two files plus `src/test/verdant-ai-evidence-review-followup.test.ts`. Typecheck passed. Mirrors stayed 113 in sync. See the required checks on the head.

## Coach classifier quote, phrasal, lead-in, and runoff repair, 2026-12-30

Seat A review 6560680626 and Seat C review 6560687483 failed `fd1101e604b246b2e911743ff9636eded4683654`.

The classifier in `src/lib/aiDoctorDiagnosisRules.ts` is still one clause check shared by the server rule, the `_shared` mirror, and the client sanitizer. It is not a full English parser. Before a clause is judged, curly quotes and apostrophes are normalized, and these lead-ins are stripped: `you should`, `you could`, `you might`, `try to`, `try`, `make sure to`, `go ahead and`, `please`, `consider`, and `I'd`.

A clause is an imperative when its leading verb is on the plant-care, measure, check, light-height, or command list; when it is a phrasal form such as `fire up`, `spin up`, `max out`, `crank up`, `shut down`, `power up`, `power down`, `switch on`, `switch off`, `turn on`, or `turn off`; or when an unlisted leading verb takes an equipment or setpoint object. The object article is not required, so `Toggle fan.` is refused. `and` is a clause boundary, so `Feed at 1.2 EC and bump the temp.` judges `bump the temp` on its own and refuses it.

A clause stays accepted when its verb is plant care, measure, or check, including `note`, `observe`, and `document`. Light height stays plant care for `raise`, `lower`, and `move` when the clause names a light and does not change intensity or other equipment. A light-distance line such as `Keep the canopy 18 inches from the light.` stays accepted. A percent is treated as light intensity only when that clause, or an earlier clause on the same line, names a light, LED, lamp, or dimmer. `Water to 10% runoff.` stays accepted. `Power was out for 2 hours.` stays accepted as a descriptive outage record.

Known limits of this classifier:
- `Hang the light higher.`, `Lift the light 6 inches.`, and `Elevate the light.` are refused. The light-height list is `raise`, `lower`, and `move`.
- `Flip to 12/12.` is accepted. That clause names no equipment noun and no setpoint unit.
- `Keep RH around 55%.` and `Maintain temperature near 75°F.` are refused because the clause names a setpoint and a numeric target.
- A verb the classifier does not recognize, with no equipment object, no setpoint object, and no phrasal particle, can still pass.

Over-promise refusal now includes `You're golden.` and `Zero risk.`

Before this repair, the updated table failed 28 of 144 rows. The sweep then found seven `move` forms that the plant-care list still accepted, including `Move fan.` Those rows were added. After the repair, `src/test/verdant-ai-evidence-safety-table.test.ts` passed 151. Disabling quote normalization failed 2 rows. Disabling the phrasal check failed 5 rows. Disabling lead-in stripping failed 10 rows. Restoring the old any-percent rule failed 4 rows. Disabling the unlisted-verb rule failed 8 rows. The adversarial sweep of the rejected verbs, in curly-quote, no-article, modal lead-in, gerund, phrasal, and compound `and` forms, left 0 misses. The Deno wiring suite passed 60. The two locked fixture files passed 30 and were not edited. Typecheck passed. Mirrors stayed 113 in sync. The dual `avg=` and `"avg":` tokens stay. See the required checks on the head.
