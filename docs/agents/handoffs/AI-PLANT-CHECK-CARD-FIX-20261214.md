TASK AI-PLANT-CHECK-CARD-FIX-20261214  priority: other  status: OPEN
goal: AI Plant Check summary, detail card, and review request show the same reading; a diary photo from the last 7 days counts as a plant photo (option A).
why: A grower who logged a reading and a photo was told there were no current tent readings and to add a plant photo. Matthew Cheek chose option A on 2026-12-14.
branch: cursor/ai-plant-check-card-fix-ba92
base: verdant-grow-diary
pr: draft, opened from this branch
head_sha: implementation bb81286bf18f00c9a9407d99ed1cbc5a2fd022f6; the pull request head is the commit that records this line
state: pushed draft
current_step: validation passed; draft PR next
next_action: open the draft PR and paste the head SHA into this file
post_merge_check: on the live SHA, at phone width, log a reading and a photo on a test plant, open AI Plant Check, reload, and confirm both lines. NOT_MEASURED until then.
active_writer: Grok
decisions: Photo option A. The six mirrored files and supabase/ stay untouched. Locked tests were not edited; all four named files passed.
tried_and_rejected: none
commands: bunx vitest run src/test/ai-doctor-readiness-effective-sensor-rules.test.ts src/test/ai-doctor-readiness-card-agreement.test.tsx src/test/ai-doctor-live-review-readiness-signal.test.tsx src/test/plant-detail-ai-doctor-readiness-live-caller.test.tsx src/test/plant-detail-ai-doctor-readiness-sensor-contract.test.ts src/test/ai-doctor-readiness-signal-props.test.tsx --reporter=dot; bun run typecheck; bun run lint; node scripts/verify-edge-shared-in-sync.mjs --check-only; node scripts/scorer-lock.mjs --report --strict
files_touched: src/lib/aiDoctorReadinessEffectiveSensorRules.ts src/lib/aiDoctorReadinessSummaryRules.ts src/components/PlantDetailAiDoctorLiveReview.tsx src/components/PlantDetailAiDoctorReadiness.tsx src/components/PlantDetailAiDoctorReadinessSection.tsx src/test/ai-doctor-readiness-effective-sensor-rules.test.ts src/test/ai-doctor-readiness-card-agreement.test.tsx docs/agents/handoffs/AI-PLANT-CHECK-CARD-FIX-20261214.md
files_remaining: none in this slice
blockers: none
open_questions: none
gotchas: Grounding reads packet.readiness.missing as disclosure text, not as a plant-photo allow/deny gate.
links:
artifacts:
reviewer_seat:
reviewer_sha:
session_state:
claimed_by: Grok, 2026-12-14 01:50 UTC
owner: Grok
last_updated: 2026-12-13 19:50 CT, by Grok
