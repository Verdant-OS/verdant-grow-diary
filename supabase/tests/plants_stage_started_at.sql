-- Disposable-local proof for plants.stage_started_at (One-Tent Loop stage-day).
-- Do not run this against a hosted database. Nothing here is applied or deployed.
-- finish(true) raises when an assert fails. The workflow passes ON_ERROR_STOP=1
-- so that raise becomes a non-zero job exit.
--
--   createdb plants_stage_started_at_pgtap
--   psql -d plants_stage_started_at_pgtap -v ON_ERROR_STOP=1 -f supabase/tests/plants_stage_started_at.sql
--   dropdb plants_stage_started_at_pgtap

\set ON_ERROR_STOP on

CREATE EXTENSION IF NOT EXISTS pgtap;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END $$;

-- Minimal stand-in for public.plants: only the columns the migration and these
-- asserts touch. A legacy row exists before the migration runs.
CREATE TABLE IF NOT EXISTS public.plants (
  id integer PRIMARY KEY,
  stage text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  name text
);
INSERT INTO public.plants (id, stage, started_at) VALUES (1, 'veg', '2026-10-01T00:00:00Z');

\ir ../migrations/20261209140000_plants_stage_started_at.sql

BEGIN;
SELECT plan(10);

SELECT has_column('public', 'plants', 'stage_started_at', 'the column exists');
SELECT col_is_null('public', 'plants', 'stage_started_at', 'the column is nullable');
SELECT col_hasnt_default('public', 'plants', 'stage_started_at', 'the column has no default');

SELECT is(
  (SELECT stage_started_at FROM public.plants WHERE id = 1),
  NULL::timestamptz,
  'a legacy row stays NULL; plant age is not copied in'
);

INSERT INTO public.plants (id, stage, started_at) VALUES (2, 'seedling', '2026-11-01T00:00:00Z');
SELECT is(
  (SELECT stage_started_at FROM public.plants WHERE id = 2),
  NULL::timestamptz,
  'an insert is not stamped'
);

UPDATE public.plants SET name = 'renamed' WHERE id = 1;
SELECT is(
  (SELECT stage_started_at FROM public.plants WHERE id = 1),
  NULL::timestamptz,
  'an update that does not touch stage changes nothing'
);

UPDATE public.plants SET stage = 'veg' WHERE id = 1;
SELECT is(
  (SELECT stage_started_at FROM public.plants WHERE id = 1),
  NULL::timestamptz,
  'setting the same stage again stamps nothing'
);

UPDATE public.plants SET stage = 'flower' WHERE id = 1;
SELECT is(
  (SELECT stage_started_at FROM public.plants WHERE id = 1),
  now(),
  'a stage change without a date stamps the change time'
);

UPDATE public.plants
   SET stage = 'flower', stage_started_at = '2026-12-07T23:30:00Z'
 WHERE id = 2;
SELECT is(
  (SELECT stage_started_at FROM public.plants WHERE id = 2),
  '2026-12-07T23:30:00Z'::timestamptz,
  'a stage change with an explicit date keeps the grower''s date'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.plants_track_stage_started_at()',
    'EXECUTE'
  ),
  'authenticated cannot call the trigger function directly'
);

SELECT * FROM finish(true);
ROLLBACK;
