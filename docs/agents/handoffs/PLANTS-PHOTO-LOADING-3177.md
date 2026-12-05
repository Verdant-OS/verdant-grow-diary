TASK PLANTS-PHOTO-LOADING-3177  priority: P2  status: OPEN
goal: /plants must not show "No plant photo yet" while a photo URL is still loading.
why: Issue #3177, re-observed on production build 4f576bfdf486. Signing and an unsettled diary fallback were treated as no photo.
branch: cursor/plants-photo-loading-state-e30d
base: verdant-grow-diary
pr: see the pull request for this branch
head_sha: recorded after push
state: implemented
current_step: open the pull request
next_action: independent review at the pushed head
post_merge_check: signed-in /plants on the live SHA no longer shows "No plant photo yet" while "Loading daily check evidence…" is visible
active_writer: Grok
decisions: PlantCardPhotoPresentation classifies loading, ready, empty, and error. A missing per-item signed URL stays the empty caption because plants-card-diary-photo-fallback.test.tsx pins that. The deleted-profile pin now expects the loading placeholder; scorer unlock declared for that file.
files_touched: src/lib/plantCardPhotoPresentationRules.ts, src/components/PlantPhoto.tsx, src/components/PlantPhotoView.tsx, src/pages/Plants.tsx, src/test/plants-card-photo-loading-state.test.tsx, src/test/plants-card-deleted-profile-fallback.test.tsx
files_remaining: none
blockers: none
claimed_by: Grok, 2026-12-05
last_updated: 2026-12-05 00:00 CT, by Grok
