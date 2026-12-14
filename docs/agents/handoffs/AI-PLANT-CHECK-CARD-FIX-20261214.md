TASK AI-PLANT-CHECK-CARD-FIX-20261214  priority: other  status: OPEN
goal: AI Plant Check summary, detail card, and review request show the same reading; a diary photo from the last 7 days counts as a plant photo (option A).
why: A grower who logged a reading and a photo was told there were no current tent readings and to add a plant photo. Matthew Cheek chose option A on 2026-12-14. Seat A review 6324571547 (comment 7687238203) failed 1b11c3bddc3c9c82c07b1d530b5f6089b767011e with 2 P2s and 3 P3s after the earlier findings were fixed.
branch: cursor/ai-plant-check-card-fix-ba92
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3239 ready, not queued
head_sha: the commit that records the Seat A re-review fix; previous reviewed head 1b11c3bddc3c9c82c07b1d530b5f6089b767011e
state: pushed, non-draft
current_step: CI follow-up — photo window query is opt-in so the recap stays one read; the packet guard drops only future timestamps
next_action: report the new head SHA and the required-check tally; do not merge or queue
post_merge_check: on the live SHA, at phone width, log a reading and a photo on a test plant, open AI Plant Check, reload, and confirm both lines. NOT_MEASURED until then.
active_writer: Grok
decisions: Photo option A. Clock skew is 2 minutes (AI_DOCTOR_READINESS_CLOCK_SKEW_MS) for snapshots and photos. Invalid live rows with no usable readings share the sentence "Latest bridge reading is invalid." Future snapshots are stale, not accepted, and buildGuardedAiDoctorReviewRequestPacket drops a future manual snapshot and future current-sensor rows before the packet builder. The packet file itself stays untouched because it is mirrored. Quick Log companion photos stamp hasPhoto on the parent whose action id matches linked_grow_event_id. A second companion-photo diary item is not added. The recap hook stays capped at 10. Photo checks read photoRows from a 7-day entry_at query capped at 100. Detail and launch use those rows through readinessDiaryPhotoCandidates. The six mirrored source files and supabase/ stay untouched. Locked tests were not edited.
tried_and_rejected: Editing src/lib/timelineFilterRules.ts and src/lib/diaryEntryRules.ts to add plantId and details.photo_url drifted the edge mirror. Those edits were reverted. plant id is copied onto the diary item at runtime instead.
commands: bunx vitest run src/test/ai-doctor-readiness-seat-a-fixes.test.ts src/test/ai-doctor-readiness-section-sensor-wire.test.tsx src/test/ai-doctor-readiness-photo-window-surfaces.test.tsx src/test/ai-doctor-readiness-effective-sensor-rules.test.ts src/test/ai-doctor-readiness-card-agreement.test.tsx src/test/ai-doctor-live-review-readiness-signal.test.tsx src/test/plant-detail-ai-doctor-readiness-live-caller.test.tsx src/test/plant-detail-ai-doctor-readiness-sensor-contract.test.ts src/test/ai-doctor-readiness-signal-props.test.tsx src/test/plant-detail-timeline-evidence-readiness-launch.test.tsx --reporter=dot; bun run typecheck; node scripts/verify-edge-shared-in-sync.mjs --check-only; node scripts/scorer-lock.mjs --report --strict
files_touched: src/lib/aiDoctorReadinessEffectiveSensorRules.ts src/lib/aiDoctorReviewPacketGuard.ts src/hooks/usePlantRecentActivity.ts src/hooks/usePlantReadinessDiaryWindow.ts src/hooks/useTimelineMemory.ts src/components/PlantDetailAiDoctorLiveReview.tsx src/components/PlantDetailAiDoctorReadiness.tsx src/components/PlantDetailTimelineEvidenceReadinessLaunch.tsx src/test/ai-doctor-readiness-window-agreement.test.tsx src/test/ai-doctor-readiness-clock-and-packet-guard.test.ts src/test/timeline-memory-companion-photo-parent.test.tsx src/test/plant-readiness-diary-window-query.test.ts docs/agents/handoffs/AI-PLANT-CHECK-CARD-FIX-20261214.md
files_remaining: none in this slice
blockers: none
open_questions: none
gotchas: Grounding reads packet.readiness.missing as disclosure text, not as a plant-photo allow/deny gate. A diary item with no plant id does not count as this plant's photo.
links: review 6324571547, verdict comment 7687238203
artifacts:
reviewer_seat: Seat A, FAIL at 1b11c3bddc3c9c82c07b1d530b5f6089b767011e
reviewer_sha: 1b11c3bddc3c9c82c07b1d530b5f6089b767011e
session_state:
claimed_by: Grok, 2026-12-14 01:50 UTC
owner: Grok
last_updated: 2026-12-14 04:20 UTC, by Grok
