-- One-Tent Loop stage-day (Cheek, 2026-12-09, "Draft the migration").
--
-- Adds the date a plant entered its current stage, so the app can say
-- "Flower Day 14" from a recorded date instead of guessing from plant age.
--
-- Additive and nullable. Existing rows keep NULL: no start date is invented,
-- and the app shows no stage-day for a plant until one is recorded. Plant age
-- (plants.started_at) is never copied in as a stand-in.
--
-- No policy change: the column inherits the existing plants RLS policies.
-- Growers read and update it on their own plants. Accounts with the operator
-- role can read it on every plant ("Operators view all plants" SELECT policy),
-- and service-role and Edge paths bypass RLS.
--
-- Known limit: a trigger cannot tell "date omitted" from "same date sent
-- again". An update that changes the stage and re-sends the unchanged date
-- gets now(). A client keeping an old date across a stage correction sets
-- the date in a second update.
--
-- Timeouts as in the other plants migrations: ADD COLUMN takes an ACCESS
-- EXCLUSIVE lock, so behind a long transaction the apply fails fast instead
-- of queueing and blocking reads of the table.

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE public.plants
  ADD COLUMN IF NOT EXISTS stage_started_at timestamptz NULL;

COMMENT ON COLUMN public.plants.stage_started_at IS
  'When the plant entered its current stage. NULL = not recorded. Set by the grower, or stamped by plants_track_stage_started_at when stage changes without an explicit date.';

-- When an update changes the stage and does not also set stage_started_at,
-- stamp the change time. An update that sets both (a grower backdating the
-- flip) keeps the grower's date. Inserts are left alone: creating a plant does
-- not prove when it entered its stage.
CREATE OR REPLACE FUNCTION public.plants_track_stage_started_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.stage IS DISTINCT FROM OLD.stage
     AND NEW.stage_started_at IS NOT DISTINCT FROM OLD.stage_started_at THEN
    NEW.stage_started_at := now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.plants_track_stage_started_at()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS plants_track_stage_started_at ON public.plants;
CREATE TRIGGER plants_track_stage_started_at
  BEFORE UPDATE OF stage ON public.plants
  FOR EACH ROW
  EXECUTE FUNCTION public.plants_track_stage_started_at();

COMMIT;
