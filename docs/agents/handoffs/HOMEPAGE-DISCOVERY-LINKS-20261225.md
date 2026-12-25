# HOMEPAGE-DISCOVERY-LINKS-20261225

```text
TASK HOMEPAGE-DISCOVERY-LINKS-20261225  priority: other  status: OPEN
goal: the public homepage links to /quick-log, /guides and /help with plain anchors, so a grower or a crawler starting at "/" can reach all three
why: on the live site and in source at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b, src/pages/Landing.tsx links to none of the three. Matthew approved the draft on 2026-12-25 06:01 UTC ("Draft both PRs"); in this task that answer covers this homepage change only
scope: one "Explore Verdant" navigation row in the homepage footer, its labels and paths as data, one new test file, this entry. No header, hero, CTA, meta, sitemap, route, config/seo-allowlist.json, billing, auth, schema or edge change. No locked test edited
branch: claude/homepage-discovery-links-x4vysy
base: verdant-grow-diary at 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
pr: the draft pull request opened from this branch
head_sha: read the current head on GitHub; the first commit is the failing test alone
state: draft. Not ready for review, not queued, not merged, not live
next_action: read the CI runs at the head; one independent exact-head review (Seat A); Matthew's yes naming the PR and full SHA; the Merge Steward queues
post_merge_check: once /version.json reports the merge SHA, the signed-out homepage footer shows Quick Log, Grower guides and Help on a phone and on a desktop, each opens its page signed out, and the served HTML of "/" holds the three anchors. NOT_MEASURED until then
active_writer: Claude (homepage discovery links session)
decisions: (1) a footer row above the Legal row, because the header must stay compact at 320 px and the hero keeps its three calls to action on a phone's first paint. (2) plain links, not Link wrapping Button, so each has one keyboard stop. (3) labels are "Quick Log", "Grower guides" and "Help". (4) no analytics event is added
tried_and_rejected: adding the links to the final row of ghost buttons (that pattern nests a button inside an anchor, which gives two keyboard stops per link)
commands: bunx vitest run src/test/landing-discovery-links.test.tsx --reporter=dot
files_touched: src/pages/Landing.tsx; src/constants/homepageDiscoveryLinks.ts (new); src/test/landing-discovery-links.test.tsx (new); this file
files_remaining: none
blockers: dependencies are not installed in the authoring container, so vitest, tsc, eslint and a local browser did not run there; CI is the evidence
open_questions: Matthew's yes naming the PR and full SHA before it leaves draft
gotchas: the test spells out paths and labels, so a wording change must change both files. seo-contextual-internal-links.test.tsx expects exactly one /creator-beta anchor on the homepage; do not add a second
links: the pull request
reviewer_seat: Reviewer A, or another eligible non-contributing reviewer under OWNERSHIP.md (excludes this session)
reviewer_sha: none yet
session_state: this session holds the branch and watches the PR. No routines. No paused workflows
claimed_by: Claude (homepage discovery links session), 2026-12-25 06:15 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-25 00:15 CT, by Claude
```
