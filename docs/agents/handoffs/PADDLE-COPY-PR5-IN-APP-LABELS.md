TASK PADDLE-COPY-PR5-IN-APP-LABELS  priority: other  status: OPEN
goal: Rename the visible product name to AI Plant Check on signed-in navigation and /help, display name only.
why: Cheek asked for Paddle merchant-review copy, PR 5 of 5, on 2026-12-02, and on 2026-12-03 approved a file-scoped scorer unlock for five tests to update AI Doctor display strings only.
branch: cursor/in-app-ai-plant-check-labels-e4db
base: verdant-grow-diary
pr: set after the draft is opened
head_sha: 621bc9478d9665ac75ce788504d2bbd174578d9f
state: committing the observed SHA, then pushing the draft
current_step: mobile More label and /help hub title and home description use AiPlantCheckDisplayCopy.productName()
next_action: push the branch and open the draft PR; do not edit src/test/ai-doctor-phase1-operator-page.test.tsx or src/test/ai-credit-remaining-badge-coach-surface.test.tsx
post_merge_check: after live /version.json reports the merge SHA, open /help/ai-doctor and confirm the heading reads AI Plant Check while the path stays /help/ai-doctor
active_writer: Grok
decisions: Sidebar label and credit-counter noun stay AI Doctor because other locked tests pin them. See blockers.
files_touched: src/constants/aiPlantCheckDisplayCopy.ts; src/components/MobileNav.tsx; src/lib/helpCenterContent.ts; src/test/mobile-nav.test.tsx
files_remaining: src/components/AppSidebar.tsx:137 and :173; src/lib/aiCreditRemainingBadgeViewModel.ts:80
blockers: src/test/ai-doctor-phase1-operator-page.test.tsx:178 and :188 source-scan AppSidebar for "AI Doctor Results" and "AI Doctor". src/test/ai-credit-remaining-badge-coach-surface.test.tsx:51 pins the doctor credit label. Those files are outside the approved unlock.
claimed_by: Grok, 2026-12-03 02:05 UTC
owner: Grok
last_updated: 2026-12-02 20:05 CT, by Grok
