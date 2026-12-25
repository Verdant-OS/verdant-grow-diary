# SEO-MONITOR-ALLOWLIST-20261225

```text
TASK SEO-MONITOR-ALLOWLIST-20261225  priority: P2  status: OPEN
goal: the post-merge SEO Monitoring workflow passes again, and stays green past 2026-12-31
why: issue #2725. Matthew, 2026-12-25 06:01 UTC: "Draft both PRs" (this is one of the two). The workflow has been red since late October because the SEO allowlist still names a retired page
branch: claude/seo-monitor-welcome-allowlist-nm56ur
base: verdant-grow-diary @ 1574825666f05f436c4bf0935c8f1ed68ed3ab4b
checkout: git fetch origin claude/seo-monitor-welcome-allowlist-nm56ur && git switch claude/seo-monitor-welcome-allowlist-nm56ur
pr: the draft pull request opened from this branch
head_sha: the commit that carries this file; read the full SHA on the pull request
state: draft. Not reviewed, not queued, not merged
root_cause: run 50491577005 failed one test of 69, "every sitemap-backed never_allowlist URL is covered by the default sweep". never_allowlist still held /welcome. That path is access "redirect" in src/lib/appRouteManifest.ts, a 308 to / in src/lib/cloudflareHostRoutingRules.ts, and absent from public/sitemap.xml
second_defect: both rule groups had expires_on 2026-12-31. From 2027-01-01 00:00 UTC the workflow's two allowlist steps exit 3, so the #2725 fix alone would turn red again within days
decisions: (1) remove /welcome from never_allowlist and from the pin in scripts/test-seo-allowlist-config.mjs; a redirect cannot be an indexable page. The other six entries stay. (2) renew both rule groups to 2027-06-30, about the length of the first term (2026-07-02 to 2026-12-31). The repo has no policy on rule length. This goes past the scope written in #2725; Matthew approved the date and both locked files on 2026-12-25 06:14 UTC ("Edit both files", "yes to both files," in answer to a question naming both and the date). (3) url_patterns and issue_types are unchanged, so sign-in and app routes are treated as before. (4) one new test in src/test runs in the required PR suite, because the workflow's own checks run only after a merge. Its dates are fixed, so it cannot start failing on a calendar day
locked_files_changed: config/seo-allowlist.json, scripts/test-seo-allowlist-config.mjs
files_touched: the two above, docs/seo-monitoring.md, src/test/seo-allowlist-shipped-config.test.ts (new), this file (new)
files_remaining: none
commands: node --test on the ten scripts in the workflow's "Validate SEO monitoring configuration" step; node scripts/seo/gsc-inspect-urls.mjs --list-expired-entries --now <date>; the same script with --dry-run-allowlist; node scripts/scorer-lock.mjs --report --strict
evidence: local, in scratch copies of the base with and without the change. Workflow tests 68 of 69 without, 69 of 69 with. New test 0 of 4 without, 4 of 4 with. Expiry steps on 2027-01-01: exit 3 without, exit 0 with; 2027-06-30 exit 0; 2027-07-01 exit 3. The project's packages are not installed here, so js-yaml and Vitest were stand-ins; Vitest, typecheck and lint are read from CI on the pull request
next_action: read CI and a dispatched SEO Monitoring run at the head, then one independent exact-head review (Reviewer A)
post_merge_check: the first SEO Monitoring run after the merge concludes success at the merge commit. NOT_MEASURED until then
blockers: none
open_questions: Matthew's yes naming the pull request and full SHA before it leaves draft
gotchas: (1) a green run does not mean Google was checked. In run 50491577005 the GSC_* secrets were empty, so the URL inspection step skipped itself. (2) the rules lapse again after 2027-06-30; renew or delete them before then. (3) left alone: /welcome in DEFAULT_URLS (scripts/seo/gsc-inspect-urls.mjs, used only when the sitemap yields nothing) and in the dry-run URL list of .github/workflows/seo-monitoring.yml, which also names the old Cronk guide. Both dry-run entries report no_match and exit 0
links: https://github.com/Verdant-OS/verdant-grow-diary/issues/2725 https://github.com/Verdant-OS/verdant-grow-diary/actions/runs/50491577005
reviewer_seat: Reviewer A, or an eligible non-contributing reviewer per OWNERSHIP.md. Excludes this session
reviewer_sha: none yet
session_state: no routines, no paused workflows
claimed_by: Claude (project thread "Get the SEO monitor passing again"), 2026-12-25 06:16 UTC (assigned by Matthew)
owner: Claude
last_updated: 2026-12-25, by Claude
```
