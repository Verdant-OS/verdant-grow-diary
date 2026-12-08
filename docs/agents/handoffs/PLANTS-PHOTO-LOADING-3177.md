TASK PLANTS-PHOTO-LOADING-3177  priority: P2  status: OPEN
goal: /plants must not show "No plant photo yet" while a photo URL is still loading.
why: Issue #3177, re-observed on production build 4f576bfdf486. Signing and an unsettled diary fallback were treated as no photo.
branch: cursor/plants-photo-loading-state-e30d
base: verdant-grow-diary
pr: #3212
head_sha: the tip of cursor/plants-photo-loading-state-e30d that contains this handoff revision (whitespace trim)
state: implemented
current_step: awaiting re-review after the leading-whitespace storage check
next_action: independent review at the pushed head of #3212
post_merge_check: signed-in /plants on the live SHA no longer shows "No plant photo yet" while "Loading daily check evidence…" is visible
active_writer: Grok
decisions: PlantCardPhotoPresentation classifies loading, ready, empty, and error. A profile sign failure stays loading until the caller records it (fallbackKnown). fallbackKnown treats a photo as storage only after trim, matching parsePlantProfilePhotoReference, so a leading-whitespace storage:// ref does not flash Photo unavailable. A resolved fallback URL is shown while the profile URL is still signing. A whole createSignedUrls failure is hasPrivatePhotoBatchError and shows Photo unavailable. A single missing signed path stays the empty caption. A diary refetch that still has cached rows does not mark photo-less cards unavailable. A paused profile read stays loading. The error caption keeps Add photo. The deleted-profile re-pin remains. The locked-file unlock is pending Cheek's exact-SHA approval at the new head.
files_touched: src/lib/plantCardPhotoPresentationRules.ts, src/components/PlantPhoto.tsx, src/components/PlantPhotoView.tsx, src/pages/Plants.tsx, src/hooks/useDiaryPhotoDisplayRows.ts, src/hooks/usePlantProfilePhotoSource.ts, src/test/plants-card-photo-loading-state.test.tsx, src/test/plants-card-photo-review-followups.test.tsx, src/test/plants-card-deleted-profile-fallback.test.tsx, src/test/plants-card-photo-leading-whitespace.test.tsx
files_remaining: none
blockers: none
claimed_by: Grok, 2026-12-05
last_updated: 2026-12-08 13:35 CT, by Grok
