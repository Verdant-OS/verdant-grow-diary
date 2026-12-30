# NOTE-SAVE-AND-FIND-20261230

```text
TASK NOTE-SAVE-AND-FIND-20261230  priority: other  status: OPEN
goal: "Add note" on a plant opens the note for that plant, and "View on Timeline" opens at the note just saved.
why: Verdant Friction Audit findings VFA-20261230-N01 and VFA-20261230-T01 (2026-12-30). Both confirmed by reading the code at 06c66de7fb2600afca29096acfd54052aa2d9a23, not in a browser.
cause: (N01) /daily-check?method=note selected no inline editor, while method=photo and method=watering did, and that step does not show the plant picker. (T01) the link had no entry anchor, although the save event carries the saved id and the Timeline can already open at an entry.
fix: src/lib/dailyCheckPostSubmitRules.ts adds resolveDailyCheckInlineActivityId and an optional growEventId on buildDailyCheckTimelineHref; src/pages/DailyCheck.tsx keeps the saved id with its target; src/components/QuickLogAllActivitiesSection.tsx adds two optional props, noteTargetName and revealRequestedNote.
decisions: (1) The Quick Log dialog still does not open by itself on a note link (Field notebook AC1), and its prefill is unchanged. (2) The Note editor opens only while the linked plant is resolved and still selected; otherwise the chooser stays. (3) No saved id, or a sensor save after it, means the old plain link. (4) Nothing is saved without the grower pressing Save.
applies_to: every existing method=note link (Plants, Dashboard daily check, Plant Detail daily check cards, guided checklist), and "View on Timeline" after any Daily Check save that returns an entry id.
not_in_scope: a colored outline on the entry reached (it would also change other entry links, and src/pages/Timeline.tsx is being edited in #3300); the floating + over Timeline text (VFA-20261230-M01); the Recent Quick Logs panel; #2696; schema, RLS, edge functions, auth, billing.
overlap: see the PR for the open-PR file check and its time.
branch: claude/note-save-and-find
base: verdant-grow-diary at 06c66de7fb2600afca29096acfd54052aa2d9a23
checkout: git fetch origin claude/note-save-and-find && git switch claude/note-save-and-find
pr: NOT_MEASURED (not opened)
head_sha: the commit that last edits this file, unless the PR says a later one
tests: src/test/note-save-and-find-rules.test.ts (19, new), src/test/note-save-and-find-daily-check.test.tsx (new, real page and real section, NOT RUN locally)
commands: bun test src/test/note-save-and-find-rules.test.ts; bunx vitest run src/test/note-save-and-find-rules.test.ts src/test/note-save-and-find-daily-check.test.tsx src/test/daily-check-target-order.test.tsx src/test/daily-check-method-quick-actions.test.tsx src/test/daily-check-post-submit.test.tsx src/test/daily-check-real-quicklog-target-remount.test.tsx src/test/quick-log-all-activities-integration.test.tsx src/test/quick-log-activity-retry-recovery.test.tsx; bun run typecheck; bun run lint
not_measured: every mounted (vitest) test, project typecheck, lint and build, because project packages were not installed; a real browser; whether the router's scroll reset can still land after the note is brought into view; whether the Timeline's sticky stage line covers the top of the card; the live site.
gotchas: the reveal waits one animation frame and runs once per linked plant. It does not run for an editor the grower opens from the chooser.
post_merge_check: on a phone, Plants, a plant's Add note, type, Save, View on Timeline. The note opens with the plant's name beside it, and the Timeline opens at that note.
state: local only
next_action: with Cheek's yes, push the branch and open a draft PR so the required checks run.
reviewer_seat: pending
claimed_by: Claude thread for task mvb57cefe5032a5a4f6071df13af3205b2, 2026-12-30
owner: Claude thread for task mvb57cefe5032a5a4f6071df13af3205b2
last_updated: 2026-12-30
```
