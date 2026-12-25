# ROSTER-ACTIVE-APPROVAL-ACCOUNT-20261224

```text
TASK ROSTER-ACTIVE-APPROVAL-ACCOUNT-20261224  priority: other  status: OPEN
goal: the roster names matt816cheek-bit as Matthew's active GitHub approval account, VReviewer as retired and cheekhimselfonetent-boop as not in use
why: the roster still named VReviewer as the counting approve click, so a merge check would wait on a retired account. Matthew, 2026-12-24 12:36 UTC, project chat: "VReviewer is retired and matt816cheek-bit is read-only. My active GitHub approval account is cheekhimselfonetent-boop." Then, 12:40 UTC: "Draft the roster PR". GitHub would not let that account be added, so he was asked "Should I give matt816cheek-bit write access so it can approve instead?", with the note that this PR would then name that account and need a new review. Matthew, 14:45 UTC: "yesyes"
scope: three lines under "Owner accounts" in docs/agents/constitution/roster.md, plus this file. No seat, reviewer, merge rule, code, test, workflow or setting changes
branch: claude/roster-active-approval-account
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/roster-active-approval-account && git switch claude/roster-active-approval-account
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3277
head_sha: read it on GitHub. The commit that carries this file is the second one on the branch
state: open and out of draft (marked ready 2026-12-24 13:19 UTC from cheekhimself, not by this writer). Not queued, not merged
next_action: one fresh independent exact-head review by a Reviewer seat that did not write this, because the change of account came after the first pass; then Matthew's approval from matt816cheek-bit and his yes naming the PR and full SHA
post_merge_check: on the merged deploy tip, the Owner accounts section names matt816cheek-bit as the active approval account, VReviewer as retired and cheekhimselfonetent-boop as not in use. Docs only; nothing ships to the app
active_writer: Claude session (thread "Correct the approval account in the roster")
decisions: (1) the conditions on the counting click move from the VReviewer line to the matt816cheek-bit line unchanged: Matthew clicks it himself, only after an independent seat pass at the exact head plus his own-words yes naming the PR and SHA. Matthew changed the account, not the conditions. (2) the statement that no agent or app holds the login stays on the VReviewer line only. It is dated 2026-11-23 and was about that account; Matthew has not said it about matt816cheek-bit. (3) the Rules line on Reviewer E and F is unchanged; it stays true. (4) earlier handoffs that name these accounts are records and are not edited
measured: 2026-12-24. 14:41 UTC, the repository's access page and Add people box: no entry and no invite for cheekhimselfonetent-boop, and "No matching GitHub account found"; its public profile returned 404. Why GitHub hides it is not known. 14:47 UTC, GitHub collaborator permission endpoint, after the change Matthew approved: matt816cheek-bit write (push true, admin false), VReviewer write, cheekhimselfonetent-boop read (push false). Ruleset 27609146 requires one approving review, and GitHub counts approvals only from accounts with write access
versioning: roster.md is not one of the eighteen Sentinel-versioned files, so there is no version bump
commands: |
  git grep -nE 'matt816cheek-bit|VReviewer|cheekhimselfonetent' -- ':!docs/agents/handoffs'   (only roster.md)
  node scripts/check-sentinel-version-parity.mjs origin/verdant-grow-diary
  node scripts/scorer-lock.mjs --report --strict
  node scripts/assert-docs-safety.mjs
files_touched: docs/agents/constitution/roster.md; docs/agents/handoffs/ROSTER-ACTIVE-APPROVAL-ACCOUNT-20261224.md (new)
files_remaining: none
blockers: none for the review. The merge waits on a fresh seat pass, the counting approval from matt816cheek-bit and Matthew's yes
open_questions: whether any agent or app holds the matt816cheek-bit login. Matthew has not said
gotchas: the shared cheekhimself account opens this PR, so it cannot approve it
exclusions_for_review: this writer (Claude session, thread "Correct the approval account in the roster")
reviewer_seat: Reviewer A (Sour Diesel) passed the first commit. No seat has reviewed the commit that carries this file yet. Governance scope needs an eligible Reviewer seat (A, B, C or D) under OWNERSHIP.md; Graft's low-risk lane does not cover it
reviewer_sha: 7b7cd57b19a28996de90891d22b57f84ea23b0ad, PASS 0/0/0/0, void after this push
session_state: one repository setting changed with Matthew's yes: matt816cheek-bit from Read to Write. No other person, role, rule or setting changed; no production access or secrets used; no paused workflows
claimed_by: Claude session (thread "Correct the approval account in the roster"), 2026-12-24 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-24, by Claude
```
