# PLANTS-STAGE-STARTED-AT-20261209

```text
TASK PLANTS-STAGE-STARTED-AT-20261209  priority: other  status: OPEN
goal: record when a plant entered its current stage, so the app can show "Flower Day 14" from a recorded date and never from plant age.
why: One-Tent Loop audit (2026-12-09): no table stores a stage start, so stage-day could not be computed. Cheek, 2026-12-09 13:17 UTC, on the coordinator's question: "Draft the migration". That is a yes to drafting only, not to applying, merging or taking it out of draft.
fix: supabase/migrations/20261209140000_plants_stage_started_at.sql adds plants.stage_started_at timestamptz NULL (no default, no backfill) and a BEFORE UPDATE OF stage trigger that stamps now() when the stage changes without an explicit date. src/integrations/supabase/types.ts is NOT edited: it is mirrored into the Edge shared lib, and the generated Row type would make the column required in locked test fixtures. Regenerate types after the migration is applied, in the follow-up that first reads the column. src/lib/plantStageDayRules.ts (pure) turns it into "Flower Day N", with the Timeline grow-day math (local calendar days, start day = Day 0), and returns null for a missing, bad or future date or an unknown stage.
decisions: (1) Old rows stay NULL; nothing is invented. (2) Inserts are not stamped: creating a plant does not prove when it entered its stage. (3) A grower-set date in the same update wins (backdating a flip). (4) No policy, grant or SECURITY DEFINER change. (5) No client read of the column until the migration is applied in production, because selecting a missing column would break the plants query.
branch: claude/one-tent-loop-stage-started-at
base: verdant-grow-diary at 80d2825a9c95457ad11874bc184507c8dfc70fa1
tests: src/test/plant-stage-day-rules.test.ts (new, 17): bun test 17 pass, 0 fail under TZ America/Chicago, Pacific/Kiritimati and UTC. No locked scorer edited.
commands: TZ=<zone> bun test src/test/plant-stage-day-rules.test.ts ; node scripts/check-supabase-migration-safety.mjs (OK, 8 findings all baselined). Full vitest, typecheck, lint and pgTAP owed to CI (this box cannot install from the bun.lock mirror).
not_in_scope: any UI that reads or edits the date (follow-up once applied); backfilling Cheek's real flip dates (a production data write, his).
post_merge_check: NOT_MEASURED. After Cheek applies it: changing a test plant's stage sets stage_started_at to the change time; an update that sets stage and stage_started_at together keeps the given date; existing plants read NULL.
reviewer_seat: migration PR: Seat A and Seat C at the exact head, then Cheek's explicit yes naming PR and SHA to merge and, separately, to apply. UK Cheese merges.
claimed_by: Claude (One-Tent Loop thread), 2026-12-09 13:40 UTC
owner: Claude (One-Tent Loop thread)
last_updated: 2026-12-09 13:40 UTC
```
