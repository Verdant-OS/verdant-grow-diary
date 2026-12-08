TASK SOIL-MOISTURE-CALIBRATIONS-FORWARD-REPAIR-3216  priority: P2  status: OPEN

goal: Fail-closed soil_moisture_calibrations forward repair for #2009 / PR #3216.
why: Seat C at 0d1fb1d5779730755d4152c5b15637ee0c238192: the header claimed PUBLIC, anon, grant options, and column grants raise, but REVOKE ALL removes them first. The fence is still a source scan.
branch: cursor/soil-moisture-calibrations-forward-repair-1595
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3216
claimed_by: Grok (this repair session), 2026-12-08
last_updated: 2026-12-08
current_step: header and handoff now say REVOKE then verify the remaining ACL, and that apply must be as postgres. Executable guard tests are not in the tree.
files_touched: supabase/migrations/20261205060000_soil_moisture_calibrations_forward_repair.sql; docs/agents/handoffs/SOIL-MOISTURE-CALIBRATIONS-FORWARD-REPAIR-3216.md. src/test/soil-moisture-calibrations-forward-repair-migration.test.ts already existed at b9e902893 and was modified in earlier commits on this branch. This step does not edit it.
commands: bunx vitest run src/test/soil-moisture-calibrations-forward-repair-migration.test.ts --reporter=dot. Appending `AND false` to is_grantable, the grantor check, attacl, the owner predicate, and the service_role check, one at a time, left 7 passed / 0 failed. Restored file: 7 passed.
ci_at_0d1fb1d5779730755d4152c5b15637ee0c238192: ruleset 24445196's 35 contexts passed (32 shards, Lint typecheck test build, Preflight edge shared-lib mirror in sync, test:legal-seo). Claude locked paths skipped, which is expected off claude-slice/. Browser census (authenticated) failed and is not in config/required-status-checks.json. Production apply remains NOT_MEASURED.
post_merge_check: after Cheek applies only this file as postgres, public.soil_moisture_calibrations exists with the seven indexes and four owner policies, and a plant page no longer returns PGRST205. NOT_MEASURED until that apply.
not_done: behavioral execution of the five guards. @electric-sql/pglite is not in package.json, bun.lock, or node_modules. No psql binary is on this machine. Other migration tests state that SQL cannot be executed here. Adding PGlite would change the lockfile, which this task forbids. A vitest that requires a database would fail the existing CI workflow. No production apply. Do not merge.
next: Seat C re-review of the corrected claim. Executable coverage stays blocked until a dependency or CI change is allowed.
holds: independent re-review. Migration apply stays with Cheek and must run as postgres.
