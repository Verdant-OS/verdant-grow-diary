# Ask your diary: a read-only assistant over the grower's own records

Status: draft spec. Nothing is built. Written by Claude (Taproot thread), 2026-12-25.
Read base: `verdant-grow-diary` at `c981bbcb4156ca15e73e664894a001db76910333` (live head by
`git ls-remote`, 2026-12-25 14:56 UTC).
Handoff: `docs/agents/handoffs/ASK-YOUR-DIARY-ASSISTANT-SPEC-20261225.md`.

Founder decision: Matthew, 2026-12-25, in the Taproot thread. He picked "Add a Gemini feature to
Verdant" and "Assistant / tool calling", then answered "go ahead" to this question: "Do you want me
to go ahead with the read-only 'Ask your diary' assistant as a new edge-function feature, starting
with a spec and handoff block, and attach the repo with push access so I can open a draft PR?"

That yes covers this spec, its handoff and a draft pull request. It does not name the edge-function
build, a credit weight, or a pull request and SHA. Section 9 records the five decisions made later
the same day and where that record comes from.

Evidence labels in this file follow `CLAUDE.md`: `established fact` is read from the tree at the base
above; `inference` and `uncertainty` are marked where they occur.

## 1. Summary

A grower types a question about their own grow, such as "what changed in Tent 2 this week?". The
server lets the model call a small set of read-only lookups over that grower's own diary entries
and sensor readings, then returns a short answer in which every statement points at the records it
came from, and says what is missing.

Grower impact: a tired grower gets the answer to "what happened?" and "what changed?" without
scrolling a timeline, and can tap through to the entry or reading behind each line. The assistant
reads. It does not write a diary entry, an alert, an Action Queue item or a device command.

Why this and not a new provider: Verdant already calls Google Gemini for AI Plant Check
(`ai-doctor-review`) and AI Coach (`ai-coach`) through
`supabase/functions/_shared/geminiDirectChat.ts`, and `ai-doctor-review` already uses a forced
function call for structured output (`established fact`). This feature adds a third pinned use of the
same provider. It adds no provider and no SDK.

## 2. Requirements and assumptions

### 2.1 Requirements

- **A1. Read-only.** The feature performs no insert, update or delete on any grower record, sensor
  table, alert or Action Queue table. The only writes are the credit ledger calls in A9.
- **A2. Own records only.** Every lookup runs as the verified caller through a user-scoped Supabase
  client, so row-level security decides what is visible. The server takes the user from the verified
  token. It never accepts a user id, account id or plan from the request body. The service role is
  not used for these reads.
- **A3. Scoped to one grow.** The request names one `growId` the caller owns. A tent or plant filter
  is optional and must belong to that grow. Lookups outside that grow are refused, not widened.
- **A4. Fixed tool set, version 1.** The model may call only these lookups. Each reuses an existing
  owned-read helper where one exists (`established fact`: both helpers below are exported from
  `src/lib/operatorAccountReadModels.ts` and already back the MCP server's read tools):
  - `list_recent_diary_entries(growId, limit ≤ 50, since?)` → `listRecentDiaryEntriesForOwnedGrow`.
  - `get_latest_sensor_snapshot(tentId)` → `getLatestSensorSnapshotForOwnedTent`.
  - `list_tents_and_plants(growId)`: names, ids and stage, so the model can resolve "Tent 2".
    `uncertainty`: whether an owned-read helper for this already exists was not checked.
  A `since?` argument on the diary lookup is new; without it, "this week" cannot be answered
  honestly. It is a filter on observation time, added in the helper, not in the edge function.
- **A5. Bounded loop.** At most 3 model calls and at most 6 tool calls per question. The last
  model call is reserved for the answer: calls 1 and 2 may request tools; call 3 is always sent
  with the answer function forced and no lookup tools offered, so it cannot ask for another
  lookup. If the 6-call bound is reached in call 1, call 2 is skipped and the forced answer call
  follows. A model that answers in call 1 or 2 ends the loop early. A malformed, unknown or
  out-of-scope tool call is answered with a refusal result and counts toward the 6. There is no
  fourth model call and no retry. If the forced call returns no valid answer, the response is the
  calm failure in A13 and the credit is refunded.
- **A6. Answer contract.** The final answer is a forced function call, as in `ai-doctor-review`,
  with these fields:
  - `answer`: plain text, short.
  - `statements[]`: each with `text`, `kind` (`observation` | `measurement` | `calculation` |
    `interpretation`) and `evidence[]`.
  - `evidence[]` items: `record_type` (`diary_entry` | `sensor_reading`), `record_id`,
    `observed_at`, and for readings `source` (`live` | `manual` | `csv` | `demo` | `stale` |
    `invalid`), `metric`, `value`, `unit`.
  - `missing[]`: what the grower would need to log or connect for a better answer.
  - `uncertainty`: one sentence, required whenever any statement is an `interpretation`.
- **A7. Evidence is checked on the server.** Every `record_id` in the answer must be one the tools
  returned in this request. A statement whose evidence fails that check is dropped, and if any
  statement is dropped the response says so. An answer with no surviving statement returns the
  calm "not enough in your diary to answer that" message. The model cannot cite a record it was
  not shown.
  The server, not the model, supplies the evidence metadata. The model's `evidence[]` is read for
  `record_type` and `record_id` only. `observed_at`, `source`, `metric`, `value` and `unit` in the
  response are copied from the matched tool record, and anything the model wrote in those fields
  is discarded. A cited id whose `record_type` does not match the returned record fails the check.
  So a stale reading cannot be relabeled `live`, and a value cannot be altered, by citing a real id.
- **A8. Sensor truth is preserved.** Values pass through as stored, with their unit and both
  timestamps (observed and ingested) and the time zone the records carry. Zero is a value, not
  missing. Missing, stale and invalid are three different things and are labeled separately. A
  `demo` or `stale` reading is never described as current.
- **A9. Metered before the model call.** The feature spends AI credits before the first model call
  and refunds with an append-only reversal when the call fails, using the same ledger path as
  `ai-coach` (`established fact`: `ai-coach` calls the `ai_credit_spend`, `ai_credit_refund` and
  `ai_credit_attach_result` RPCs). The client cannot set weight, tier, model or plan. The weight is
  decided in D1. Quota denial is a calm response.
  **This requirement cannot be built without a schema decision (D5).** `established fact` at the
  base: the ledger accepts only two feature names. `feature` carries
  `CHECK (feature IN ('ai_doctor_review','ai_coach'))` in
  `supabase/migrations/20260605230401_45a4c0c5-1c7f-4d79-8490-d2649114ed83.sql`,
  `20260719043000_ai_credit_result_cache.sql` and
  `20260721190434_d4c06065-8426-4d69-aac6-f1135e381aee.sql`, and
  `20260728090736_ai_credit_pack_portability.sql` raises `invalid_feature`. Whether production
  matches the committed migrations is `NOT_MEASURED`. A third metered feature therefore needs
  either a new additive migration that widens those checks and the RPC allowlists, or metering
  under an existing feature name. D5 records the first; the migration itself still needs its own
  approval.
- **A10. Pinned route, fail closed.** The model call goes through `geminiDirectChat.ts` under a new
  pinned feature name. A missing key or an unpinned feature fails before any network call, as
  today. There is no model escalation.
- **A11. Cautious cultivation wording.** The assistant reports what the records show. It does not
  diagnose, recommend a dose, a feed schedule or an equipment change, or sound certain from one
  photo or one reading. A question asking for a diagnosis is answered with what the records show
  and a pointer to AI Plant Check.
- **A12. Diary text is untrusted.** Notes, imported CSV text and device names can contain
  instructions. Tool results are passed as data in tool messages, never concatenated into the
  system prompt. The tool set in A4 has no write and no external fetch, so an injected instruction
  has nothing to call. A test covers a note that says to ignore the rules.
- **A13. Works when things fail.** Sensor lookups failing does not block a diary-only answer. A
  model or provider failure shows a calm error, refunds the credit and leaves the diary fully
  usable. The feature is one entry point; the diary never depends on it.
- **A14. Privacy.** Only the scoped records needed for the question are sent to the provider. No
  photos in version 1. No secrets, tokens, email addresses or billing data are sent. The request
  and reply bodies are not logged. Analytics capture follows the existing consent header used by
  `ai-coach`.

### 2.2 Assumptions

- `inference`: AI Coach already sends diary and sensor context for the caller's grow to Gemini, so
  this feature sends the same class of data to the same provider. Basis: `ai-coach` imports the
  sensor-snapshot context builders and the Gemini route helpers. The exact fields it sends were not
  traced. The build slice confirms this before relying on it.
- `uncertainty`: the Gemini model ids. The tree pins `gemini-3-flash-preview` and
  `gemini-2.5-flash`, checked against Google's page on 2026-10-11 per the module's own comment.
  They were not re-checked for this spec. The build slice re-checks the id it pins against
  Google's model page and records the date, as that module already does. Model names quoted from
  other tools are not used until verified.
- `uncertainty`: multi-round tool calling through Gemini's OpenAI-compatible endpoint. The tree
  proves one forced call per request, not a loop. The build slice proves the loop with a fixture
  before any UI work.

### 2.3 Out of scope

Row-level security and auth. Schema and migrations, with one possible exception: the credit-ledger
change described in A9, which exists only if Matthew picks that option in D5 and names it. No
existing migration is edited under any option. The MCP server and its generated bundle. Photos.
Voice. Conversation memory across questions. Writing diary entries. Alerts. Action Queue items.
Device commands. Pricing copy, paywall UI and checkout. Any provider other than the one in use.

## 3. File-level plan (for the build slice; nothing here is written yet)

| Path | Change |
| --- | --- |
| `src/lib/askDiaryRules.ts` | New, pure. Loop bounds, tool-call validation, the A7 evidence check, answer shaping. No clock, no I/O. |
| `src/lib/askDiaryToolSchemas.ts` | New. The three tool schemas and the answer schema as typed constants. |
| `src/lib/operatorAccountReadModels.ts` | Add the optional `since` filter to `listRecentDiaryEntriesForOwnedGrow`. Old callers unchanged. |
| `supabase/functions/_shared/lib/...` | Mirror of the two new `src/lib` files, by the existing sync script. Never hand-edited. |
| `supabase/functions/_shared/geminiDirectChat.ts` | Add the pinned feature and its route. |
| `supabase/migrations/<new>.sql` | Only under D5 option 1: one new additive migration widening the ledger `feature` checks and the spend, refund and attach-result RPC allowlists. A separate migration pull request, held for Matthew, applied by the operator. |
| `supabase/functions/ask-diary/index.ts` | New edge function: verify user, check ownership, meter, run the bounded loop, check evidence, refund on failure. |
| `src/lib/askDiaryService.ts` | New. The one client call. |
| `src/constants/askDiaryCopy.ts` | New. Every user-facing string, pinned for tests. |
| `src/components/...` | One presenter: question box, answer, evidence links, missing list. It saves nothing. Placement is D3. |
| `src/test/ask-diary-*.test.ts(x)` | New tests, section 5. |

Collision note (`established fact`, open pull requests read live 2026-12-25): #3271
(`claude/project-thread-1vhml7`, caps Gemini reply length), #3289
(`codex/verdant-ai-evidence-20261225`) and #3290 (`codex/verdant-ai-pilot-20261225`) are open in the
AI functions. #3271 is likely to edit `geminiDirectChat.ts`. The build slice starts after those
land or records each holder's agreement; it does not edit another holder's branch.

## 4. Implementation notes

- Keep every rule in `askDiaryRules.ts`. The edge function wires I/O around it and holds no rule.
- The tool handlers call the owned-read helpers with the user-scoped client. Do not write new
  queries in the edge function.
- Send tool results back as `tool` role messages. Truncate long notes to a fixed length with a
  visible marker, so one long entry cannot crowd out the rest.
- Stable ordering: entries by observed time descending, then id. No randomness.
- Rows that predate a field (no source label, no unit) stay readable: the tool reports the field
  as missing; it does not guess one.
- The response carries enough for the UI to deep-link each evidence item to its timeline entry or
  reading, using routes that exist. No new route unless D3 chooses one.
- Record the model id sent and the historical recorded id the way the other two features do.

## 5. Tests required

Each new test is proven red before its fix, with the failing count in the pull request body.

- Rules, pure: the loop makes at most 3 model calls and 6 tool calls; when calls 1 and 2 both
  request tools, call 3 is sent with the answer forced and no lookup tools, and an answer is
  still returned; reaching 6 tool calls in call 1 skips call 2; a forced call with no valid answer
  yields the calm failure; a cited real id with an altered value, unit, timestamp or source comes
  back with the stored metadata, not the model's; unknown tool, wrong grow and malformed
  arguments are refused and counted; evidence check drops a statement citing an unseen id, a
  seen id of the wrong type, and an empty evidence list; zero survives as a value; missing, stale
  and invalid stay distinct; ordering is stable on equal timestamps; old rows without source or
  unit are reported as missing fields.
- Edge function, with the existing harness style: unauthenticated is refused before any spend;
  another user's `growId` is refused before any spend; spend happens before the model call;
  a provider failure refunds exactly once; a repeated request does not double-spend; quota denial
  returns the calm response; missing key and unpinned feature fail closed with no network call;
  the request body's user id, weight, tier and model are ignored.
- Injection: a diary note containing instructions does not change the tool set, the scope or the
  answer contract.
- Static safety: the function imports no service-role client for reads, no write helper, no Action
  Queue or device module.
- UI: loading, error, empty diary, quota denied, partial answer with dropped statements, repeat
  taps send one request, keyboard use, mobile width, back and cancel.
- A row-level security runtime check that a second user's entries never appear in tool results,
  if the existing harness can run it; otherwise `BLOCKED` with the reason.

## 6. Validation commands

```bash
bun run typecheck
bunx vitest run src/test/ask-diary-rules.test.ts src/test/ask-diary-edge.test.ts --reporter=dot
bun run lint
node scripts/verify-edge-shared-in-sync.mjs
bun run build
```

Exact test file names are set by the build slice. Local installs have been `BLOCKED` in earlier
Taproot sessions by the registry mirror; if so, CI is the measured run and the handoff says that.

## 7. Safety verdict

`NOT_MEASURED`. This is a design. As designed it is read-only, scoped by row-level security to the
caller's own grow, metered before spend, bounded, and unable to act on hardware or the Action
Queue. Whether the build matches is decided by the tests in section 5 and an independent exact-head
review. It is gated work: an edge function, a new metered feature and an AI provider call.

## 8. Risk and rollback

| Risk | Control |
| --- | --- |
| The model states something the records do not show. | A7 drops unsupported statements; A6 requires `uncertainty` on interpretation. |
| Another grower's data leaks. | A2 and A3: user-scoped client, row-level security, ownership check before spend, runtime test. |
| Runaway cost. | A5 bounds, A9 metering before the call, the reply-length cap from #3271 once it lands. |
| Injected instructions in a note. | A12; no write or fetch tool exists to be called. |
| Cultivation advice from weak evidence. | A11; diagnosis is sent to AI Plant Check. |
| Provider outage. | A13: calm error, refund, diary unaffected. |

Rollback: the feature is one edge function, one pinned route and one UI entry point. Removing the
entry point hides it; reverting the code pull request removes it. Credit ledger rows it wrote stay,
as append-only history. Under D5 option 2 there is no schema change and nothing to migrate back.
Under D5 option 1 the widened ledger checks stay in place after a code revert: a merged migration
is permanent, and narrowing the checks again would need another additive migration and would fail
while rows with the new feature name exist. That is the cost of option 1.

## 9. Founder decisions D1 to D5

Recorded on pull request #3296, comment 8077618930, posted by the `cheekhimself` account on
2026-12-25 22:10 UTC. The comment states that Matthew replied "approve" to the five directions
below and authorized recording them. `source claim`: this file repeats that comment. The spec's
author did not receive these answers from Matthew directly, and agent sessions also post through
that account. The comment keeps merge, migrations, paid testing and production on hold and
authorizes no provider calls.

- **D1. Credit weight.** One credit per question, on Free and on paid, covering every lookup in
  that question, drawn from the existing shared allowance. A failure is refunded exactly once.
  A retry never charges twice.
- **D2. The build.** Claude is the sole builder of a separate read-only `ask-diary` edge function.
  The Coordinator seat coordinates. The build starts with isolated synthetic tests after claims
  and sequencing are checked, on its own branch and handoff, never on this spec branch.
- **D3. Where it lives.** A collapsible question box on the grow and tent timelines. Every lookup
  and citation stays within the selected grow and any selected tent.
- **D4. Model.** Pin `gemini-3.5-flash-lite` for this feature, with no automatic escalation.
  `uncertainty`: that id is not one the tree pins today and was not checked against Google's
  model page for this spec. The build checks it and records the date before pinning it (2.2).
- **D5. Ledger.** A distinct `ask_diary` ledger category, kept separate from AI Coach. This is
  option 1 in A9: it needs a new additive migration, and the comment says any migration or SQL
  needs its own prior approval. Until that approval exists the build uses a simulated ledger
  offline and A9 is not met in production.

Still open after these decisions: approval of the ledger migration named in D5; verification of
the model id in D4; the holders' agreement on the open pull requests in section 3. The recording
comment also names #3302 (shared Gemini route) and #3300 (timeline) as possible overlaps;
neither was read for this spec.

## 10. Acceptance criteria for this spec pull request

- This file and the handoff file are the only files changed.
- No governance file, no `supabase/`, no `src/`, no lockfile is touched.
- An independent reviewer who did not write it confirms the facts labeled `established fact`
  against the base SHA above.
