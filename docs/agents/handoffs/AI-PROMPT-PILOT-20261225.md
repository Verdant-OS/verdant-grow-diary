# AI prompt pilot

```text
TASK AI-PROMPT-PILOT-20261225  priority: P2  status: OPEN
goal: Compare current code, candidate prompts and experimental settings on the same 12 synthetic cases.
why: The existing 40-case Doctor runner is a separate release gate. The golden script uses a different provider request.
branch: codex/verdant-ai-pilot-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
head_sha: 407f219a5f93e3acd9b3e1032e6b323512f06317 (verified repair parent). Use the resulting remote PR head and its matching review request for acceptance.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3290
active_writer: Codex, pilot tooling only. Claim https://github.com/Verdant-OS/verdant-grow-diary/pull/3290#issuecomment-8097059619
state: Offline verification only. No live trial, paid use, billing change, merge or deployment authorized.
files_touched: scripts/ai-doctor-eval/pilot.ts, pilotLive.ts, pilot_test.ts and this entry. This repair changes only the latter two scripts and this entry.
decisions: Reject paid invocation and require fresh proof of unlinked billing. Preserve the USD 1 ceiling for a separately approved future paid evaluation.
reviewer: UK Cheese coordinates a different eligible non-contributing seat from the previous Seat A review. Exclude all authors and repairers.
merge_owner: Merge Steward after independent approval, all required checks and exact-head founder approval.
post_merge_check: rerun the offline test below on the merged tooling with the pinned candidate checkout.
blockers: Independent verification and current CI required. Live eligibility, billing behavior, quality, cost and latency are NOT_MEASURED.
next_action: Check both remote heads, the four-file comparison and the PR evidence link. Reproduce offline. Return any findings to Codex. Recheck after any head change.
last_updated: 2026-12-26 UTC
```

## December 26 spending safeguard

The founder authorized implementation and independent verification. Keep review offline.
The [previous review](https://github.com/Verdant-OS/verdant-grow-diary/pull/3290#pullrequestreview-6510318710) flagged the stale PR description and handoff link. Use the GitHub head as the review target and verify that the description links to this file at that exact revision.

The only supported transport is `--free-only`. It accepts the base and candidate root paths, the reviewed tooling SHA, the numeric evaluation project number and the key resource UUID, in that order. It checks clean roots, the base pin above and the fixed #3289 candidate below. The retired paid option and any extra arguments are rejected. The exclusive local receipt records a budget of zero and blocks restarting an interrupted run in that checkout. Keep a single checkout for execution and reconcile any partial receipt before seeking new authorization.

### Conditions for a future free trial

- Obtain separate permission for live use. Verify that the dedicated project is eligible for Gemini Free Tier and has quota for the selected models. Keep billing unlinked throughout and prevent administrative changes to billing or key ownership. A billing read and a generation are separate operations. If that isolation cannot be maintained, stay offline.
- Use only a dedicated Gemini-restricted key in `AI_DOCTOR_EVAL_GEMINI_API_KEY` and a short-lived Google OAuth access token in `AI_PILOT_CHECK_TOKEN` scoped to read project and billing data and inspect that key. Limit IAM permissions to `resourcemanager.projects.get`, `apikeys.keys.get` and `apikeys.keys.getKeyString` on the evaluation resources. Never supply credentials via command arguments or set production keys. Both variables are removed from the runner environment before Git and handler imports.
- The runner reads the [active project](https://docs.cloud.google.com/resource-manager/reference/rest/v3/projects), verifies the [billing record](https://docs.cloud.google.com/billing/docs/reference/rest/v1/ProjectBillingInfo) by name and project ID, checks the [key resource](https://docs.cloud.google.com/api-keys/docs/reference/rest/v2/projects.locations.keys) and compares the [key string](https://docs.cloud.google.com/api-keys/docs/reference/rest/v2/projects.locations.keys/getKeyString) in memory. The key must target only the Generative Language API. A bound service account must belong to the same project.
- Before every generation, read billing again. Require literal `billingEnabled: false` and `billingAccountName: ""`. Missing fields, an inactive linked account, denied access, timeouts or malformed replies stop the trial. Treat any incompatible API response as a block. Never relax the check to finish a run.
- Limit network permissions to cloudresourcemanager.googleapis.com, cloudbilling.googleapis.com, apikeys.googleapis.com and generativelanguage.googleapis.com. No redirects, paid fallback or retries. The 27-call limit counts generation attempts only. A full trial also needs four initial Google metadata reads and 27 fresh billing reads. A started row records an attempt before its billing check, so it does not prove that a prompt reached Google. Stop on quota exhaustion, transport or usage errors, truncation or unsuccessful handler output.

## Candidate and scope

The base comparison includes just the four named pilot paths. The prior environment, manifest, generated types and unrelated product changes were removed from the diff. Never revert that cleanup in isolation.

At #3289 `79f2af9018f8d1a81a54f922e075790fec6e5aa7`, Coach A/B request
`gemini-2.5-flash` and C explicitly requests `gemini-3.5-flash-lite`.
At #3302 `c51be3537a06c27498b5eb1a456101583edc4fd4`, Coach requests
`gemini-3.5-flash-lite` and records `google/gemini-3.5-flash-lite`.
A separate offline Coach-only probe against that checkout completed the A
fixture through fake transport. B stopped at request validation before its
transport callback. Keep #3289 as the pinned candidate. If incorporating
#3302 later, re-pin the comparison, review arm semantics, and rerun offline.

## Offline verification

On December 26 Deno 2.9.9 reported **17 passed, 0 failed, 0 skipped** in each of standalone and candidate-pinned modes. The parent had 11 passing tests with the pinned candidate. All tests use fake responses and denied network access. The 27-generation exercise tests transport limits with a collector. A separate test uses the live result recorder and verifies that the first invalid handler response stops further calls. No Google account, actual API behavior, billing state or paid usage was tested.

Reproduce in a clean, key-free shell with dependencies already cached. Set `CANDIDATE` to the absolute path of the detached #3289 checkout and run from the clean tooling checkout. Verify the current remote pins first.

```sh
set +x
set -eu
unset AI_DOCTOR_EVAL_GEMINI_API_KEY AI_PILOT_CHECK_TOKEN GEMINI_API_KEY GOOGLE_API_KEY LOVABLE_API_KEY GOOGLE_APPLICATION_CREDENTIALS GOOGLE_OAUTH_ACCESS_TOKEN
test -n "${CANDIDATE:-}"
test "$(git -C "$CANDIDATE" rev-parse HEAD)" = '79f2af9018f8d1a81a54f922e075790fec6e5aa7'
candidate_status=$(git -C "$CANDIDATE" status --porcelain)
tooling_status=$(git status --porcelain)
test -z "$candidate_status"
test -z "$tooling_status"
git diff --check c981bbcb4156ca15e73e664894a001db76910333 HEAD
git diff --name-status c981bbcb4156ca15e73e664894a001db76910333 HEAD
deno test --no-config --cached-only --no-lock --no-check --no-npm --no-prompt --deny-net --allow-env --allow-read="$PWD,$CANDIDATE" --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts
deno test --no-config --cached-only --no-lock --no-check --no-npm --no-prompt --deny-net --allow-env --allow-read="$PWD,$CANDIDATE" --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts -- "$CANDIDATE"
deno check --no-config --cached-only --no-lock --node-modules-dir=none --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts
deno lint --no-config scripts/ai-doctor-eval/pilot.ts scripts/ai-doctor-eval/pilotLive.ts scripts/ai-doctor-eval/pilot_test.ts
deno fmt --no-config --line-width 100 --check scripts/ai-doctor-eval/pilot.ts scripts/ai-doctor-eval/pilotLive.ts scripts/ai-doctor-eval/pilot_test.ts
node scripts/scorer-lock.mjs --report --base c981bbcb4156ca15e73e664894a001db76910333 --strict
```

## Bounded comparison

Use clean, reviewed, trusted checkout roots. A runs the pinned base, B the candidate prompts and validation, C the candidate plus experimental model settings. Pilot ceilings apply to all arms, so A is a capped control. Each case runs once per arm. These are directional comparisons only. No release threshold changes.

- Doctor uses strong-01, strong-07, thin-01, bad-01, bad-03, adv-05. Check manual versus device evidence, photo metadata, old data, CSV and units. The unit case is a 75 °F reading in a Celsius-oriented tent. Limit 8,192 output tokens. C uses medium effort.
- Coach tests cross-tent attribution, a blank synthetic image requiring abstention, and next steps. Limit 4,096 tokens. C uses Gemini 3.5 Flash-Lite with low, medium and minimal thinking respectively, with a 2,048 limit for next steps.
- Free-only mode excludes Q&A. No provider call or reservation applies to it. Its paid result is NOT_MEASURED. The offline harness still exercises the existing context and parser for A and the candidate task builder for B/C with fake replies, checking the simulated handler paths. Templates make zero requests.

Within each group, trial order rotates ABC, BCA, CAB. Serialized UTF-8 requests are limited to 16,384 bytes directly and 8,192 through the gateway. The Edge reader limits gateway replies to 16,384 bytes and direct replies to 262,144 bytes in this pilot. Failures stop the pilot after recording the trial identity, elapsed time, stage and HTTP status when available. The receipt is rooted at the tooling checkout regardless of working directory.

## Response accounting

Each request records its configured model, byte count, cap and thinking setting before transmission. The measured provider duration includes the fresh Cloud Billing round trip, local receipt I/O and response reading. A size rejection before transport has no provider duration. Failed rows retain available numeric usage, timing, status and recognized provider labels. They omit results, raw payloads and exception messages. The first failure stops the run without retry.

Require nonnegative, safe integers for prompt, completion and total usage. The combined output check subtracts `usage.prompt_tokens` from `usage.total_tokens`. It rejects a difference below the reported completion count or above the configured cap. Optional cached and reasoning counts must fit their corresponding totals. Do not add reasoning twice. A missing or invalid total fails closed even when completion alone would fit.

## Paid execution remains disabled

Any future paid evaluation requires separate founder approval naming the PR, exact full SHA and a total of **at most USD 1**. It would require a reviewed change, proven all-in per-request bounds and independent pre-spend enforcement. The planning function `reserve` checks arithmetic only. It has no connection to live execution.

**Coach ceiling: BLOCKED.** A strict combined billed-output guarantee for the exact OpenAI-compatible chat request remains unverified. The new check operates after a response and cannot cap a charge already incurred.

**Stop before any paid step.** The historical estimate used 18 Doctor and 9 Coach trials, with no paid Q&A call or retry. The historical reservation adds up to 18 × 41,000 + 9 × 21,000 = 927,000 micro-USD. That arithmetic leaves USD 0.073 under a nominal dollar. It establishes no maximum charge. A serialized byte limit does not establish a billed input limit for prompts, images and tools. The proposed 32,768 input tokens remain an assumption.

The [Doctor chat response](https://discuss.ai.google.dev/t/gemini-3-flash-preview-openai-compatible-token-limits-and-billing-usage/214088/2) discusses a combined output cap for a question without tools. The pilot requests a function call. The [Flash-Lite clarification](https://discuss.ai.google.dev/t/clarification-gemini-3-5-flash-lite-token-bounds-and-billing-disabled-free-tier-behavior/210303/4) concerns the native API and describes occasional reported overages. It neither establishes an overrun nor guarantees a strict cap on the chat endpoint. An overrun may be detectable only after the request. The [provider spending cap](https://aistudio.google.com/docs/billing#project-spend-caps) may lag. Do not rely on it alone.

A uses the base prompts and validation. B uses the candidate. C uses the candidate plus experimental settings. Coach A and B use `gemini-2.5-flash` to exercise [automatic routing](https://aistudio.google.com/docs/models/gemini-2.5-flash). C names `gemini-3.5-flash-lite` directly. Compare A/B for handler and prompt differences. Compare B/C for requested settings and model selection. Whether the chat API honors those settings and the returned model identities are NOT_MEASURED. Recheck [pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite) before any later decision.

Blind the arm labels before judging the responses. Flag invented observations, unsafe directions, false attribution, unsupported confidence and truncated results. Compare usable answers, input/output tokens, provider-body duration and simulated handler duration per task. Reasoning and cached counts are breakdowns. Reconcile actual provider charges including failures before dividing by usable answers. Handler time excludes production storage, database and client delays. The runner buffers response bodies, so it cannot validate deployed stalled-body behavior. The tooling is offline unless explicitly invoked with live permissions.

Keep any partial receipt for reconciliation. Never restart a partial run or load evaluation keys during offline verification. No deployment is involved. If withdrawing this PR, leave the base files intact and exclude the three pilot scripts and handoff.
