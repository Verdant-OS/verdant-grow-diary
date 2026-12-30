# SEO-BLUEPRINT-TARGETS-INTEXT-LINKS-20261230

```text
TASK SEO-BLUEPRINT-TARGETS-INTEXT-LINKS-20261230  priority: other  status: OPEN
goal: Add exactly one in-text contextual link to /tools/blueprint-targets on five public pages so the served SSR HTML includes the anchor.
why: Matthew Cheek approved this exact change on 2026-12-30. The five pages discuss stage care, VPD, or plant environment and should send readers to the public stage target bands.
branch: cursor/blueprint-targets-intext-links-027f
base: verdant-grow-diary
checkout: git fetch origin cursor/blueprint-targets-intext-links-027f verdant-grow-diary && git switch cursor/blueprint-targets-intext-links-027f && git merge --ff-only "$VERIFIED_SHA" && test "$(git rev-parse HEAD)" = "$VERIFIED_SHA"
pr: NOT_MEASURED until the pull request is opened
head_sha: recorded on the pull request after push; this file cannot name its own commit
state: implemented locally; typecheck, lint, targeted tests, and SSR curl measured; build waits on a clean commit because prebuild fails stamp_dirty
current_step: commit, rebuild, open a non-draft PR, wait for required CI
next_action: push cursor/blueprint-targets-intext-links-027f and open the non-draft PR; do not queue, merge, or approve
post_merge_check: after a separately authorized release, confirm each of the five live pages serves exactly one body link to /tools/blueprint-targets. NOT_MEASURED until then
active_writer: Grok cloud agent on cursor/blueprint-targets-intext-links-027f
decisions: (1) links sit in body paragraphs, not nav or footer. (2) guide pages use the existing bodyLink pattern so GuidePage and the static guide fallback share one source. (3) VPD chart, VPD calculator, and grow-stage care pages use the existing Link component. (4) existing src/test files and scripts/test-seo-*.mjs stay untouched.
tried_and_rejected: adding the destination to section link lists or related-guide nav, because the assignment asked for in-text body copy
commands: bunx vitest run src/test/blueprint-targets-contextual-intext-links.test.tsx --reporter=dot; bun run typecheck; bun run lint; bun run build
files_touched: src/pages/PublicVpdChart.tsx; src/pages/PublicVpdCalculator.tsx; src/pages/GrowStageCareGuide.tsx; src/constants/verdantSeoContent.ts; src/test/blueprint-targets-contextual-intext-links.test.tsx; docs/agents/handoffs/SEO-BLUEPRINT-TARGETS-INTEXT-LINKS-20261230.md
files_remaining: none planned
blockers: independent exact-head review and founder merge yes remain outside this assignment
open_questions: none
gotchas: /tools/vpd-calculator default stage is unknown, so the Blueprint teaser stays hidden and the new body link is the only /tools/blueprint-targets anchor. Guide static fallbacks pick up bodyLink from verdantSeoContent.ts. The grow-stage care noscript fallback in staticPublicSeoDocuments.ts was left unchanged because the assignment limited copy/content files; local SSR HTML still contains the React body link. bun run build fails stamp_dirty on an uncommitted tree.
links: pending PR URL
artifacts: local GREEN 11/11; removing the /vpd-chart link produced 2 failed / 9 passed; related targeted suite 11 files / 107 passed; typecheck exit 0; lint 0 errors / 4002 warnings; local SSR curl of the five routes each showed exactly one body href
reviewer_seat: eligible non-contributing reviewer under OWNERSHIP.md; this session cannot accept its own work
reviewer_sha: none yet
session_state: founder instruction requires a non-draft PR; do not queue, merge, enable auto-merge, or approve
claimed_by: Grok, 2026-12-30, assigned by Matthew Cheek
owner: Grok for this slice
last_updated: 2026-12-30 21:40 UTC, by Grok
```
