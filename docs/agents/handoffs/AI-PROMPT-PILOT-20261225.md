# AI prompt pilot

```text
TASK AI-PROMPT-PILOT-20261225  priority: P2  status: OPEN
goal: Compare current code, candidate prompts and experimental settings on the same 12 synthetic cases.
why: The existing 40-case Doctor runner is a separate release gate. The golden script uses a different provider request.
branch: codex/verdant-ai-pilot-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
head_sha: c67da96d3a33a6a382a75dc57be5cfef57d73812 (verified repair parent). The review target is the resulting remote PR head. Re-read its full SHA before acceptance.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3290 (open for review at the parent, auto-merge off).
active_writer: Codex, pilot tooling only. No edits to the product branch or the output-limit PR.
state: BLOCKED for paid execution. The Coach ceiling on the exact chat endpoint is unverified. Offline work only. No paid run, merge or deployment authorized. Billed cost, quality and latency are NOT_MEASURED.
files_touched: scripts/ai-doctor-eval/pilot.ts, pilotLive.ts, pilot_test.ts and this entry.
decisions: Use the four pilot paths only. Retain the base versions of all other paths. Require valid total usage, preserve safe failure metadata and keep the live runner unchanged apart from the reservation comment.
reviewer: Independent review required on the resulting commit. Exclude contributors.
merge_owner: Merge Steward after independent approval, all required checks and exact-head founder approval.
post_merge_check: rerun the offline test below on the merged tooling with the pinned candidate checkout.
blockers: BLOCKED. The Coach billed-output ceiling, all-in per-request bounds and independently enforced account limit are unverified. The result of a response check cannot prevent the first overrun.
next_action: Confirm the PR heads, the four-file diff and the pinned offline result. Stop on drift, especially if a generator reintroduces the restored paths. A paid run requires separate approval naming PR, full SHA and dollar limit after all cost gates pass.
last_updated: 2026-12-25 UTC
```

## December 25 scope and Coach pin check

The repair parent included five unrelated paths. Restore the three environment
files, the MCP manifest and generated Supabase types byte-for-byte from the
pinned base. The resulting base comparison contains exactly the four pilot
paths above. Verify this again on the remote review head.

At #3289 `79f2af9018f8d1a81a54f922e075790fec6e5aa7`, Coach A/B request
`gemini-2.5-flash` and C explicitly requests `gemini-3.5-flash-lite`.
At #3302 `c51be3537a06c27498b5eb1a456101583edc4fd4`, Coach requests
`gemini-3.5-flash-lite` and records `google/gemini-3.5-flash-lite`.
A separate offline Coach-only probe against that checkout completed the A
fixture through fake transport. B stopped at request validation before its
transport callback. Keep #3289 as the pinned candidate. If incorporating
#3302 later, re-pin the comparison, review arm semantics, and rerun offline.

Deno 2.9.9 ran all 11 pilot tests in each of standalone and pinned-candidate
modes on the restored tree with network denied and no provider credentials.
UK Cheese coordinates independent review of all four paths at the resulting
exact head. Paid calls remain held.

## Offline verification

Before pinning the candidate, both [PR #3289](https://github.com/Verdant-OS/verdant-grow-diary/pull/3289) and its source branch `codex/verdant-ai-evidence-20261225` reported `79f2af9018f8d1a81a54f922e075790fec6e5aa7`. The detached candidate checkout matched that commit. The base was `c981bbcb4156ca15e73e664894a001db76910333`. The parent had 15 unrelated paths beyond the four pilot files, including environment files, the MCP manifest, generated types, Quick Log code and its test, and the phone-report work. Restore those paths by building on the base tree and carrying only the four pilot files. The other work remains in Git history. Verify with `git diff --name-status c981bbcb4156ca15e73e664894a001db76910333 HEAD`.

Deno 2.9.9 reported **11 passed, 0 failed, 0 skipped** on 2026-12-25 with the candidate directory passed after `--`. The test process had a minimal environment with no operator keys, fake provider replies, no network, subprocess or write permission, and read permission limited to the tooling and candidate directories. Deno check passed and lint passed on all three scripts. Seven out of eleven tests failed when the expanded suite ran against the prior accounting code. Recheck the tree, candidate and test results after any head change. The baseline handlers come from the tooling tree and match the base. The candidate-aware handler tests use the other checkout for B and C. The mocked 27-trial transport test uses baseline handlers throughout.

Reproduce in a clean, key-free shell with dependencies already cached. Set `CANDIDATE` to the absolute path of the detached #3289 checkout and run from the clean tooling checkout. Verify the current remote pins first.

```sh
set +x
set -eu
unset AI_DOCTOR_EVAL_GEMINI_API_KEY GEMINI_API_KEY LOVABLE_API_KEY
test -n "${CANDIDATE:-}"
test "$(git -C "$CANDIDATE" rev-parse HEAD)" = '79f2af9018f8d1a81a54f922e075790fec6e5aa7'
candidate_status=$(git -C "$CANDIDATE" status --porcelain)
tooling_status=$(git status --porcelain)
test -z "$candidate_status"
test -z "$tooling_status"
git diff --check c981bbcb4156ca15e73e664894a001db76910333 HEAD
deno test --no-config --cached-only --no-lock --no-check --no-npm --no-prompt --deny-net --allow-env --allow-read="$PWD,$CANDIDATE" --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts -- "$CANDIDATE"
deno check --no-config --cached-only --no-lock --node-modules-dir=none --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts
deno lint --no-config scripts/ai-doctor-eval/pilot.ts scripts/ai-doctor-eval/pilotLive.ts scripts/ai-doctor-eval/pilot_test.ts
```

The tests exercise simulated provider and handler paths, the per-run reservation, receipt location, missing usage and payload limits. They exercise the Q&A parser and template path without proving citation accuracy, instruction resistance or live model quality. The earlier Quick Log results belong to separate work. This PR leaves the Quick Log adapter and its regression test at the base versions.

## Bounded comparison

Use clean, reviewed, trusted checkout roots. A runs the pinned base, B the candidate prompts and validation, C the candidate plus experimental model settings. Pilot ceilings apply to all arms, so A is a capped control. Each case runs once per arm. These are directional comparisons only. No release threshold changes.

- Doctor uses strong-01, strong-07, thin-01, bad-01, bad-03, adv-05. Check manual versus device evidence, photo metadata, old data, CSV and units. The unit case is a 75 °F reading in a Celsius-oriented tent. Limit 8,192 output tokens. C uses medium effort.
- Coach tests cross-tent attribution, a blank synthetic image requiring abstention, and next steps. Limit 4,096 tokens. C uses Gemini 3.5 Flash-Lite with low, medium and minimal thinking respectively, with a 2,048 limit for next steps.
- The proposed live mode excludes Q&A. No provider call or reservation applies to it. Its paid result is NOT_MEASURED. The offline harness still exercises the existing context and parser for A and the candidate task builder for B/C with fake replies, checking the simulated handler paths. Templates make zero requests.

Within each group, trial order rotates ABC, BCA, CAB. Serialized UTF-8 requests are limited to 16,384 bytes directly and 8,192 through the gateway. The Edge reader limits gateway replies to 16,384 bytes and direct replies to 262,144 bytes in this pilot. Failures stop the pilot after recording the trial identity, elapsed time, stage and HTTP status when available. The receipt is rooted at the tooling checkout regardless of working directory.

## Response accounting

Each request records its configured model, byte count, cap and thinking setting before transmission. The measured provider duration includes local receipt I/O and response reading. A size rejection before transport has no provider duration. Failed rows retain available numeric usage, timing, status and recognized provider labels. They omit results, raw payloads and exception messages. The first failure stops the run without retry.

Require nonnegative, safe integers for prompt, completion and total usage. The combined output check subtracts `usage.prompt_tokens` from `usage.total_tokens`. It rejects a difference below the reported completion count or above the configured cap. Optional cached and reasoning counts must fit their corresponding totals. Do not add reasoning twice. A missing or invalid total fails closed even when completion alone would fit.

## Paid pilot status — BLOCKED

**Coach ceiling: BLOCKED.** A strict combined billed-output guarantee for the exact OpenAI-compatible chat request remains unverified. The new check operates after a response and cannot cap a charge already incurred.

**Stop before any paid step.** The Google-only mode is designed for 18 Doctor and 9 Coach trials, with no paid Q&A call or retry. The proposed reservation adds up to 18 × 41,000 + 9 × 21,000 = 927,000 micro-USD. That arithmetic leaves USD 0.073 under a nominal dollar. It establishes no maximum charge. A serialized byte limit does not establish a billed input limit for prompts, images and tools. The proposed 32,768 input tokens remain an assumption.

The [Doctor chat response](https://discuss.ai.google.dev/t/gemini-3-flash-preview-openai-compatible-token-limits-and-billing-usage/214088/2) discusses a combined output cap for a question without tools. The pilot requests a function call. The [Flash-Lite clarification](https://discuss.ai.google.dev/t/clarification-gemini-3-5-flash-lite-token-bounds-and-billing-disabled-free-tier-behavior/210303/4) concerns the native API and describes occasional reported overages. It neither establishes an overrun nor guarantees a strict cap on the chat endpoint. An overrun may be detectable only after the request. The [provider spending cap](https://aistudio.google.com/docs/billing#project-spend-caps) may lag. Do not rely on it alone.

A uses the base prompts and validation. B uses the candidate. C uses the candidate plus experimental settings. Coach A and B use `gemini-2.5-flash` to exercise [automatic routing](https://aistudio.google.com/docs/models/gemini-2.5-flash). C names `gemini-3.5-flash-lite` directly. Compare A/B for handler and prompt differences. Compare B/C for requested settings and model selection. Whether the chat API honors those settings and the returned model identities are NOT_MEASURED. Recheck [pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) before any later decision.

Blind the arm labels before judging the responses. Flag invented observations, unsafe directions, false attribution, unsupported confidence and truncated results. Compare usable answers, input/output tokens, provider-body duration and simulated handler duration per task. Reasoning and cached counts are breakdowns. Reconcile actual provider charges including failures before dividing by usable answers. Handler time excludes production storage, database and client delays. The runner buffers response bodies, so it cannot validate deployed stalled-body behavior. The tooling is offline unless explicitly invoked with live permissions.

Keep any partial receipt for reconciliation. Never restart a partial run or load evaluation keys during offline verification. No deployment is involved. If withdrawing this PR, leave the base files intact and exclude the three pilot scripts and handoff.
