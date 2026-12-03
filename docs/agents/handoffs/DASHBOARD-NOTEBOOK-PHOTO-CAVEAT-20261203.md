# DASHBOARD-NOTEBOOK-PHOTO-CAVEAT-20261203

```text
TASK DASHBOARD-NOTEBOOK-PHOTO-CAVEAT-20261203  priority: P3  status: OPEN
goal: the Dashboard's Field Notebook card stops saying "Photo reload across a refresh is unproven. A chosen photo stays in this session only."
why: Toad Venom's Dec 3 new-grower walk (build 958d0a55, phone and desktop), pasted by Cheek: photos saved through Quick Log read back after a refresh and in a new tab, so the line is false. The notebook has no photo picker, so the line also points at nothing. It was first flagged in the Nov 12 friction notes (S9).
history: added by 995bbf3 (2026-11-11, "fix(field-notebook): trim reload restore and a new note after rejection"), the trim that dropped same-tab storage; the line was a caveat for a notebook photo restore that the card never shipped. No test or doc pinned the text.
branch: claude/project-thread-p3dms1-dashboard-photo-line
base: verdant-grow-diary (started at f1f57990a926c1cbf631fa80c73ea63782447b43)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3160 (#3160, draft)
head_sha: code head 996140cb2ed5c16717cf61abc24476b08c4d5a89 (fix), observed on the remote 2026-12-03 07:14 UTC; this handoff refresh commit sits on top of it. Confirm the live head with git rev-parse origin/claude/project-thread-p3dms1-dashboard-photo-line before reviewing.
state: draft PR
current_step: RED proven at 0858455cda33f5da2e26fb5d247f17a5f1223ddc (dispatched CI run 47056010720, shard 1: both cases failed, the line rendered). Fix pushed at 996140cb. Full CI dispatched on the head. Watch: on the cancelled RED run, shard 15 also failed src/lib/fieldNotebookOwnerAndResend.test.tsx 'keeps the note when Check Timeline returns during Save again' (button not found); that file is unchanged here and base f1f57990 CI was green. Check it on the head run.
next_action: independent exact-head review (Seat A) of the final head; agents do not approve, enqueue or merge
post_merge_check: on https://verdantgrowdiary.com once /version.json reports the merged SHA, signed in with the disposable test account: the Dashboard Field Notebook card no longer shows the photo reload line. Until then NOT_MEASURED.
active_writer: Claude thread session on claude/project-thread-p3dms1-dashboard-photo-line
decisions: remove the line rather than reword it, because the card has no photo input to describe.
tried_and_rejected: bun install --frozen-lockfile in this sandbox (Lovable registry 403), so local vitest, tsc and lint are BLOCKED; CI is the gate.
commands: bunx vitest run src/test/field-notebook-no-stale-photo-caveat.test.tsx --reporter=dot
files_touched: src/components/FieldNotebook.tsx, src/test/field-notebook-no-stale-photo-caveat.test.tsx (new), this file
files_remaining: none in scope
blockers: none
open_questions: none
gotchas: no existing scorer-locked test edited. No schema, RLS, edge, auth, billing or production change.
links: none
artifacts: none
reviewer_seat: Seat A (Sour Diesel), requested via Cheek
reviewer_sha: none yet
session_state: no production access
claimed_by: Claude thread session, 2026-12-03 07:30 UTC
owner: Claude thread session on this branch
last_updated: 2026-12-03, by Claude
```
