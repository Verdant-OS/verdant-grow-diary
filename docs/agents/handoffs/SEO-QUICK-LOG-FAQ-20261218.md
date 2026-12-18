# SEO-QUICK-LOG-FAQ-20261218

```text
TASK SEO-QUICK-LOG-FAQ-20261218  priority: other  status: OPEN
goal: Keep one public Quick Log FAQ matching the visible answers on first render and remount.
why: The initial HTML has one FAQPage. Hydrating the starter inserts a duplicate on the clean URL and on tracked entries.
branch: codex/seo-quick-log-faq-20261218
base: verdant-grow-diary @ ad6bc0d037199ce7089cfa2080e8ce7dc23f4ccd
checkout: git fetch origin codex/seo-quick-log-faq-20261218 verdant-grow-diary && git switch codex/seo-quick-log-faq-20261218 && git merge --ff-only origin/codex/seo-quick-log-faq-20261218 && test "$(git rev-parse HEAD)" = "$(git rev-parse origin/codex/seo-quick-log-faq-20261218)"
pr: NOT_MEASURED, open draft after the initial task record
head_sha: ad6bc0d037199ce7089cfa2080e8ce7dc23f4ccd (observed 2026-12-18 18:12 UTC before this handoff commit, verify the latest SHA on GitHub)
state: Local candidate tested, opening a draft before adding code.
current_step: Open and claim the draft, then recheck for competing claims.
next_action: Verify the claimed branch and apply the tested patch only.
post_merge_check: After separately approved publication, confirm version.json contains the merge. Check initial and rendered /quick-log and its organic_guide variant (utm_content=grow-log-app-vs-grow-journal), navigate away and back, confirm one FAQ matching all three answers, one app, clean canonical, index/follow and unchanged signup attribution. Compare the next Ahrefs crawl against the same 21 inputs. Reopen with the writer on failure.
active_writer: Codex, founder-assigned SEO changes, this branch only
decisions: Let the route own its FAQ. Keep the existing client fallback when the starter is mounted on its own. Preserve the clean canonical, index/follow, signup attribution and all draft behavior. No signed-in sheet work (#3240, #3242).
tried_and_rejected: The initial HTML has one FAQPage. Hydrating the starter inserts a duplicate on the clean URL and on tracked entries. Keep the fix scoped to the shared cause. No URL-specific patches.
commands: bunx vitest run src/test/quick-log-route-faq.test.tsx src/test/quick-log-structured-data-truth.test.tsx src/test/public-quick-log-starter-route.test.tsx src/test/public-quick-log-starter-static-safety.test.ts && bun run typecheck && bun run build && bun run check:jsonld && bun run check:jsonld-id-canonical-parity
files_touched: docs/agents/handoffs/SEO-QUICK-LOG-FAQ-20261218.md
files_remaining: src/routes/quick-log.tsx, src/pages/QuickLogStarter.tsx, src/test/quick-log-route-faq.test.tsx
blockers: Coordinator to select an eligible non-contributing Main reviewer. Complete required checks and obtain Matthew's per-head approval before merge. Release is separate.
open_questions: Full CI and review verdict remain NOT_MEASURED at this checkpoint.
gotchas: Route changes could later omit the FAQ on navigation. Keep the standalone fallback and check navigation after release. Do not edit #3246 or the shared guide file. No indexing requests.
links: https://verdantgrowdiary.com/quick-log?utm_source=organic_guide&utm_medium=owned&utm_campaign=search_to_first_value&utm_content=grow-log-app-vs-grow-journal https://verdantgrowdiary.slack.com/archives/C0CFHH7L1FY/p1797617460850199
artifacts: Local Chromium with real SSR and React hydration, supplied route head and isolated dependencies reproduced two FAQs before and one after on 21/21 inputs (one clean, 20 tracked). Standalone, remount and signup URLs passed. Full router navigation and hosted results remain NOT_MEASURED. Isolated local checks only. Full Vitest, typecheck and build require a full checkout.
reviewer_seat: Pending Coordinator routing. Exclude all authors, repairers and contributing sessions. Recheck on any new head.
reviewer_sha: NOT_MEASURED
session_state: Founder authorized draft PRs and independent review on 2026-12-18. Coordinator and Merge Steward own routing and the merge path respectively. No merge or deployment approved.
claimed_by: Pending PR claim
owner: Codex for the implementation and repairs until explicit handoff
last_updated: 2026-12-18 12:12 CT, by Codex
```
