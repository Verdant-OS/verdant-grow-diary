```text
TASK PADDLE-HOMEPAGE-COPY-20261202  priority: other  status: OPEN
goal: Paddle merchant-review homepage copy (PR 1 of 5): display name AI Plant Check, two replacement sentences, software-only footer line.
why: Cheek requested the copy on 2026-12-02 for merchant review. Homepage and its footer only.
branch: cursor/paddle-homepage-copy-9f4a
base: verdant-grow-diary
checkout: git fetch origin cursor/paddle-homepage-copy-9f4a verdant-grow-diary && git switch cursor/paddle-homepage-copy-9f4a
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3149
head_sha: pending this fix commit (rewritten to the pushed SHA before push)
state: open, not draft. Ready state left as-is. No auto-merge.
current_step: reviewer P2 fix pushed
next_action: independent exact-head review of the new head. Do not merge from this slice.
post_merge_check: signed-out https://verdantgrowdiary.com/ shows the new sentences, AI Plant Check display name on the sections this PR owns, and the software-only footer line
active_writer: cursor cloud agent
decisions: Homepage footer in Landing.tsx is not the shared LegalFooterLinks and is not the /terms LegalPageShell footer, so the software-only line was added only on the homepage footer. Cheek approved file-scoped scorer unlocks for display-string edits only on src/test/public-one-tent-tour-rules.test.ts and src/test/verdant-seo-landing-copy.test.ts. Those locked pins were edited under that unlock: the tour journey pin and the SEO heading pin now say AI Plant Check. The footer test renders Landing and asserts the visible disclaimer. The plant-tracker sentence ends with a period. Keyword metadata "AI grow doctor" in verdantSeoCopy.ts stays because it is not visible page text.
tried_and_rejected: asserting the footer by injecting HOMEPAGE_SOFTWARE_ONLY_FOOTER into a joined string and scanning the source for the identifier. Removing the footer paragraph still passed. A local red run with the paragraph removed failed 1 of 2 in homepage-paddle-merchant-copy.test.ts.
commands: bunx vitest run src/test/homepage-paddle-merchant-copy.test.ts src/test/verdant-seo-landing-copy.test.ts src/test/public-one-tent-tour-rules.test.ts --reporter=dot
files_touched: src/constants/verdantPositioningCopy.ts src/constants/verdantSeoCopy.ts src/pages/Landing.tsx src/lib/homepageMerchantCopyRules.ts src/lib/publicOneTentTourRules.ts src/test/homepage-paddle-merchant-copy.test.ts src/test/public-one-tent-tour-rules.test.ts src/test/verdant-seo-landing-copy.test.ts this file
files_remaining: none in this slice
blockers: none for the copy. A clean clone has no local scorer-unlock file, so strict scorer-lock still lists the two Cheek-unlocked test files. Do not treat a local unlock as CI-unlocked.
open_questions: none
gotchas: route slug /ai-doctor-readiness-check stays. Pricing FAQ in verdantSeoCopy.ts still says AI Doctor and is out of scope (PR #3147). Keyword targets at verdantSeoCopy.ts aiDiagnosis and seo-ai-doctor targetPhrases still include "AI grow doctor"; they are not rendered.
links:
artifacts:
reviewer_seat:
reviewer_sha:
session_state:
claimed_by: cursor cloud agent, 2026-12-02 22:04 UTC
owner: cursor cloud agent
last_updated: 2026-12-02 20:30 CT, by cursor cloud agent
```
