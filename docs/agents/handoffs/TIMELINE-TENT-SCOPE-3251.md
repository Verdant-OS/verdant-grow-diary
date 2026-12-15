```text
TASK TIMELINE-TENT-SCOPE-3251  priority: P2  status: OPEN
goal: Timeline shows the just-saved entry after View diary from another plant, without remounting the page on every navigation.
why: Since #3225 the auth gate no longer unmounts the outlet on in-app navigation. Timeline mounts while the committed location is still the previous plant, and the one-shot tent seed kept that plant's tentId. The saved row is loaded for the URL grow and then hidden. Native save/retrieve specs that stay on one plant pass; the three that reload onto the secondary plant do not.
branch: cursor/timeline-tent-scope-cc65
base: verdant-grow-diary
checkout: git fetch origin cursor/timeline-tent-scope-cc65 verdant-grow-diary && git switch cursor/timeline-tent-scope-cc65
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3252
head_sha: 0d03067ec43d5d387b4634e71e44eba58b2cb185
state: pushed draft
current_step: tent scope follows the committed timeline URL via TimelineUrlTentScope
next_action: push the branch, open the draft PR with Fixes #3251, run scorer-lock, and confirm required CI plus the native save/retrieve job
post_merge_check: native save/retrieve (local backend) 23/23 on the merged SHA
active_writer: Grok (this session)
decisions: Do not change useRequireAuth. The tent filter applies a URL tent id only when the committed path is /timeline or /logs, and only when that URL tent id changes, so a dropdown edit is kept.
rejected: Reverting the authenticated-status line. Forcing a page remount with location.key.
files_touched: src/lib/timelineUrlTentScopeRules.ts, src/pages/Timeline.tsx, src/test/timeline-in-app-plant-navigation.test.tsx, docs/agents/handoffs/TIMELINE-TENT-SCOPE-3251.md
files_still_to_touch: none for the fix
commands: bunx vitest run src/test/timeline-in-app-plant-navigation.test.tsx (failed before the Timeline.tsx change, passed after)
gotchas: The destination route's first useSearchParams() read during an in-app navigation is the previous page. Plant filter is derived from the URL each render; tent filter was useState seeded once.
open_questions: none
resume here: draft PR for #3251
```
