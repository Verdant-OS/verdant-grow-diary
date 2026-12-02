# CLAUDE-PRICING-AI-DOCTOR-NOTE-2026-12-02

```text
TASK CLAUDE-PRICING-AI-DOCTOR-NOTE-2026-12-02  priority: P2  status: OPEN
goal: The Pricing page's AI Doctor credit note stops claiming "Included AI Doctor credits work today". It opens with "Every plan includes AI Doctor credits:" and keeps every allowance, the existing-Founder sentence and the credit-pack sentence unchanged.
why: No live AI Doctor review has completed since 2026-11-29 (the page drops the request before sending; diagnostic #3139 merged as 56c8433b; the signed-in re-test is still owed and is Matthew's). Static pricing copy cannot promise a live feature works. Matthew asked for honest wording as a small PR for his review (2026-12-02 17:11 UTC, via coordinator relay).
branch: claude/project-thread-1hkzag
base: verdant-grow-diary at a7ec088df73215b0db5435bd77d946ce7fdfaa5a
checkout: /home/user/verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3147 (draft)
head_sha: see the PR; this file is committed in the same commit it describes
state: pushed; draft PR open; no independent review yet. CI history: pull_request checks did not start on c11a6cbe25cb73fc9eb0b7c76a7342adf1f5ac7d or 7ea76d08baafc990f5aa9f88970e275a0d6dc84e because of GitHub's "Incident with Webhooks and Actions" (Actions major outage from 2026-12-02 16:26 UTC), not the org rename or any repo setting. A ci.yml workflow_dispatch on 7ea76d08 (run 46934447734) passed, giving 35/35 required contexts there; the pull_request-only mustBeGreen gates did not run on that head. Cloudflare, Render and Sentry showing queued with no runs is normal for this repo. This commit is one normal push, made on Matthew's word ("push #3147", 2026-12-02 18:05 UTC), to re-fire the pull_request checks.
current_step: waiting on pull_request CI at the PR head
next_action: (1) 35/35 required checks green at the PR head; (2) one independent exact-head review by a session that did not write this; (3) Matthew's per-item yes naming the PR and full head SHA, then the Merge Steward queues it.
post_merge_check: after live /version.json reports the merge SHA, open https://verdantgrowdiary.com/pricing signed out and expect the italic note under "AI Doctor Credits" to start "Every plan includes AI Doctor credits:" with no "work today".
active_writer: Claude thread session for the "Make the Pricing page's AI Doctor line true" task
decisions: (1) Copy only, one sentence opening only; allowance numbers, Founder sentence and pack sentence untouched so the existing pins in pricing.test.ts and pricing-ui.test.tsx keep holding. (2) Wording makes no claim about whether reviews work and promises no date, so it stays true whether or not the live fix lands soon. (3) New test file asserts on the resolved constant; no locked test edited.
tried_and_rejected: Adding a "reviews are being fixed" line (a status claim that would go stale and needs its own approval).
not_in_scope: FAQ answers (verdantSeoCopy.ts "Does Verdant charge extra for AI Doctor?" states allowances only, no "today" claim), public/llms.txt (prices only), any pricing numbers, billing, Paddle/Stripe, entitlements, AI Doctor credit logic, schema, RLS, edge functions.
commands: bunx vitest run src/test/pricing-ai-credit-note-no-works-today-claim.test.ts src/test/pricing.test.ts src/test/pricing-ui.test.tsx --reporter=dot ; bun run typecheck ; bunx prettier --check src/constants/pricing.ts src/test/pricing-ai-credit-note-no-works-today-claim.test.ts
red_proof_recipe: git diff origin/verdant-grow-diary -- src/constants/pricing.ts > x.patch && git apply -R x.patch ; run the new test, expect 2 of 3 tests to fail ; git apply x.patch
tests: new src/test/pricing-ai-credit-note-no-works-today-claim.test.ts (3 tests, 5 assertions). Local vitest and typecheck BLOCKED (frozen install 403s on the Lovable registry mirror; no npm fallback per AGENTS.md section 16). A bun mirror of the new assertions plus the two existing note pins ran 3 pass / 2 fail with the fix set aside and 5 pass / 0 fail with it. prettier --check PASS on both changed source files. CI is the evidence for this head.
files_touched: src/constants/pricing.ts; src/test/pricing-ai-credit-note-no-works-today-claim.test.ts (new); this file
files_remaining: none for this slice
blockers: local checks BLOCKED as above.
open_questions: none
gotchas: pricing.test.ts requires the only Founder sentence in the explainer to equal EXISTING_FOUNDER_HOLDER_NOTE, and pricing-ui.test.tsx requires the $9 sentence to name "Pro and Craft" and not "Founder". Keep sentence boundaries when editing the note.
links: live check 2026-12-02 ~17:20 UTC, signed out, build b8580e3a05c0aa97a9db3cbdfe939dce16ebeaa3, showed the old "work today" sentence.
artifacts: none
reviewer_seat: not yet requested; Matthew relays review asks to seats himself
reviewer_sha: none
session_state: no routines, no paused workflows. Pending human decisions: Matthew's review routing and merge yes.
claimed_by: Claude thread session for the "Make the Pricing page's AI Doctor line true" task, 2026-12-02 17:25 UTC
owner: Claude thread session for the "Make the Pricing page's AI Doctor line true" task
last_updated: 2026-12-02 18:10 UTC, by the Claude thread session for the "Make the Pricing page's AI Doctor line true" task
```
