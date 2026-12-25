# AI prompt pilot

```text
TASK AI-PROMPT-PILOT-20261225  priority: P2  status: OPEN
goal: Compare current code, candidate prompts and experimental settings on the same 12 synthetic cases.
why: The existing 40-case Doctor runner is a separate release gate. The golden script uses a different provider request.
branch: codex/verdant-ai-pilot-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
head_sha: cleanup commit follows cfc4a01757fb1cfc0f6db0408fd242ff191ac46d (previous local and GitHub head, 2026-12-25). The new full head is reported with the cleanup commit; a commit cannot contain its own SHA. Verify the PR head before paid approval.
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3290 — Verdant-OS/verdant-grow-diary#3290; verified through Linear's synced PullRequest entity on 2026-12-25, draft.
active_writer: Codex, pilot tooling only. No edits to the product branch or the output-limit PR.
state: local offline checks complete on the Gemini-only live run with the pinned PR #3289 candidate. Paid results NOT_MEASURED.
files_touched: scripts/ai-doctor-eval/pilot.ts, pilotLive.ts, pilot_test.ts and this entry.
decisions: Coach baseline stays on gemini-2.5-flash on purpose (Matthew, 2026-12-25) so arms A and B exercise its automatic routing to gemini-3.5-flash-lite; arm C names gemini-3.5-flash-lite directly. Rates and the thinking-token cap were verified on Google's own pages the same day; see "Coach rates and routing" below.
reviewer: coordinator to route a complete independent review at the draft head. Exclude contributors.
merge_owner: Merge Steward after independent approval, all required checks and exact-head founder approval.
post_merge_check: rerun the offline test below on the merged tooling with the pinned candidate checkout.
blockers: Owner supplies one dedicated funded Google evaluation key and verifies its account limit. No Lovable evaluation key and no production keys.
next_action: Owner sets AI_DOCTOR_EVAL_GEMINI_API_KEY, then approves the run by naming the PR, the full head SHA and the dollar limit.
last_updated: 2026-12-25
```

## Offline verification

Receipt refreshed 2026-12-25 after PR #3290 cleanup: pilot offline tests **7 passed / 0 failed / 0 skipped** with the pinned candidate checkout from PR #3289 at `79f2af9018f8d1a81a54f922e075790fec6e5aa7`; Deno check PASS; Deno lint PASS, 3 files. Total targeted tests **7 passed / 0 failed / 0 skipped**. No paid request or network permission was used. Full suite and paid Doctor/Coach/cultivar Q&A results remain NOT_MEASURED. Any later head change invalidates exact-head approval.

Candidate pin: https://github.com/Verdant-OS/verdant-grow-diary/pull/3289, source branch `codex/verdant-ai-evidence-20261225`. Its PR head and GitHub branch head both reported `79f2af9018f8d1a81a54f922e075790fec6e5aa7` before cloning. The clean checkout at `/tmp/verdant-pilot-candidate-79f2af9018f8` matched that full SHA and had no working-tree changes.

The earlier **65** Quick Log regression tests covered the repair removed from this PR. They are not evidence for this cleaned head. If the null handling still needs a fix, it must be proposed in its own PR.

Pilot command actually run, from the tooling checkout:

```sh
env -u GEMINI_API_KEY -u LOVABLE_API_KEY deno test --no-config --cached-only --no-lock --no-check --no-npm --allow-env --allow-read --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts -- /tmp/verdant-pilot-candidate-79f2af9018f8
env -u GEMINI_API_KEY -u LOVABLE_API_KEY deno check --no-lock --no-config --cached-only --node-modules-dir=none --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts
deno lint --no-config scripts/ai-doctor-eval/pilot*.ts
```

Seven tests passed with fake provider replies while reading the pinned candidate. The type check and lint passed. Tests exercise the real Doctor and Coach handlers using in-memory dependencies. They check rejection of malformed replies, validate the second tent's scope and verify the two Coach views from a single flat candidate result. They also cover spend bounds, request and response limits, order rotation, receipt location and sanitized failure recording. A dedicated test pins the live run to Doctor and Coach only: 27 trials, every request direct to Google, no gateway request and no Q&A trial. The harness refuses to start while `GEMINI_API_KEY` or `LOVABLE_API_KEY` is present, so both must be unset for the offline run as well. No network permission is needed for tests. The full suite and live quality, latency and costs are NOT_MEASURED.

## Bounded comparison

Use clean, reviewed, trusted checkout roots. A runs the pinned base, B the candidate prompts and validation, C the candidate plus experimental model settings. Pilot ceilings apply to all arms, so A is a capped control. Each case runs once per arm. These are directional comparisons only. No release threshold changes.

- Doctor uses strong-01, strong-07, thin-01, bad-01, bad-03, adv-05. Check manual versus device evidence, photo metadata, old data, CSV and units. The unit case is a 75 °F reading in a Celsius-oriented tent. Limit 8,192 output tokens. C uses medium effort.
- Coach tests cross-tent attribution, a blank synthetic image requiring abstention, and next steps. Limit 4,096 tokens. C uses Gemini 3.5 Flash-Lite with low, medium and minimal thinking respectively, with a 2,048 limit for next steps.
- Q&A stays offline in the live run: it makes no request, reserves nothing, and its paid result is recorded as NOT_MEASURED. The offline harness still exercises the existing context and parser for A and the candidate task builder for B/C with fake replies, checking exact citation, abstention and instruction resistance. Templates make zero requests.

Within each group, trial order rotates ABC, BCA, CAB. Serialized UTF-8 requests are limited to 16,384 bytes directly and 8,192 through the gateway. The Edge reader limits gateway replies to 16,384 bytes and direct replies to 262,144 bytes in this pilot. Failures stop the pilot after recording the trial identity, elapsed time, stage and HTTP status when available. The receipt is rooted at the tooling checkout regardless of working directory.

Use only a dedicated funded Google account with an enforced limit of at most USD 1.00. Confirm conservative per-request upper charges for every arm, including input, tools, image, thinking and applicable rates. Stop if any upper bound or account limit is unknown. The CLI verifies the arithmetic of operator-supplied bounds and reserves the whole run before the first call; that $1 reservation is the binding control. A provider-side spend cap can lag by about ten minutes, so it is never treated as a hard stop.

The live entry point is `scripts/ai-doctor-eval/pilotLive.ts`. It is Gemini-only: it needs the one dedicated environment variable `AI_DOCTOR_EVAL_GEMINI_API_KEY`, sends every Doctor and Coach request directly to generativelanguage.googleapis.com, and never contacts the Lovable gateway. Unset `GEMINI_API_KEY` and `LOVABLE_API_KEY`; the run refuses to start while either is present. Use a clean environment with cached dependencies, no npm downloads, network access limited to generativelanguage.googleapis.com, read and env access, Git execution for checkout verification, and write permission limited to artifacts/ai-doctor-eval. Arguments in order are `--paid-with-verified-ceilings`, the base root, the candidate root, its full SHA, and JSON with positive integer per-call upper charges in micro-USD under exactly `doctor` and `coach`. No auto-retry. The exclusive JSONL receipt reserves the whole run before the first call. Never restart a partial run without reconciling its charges and authorization.

Blind the arm labels before judging the responses. Flag invented observations, unsafe directions, false attribution, unsupported confidence and truncated results. Compare usable answers, input/output tokens, provider-body duration and simulated handler duration per task. Reasoning and cached counts are breakdowns. Reconcile actual provider charges including failures before dividing by usable answers. Handler time excludes production storage, database and client delays. The runner buffers response bodies, so it cannot validate deployed stalled-body behavior. No production deployment or rollback is required for the tooling.

## Coach rates and routing (verified 2026-12-25, read-only)

Google's Gemini Developer API pricing page lists `gemini-3.5-flash-lite` on the paid tier, standard mode, at USD 0.30 input and USD 2.50 output per 1M tokens, with the output row labeled "Output price (including thinking tokens)". Batch and Flex are USD 0.15 / USD 1.25; the pilot sends real-time requests, so the standard rates apply. Sources: https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite and https://aistudio.google.com/docs/models/gemini-3.5-flash-lite.

Google's thinking documentation states that `max_output_tokens` "sets the maximum number of tokens a response can generate, including thought tokens", acts as a hard cutoff, and that a request hitting it while reasoning returns `"incomplete"` with the thinking tokens still billed. Source: https://aistudio.google.com/docs/thinking#token-limits. Thinking therefore cannot push a Coach request past its 4,096-token ceiling, and the harness's `output > maxTokens` guard is correct.

`gemini-2.5-flash` is deprecated: it is no longer selectable in Google AI Studio, and API requests to it automatically route to `gemini-3.5-flash-lite` at Gemini 3.5 Flash-Lite rates. Source: https://ai.google.dev/gemini-api/docs/models/gemini-2.5-flash. The owner chose to keep the Coach baseline on that model string so arms A and B exercise the routing path. Consequence for interpretation: all three Coach arms run the same underlying model at the same rates, so the A/B/C comparison contrasts only arm C's `thinking_level` settings (low, medium, minimal) and its 2,048-token cap on next-steps. Whether the OpenAI-compatible endpoint honors arm C's `extra_body.google.thinking_config` at all is NOT_MEASURED.

Per-request Coach upper charge at the verified rates: 32,768 input tokens x USD 0.30 / 1M = 9,830 micro-USD, plus 4,096 output tokens including thinking x USD 2.50 / 1M = 10,240 micro-USD, total 20,071 micro-USD, bounded at 21,000. The 32,768 input figure is deliberately generous: the harness caps a serialized request at 16,384 bytes, about 4,096 tokens, so the bound over-states rather than under-states. Run total 18 x 41,000 + 9 x 21,000 = 927,000 micro-USD (USD 0.927), under the USD 1.00 limit.
