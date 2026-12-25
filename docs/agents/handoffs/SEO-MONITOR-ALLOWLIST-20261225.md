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
state: ready for review, marked by Matthew 2026-12-25 06:18 UTC. Not reviewed, not queued, not merged
current_step: CI and fresh reviews at the pull request's current head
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
evidence: local, in scratch copies of the base with and without the change. Workflow tests 68 of 69 without, 69 of 69 with. New test 0 of 4 without, 4 of 4 with. Expiry steps on 2027-01-01: exit 3 without, exit 0 with; 2027-06-30 exit 0; 2027-07-01 exit 3. The project's packages are not installed here, so js-yaml and Vitest were stand-ins; Vitest, typecheck and lint are read from CI on the pull request. GitHub: dispatched SEO Monitoring run 51738330283 passed at e5f505ea824963cb6fc0a3e35efbea21fd7bff9e, 69 of 69 and both expiry steps, Google inspection skipped
next_action: read the 39 required checks at the pull request's current head, then one independent exact-head review (Reviewer A)
post_merge_check: the first SEO Monitoring run after the merge concludes success at the merge commit. NOT_MEASURED until then
blockers: none. Two red checks at e5f505ea are outside the 39 required ones and not from this change: the Dependency & Security CI audit (advisories on installed packages; no dependency changes here; red on other open pull requests) and test:security-db-local (port 54324 already in use on the runner)
open_questions: Matthew's yes naming the pull request and full SHA before it merges
gotchas: (1) a green run does not mean Google was checked. In run 50491577005 the GSC_* secrets were empty, so the URL inspection step skipped itself. (2) the rules lapse again after 2027-06-30; renew or delete them before then. (3) left alone: /welcome in DEFAULT_URLS (scripts/seo/gsc-inspect-urls.mjs, used only when the sitemap yields nothing) and in the dry-run URL list of .github/workflows/seo-monitoring.yml, which also names the old Cronk guide. Both dry-run entries report no_match and exit 0. (4) node scripts/scorer-lock.mjs --report --strict reads an unlock that is recorded only on the machine that made it. In a clean checkout it prints both files as LOCKED and exits 2
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2725 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/50491577005 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/51738330283
artifacts: none beyond the pull request and the runs above
reviewer_seat: Reviewer A, or an eligible non-contributing reviewer per OWNERSHIP.md. Excludes this session
reviewer_sha: none at the current head. At f5822607cac0d85a156173939150b24b5e407dc5 Reviewer A passed 0/0/0/0 (review 6505180988) and Reviewer C failed 0/2/0 (review 6505200269). Both P2 findings were wording, one in this file and one in the pull request body. Those verdicts do not carry to a new head
session_state: no routines, no paused workflows
claimed_by: Claude (project thread "Get the SEO monitor passing again"), 2026-12-25 06:16 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-25 00:52 CT, by Claude
```
