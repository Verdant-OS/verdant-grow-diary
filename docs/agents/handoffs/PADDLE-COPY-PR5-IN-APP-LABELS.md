TASK PADDLE-COPY-PR5-IN-APP-LABELS  priority: other  status: OPEN
goal: Rename the visible product name to AI Plant Check on signed-in navigation, the credit counter noun, and /help, display name only.
why: Cheek asked for Paddle merchant-review copy, PR 5 of 5, on 2026-12-02, and approved two file-scoped scorer unlocks (five tests, then two more) to update AI Doctor display strings only.
branch: cursor/in-app-ai-plant-check-labels-e4db
base: verdant-grow-diary
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3153
head_sha: the commit that records this line is the branch head. See the PR head. Do not treat an older SHA in this file as current.
state: open and ready (marked ready 8:19 PM CT Dec 2)
current_step: help home description and the ai-doctor hub title are pinned to AI Plant Check; sidebar titles and badge comments match that name
next_action: confirm origin/cursor/in-app-ai-plant-check-labels-e4db equals the PR head after the single push. Do not force-push. Do not change ready state.
post_merge_check: after live /version.json reports the merge SHA, open /help/ai-doctor and confirm the heading reads AI Plant Check while the path stays /help/ai-doctor
active_writer: Grok
decisions: Routes, slugs, ai-doctor-review, database values, event names, and analytics keys stay. Sidebar labels stay string literals in AppSidebar.tsx so the operator source-scan still matches the display words, and those literals satisfy AiPlantCheckDisplayCopy.productName and resultsLabel. The credit noun is AiPlantCheckDisplayCopy.creditsNoun().
files_touched: docs/agents/handoffs/PADDLE-COPY-PR5-IN-APP-LABELS.md; src/components/AiCreditRemainingBadge.tsx; src/test/ai-plant-check-help-titles.test.ts; src/test/ai-credit-remaining-badge-coach-surface.test.tsx; src/test/ai-credit-status-ui-parity.test.tsx; src/test/sidebar-access-parity.test.tsx; src/test/ai-doctor-phase1-operator-page.test.tsx
files_remaining: none in this slice
blockers: none for the approved display strings
claimed_by: Grok, 2026-12-03 02:05 UTC
owner: Grok
last_updated: 2026-12-03 04:50 CT, by Grok
