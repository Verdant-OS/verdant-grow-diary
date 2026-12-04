# AI-DOCTOR-SUPABASE-JS-BUNDLE-20261204

```text
TASK AI-DOCTOR-SUPABASE-JS-BUNDLE-20261204  priority: P2  status: OPEN
goal: ai-doctor-review loads supabase-js through an import the Supabase deploy bundler includes, so the auth step stops throwing TypeError and a live AI Doctor review can run.
why: After #3163 (stage logging) was deployed through Lovable from 1d5be03c99ec5947153d77155da20c69d8c67bbf (its supabase/functions tree is identical to verdant-grow-diary da1e759b2), one Pro press on 2026-12-04 10:31 CT logged "ai-doctor-review status=unexpected stage=auth error=TypeError spend_may_exist=no" (Lovable function logs, read by Matthew's browser agent). Matthew asked for the root cause with file:line and the smallest fix with a regression test as a draft PR, no deploy, no merge, no secrets (relay 2026-12-04 16:39 UTC).
root_cause: supabase/functions/ai-doctor-review/index.ts:78 held the specifier in a const (SUPABASE_JS_SPECIFIER = "npm:@supabase/supabase-js@2") and :104 loaded it with import(SUPABASE_JS_SPECIFIER). Stage "auth" covers index.ts:340-360, and loadSupabaseClientFactory() is its first call that can throw. Source claims: Supabase serializes a function's module graph into one eszip at deploy and loads every module from it (Supabase blog "Edge Functions: Node and native npm compatibility", 2023-12-12); Deno leaves non-statically-analyzable dynamic imports out of a bundle (docs.deno.com deno compile, "Dynamic Imports"); importing an npm specifier the graph never prepared throws "TypeError: Loading unprepared module: npm:..." (denoland/deno#20479, #18744). Inference: the computed specifier left supabase-js out of the deployed eszip, so every request threw at the auth step. Not measured: the TypeError message itself (the log records only the class name by design).
branch: claude/project-thread-9nwy6i (restarted from verdant-grow-diary after #3163 merged)
base: verdant-grow-diary at da1e759b2
pr: see the PR for this branch (draft)
head_sha: see the PR; this file is committed in the same commit it describes
state: draft PR #3183. Code head bc85d6669b1a1517ec0b89e2c66a8fa55355252b; neither a Seat A nor a Seat C verdict on GitHub yet. This docs-only commit corrects the review gate (Matthew, 2026-12-04 17:14 UTC: "Fix #3183 too", matching the Seat C P3-1 fix on #3184); supabase/functions and tests unchanged.
current_step: required CI and clean Seat A and Seat C passes at the new head
next_action: (1) required checks green at the PR head (draft PRs skip required jobs on pull_request; a ci.yml workflow_dispatch on this branch runs them); (2) clean Seat A and Seat C passes at that exact head; (3) a VReviewer approve at that head; (4) Matthew's yes naming the PR and the full head SHA; (5) UK Cheese merges; (6) Matthew deploys ai-doctor-review through Lovable; (7) one signed-in press on a Pro plant.
post_merge_check: after deploy, one AI Doctor press on a Pro plant returns a review, or the Lovable function log shows a later stage than "stage=auth". NOT_MEASURED until then.
active_writer: Claude thread session for the "Get AI credits working end to end with Paddle" task
decisions: (1) The default factory lives in supabase/functions/ai-doctor-review/supabaseClientFactory.ts, which re-exports createClient from a static npm import, and index.ts loads it with the string literal import("./supabaseClientFactory.ts"). Deno sees both, so the package is bundled. (2) index.ts keeps a dynamic import so vitest, which cannot resolve npm: specifiers, never loads supabase-js: every handler test injects createClient. (3) The same loader also builds the service-role client at index.ts:284; both paths are fixed by the one change. (4) Grower-facing responses unchanged.
tried_and_rejected: a literal import("npm:@supabase/supabase-js@2") in index.ts (vitest would have to resolve npm: when it transforms the handler, which no test does today); a static import in index.ts (breaks every vitest test that loads the handler).
not_in_scope: supabase/functions/ai-coach/index.ts:318-320 has the same computed import (const supabaseSpecifier = "npm:@supabase/supabase-js@2"; import(supabaseSpecifier)) and likely fails the same way. Left unchanged; offered to Matthew as a separate slice. Also out: credit packs, Paddle, client copy, schema, RLS, auth settings.
commands: bunx vitest run src/test/ai-doctor-review-supabase-client-bundling.test.ts src/test/ai-doctor-review-unexpected-failure-log.test.ts src/test/ai-credit-replay-provider-boundary.test.ts src/test/ai-doctor-review-auth-config-diagnostics.test.ts --reporter=dot ; bun run typecheck
red_proof_recipe: git diff origin/verdant-grow-diary -- supabase/functions/ai-doctor-review/index.ts > x.patch && git apply -R x.patch && mv supabase/functions/ai-doctor-review/supabaseClientFactory.ts /tmp/ ; run the new test, expect 3 failures ; restore with git apply x.patch and move the file back
tests: new src/test/ai-doctor-review-supabase-client-bundling.test.ts (3 tests; parses the files with the TypeScript compiler). Repo install BLOCKED (bun install --frozen-lockfile 403s on the Lovable registry mirror). Run with vitest 3 and typescript 5.8.3 installed from the public registry in a scratch folder: fix set aside 3 failed / 3 tests; with the fix 3 passed. All ai-doctor*, ai-credit*, gemini and posthog-consent tests in that scratch run: 2654 passed, 2 failed, 6 files failed to load; the same 6 files fail identically with the fix set aside (missing js-yaml, date-fns, @tanstack/react-query in the scratch install, and the portability harness). CI is the full evidence.
files_touched: supabase/functions/ai-doctor-review/index.ts; supabase/functions/ai-doctor-review/supabaseClientFactory.ts (new); src/test/ai-doctor-review-supabase-client-bundling.test.ts (new); this file; docs/agents/handoffs/AI-DOCTOR-UNEXPECTED-STAGE-LOG-20261203.md (closed)
files_remaining: none for this slice
blockers: local install BLOCKED as above; deploy is Matthew's (Lovable).
open_questions: whether ai-coach fails live the same way (not measured).
gotchas: src/test/ai-credit-replay-provider-boundary.test.ts and the grounding static test pin lines in index.ts; untouched. Lovable commit d0a6ecde9 (sync branch lovable-sync-1796401867) is not on verdant-grow-diary and is not part of this slice.
links: task thread notes /mnt/project-files/.task-notes/cmsg_01P7pGxx3V5wxVuLXvJUxaGsTf2z49tQ4uiMmojFvUnMgM/working-notes.md (project folder, not repo)
artifacts: none
reviewer_seat: Seat A and Seat C (gated edge PR), both required; Matthew relays review asks to seats himself
reviewer_sha: none yet (no seat verdict at bc85d6669; owed at the new head)
session_state: no routines, no paused workflows. Pending human decisions: VReviewer approve, merge yes naming PR and SHA, Lovable deploy. The ai-coach follow-up is #3184; d0a6ecde9 was reopened as #3185.
claimed_by: Claude thread session for the "Get AI credits working end to end with Paddle" task, 2026-12-04 16:45 UTC
owner: Claude thread session for the "Get AI credits working end to end with Paddle" task
last_updated: 2026-12-04 17:15 UTC, by the Claude thread session for the "Get AI credits working end to end with Paddle" task
```
