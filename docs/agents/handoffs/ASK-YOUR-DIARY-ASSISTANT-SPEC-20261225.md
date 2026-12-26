```text
TASK ASK-YOUR-DIARY-ASSISTANT-SPEC-20261225  priority: other  status: OPEN
goal: Land a spec for a read-only "Ask your diary" assistant: the grower asks a question, Gemini calls read-only lookups over that grower's own diary entries and sensor readings, and every statement in the answer cites the records it came from. This task is the spec only. No code.
why: Matthew, 2026-12-25, Taproot thread. He picked "Add a Gemini feature to Verdant" and "Assistant / tool calling", then answered "go ahead" to: "Do you want me to go ahead with the read-only 'Ask your diary' assistant as a new edge-function feature, starting with a spec and handoff block, and attach the repo with push access so I can open a draft PR?" Grower problem: finding what happened and what changed means scrolling a timeline.
branch: claude/ask-your-diary-assistant-spec
base: verdant-grow-diary @ c981bbcb4156ca15e73e664894a001db76910333 (live head by git ls-remote, 2026-12-25 14:56 UTC)
checkout: git fetch origin claude/ask-your-diary-assistant-spec verdant-grow-diary && git switch claude/ask-your-diary-assistant-spec
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3296
head_sha: see the pull request; this file is part of each commit so it cannot hold its own SHA. First pushed head d127bdb8ecc705910594d54c945919c9bf546e7b (2026-12-25 15:00 UTC), now superseded by the commit that fixes the three Codex P2 findings.
state: pushed, docs only: one new spec, this handoff. The PR was opened as a draft. GitHub records `ready_for_review by cheekhimself` at 2026-12-25 18:05:54 UTC; this session did not do that and has asked Matthew whether he did. Left as is.
current_step: Seat A exact-head review at 98f482777a8c829c75d17cc96720ea9a5846f276 was FAIL with two P2 findings (stale CI wording in the PR body; docs still said D1 to D5 were open). Both are fixed in one pass in the commit that carries this line. D1 to D5 are recorded in spec section 9 from PR comment 8077618930. Waiting on a new exact-head review of the new head.
next_action: A reviewer seat that did not write this reviews the new exact head. Then the Merge Steward decides on queuing after Matthew's per-item yes at that head. The build is a separate task: open its own handoff and branch from the then-current base; do not build on this branch.
post_merge_check: NOT_APPLICABLE (docs only; no user-facing behavior changes).
active_writer: Claude (Taproot thread)
decisions:
- 2026-12-25 Matthew: add a Gemini feature to Verdant; assistant / tool calling; go ahead with the read-only Ask your diary assistant, starting with a spec, a handoff block and a draft PR.
- Claude: no new provider. Verdant already calls Gemini for ai-doctor-review and ai-coach through supabase/functions/_shared/geminiDirectChat.ts, so this is a third pinned use of the same provider.
- Claude: version 1 has three read-only lookups and reuses the owned-read helpers that already back the MCP read tools, so row-level security stays the boundary.
- Claude: the server checks every cited record id against what the tools returned in that request, so the model cannot cite a record it was not shown.
- 2026-12-25 Claude, after the Codex review: the last of 3 model calls is reserved for the forced answer; the server copies evidence metadata from the matched tool record and ignores the model's; metering a third feature needs D5 because the ledger's feature checks allow only ai_doctor_review and ai_coach.
tried_and_rejected:
- Using the model names quoted by another tool (for example gemini-4-neon): not verified, and the tree pins different ids. Rejected until checked against Google's model page.
- Writing the edge function in this task: START_HERE section 5 and the CURRENT_STATE gate require Matthew to name an edge-function change; his yes named the spec, the handoff and the draft PR.
- Letting the assistant create Action Queue items or diary entries: breaks the read-only promise and AGENTS.md section 8.
commands:
- git ls-remote origin refs/heads/verdant-grow-diary
- gh api "repos/Verdant-OS/verdant-grow-diary/pulls?state=open&per_page=100" --jq '.[] | "\(.number)\t\(.head.ref)\t\(.title)"'
- git diff --stat origin/verdant-grow-diary...HEAD   (expect exactly two files, both under docs/)
files_touched: docs/specs/ask-your-diary-assistant.md (new); docs/agents/handoffs/ASK-YOUR-DIARY-ASSISTANT-SPEC-20261225.md (new)
files_remaining:
- none for this task. The build is a separate task with its own handoff once Matthew names it.
blockers:
- Matthew's per-item yes at the exact head for this docs PR. The earlier GitHub approval by mcheekostick-web was at 98f48277 and does not carry to a new head.
- Independent exact-head review of the spec: an eligible reviewer seat that did not write it. Not requested yet; GitHub comments by Claude are covered by the 2026-10-20 grant, routing is the Coordinator's.
open_questions:
- Does an owned-read helper for tents and plants of a grow already exist? Not checked.
- Does Gemini's OpenAI-compatible endpoint support a multi-round tool loop the way the spec needs? The tree proves one forced call per request only.
- Which exact fields ai-coach sends to Gemini today. The spec's privacy assumption is an inference from its imports.
gotchas:
- Open PRs #3271, #3289 and #3290 are in the AI functions; #3271 likely edits geminiDirectChat.ts. The build must not start on top of them without the holders' agreement.
- supabase/functions/mcp/index.ts and supabase/functions/_shared/lib are generated. Never hand-edit them.
- A new metered feature is a money change. AGENTS.md section 7 names only ai-doctor-review and ai-coach as metered today.
- The startup gate was not followed in order in this session: application code was read and a recommendation made before SENTINEL_ACK. Recorded in the ACK.
- No local test run exists. Nothing was installed. This PR changes docs only.
links:
- Spec: docs/specs/ask-your-diary-assistant.md
- Existing Gemini route: supabase/functions/_shared/geminiDirectChat.ts
- Existing owned-read helpers: src/lib/operatorAccountReadModels.ts
artifacts: the two files above
reviewer_seat: Seat A, posting as cheekhimself, reviewed 98f482777a8c829c75d17cc96720ea9a5846f276 on 2026-12-26 22:32 UTC: FAIL, P2:2. Earlier automatic Codex review at d127bdb8 had three P2 findings, fixed in 98f48277 and confirmed fixed by Seat A.
reviewer_sha: 98f482777a8c829c75d17cc96720ea9a5846f276 (FAIL; superseded by the fix commit)
session_state: Claude (Taproot thread), claude.ai session of 2026-12-25 and 2026-12-26. No routines, no paused workflows. Pending human decisions: approval of the D5 ledger migration; whether Matthew marked the PR ready. This session has not received D1 to D5 from Matthew directly; they are recorded from PR comment 8077618930.
claimed_by: Claude (Taproot thread), 2026-12-25 14:56 UTC
owner: Claude
last_updated: 2026-12-26 16:40 CT, by Claude (Taproot thread)

resume here: read docs/specs/ask-your-diary-assistant.md section 9 and PR comment 8077618930, confirm the open items listed at the end of section 9, re-read the open AI pull requests named in gotchas plus #3302 and #3300, then open a separate build task and handoff. Do not write the edge function under this task.
```
