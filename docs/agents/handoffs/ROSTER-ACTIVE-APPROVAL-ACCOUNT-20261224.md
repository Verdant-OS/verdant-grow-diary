# ROSTER-ACTIVE-APPROVAL-ACCOUNT-20261224

```text
TASK ROSTER-ACTIVE-APPROVAL-ACCOUNT-20261224  priority: other  status: OPEN
goal: the roster names cheekhimselfonetent-boop as Matthew's active GitHub approval account, VReviewer as retired and matt816cheek-bit as read-only
why: the roster still named VReviewer as the counting approve click, so a merge check would wait on a retired account. Matthew, 2026-12-24 12:36 UTC, project chat: "VReviewer is retired and matt816cheek-bit is read-only. My active GitHub approval account is cheekhimselfonetent-boop." Then, 12:40 UTC: "Draft the roster PR"
scope: three lines under "Owner accounts" in docs/agents/constitution/roster.md, plus this file. No seat, reviewer, merge rule, code, test, workflow or setting changes
branch: claude/roster-active-approval-account
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/roster-active-approval-account && git switch claude/roster-active-approval-account
pr: see the pull request opened from this branch (draft)
head_sha: the commit that carries this file; reverify on GitHub before resuming
state: draft. Not reviewed, not queued, not merged
next_action: one independent exact-head review by a Reviewer seat that did not write this; then Matthew's yes naming the PR and full SHA to take it out of draft
post_merge_check: on the merged deploy tip, the Owner accounts section names cheekhimselfonetent-boop as the active approval account, VReviewer as retired and matt816cheek-bit as read-only. Docs only; nothing ships to the app
active_writer: Claude session (thread "Correct the approval account in the roster")
decisions: (1) the conditions on the counting click move from the VReviewer line to the cheekhimselfonetent-boop line unchanged: Matthew clicks it himself, only after an independent seat pass at the exact head plus his own-words yes naming the PR and SHA. Matthew changed the account, not the conditions. (2) the statement that no agent or app holds the login stays on the VReviewer line only. It is dated 2026-11-23 and was about that account; Matthew has not said it about cheekhimselfonetent-boop. (3) line 51 is unchanged; it stays true. (4) earlier handoffs that name VReviewer or matt816cheek-bit are records and are not edited
measured: 2026-12-24, GitHub collaborator permission endpoint: cheekhimselfonetent-boop read (push false), matt816cheek-bit read (push false), VReviewer write. Ruleset 27609146 requires one approving review, and GitHub counts approvals only from accounts with write access. Until Matthew gives cheekhimselfonetent-boop write access, its approval does not satisfy that rule. The new sentence on write access is there for this reason
versioning: roster.md is not one of the eighteen Sentinel-versioned files, so there is no version bump
commands: |
  git grep -nE 'matt816cheek-bit|VReviewer|cheekhimselfonetent' -- ':!docs/agents/handoffs'   (only roster.md)
  node scripts/check-sentinel-version-parity.mjs origin/verdant-grow-diary
  node scripts/scorer-lock.mjs --report --strict
  node scripts/assert-docs-safety.mjs
files_touched: docs/agents/constitution/roster.md; docs/agents/handoffs/ROSTER-ACTIVE-APPROVAL-ACCOUNT-20261224.md (new)
files_remaining: none
blockers: none for the draft. The counting approval on any PR, this one included, waits on Matthew giving cheekhimselfonetent-boop write access
open_questions: whether any agent or app holds the cheekhimselfonetent-boop login. Matthew has not said
gotchas: the shared cheekhimself account opens this PR, so it cannot approve it
exclusions_for_review: this writer (Claude session, thread "Correct the approval account in the roster")
reviewer_seat: none assigned yet. Governance scope needs an eligible Reviewer seat (A, B, C or D) under OWNERSHIP.md; Graft's low-risk lane does not cover it
reviewer_sha: none yet
session_state: no production access, secrets or settings used; no paused workflows
claimed_by: Claude session (thread "Correct the approval account in the roster"), 2026-12-24 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-24, by Claude
```
