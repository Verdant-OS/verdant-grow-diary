# ai-doctor-review diagnosis (read-only), 2026-11-30 00:15Z–00:30Z

## Findings
1. Requests reaching the function: NOT_MEASURED. The function log tool returned "No logs found for edge function 'ai-doctor-review'", and the HTTP edge-log table returned zero rows for every time range (the log store is empty right now). OPTIONS and POST status: NOT_MEASURED.
2. Log lines / reason: none available to quote, so NOT_MEASURED.
3. Secrets (names only):
   - GEMINI_API_KEY: MISSING
   - PAYMENTS_ENVIRONMENT: present
   - AI_DOCTOR_RECEIPT_HMAC_KEY: present
   - AI_DOCTOR_RECEIPT_HMAC_KEY_ID: present
4. Deployed version/time: no tool shows it. Last deploy by this agent was about 02:38 UTC (date as reported then), from code identical to d4bf3acbb.

## Reading
Evidence: the committed function reads GEMINI_API_KEY (index.ts:390). If it is missing, the function logs `ai-doctor-review status=config_missing missing=gemini_api_key` and returns HTTP 200 with `{ ok: false, reason: "config" }` (index.ts:396-402). No credit is spent.
Guess, not confirmed by logs: the 00:22Z POST got this "config" reply.

## Smallest fix (proposed, not done)
Matthew adds the GEMINI_API_KEY secret in Project Settings → Secrets, or approves it by name. No code change and no redeploy are needed. The next signed-in AI Doctor request should then succeed, or show a different reason in the logs.
