```text
TASK SENSORPUSH-FLOWER-CREDENTIAL-ISSUER-20261215  priority: other  status: OPEN
goal: An owner-only way to issue one pi-ingest-readings bridge credential (bridge id + secret) for one tent, so the merged SensorPush bridge (#3190) can send the Flower tent's readings.
why: Matthew asked Claude to issue the SensorPush bridge key ("You issue it", 2026-12-15 03:53 UTC). The intake stores secrets AES-GCM encrypted with PI_INGEST_SECRET_KEY_V{N}, which exists only in the edge runtime, and no issuing path existed, so a hand-written row could never authenticate. Claude stopped, wrote nothing to production, and offered options; Matthew picked "Build the issue step" (2026-12-15 05:13 UTC).
branch: codex/sensorpush-bridge-credential-issuer
base: verdant-grow-diary
pr: see the PR opened from this branch (draft)
head_sha: read the current head from the PR
state: pushed draft, not reviewed, not merged, not deployed
current_step: independent review (Seat A or Seat C; edge function change)
next_action: Seat A or Seat C reviews the PR at its exact head; Matthew decides merge, then deploys and sets PI_INGEST_SECRET_KEY_V1 if it is not already set
post_merge_check: after deploy, one owner POST for the Flower tent returns 200 with bridge_id and secret; the bridge's --dry-run --once then a --once run stores pi_bridge rows on that tent. NOT_MEASURED until Matthew deploys.
active_writer: Codex (committed and pushed this patch on Matthew's pick, 2026-12-15, because a file-safety plugin blocked the Claude session from staging these files). Code author: Claude thread session for task ue541090ede703533d3b6ab22ecbda289. Both are contributors and excluded from independent review.
decisions: (1) New edge function issue-pi-ingest-bridge-credential, verify_jwt true, caller-JWT client only (no service role); owner from getClaims, tent ownership checked in code and by the INSERT RLS policy. (2) Live-sensor entitlement required, matching pi-ingest-readings and mint-bridge-token. (3) Key read through pi-ingest-readings/secretResolver.ts defaultEnvKeyProvider so the env read stays in its one allowed file; issuer uses the highest known version that is set; with none it returns 503 server_key_missing before making a secret. (4) Ciphertext and nonce stored as bytea hex input ("\x..."). (5) The resolver now also accepts PostgREST's "\x" hex text: before this change the unchanged resolver returned missing_ciphertext for that form (shown RED with a copy of the base file), so no bytea-stored credential could have authenticated. (6) Target tent for this task is Flower (a76f5a69...), per Matthew; the older SENSORPUSH-BRAVO-BRIDGE handoff names Vegetation Bravo.
tried_and_rejected: Writing the row by hand (needs the server key, which only the edge runtime holds). Moving the env read into the issuer (would widen the key-management guard).
commands: bun test ./src/test/issue-pi-ingest-bridge-credential.test.ts (26 pass); tsc --strict on handler.ts + secretResolver.ts (exit 0); prettier --check on changed files; node scripts/check-no-src-lib-imports.mjs; node scripts/verify-edge-shared-in-sync.mjs. bun install --frozen-lockfile is refused by the package proxy here, so bunx vitest, bun run typecheck, lint and build were not run locally; CI runs them.
files_touched: supabase/functions/issue-pi-ingest-bridge-credential/handler.ts, supabase/functions/issue-pi-ingest-bridge-credential/index.ts, supabase/functions/pi-ingest-readings/secretResolver.ts, supabase/config.toml, src/test/issue-pi-ingest-bridge-credential.test.ts, docs/pi-ingest-secret-key-management.md, docs/sensorpush-cloud-bridge.md, this file
files_remaining: none for this PR. A tent-page button that calls the issuer and shows the key once is a separate slice, not started.
open_questions: Whether PI_INGEST_SECRET_KEY_V1 is set in production and whether pi-ingest-readings is deployed there: NOT_MEASURED (an unsigned probe from this session was blocked).
gotchas: Deno tests (supabase/functions/pi-ingest-readings/*.test.ts) were not run locally (no deno); the new logic is covered by the bun/vitest file. Do not paste the issued secret into chat or commit it.
links: docs/pi-ingest-secret-key-management.md, docs/sensorpush-cloud-bridge.md
reviewer_seat: none yet
reviewer_sha: none yet
session_state: draft only; nothing merged, deployed, or written to production; no secret generated
claimed_by: Codex, 2026-12-15
owner: Matthew (merge, deploy, server key); branch held by Codex
last_updated: 2026-12-15 05:45 UTC, by Claude thread session
```
