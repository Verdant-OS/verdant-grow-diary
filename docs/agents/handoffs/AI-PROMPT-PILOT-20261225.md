# AI prompt pilot

```text
TASK AI-PROMPT-PILOT-20261225  priority: P2  status: OPEN
goal: Compare current code, candidate prompts and experimental settings on the same 12 synthetic cases.
why: The existing 40-case Doctor runner is a separate release gate. The golden script uses a different provider request.
branch: codex/verdant-ai-pilot-20261225
base: verdant-grow-diary at c981bbcb4156ca15e73e664894a001db76910333
head_sha: c981bbcb4156ca15e73e664894a001db76910333 before first push. Check the remote draft head for review.
pr: pending first push
active_writer: Codex, pilot tooling only. No edits to the product branch or the output-limit PR.
state: local offline checks complete. Paid results NOT_MEASURED.
files_touched: scripts/ai-doctor-eval/pilot.ts, pilotLive.ts, pilot_test.ts and this entry.
reviewer: coordinator to route a complete independent review at the draft head. Exclude contributors.
merge_owner: Merge Steward after independent approval, all required checks and exact-head founder approval.
post_merge_check: rerun the offline test below on the merged tooling with the pinned candidate checkout.
blockers: Owner supplies dedicated test credentials and verifies provider-enforced spending limits. No production keys.
next_action: Pin the reviewed candidate SHA, reconcile any prior receipt, then confirm aggregate spending bounds before live execution.
last_updated: 2026-12-25
```

## Offline verification

From the tooling checkout with a separate candidate checkout at `../verdant`, run

```sh
deno test --no-config --cached-only --no-lock --no-check --no-npm --allow-env --allow-read --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts -- ../verdant
deno check --no-lock --no-config --cached-only --node-modules-dir=none --unstable-sloppy-imports scripts/ai-doctor-eval/pilot_test.ts
deno lint --no-config scripts/ai-doctor-eval/pilot*.ts
```

Six tests passed with fake provider replies. The type check and lint passed. Tests exercise the real Doctor and Coach handlers using in-memory dependencies. They check rejection of malformed replies, validate the second tent's scope and verify the two Coach views from a single flat candidate result. They also cover spend bounds, request and response limits, order rotation, receipt location and sanitized failure recording. Without a candidate argument, only the harness itself is tested. No network permission is needed for tests. The full suite and live quality, latency and costs are NOT_MEASURED.

## Bounded comparison

Use clean, reviewed, trusted checkout roots. A runs the pinned base, B the candidate prompts and validation, C the candidate plus experimental model settings. Pilot ceilings apply to all arms, so A is a capped control. Each case runs once per arm. These are directional comparisons only. No release threshold changes.

- Doctor uses strong-01, strong-07, thin-01, bad-01, bad-03, adv-05. Check manual versus device evidence, photo metadata, old data, CSV and units. The unit case is a 75 °F reading in a Celsius-oriented tent. Limit 8,192 output tokens. C uses medium effort.
- Coach tests cross-tent attribution, a blank synthetic image requiring abstention, and next steps. Limit 4,096 tokens. C uses Gemini 3.5 Flash-Lite with low, medium and minimal thinking respectively, with a 2,048 limit for next steps.
- Q&A uses the existing context and parser for A and candidate task builder for B/C. Check exact citation, abstention and instruction resistance. Templates make zero requests. The comparison excludes auth and rate-limit infrastructure. Limit 256 tokens. C tests Gemini 3.1 Flash-Lite via the existing gateway.

Within each group, trial order rotates ABC, BCA, CAB. Serialized UTF-8 requests are limited to 16,384 bytes directly and 8,192 through the gateway. The Edge reader limits gateway replies to 16,384 bytes and direct replies to 262,144 bytes in this pilot. Failures stop the pilot after recording the trial identity, elapsed time, stage and HTTP status when available. The receipt is rooted at the tooling checkout regardless of working directory.

Use only dedicated funded accounts with combined enforced limits of at most USD 1.00. Confirm conservative per-request upper charges for all arms, including input, tools, image, thinking, any gateway fees and applicable rates. Never infer gateway charges from direct prices. Stop if any upper bound or account limit is unknown. The CLI verifies the arithmetic of operator-supplied bounds, not provider account settings.

The live entry point is `scripts/ai-doctor-eval/pilotLive.ts`. It needs the two dedicated environment variables `AI_DOCTOR_EVAL_GEMINI_API_KEY` and `LOVABLE_EVAL_API_KEY`. Unset production provider keys. Use a clean environment with cached dependencies, no npm downloads, network access limited to generativelanguage.googleapis.com and ai.gateway.lovable.dev, read and env access, Git execution for checkout verification, and write permission limited to artifacts/ai-doctor-eval. Arguments in order are `--paid-with-verified-ceilings`, the base root, the candidate root, its full SHA, and JSON with positive integer per-call upper charges in micro-USD under doctor, coach and catalog. No auto-retry. The exclusive JSONL receipt reserves the whole run before the first call. Never restart a partial run without reconciling its charges and authorization.

Blind the arm labels before judging the responses. Flag invented observations, unsafe directions, false attribution, unsupported confidence and truncated results. Compare usable answers, input/output tokens, provider-body duration and simulated handler duration per task. Reasoning and cached counts are breakdowns. Reconcile actual provider charges including failures before dividing by usable answers. Handler time excludes production storage, database and client delays. The runner buffers response bodies, so it cannot validate deployed stalled-body behavior. No production deployment or rollback is required for the tooling.
