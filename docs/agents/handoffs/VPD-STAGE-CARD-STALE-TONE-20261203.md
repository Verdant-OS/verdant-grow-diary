# VPD-STAGE-CARD-STALE-TONE-20261203

```text
TASK VPD-STAGE-CARD-STALE-TONE-20261203  priority: P2  status: OPEN (ready for review, not a draft; not merged)
goal: the Dashboard Stage VPD card never paints a stale VPD green.
why: follow-up the coordinator assigned after #3135 merged ("the Dashboard Stage card uses the existing vpdMetricChipStatus rule (stale never green), with a test that fails before the fix. No merge."). classifyVpdAgainstStage keeps classification in_target for a stale reading (it only adds "(historical, stale reading)" to the label), and Dashboard.tsx keyed the badge's emerald tone on classification === "in_target" alone, so a stale in-target VPD showed green. The /tents list and Grow Room already go through vpdMetricChipStatus, which returns "warn" for any stale result.
fix: new pure dashboardStageVpdTone(vpd) in src/lib/dashboardStageVpdCardRules.ts returns "ok" only when vpdMetricChipStatus(vpd) is "ok"; in_target (that is, stale in_target), below_target and above_target return "warn"; everything else (unavailable, stage_unknown, context_only) returns "muted". Dashboard.tsx maps ok to emerald, warn to amber, muted to the muted class, the same three classes as before. The only visible change: a stale in-target VPD is amber, not green.
branch: claude/project-thread-8zmrgw (restarted from the deploy branch after #3144 merged from it)
base: verdant-grow-diary at 9fa13c296c4ae77ec122524acb74d2d1f3d91771 (#3135's merge)
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3165 (out of draft on Cheek's yes, 2026-12-03 14:52 UTC)
head: code and tests at 9188ad92a4fecb825fafe69cf60ebd03359159f9 (every test count and RED run below is at this commit). Two docs-only commits follow and change no code: 3f9ede6a8155bfbc5fa0e33df7671c9bbd29a039 (this entry gains the PR link and head, Codex P1 at 9188ad92) and the commit that writes this line (status, state and reviewer lines, Seat C P2 at 3f9ede6a). The PR head is that last commit; the PR body names it.
state: ready for review (not a draft) since Cheek's yes at 14:52 UTC. Required CI at 3f9ede6a: 38 of 39 pass, none fail (Claude locked paths skipped by design); owed again at the new head. At 3f9ede6a Seat A posted PASS 0/0/1 and Seat C posted PASS-with-P2 0/1/1 (P2: this entry still called the PR a draft and gated); this docs-only commit fixes that P2 and voids both passes, so both reviews are owed at the new head. Codex at 9188ad92: one P1 (missing PR link and head), fixed at 3f9ede6a; Codex security review clean.
next_action: required CI green at the PR head, then Seat A and Seat C at that exact head, then Cheek's own yes naming this PR and SHA (AGENTS.md §11); UK Cheese merges. Seat A's optional P3 (overlap with draft #3167, which touches the same rules file, Dashboard.tsx and the 3134 handoff) is merge-conflict risk only.
post_merge_check: once live /version.json reports the merged SHA, signed in as the disposable fixture account, read only: on a tent whose last climate capture is older than the stale window and whose VPD sits inside the stage band, the Dashboard Stage VPD badge is amber, not green, and its line says "historical, stale reading". NOT_MEASURED until then.
decisions: (1) Green follows vpdMetricChipStatus exactly. (2) Only the stale in-target case changes colour; no-value and no-stage cases stay muted rather than taking the chip rule's "warn", because that would change cards the task did not name. (3) Tone classes stay in Dashboard.tsx; the rule returns a tone word, so the rule stays free of styling.
tried_and_rejected: a rendered Dashboard test (the existing harness mocks about 60 modules); a pure rule test plus a wiring pin cover it, as #3135 did.
tests: src/test/dashboard-stage-vpd-card-stale-tone.test.ts (new, 7). RED: with the rule's first line set back to green-on-in_target, 2 of 7 fail (stale in-target is amber; never green unless the chip rule says ok); with the Dashboard.tsx hunk set aside, 2 of 7 fail (the two wiring pins). All 7 pass with the fix. Local run of this file plus the four other dashboard-stage-vpd-card files and vpd-stage-target-rules: 96 pass, 0 fail.
pins renegotiated: none; no existing test file is edited.
commands: bun test --preload <scratch preload> src/test/dashboard-stage-vpd-card-*.test.ts src/test/vpd-stage-target-rules.test.ts ; bunx prettier@3.9.6 --check on the three changed source files ; node scripts/verify-edge-shared-in-sync.mjs (OK) ; tsc filtered to the changed files shows environment noise only. Lint, the full typecheck and .tsx render tests are owed to CI on this box (eslint cannot load its config here).
files_touched: src/lib/dashboardStageVpdCardRules.ts; src/pages/Dashboard.tsx; src/test/dashboard-stage-vpd-card-stale-tone.test.ts (new); this file; docs/agents/handoffs/VPD-ONE-CAPTURE-FRESHNESS-3134.md and docs/agents/handoffs/ALERTS-QUICKLOG-SNAPSHOT-20261202.md (closed as merged; the #3135 test count corrected from 145 to 143)
files_remaining: none planned
not_in_scope: the Dashboard evidence filter (dashboardSensorEvidenceRules) admitting only live, pi_bridge, manual and csv rows; the Stage VPD card's value and freshness rules from #3135; any colour for no-value or no-stage cards.
blockers: none in code
gotchas: vitest does not run on this box; bun test with a preload runs the .ts tests.
reviewer_seat: Seat A and Seat C at the exact head. Not scorer-gated: no existing test is edited and scorer-lock --strict exits 0. Merge needs Cheek's own yes naming the PR and SHA (AGENTS.md §11).
reviewer_sha: none valid at the current head (reviews owed). Historical: 3f9ede6a8155bfbc5fa0e33df7671c9bbd29a039, Seat A PASS 0/0/1 and Seat C PASS-with-P2 0/1/1, both voided by the docs-only commit that fixed Seat C's P2.
session_state: Claude thread session for the task "Fix the plant and Dashboard reading mismatch?"; no routines, no paused workflows
claimed_by: Claude (thread session), 2026-12-03 14:50 UTC
owner: Claude (thread session)
last_updated: 2026-12-03 17:25 UTC, by Claude (Seat C P2 at 3f9ede6a; Cheek's yes 17:20 UTC)
```
