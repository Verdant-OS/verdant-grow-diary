TASK TERMS-PADDLE-MERCHANT-COPY-20261202  priority: other  status: OPEN
goal: Paddle merchant-review copy on /terms only (PR 4 of 5).
why: Cheek specified exact §3, §4, and §10 replacements on 2026-12-02. Display name AI Doctor becomes AI Plant Check on this page only.
branch: cursor/terms-paddle-merchant-copy-8ca1
base: verdant-grow-diary
checkout: git fetch origin cursor/terms-paddle-merchant-copy-8ca1 verdant-grow-diary && git switch cursor/terms-paddle-merchant-copy-8ca1
pr: set after open
head_sha: adb282105f27a74543fe75c7964402a149699c20 observed 2026-12-02 22:05 UTC on origin/cursor/terms-paddle-merchant-copy-8ca1
state: implemented
current_step: draft PR
next_action: re-bump TERMS_PAGE_COPY_LAST_UPDATED to the real merge date before merge, and move CURRENT_AGREEMENTS.terms version and effectiveDate with that bump
post_merge_check: open https://verdantgrowdiary.com/terms and confirm Last updated, the hardware sentence, the lawful-cultivation bullet, and AI Plant Check. NOT_MEASURED until that page is live.
active_writer: cursor cloud agent on cursor/terms-paddle-merchant-copy-8ca1
decisions: Did not add the software-only footer line. /terms has no page-specific footer. LegalPageShell's closing footer is shared with /privacy and /refund, and the site legal links are the shared footer PR 1 owns. Left CURRENT_AGREEMENTS.terms at 2026-07-13 so this copy slice does not force re-consent or rewrite e2e agreement seeds. Visible Last updated is TERMS_PAGE_COPY_LAST_UPDATED (December 2, 2026) and must be re-bumped to the merge date. §2 was not edited.
tried_and_rejected: Bumping terms.version to 2026-12-02 failed src/test/pheno-ephemeral-role-fixtures.test.ts because scripts/e2e/provision-pheno-paid-smoke-roles.mjs and many e2e specs pin 2026-07-13. Reverted the consent version.
commands: bunx vitest run src/test/terms-paddle-merchant-review-copy.test.tsx src/test/legal-pages-readiness.test.tsx src/test/legal-last-updated-date.test.tsx src/test/legal-page-last-updated-binding.test.tsx --reporter=dot
files_touched: src/pages/TermsOfService.tsx src/constants/agreements.ts src/test/terms-paddle-merchant-review-copy.test.tsx src/test/legal-pages-readiness.test.tsx src/test/legal-last-updated-date.test.tsx src/test/legal-page-last-updated-binding.test.tsx
files_remaining: none in this slice
blockers: Last updated must be re-bumped to the merge date before merge. Cheek reviews the diff line by line.
open_questions: whether the consent version should move on the same day as the visible date
gotchas: REFUND_PAGE_LAST_UPDATED still aliases TERMS_PAGE_LAST_UPDATED (July 13, 2026). Do not point the Terms label back at that alias or the refund page date changes.
links:
artifacts:
reviewer_seat:
reviewer_sha:
session_state: draft until Cheek reviews
claimed_by: cursor cloud agent, 2026-12-02 22:05 UTC
owner: Cheek
last_updated: 2026-12-02 16:05 CT, cursor cloud agent
