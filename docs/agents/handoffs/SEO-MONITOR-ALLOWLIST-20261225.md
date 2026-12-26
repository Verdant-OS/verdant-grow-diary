# SEO-MONITOR-ALLOWLIST-20261225

```text
TASK SEO-MONITOR-ALLOWLIST-20261225  priority: P2  status: OPEN
goal: the post-merge SEO Monitoring workflow passes again, and stays green past 2026-12-31
why: issue #2725. Matthew, 2026-12-25 06:01 UTC: "Draft both PRs" (this is one of the two). The workflow has been red since late October because the SEO allowlist still names a retired page
branch: claude/seo-monitor-welcome-allowlist-nm56ur
base: verdant-grow-diary @ 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/seo-monitor-welcome-allowlist-nm56ur && git switch claude/seo-monitor-welcome-allowlist-nm56ur
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3282
head_sha: e5f505ea824963cb6fc0a3e35efbea21fd7bff9e (code commit, pushed and equal to origin at 2026-12-25 06:17 UTC). Every later commit on the branch changes only this file, and a commit cannot name its own SHA; read the current head on the pull request and check that this SHA is its ancestor
state: open and ready for review (marked by Matthew 2026-12-25 06:18 UTC). Reviews so far are under reviewer_sha. This file does not track queue or merge state; read both on the pull request
current_step: required checks, then independent review, at the pull request's current head
active_writer: Claude, on claude/seo-monitor-welcome-allowlist-nm56ur only
root_cause: run 50491577005 failed one test of 69, "every sitemap-backed never_allowlist URL is covered by the default sweep". never_allowlist still held /welcome. That path is access "redirect" in src/lib/appRouteManifest.ts, a 308 to / in src/lib/cloudflareHostRoutingRules.ts, and absent from public/sitemap.xml
second_defect: both rule groups had expires_on 2026-12-31. From 2027-01-01 00:00 UTC the workflow's two allowlist steps exit 3, so the #2725 fix alone would turn red again within days
decisions: (1) remove /welcome from never_allowlist and from the pin in scripts/test-seo-allowlist-config.mjs; a redirect cannot be an indexable page. The other six entries stay. (2) renew both rule groups to 2027-06-30, about the length of the first term (2026-07-02 to 2026-12-31). The repo has no policy on rule length. This goes past the scope written in #2725; Matthew approved the date and both locked files on 2026-12-25 06:14 UTC ("Edit both files", "yes to both files," in answer to a question naming both and the date). (3) url_patterns and issue_types are unchanged, so sign-in and app routes are treated as before. (4) one new test in src/test runs in the required PR suite, because the workflow's own checks run only after a merge. Its dates are fixed, so it cannot start failing on a calendar day
(5) three pull requests carried the same fix: #3281 by Codex, #3282 by Claude (this one) and #3283 by Cursor. Matthew, 2026-12-25 06:25 UTC: "Keep #3282". The other two were closed unmerged
tried_and_rejected: keeping /welcome critical by adding it to the sitemap (a redirect does not belong there, and #2725 rules it out); fixing only /welcome (the workflow turns red again on 2027-01-01)
locked_files_changed: config/seo-allowlist.json, scripts/test-seo-allowlist-config.mjs
files_touched: the two above, docs/seo-monitoring.md, src/test/seo-allowlist-shipped-config.test.ts (new), this file (new)
files_remaining: none
commands: node --test scripts/test-seo-monitoring-workflow.mjs scripts/test-seo-allowlist.mjs scripts/test-seo-allowlist-config.mjs scripts/test-seo-allowlist-expiration.mjs scripts/test-seo-allowlist-diagnostics.mjs scripts/test-seo-job-summary.mjs scripts/test-seo-suppression-diff.mjs scripts/test-seo-verify-regression-mode.mjs scripts/test-seo-regression-groups.mjs scripts/test-seo-v14-diagnostics.mjs; bunx vitest run src/test/seo-allowlist-shipped-config.test.ts; node scripts/seo/gsc-inspect-urls.mjs --list-expired-entries --now <date>; the same script with --dry-run-allowlist; node scripts/scorer-lock.mjs --report --strict
evidence: local, in scratch copies of the base with and without the change. Workflow tests 68 of 69 without, 69 of 69 with. New test 0 of 4 without, 4 of 4 with. Expiry steps on 2027-01-01: exit 3 without, exit 0 with; 2027-06-30 exit 0; 2027-07-01 exit 3. The project's packages are not installed here, so js-yaml and Vitest were stand-ins; Vitest, typecheck and lint are read from CI on the pull request. GitHub: dispatched SEO Monitoring runs passed 69 of 69 and both expiry steps, with Google inspection skipped, at e5f505ea824963cb6fc0a3e35efbea21fd7bff9e (run 51738330283) and 24085a6cdb9325e6614b0e8647d1e7030630574f (run 51742686988). At 24085a6c the 39 required checks were 38 passed and 1 skipped as expected (Claude locked paths)
next_action: read the 39 required checks at the pull request's current head, then get independent exact-head verdicts there from Reviewer A and Reviewer C. After that, Matthew's yes and an approval that counts, then the Merge Steward queues it
post_merge_check: the first SEO Monitoring run after the merge concludes success at the merge commit. NOT_MEASURED until then
blockers: none known in this change. Two checks outside the 39 required ones have been red here. (1) The Dependency & Security CI audit, red at e5f505ea, f5822607 and 24085a6c, on advisories for installed packages. No dependency file changes here, and it also failed on the deploy branch on 2026-12-25; it needs its own fix. (2) test:security-db-local, red only at e5f505ea because port 54324 was in use on the runner; it passed at f5822607 and 24085a6c
open_questions: none about the change. The merge needs Matthew's yes naming the pull request and the full SHA; this file never records that yes
gotchas: (1) a green run does not mean Google was checked. In run 50491577005 the GSC_* secrets were empty, so the URL inspection step skipped itself. (2) the rules lapse again after 2027-06-30; renew or delete them before then. (3) left alone: /welcome in DEFAULT_URLS (scripts/seo/gsc-inspect-urls.mjs, used only when the sitemap yields nothing) and in the dry-run URL list of .github/workflows/seo-monitoring.yml, which also names the old Cronk guide. Both dry-run entries report no_match and exit 0. (4) node scripts/scorer-lock.mjs --report --strict reads an unlock that is recorded only on the machine that made it. In a clean checkout it prints both files as LOCKED and exits 2
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2725 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/50491577005 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51738330283 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51742686988
artifacts: none beyond the pull request and the runs above
reviewer_seat: Reviewer A and Reviewer C, or eligible non-contributing reviewers per OWNERSHIP.md. Excludes this session
reviewer_sha: a verdict covers one SHA and does not carry to a later one. At f5822607cac0d85a156173939150b24b5e407dc5: Reviewer A passed 0/0/0/0 (review 6505180988), Reviewer C found two P2s (review 6505200269). At 24085a6cdb9325e6614b0e8647d1e7030630574f: Reviewer A found two P2s (review 6507955177), Reviewer C found one of the same two (review 6507956580). Every P2 was wording in this file or the pull request body; both reviewers passed the code each time. Later verdicts are on the pull request
session_state: no routines, no paused workflows
claimed_by: Claude (project thread "Get the SEO monitor passing again"), 2026-12-25 06:16 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-25 11:02 CT, by Claude
```
