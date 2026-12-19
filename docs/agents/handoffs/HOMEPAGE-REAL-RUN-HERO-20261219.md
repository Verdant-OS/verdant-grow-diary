# HOMEPAGE-REAL-RUN-HERO-20261219

```text
TASK HOMEPAGE-REAL-RUN-HERO-20261219  priority: P2  status: OPEN
goal: the public homepage hero shows five recorded lines from one real grow run, so a signed-out visitor sees what a plant timeline looks like before reading any claim
why: an outside homepage audit Matthew pasted on 2026-12-19 said the hero gives a visitor nothing to look at; the only image above the fold is the logo. Matthew picked the run (Skunk Gas Run) and said "Open the draft PR" for these five lines on 2026-12-19 08:15 UTC
scope: hero panel only. One new copy file, one new presenter, one mount line plus a comment in Landing.tsx, two new tests. No headline change, no beta-line change, no AI Plant Check rename, no photo, no schema, RLS, edge function, auth, billing or route change
branch: claude/project-thread-y47rxt
base: verdant-grow-diary at 4e9de5782ad883b1d67b505c137d41d9d5137be8
pr: opened as a draft after the first push; number recorded on the pull request and in the next update here
head_sha: recorded on the pull request; this file is written before the first push
state: draft. Not ready for review, not queued, not merged, not live
next_action: read the dispatched ci.yml run at the PR head; give Matthew a rendered image of the hero for approval of the exact image and words; then one independent exact-head review, Matthew's yes naming the PR and full SHA, and the Merge Steward queues
post_merge_check: once /version.json reports the merge SHA, the signed-out homepage at 390 px and 1280 px shows the Skunk Gas Run panel under the three hero CTAs with the caption "From a real run in the founder's tent. Recorded, not live." and the chip "76.1°F · 56% RH · VPD 1.36 kPa · manual reading"; the three hero CTAs still clear the consent banner on a 390×844 first paint. NOT_MEASURED until then
active_writer: Claude session 13e03887-1fc7-54a2-a674-3a5c1909af25 (thread "Show a real run on the homepage hero")
decisions: (1) the run is Skunk Gas Run, Matthew's pick. (2) the five lines are his saved diary words with attribution tags and his name removed; nothing added. (3) the two climate figures were typed into diary notes; a read-only production query found no stored sensor_readings row for the flower day 41 time, so the chip is labeled "manual reading" and the caption says "Recorded, not live". (4) the panel sits after the three hero CTAs and the safety line so the CTAs keep their place on a phone's first paint. (5) the title is a paragraph, not a heading, so the page's heading outline is unchanged. (6) no AI Plant Check card in the hero: not asked for and not verified
tried_and_rejected: Sour Diesel Auto (first ranked; Matthew picked Skunk Gas Run instead). McDonald's run (trademark in the run name). A two-column desktop hero (bigger layout change that could not be rendered here)
commands: local install is BLOCKED (bun install --frozen-lockfile: proxy 403 on the lockfile's pinned registry tarballs), so vitest, tsc, eslint, prettier and the dev server did not run here. Ran instead: bun test on a temporary bun:test copy of src/test/landing-real-run-hero-copy.test.ts (deleted after); the same for the 23 existing plain .ts tests that read Landing.tsx, before and after the Landing.tsx edit; esbuild parse of the five changed source files. CI evidence: workflow_dispatch of ci.yml on the branch (draft PR events skip the suite)
evidence: copy test under bun: 7 pass / 0 fail with the copy file; 0 pass / 1 fail (module not found) with it set aside; 3 pass / 4 fail with the chip relabeled "live reading" and an attribution tag left in one line. The 23 existing plain homepage-scanning tests gave identical pass/fail counts before and after the Landing.tsx edit (21 files all-pass; homepage-paddle-merchant-copy and verdant-seo-guides fail under bun in both states, a bun-runner difference, not measured under vitest here). The render test (src/test/landing-real-run-hero.test.tsx) has not run anywhere yet: NOT_MEASURED until CI
files_touched: src/constants/landingRealRunHeroCopy.ts (new), src/components/LandingRealRunHero.tsx (new), src/pages/Landing.tsx, src/test/landing-real-run-hero-copy.test.ts (new), src/test/landing-real-run-hero.test.tsx (new), docs/agents/handoffs/HOMEPAGE-REAL-RUN-HERO-20261219.md (new)
files_remaining: none for this slice
blockers: local dependency install (see commands). The rendered look of the panel is NOT_MEASURED: no local dev server and no preview read yet
open_questions: all Matthew's. (a) approval of the exact rendered image and words before the PR leaves draft. (b) a photo: he sent one canopy photo on 2026-12-19; it is not in this branch, its capture day is not confirmed, and it needs his yes to the exact crop. (c) the headline: two options offered, none picked. (d) the beta line and the AI Plant Check name on public pages: each is pinned by locked tests and needs his own-words unlock per file
gotchas: (1) src/test/production-domain-landing.test.ts ("landing page contains no fake live metrics or sensor values") scans Landing.tsx source only. The panel's figures live in the copy file, so that locked test still passes by its letter; a reviewer should judge the panel against its intent. The figures are real, recorded and labeled manual. (2) every tracked test is scorer-locked; this slice edits none. (3) headline pins: demo-entry-copy-safety.test.ts, verdant-positioning-copy.test.ts. Beta-line pin: leads-capture.test.ts. "AI Doctor" pins on public surfaces: hardware-integrations.test.ts, verdant-positioning-copy.test.ts, demo-entry-copy-safety.test.ts. (4) the repository is public, so these five lines are readable on GitHub from the first push; Matthew was told and said to open the draft
links: none yet
reviewer_seat: eligible non-contributing reviewer per OWNERSHIP.md (excludes this session)
reviewer_sha: none yet
session_state: this session holds the branch and will subscribe to the PR. No routines. No paused workflows. Pending human decisions are the open_questions above
claimed_by: Claude session 13e03887-1fc7-54a2-a674-3a5c1909af25, 2026-12-19 (assigned by Matthew)
owner: Claude
last_updated: 2026-12-19, by Claude
```
