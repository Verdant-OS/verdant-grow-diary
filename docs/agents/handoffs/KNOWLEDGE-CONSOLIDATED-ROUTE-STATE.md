# KNOWLEDGE-CONSOLIDATED-ROUTE-STATE

```text
TASK KNOWLEDGE-CONSOLIDATED-ROUTE-STATE  priority: P3  status: OPEN

goal: Let the Knowledge Library roadmap record a live guide that was merged into another published guide, without rewriting its v1 record.
why: The roadmap only allowed routeStatus live or planned. Merging the five near-identical nutrient guides (PR #3246) left no truthful state for the old routes. Matthew picked "Add a redirected state first" on 2026-12-14 and said yes to the locked files for this change and #3246 (2026-12-14, robots.txt task thread).
branch: claude/knowledge-consolidated-route-status
base: verdant-grow-diary @ 22c15640c5b7d164bb1be952c48879df599a378b
pr: draft PR from this branch (see GitHub)
state: routeStatus "consolidated" with consolidatedInto (a published /guides path, not itself, never a pillar). wasPublishedRoute() keeps the derived fields a record had while live (ordering, priorityLane, productTruthScope, wave). Report: plannedCount counts planned records only; new consolidatedCount. No roadmap data changes in this PR.
current_step: Draft; independent exact-head review not yet routed.
next_action: Run full CI, route an exact-head review, then #3246 uses the state.
post_merge_check: knowledge:validate passes on verdant-grow-diary; NOT_MEASURED until merge.
active_writer: Claude (robots.txt task thread)
locked_files_changed (Matthew's yes needed at the final head before merge):
- scripts/knowledge/validate-roadmap.mjs
- scripts/knowledge/validate-roadmap-consolidated.test.mjs (new)
- package.json (adds the new test file to knowledge:test and knowledge:validate)
files_touched: the three above; docs/knowledge-library/editorial-workflow.md; this handoff
files_remaining:
- none
blockers:
- none
open_questions:
- none
gotchas:
- An unreachable "still a public registry page" check was dropped: the existing published-route rule already refuses a consolidated path that stays in the registry (covered by a test).
```
