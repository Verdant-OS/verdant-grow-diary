TASK SOIL-MOISTURE-CALIBRATIONS-FORWARD-REPAIR-3216  priority: P2  status: OPEN

goal: Fail-closed soil_moisture_calibrations forward repair for #2009 / PR #3216.
why: Seat C P2s: definition guards accepted weaker checks and a non-unique index, the file was not one transaction, and the fence only matched refusal strings.
branch: cursor/soil-moisture-calibrations-forward-repair-1595
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3216
claimed_by: Grok (this repair session), 2026-12-08
last_updated: 2026-12-08
current_step: definition guards, explicit BEGIN/COMMIT, column-grant guard, and fence predicates committed as e86c538241b96f3899f3a6d46fb7362e4d3854f8. Push and thread resolution follow.
files_touched: supabase/migrations/20261205060000_soil_moisture_calibrations_forward_repair.sql; src/test/soil-moisture-calibrations-forward-repair-migration.test.ts
commands: bunx vitest run src/test/soil-moisture-calibrations-forward-repair-migration.test.ts src/test/soil-moisture-calibration-migration.test.ts src/test/production-schema-reconciliation-migration.test.ts --reporter=dot (3 files, 24 passed). bun run typecheck exit 0. bunx eslint on the fence file, 0 errors.
post_merge_check: after Cheek applies only this file, public.soil_moisture_calibrations exists with the seven indexes and four owner policies, and a plant page no longer returns PGRST205. NOT_MEASURED until apply.
not_done: push, PR body refresh, resolve review threads 4809702390, 4809718984, 4809718997, 4809718966, 4809719019, 4809719031. No production apply.
next: refresh the PR body at the pushed head and wait for an independent re-review.
holds: independent re-review at the new head. Migration apply stays with Cheek.
