# AI prompt pilot

```text
TASK AI-PROMPT-PILOT-20261225  priority: P2  status: OPEN
goal: Compare current code, candidate prompts and experimental settings on the same 12 synthetic cases.
why: The existing 40-case Doctor runner is a separate release gate. The golden script uses a different provider request.
branch: codex/verdant-ai-pilot-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
head_sha: c2fee69981536c92b0aa9e8bf9c64fa64bd642b2 (verified parent of this cleanup on 2026-12-25 UTC). Verify the resulting full PR and branch head before review or any later authorization.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3290 (open for review at the parent, auto-merge off).
active_writer: Codex, pilot tooling only. No edits to the product branch or the output-limit PR.
state: Offline verification only. No paid run, merge or deployment authorized. Billed usage, live quality and latency are NOT_MEASURED.
files_touched: scripts/ai-doctor-eval/pilot.ts, pilotLive.ts, pilot_test.ts and this entry.
decisions: Keep the three pilot scripts unchanged. Restore the payment and analytics environment files, MCP manifest, database types, Quick Log adapter and its test to the base. The package manifest and lockfile already match the base. Check the final four-file diff before proceeding.
reviewer: Independent review required on the resulting commit. Exclude contributors.
merge_owner: Merge Steward after independent approval, all required checks and exact-head founder approval.
post_merge_check: rerun the offline test below on the merged tooling with the pinned candidate checkout.
blockers: All-in bounds for the precise requests and a provider-enforced account limit remain unverified. No paid request is authorized. See the billing evidence below.
next_action: Confirm the PR heads, the four-file diff and the pinned offline result. Stop on drift, especially if a generator reintroduces the restored paths. A paid run requires separate approval naming PR, full SHA and dollar limit after all cost gates pass.
last_updated: 2026-12-25 UTC
```

## Offline verification

Before pinning the candidate, both [PR #3289](https://github.com/Verdant-OS/verdant-grow-diary/pull/3289) and its source branch `codex/verdant-ai-evidence-20261225` reported `79f2af9018f8d1a81a54f922e075790fec6e5aa7`. The detached candidate checkout matched that commit. The base was `c981bbcb4156ca15e73e664894a001db76910333`. The tooling tree matched the four-file cleanup at `2cf8f939eade47342fa75c77e0fdf505ed76cf42` before this handoff refresh.

Deno 2.9.9 reported **7 passed, 0 failed, 0 skipped** on 2026-12-25 with the candidate directory passed after `--`. The process had a minimal environment with no operator keys, fake provider replies, no network, subprocess or write permission, and read permission limited to the tooling and candidate directories. Deno check passed and lint passed on all three scripts. Repeat these checks on the resulting head after each push. The baseline handlers come from the tooling tree and match the base. The candidate-aware handler tests use the other checkout for B and C. The mocked 27-trial transport test uses baseline handlers throughout.

Reproduce in a clean, key-free shell with dependencies already cached. Set `CANDIDATE` to the absolute path of the detached #3289 checkout and run from the clean tooling checkout. Verify the current remote pins first.

```sh
set -eu
unset AI_DOCTOR_EVAL_GEMINI_API_KEY GEMINI_API_KEY LOVABLE_API_KEY
test -n "${CANDIDATE:-}"
test "$(git -C "$CANDIDATE" rev-parse HEAD)" = '79f2af9018f8d1a81a54f922e075790fec6e5aa7'
test -z "$(git -C "$CANDIDATE" status --porcelain)"
test -z "$(git status --porcelain)"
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
- The live mode excludes Q&A. No provider call or reservation applies to it. Its paid result is NOT_MEASURED. The offline harness still exercises the existing context and parser for A and the candidate task builder for B/C with fake replies, checking the simulated handler paths. Templates make zero requests.

Within each group, trial order rotates ABC, BCA, CAB. Serialized UTF-8 requests are limited to 16,384 bytes directly and 8,192 through the gateway. The Edge reader limits gateway replies to 16,384 bytes and direct replies to 262,144 bytes in this pilot. Failures stop the pilot after recording the trial identity, elapsed time, stage and HTTP status when available. The receipt is rooted at the tooling checkout regardless of working directory.

## Cost and interpretation

**Stop before any paid step.** The Google-only mode is designed for 18 Doctor and 9 Coach trials, with no paid Q&A call or retry. The proposed reservation adds up to 18 × 41,000 + 9 × 21,000 = 927,000 micro-USD. That arithmetic leaves USD 0.073 under a nominal dollar. It establishes no maximum charge. A serialized byte limit does not establish a billed input limit for prompts, images and tools. The proposed 32,768 input tokens remain an assumption.

The [Doctor chat response](https://discuss.ai.google.dev/t/gemini-3-flash-preview-openai-compatible-token-limits-and-billing-usage/214088/2) discusses a combined output cap for a question without tools. The pilot requests a function call. The [Flash-Lite clarification](https://discuss.ai.google.dev/t/clarification-gemini-3-5-flash-lite-token-bounds-and-billing-disabled-free-tier-behavior/210303/4) concerns the native API and describes occasional reported overages. It neither establishes an overrun nor guarantees a strict cap on the chat endpoint. The harness checks visible completion usage after a response. That cannot enforce a pre-spend bound on all billed thinking and output. The [provider spending cap](https://aistudio.google.com/docs/billing#project-spend-caps) may lag. Do not rely on it alone.

A uses the base prompts and validation. B uses the candidate. C uses the candidate plus experimental settings. Coach A and B use `gemini-2.5-flash` to exercise [automatic routing](https://aistudio.google.com/docs/models/gemini-2.5-flash). C names `gemini-3.5-flash-lite` directly. Compare A/B for handler and prompt differences. Compare B/C for requested settings and model selection. Whether the chat API honors those settings and the returned model identities are NOT_MEASURED. Recheck [pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) before any later decision.

Blind the arm labels before judging the responses. Flag invented observations, unsafe directions, false attribution, unsupported confidence and truncated results. Compare usable answers, input/output tokens, provider-body duration and simulated handler duration per task. Reasoning and cached counts are breakdowns. Reconcile actual provider charges including failures before dividing by usable answers. Handler time excludes production storage, database and client delays. The runner buffers response bodies, so it cannot validate deployed stalled-body behavior. No production deployment or rollback is required for the tooling.

Keep any partial receipt for reconciliation. Never restart a partial run or load evaluation keys during offline verification. No deployment is involved. If withdrawing this PR, leave the base files intact and exclude the three pilot scripts and handoff.
