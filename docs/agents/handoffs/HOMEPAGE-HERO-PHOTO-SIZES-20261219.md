# HOMEPAGE-HERO-PHOTO-SIZES-20261219

```text
TASK HOMEPAGE-HERO-PHOTO-SIZES-20261219  priority: P3  status: OPEN
goal: a phone loads the 640 px homepage hero photo instead of the 1280 px one, so the page costs about 216 KB less on a phone
why: Copilot's review of #3266 found the photo's sizes hint said 100vw below 672 px, so a 390 px phone at 2x density asked for 780 px and got the 1280w file (293978 bytes) for a slot about 308 CSS px wide. Matthew said "Fix the phone photo" on 2026-12-19 11:43 UTC
scope: the photo's sizes value moves into the copy file as data with a comment that derives it from the layout, and the presenter reads it. Two new tests. The #3266 handoff entry is closed in the same change. No layout, image file, copy text, headline, beta line, AI Plant Check name, meta description, schema, RLS, edge function, auth, billing or route change. No locked test edited
branch: claude/hero-photo-sizes-179768062022207
base: verdant-grow-diary at e4fb5fd834822c4f98a265454ff7d73f8fc1f94e
pr: #3268 (merged). Docs follow-up: the pull request opened from claude/hero-photo-sizes-docs-179768764619431 (corrects this entry only)
head_sha: #3268 last head 35d14cd7acabcf2f109c988c2cf26ad5fd8fd0ec (5192a2c6a86ce200236a6a42075c95db99ede3bc tests RED, then the fix). The docs follow-up's head is the commit that carries this update
state: #3268 marked ready for review 2026-12-19 12:02 UTC and merged into verdant-grow-diary as 1574825666f05f436c4bf0935c8f1ed68ed3ab4b at 13:06 UTC (merged_by cheekhimself). Seat A posted FAIL P0 0 / P1 0 / P2 1 / P3 2 at 35d14cd7 (12:11 UTC) before the merge; its P2 is this entry's post-merge check, corrected here by the docs follow-up. Not measured live yet
next_action: CI and a fresh Seat A pass on the docs follow-up's exact head; Matthew's yes naming that PR and its full SHA; the Merge Steward queues. Then run the post-merge check below and close this entry
post_merge_check: once /version.json reports a SHA that contains 1574825666f05f436c4bf0935c8f1ed68ed3ab4b, on the signed-out homepage in a fresh browser (empty cache): at 390 px wide and 2x density the photo request is /landing/skunk-gas-run-flower-day-41-640.webp (slot 308 px, needs 616); at 1280 px wide and 1x it is also -640.webp (slot 622 px, needs 622, which 640w covers); at 1280 px wide and 2x it is -1280.webp (needs 1244). The photo looks the same at each width. NOT_MEASURED until then. Earlier wording expected -1280.webp at 1280 px 1x; that was wrong (Seat A P2, Codex and Copilot on #3268)
active_writer: Claude session 13e03887-1fc7-54a2-a674-3a5c1909af25 (thread "Show a real run on the homepage hero")
decisions: (1) sizes = "(min-width: 720px) 622px, (min-width: 640px) calc(100vw - 98px), calc(100vw - 82px)". Derivation: the hero section is px-6 (24 px a side); the panel is max-w-2xl (672 px), so it is capped from a 720 px viewport; the card has a 1 px border and p-4 (16 px a side) below 640 px, sm:p-6 (24 px a side) from 640 px. Drawn width = min(672, vw - 48) - 2 - (32 or 48). That gives 308 px at 390, 582 at 680 and 622 from 720 up, which matches the live desktop screenshot of 2026-12-19 11:42 UTC (photo from x 322 to 944, 622 px). (2) the value lives in landingRealRunHeroCopy.ts as data, like the src and srcSet beside it, so a test can import it; the presenter only reads it. (3) the old hint "(min-width: 672px) 624px, 100vw" was wrong on two counts: 100vw on phones (the defect) and 624 px on desktop (2 px over); both are replaced. (4) at 390 px and 2x the browser now needs 616 px and picks the 640w file (77532 bytes); at 3x it needs 924 px and still picks 1280w, which is the right file for that screen
tried_and_rejected: editing the two locked #3266 tests to add the sizes assertion (they are scorer-locked since the merge; two new files cover it without an unlock). A single "(min-width: 720px) 622px, calc(100vw - 82px)" value (it overstates by 16 px from 640 to 719, where the padding grows)
commands: local install is BLOCKED (see the #3266 entry), so vitest, tsc, eslint and prettier did not run here. Ran: bun test on temporary bun:test copies of src/test/landing-real-run-photo-sizes.test.ts and src/test/landing-real-run-hero-copy.test.ts (deleted after). CI: vitest-controlled-full-suite.yml run 50483305257 dispatched at the RED commit 5192a2c6; ci.yml dispatched at the head after the push (draft PR events skip the suite); read both on the pull request
evidence: RED under bun at 5192a2c6: landing-real-run-photo-sizes 0 pass / 3 fail (photo.sizes undefined). GREEN under bun with the fix: landing-real-run-photo-sizes 3 pass / 0 fail and landing-real-run-hero-copy 9 pass / 0 fail (12 pass, 0 fail, 56 expect calls). The render test src/test/landing-real-run-photo-layout.test.tsx runs only in CI; its result is read on the pull request. No line the change adds is over 100 columns
files_touched: src/constants/landingRealRunHeroCopy.ts, src/components/LandingRealRunHero.tsx, src/test/landing-real-run-photo-sizes.test.ts (new), src/test/landing-real-run-photo-layout.test.tsx (new), docs/agents/handoffs/HOMEPAGE-REAL-RUN-HERO-20261219.md (closed), docs/agents/handoffs/HOMEPAGE-HERO-PHOTO-SIZES-20261219.md (new)
files_remaining: none
blockers: local dependency install (see commands)
open_questions: all Matthew's. (a) his yes naming the docs follow-up PR and its full SHA before it merges. The other homepage follow-ups (beta line, AI Plant Check name, meta description) are separate and not in this change
gotchas: (1) the layout test pins px-6 on the hero section, max-w-2xl on the panel and border, p-4 and sm:p-6 on the card; a future layout change there must change the sizes value in the same commit. (2) every tracked test is scorer-locked; this change edits none and adds two
links: https://github.com/Verdant-OS/verdant-grow-diary/pull/3268
reviewer_seat: eligible non-contributing reviewer per OWNERSHIP.md (excludes this session)
reviewer_sha: Seat A FAIL P2 1 at 35d14cd7acabcf2f109c988c2cf26ad5fd8fd0ec (#3268); VReviewer APPROVED 35d14cd7. Docs follow-up not yet reviewed
session_state: this session holds the branch and will subscribe to the PR. No routines. No paused workflows. Pending human decisions are the open_questions above
claimed_by: Claude session 13e03887-1fc7-54a2-a674-3a5c1909af25, 2026-12-19 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-19 (Seat A P2 fix), by Claude
```
