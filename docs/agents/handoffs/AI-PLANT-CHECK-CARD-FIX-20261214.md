TASK AI-PLANT-CHECK-CARD-FIX-20261214  priority: other  status: OPEN
goal: AI Plant Check summary, detail card, and review request show the same reading; a diary photo from the last 7 days counts as a plant photo (option A).
why: A grower who logged a reading and a photo was told there were no current tent readings and to add a plant photo. Matthew Cheek chose option A on 2026-12-14. Seat A review 6324183044 (comment 7686183546) failed the first head with 4 P2s and 3 P3s.
branch: cursor/ai-plant-check-card-fix-ba92
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3239 ready, not queued
head_sha: the commit that records this Seat A fix; previous reviewed head af33b4c5ba2705934dd171ebf91db8acc29b4fc6
state: pushed, non-draft
current_step: Seat A fixes committed; required CI still to be read at the new head
next_action: report the new head SHA and the required-check tally; do not merge or queue
post_merge_check: on the live SHA, at phone width, log a reading and a photo on a test plant, open AI Plant Check, reload, and confirm both lines. NOT_MEASURED until then.
active_writer: Grok
decisions: Photo option A. Clock skew is 2 minutes (AI_DOCTOR_READINESS_CLOCK_SKEW_MS) for snapshots and photos. Invalid live rows with no usable readings share the sentence "Latest bridge reading is invalid." Future snapshots are stale, not accepted. Quick Log companion photos are read from the real companion row (details.photo_url plus linked_grow_event_id) and stamped onto timeline evidence items with the row's plant_id. The mirrored timeline type is unchanged; plant id is attached at runtime. Detail card and timeline launch both call plantPhotoCountsForReadiness. The six mirrored source files and supabase/ stay untouched. Locked tests were not edited.
tried_and_rejected: Editing src/lib/timelineFilterRules.ts and src/lib/diaryEntryRules.ts to add plantId and details.photo_url drifted the edge mirror. Those edits were reverted. plant id is copied onto the diary item at runtime instead.
commands: bunx vitest run src/test/ai-doctor-readiness-seat-a-fixes.test.ts src/test/ai-doctor-readiness-section-sensor-wire.test.tsx src/test/ai-doctor-readiness-photo-window-surfaces.test.tsx src/test/ai-doctor-readiness-effective-sensor-rules.test.ts src/test/ai-doctor-readiness-card-agreement.test.tsx src/test/ai-doctor-live-review-readiness-signal.test.tsx src/test/plant-detail-ai-doctor-readiness-live-caller.test.tsx src/test/plant-detail-ai-doctor-readiness-sensor-contract.test.ts src/test/ai-doctor-readiness-signal-props.test.tsx src/test/plant-detail-timeline-evidence-readiness-launch.test.tsx --reporter=dot; bun run typecheck; node scripts/verify-edge-shared-in-sync.mjs --check-only; node scripts/scorer-lock.mjs --report --strict
files_touched: src/lib/aiDoctorReadinessEffectiveSensorRules.ts src/lib/aiDoctorReadinessSummaryRules.ts src/components/PlantDetailAiDoctorLiveReview.tsx src/components/PlantDetailAiDoctorReadiness.tsx src/components/PlantDetailAiDoctorReadinessSection.tsx src/components/PlantDetailTimelineEvidenceReadinessLaunch.tsx src/hooks/useTimelineMemory.ts src/test/ai-doctor-readiness-seat-a-fixes.test.ts src/test/ai-doctor-readiness-section-sensor-wire.test.tsx src/test/ai-doctor-readiness-photo-window-surfaces.test.tsx docs/agents/handoffs/AI-PLANT-CHECK-CARD-FIX-20261214.md
files_remaining: none in this slice
blockers: none
open_questions: none
gotchas: Grounding reads packet.readiness.missing as disclosure text, not as a plant-photo allow/deny gate. A diary item with no plant id does not count as this plant's photo.
links: review 6324183044, verdict comment 7686183546
artifacts:
reviewer_seat: Seat A, FAIL at af33b4c5ba2705934dd171ebf91db8acc29b4fc6
reviewer_sha: af33b4c5ba2705934dd171ebf91db8acc29b4fc6
session_state:
claimed_by: Grok, 2026-12-14 01:50 UTC
owner: Grok
last_updated: 2026-12-14 03:25 UTC, by Grok
