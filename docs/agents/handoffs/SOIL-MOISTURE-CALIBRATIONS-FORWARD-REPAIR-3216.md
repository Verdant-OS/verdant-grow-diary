TASK SOIL-MOISTURE-CALIBRATIONS-FORWARD-REPAIR-3216  priority: P2  status: OPEN

goal: Fail-closed soil_moisture_calibrations forward repair for #2009 / PR #3216.
why: Seat C P2s are fixed. Seat A P3s: owner must be postgres, non-owner grants must be exact authenticated CRUD with owner grantor and no grant option, and indexes must be valid, ready, and live.
branch: cursor/soil-moisture-calibrations-forward-repair-1595
pr: https://github.com/Verdant-OS/verdant-grow-diary/pull/3216
claimed_by: Grok (this repair session), 2026-12-08
last_updated: 2026-12-08
current_step: P3 owner, full non-owner ACL, and indisvalid/indisready/indislive guards are commit 7048a5852e09344948ca5f51e39957ada9e0595e. Prior head f03b93d1f73fdafd4de23095eb9360bb5896ac0f.
files_touched: supabase/migrations/20261205060000_soil_moisture_calibrations_forward_repair.sql; src/test/soil-moisture-calibrations-forward-repair-migration.test.ts
commands: bunx vitest run src/test/soil-moisture-calibrations-forward-repair-migration.test.ts --reporter=dot (7 passed). Neutering owner, indisvalid, or the non-owner grant filter each failed 1 of 7. bun run typecheck exit 0. bunx eslint on the fence file, 0 errors, 4 pre-existing prettier warnings.
post_merge_check: after Cheek applies only this file, public.soil_moisture_calibrations exists with the seven indexes and four owner policies, and a plant page no longer returns PGRST205. NOT_MEASURED until apply.
not_done: push, PR body refresh, resolve Copilot threads 4846630409, 4846630520, 4846630587. No production apply. Do not merge.
next: wait for Seat C re-review at the new head.
holds: independent re-review at the new head. Migration apply stays with Cheek.
