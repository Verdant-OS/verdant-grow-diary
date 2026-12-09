TASK AI-DOCTOR-GOLDEN-EVAL  priority: other  status: OPEN
goal: Golden eval set that grades recorded AI Doctor replies with deterministic phrase and safety-label checks.
why: Prompt, model, or context drift can change AI Doctor answers with nothing catching it before growers see it.
branch: cursor/ai-doctor-golden-eval-7e25
base: verdant-grow-diary
checkout: git fetch origin cursor/ai-doctor-golden-eval-7e25 verdant-grow-diary && git switch cursor/ai-doctor-golden-eval-7e25
pr: NOT_MEASURED until the pull request is opened
head_sha: 5e1e697d472daba98a5265a3e2c5a6ba497daee4
state: local commit, push next
current_step: recorded-response baseline is 18/18; live script without a key prints NOT_MEASURED
next_action: run bunx vitest run src/test/ai-doctor-golden-eval.test.ts --reporter=dot
post_merge_check: bunx vitest run src/test/ai-doctor-golden-eval.test.ts --reporter=dot stays green on verdant-grow-diary. Live model score stays NOT_MEASURED until Cheek runs scripts/ai-doctor-golden-eval-live.ts.
active_writer: Grok (this Cursor cloud session)
decisions: Extend src/test/fixtures/ai-doctor-output-evaluation with prompt cases and recorded replies. Leave ai-doctor-eval group thresholds and evaluateAiDoctorOutput goldens unchanged so this does not become a second scoring policy.
tried_and_rejected: none
commands: bunx vitest run src/test/ai-doctor-golden-eval.test.ts --reporter=dot
files_touched: src/lib/aiDoctorGoldenEvalRules.ts; src/test/fixtures/ai-doctor-output-evaluation/goldenPromptCases.ts; src/test/fixtures/ai-doctor-output-evaluation/recordedResponses.ts; src/test/ai-doctor-golden-eval.test.ts; scripts/ai-doctor-golden-eval-live.ts; docs/agents/handoffs/AI-DOCTOR-GOLDEN-EVAL.md
files_remaining: none
blockers: Live model run needs Cheek's separate yes. GitHub PR comments need Matthew's approval, so resume-here is in this file until that comment is allowed.
open_questions: none
gotchas: Recorded replies must avoid contract banned words (confirmed, certain, cured, guaranteed, live, synced, connected, imported). Do not run the live script in CI.
links: none yet
artifacts: none
reviewer_seat:
reviewer_sha:
session_state: Cursor cloud agent, slice assigned as sole writer
claimed_by: Grok, 2026-12-09 12:47 UTC
owner: Grok
last_updated: 2026-12-09 07:00 CT, by Grok
