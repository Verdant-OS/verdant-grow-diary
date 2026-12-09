-- Forward repair for public.soil_moisture_calibrations (issue #2009).
--
-- WHY THIS EXISTS. Production PostgREST returns PGRST205 for
-- public.soil_moisture_calibrations on every /sensors, tent, and plant page
-- that mounts the dryback strip. The create contract already shipped as
-- 20260619083000_add_soil_moisture_calibration_v1.sql and was later folded
-- into 20260728090000_production_schema_reconciliation.sql (which also
-- reconciles Pheno). Those files, and the 20260826020533 covering-index
-- follow-up, are in the repo but the table is still absent from the production
-- schema cache. This file is a soil-only, idempotent forward repair so the
-- owner can apply one narrow migration instead of the pinned three-file
-- reconciliation (Pheno + ledger side effects, current production schema
-- NOT_MEASURED) or a bulk replay of unrecorded history.
--
-- Target contract is the composed end state the app already expects:
--   * 20260619083000 table, checks, FKs, three query indexes, updated_at
--     trigger, RLS, and owner CRUD grants;
--   * 20260728090000 hardened INSERT/UPDATE policy expressions that qualify
--     outer-table columns (soil_moisture_calibrations.grow_id / tent_id /
--     plant_id) so alias shadowing cannot pass a same-user mismatch;
--   * 20260826020533 covering indexes on the three foreign keys.
--
-- Idempotent: CREATE TABLE IF NOT EXISTS, CREATE INDEX IF NOT EXISTS,
-- DROP POLICY / DROP TRIGGER IF EXISTS then recreate, and REVOKE/GRANT.
-- Safe on a fresh replay (the earlier files already built this table) and
-- on production where the relation is wholly absent.
--
-- Fail-closed on unexpected partial state: if the table already exists with
-- a different column set, constraint definition, index definition (unique,
-- valid, ready, live, columns, and predicate — not the index name alone),
-- relation owner, or policy set, this migration raises.
--
-- Grants are normalized before they are checked. REVOKE ALL ON TABLE
-- public.soil_moisture_calibrations FROM PUBLIC, anon, authenticated runs
-- first. That revoke removes those grantees' table privileges, their grant
-- options, and their column ACLs (a table-level REVOKE clears attacl for
-- the named grantees). The guard does not see that pre-revoke state and
-- does not raise because of it. After the revoke, the file grants
-- authenticated SELECT, INSERT, UPDATE, DELETE and grants ALL to
-- service_role. The guard then checks that remaining ACL: every privilege
-- held by a role other than the owner and service_role must be exactly
-- those four authenticated privileges, every grantor must be the table
-- owner, and no remaining privilege may be grantable. A column ACL that is
-- still set after the revoke raises.
--
-- Apply this file as postgres. The owner guard refuses any other owner.
-- ENABLE ROW LEVEL SECURITY does not subject the table owner to policies,
-- so applying as authenticated would leave that role able to read and
-- update every row. The whole file runs in one explicit transaction, so a
-- raise rolls back every CREATE, DROP POLICY, and GRANT from this file. It
-- does not rewrite rows, drop data, or touch sensor_readings, alerts,
-- action_queue, or device control. It does not insert historical
-- schema_migrations rows.
--
-- Apply only this file. Do not also apply 20260728090000 afterwards: that
-- reconciliation requires the original four-index set and will refuse the
-- covering indexes this file adds. After apply, PostgREST must see the new
-- table (NOTIFY pgrst is at the end of this file).

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $repair$
BEGIN
  IF to_regprocedure('public.set_updated_at()') IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair requires public.set_updated_at()';
  END IF;
END
$repair$;

CREATE TABLE IF NOT EXISTS public.soil_moisture_calibrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  grow_id uuid NOT NULL REFERENCES public.grows(id) ON DELETE CASCADE,
  tent_id uuid NOT NULL REFERENCES public.tents(id) ON DELETE CASCADE,
  plant_id uuid REFERENCES public.plants(id) ON DELETE SET NULL,
  device_id text,
  label text,
  medium text,
  sensor_depth_cm numeric,
  dry_raw numeric NOT NULL,
  wet_raw numeric NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT soil_moisture_calibrations_distinct_points_check
    CHECK (dry_raw <> wet_raw),
  CONSTRAINT soil_moisture_calibrations_finite_points_check
    CHECK (dry_raw <> 'NaN'::numeric AND wet_raw <> 'NaN'::numeric),
  CONSTRAINT soil_moisture_calibrations_source_check
    CHECK (source IN ('manual', 'csv', 'demo')),
  CONSTRAINT soil_moisture_calibrations_depth_check
    CHECK (sensor_depth_cm IS NULL OR (sensor_depth_cm >= 0 AND sensor_depth_cm <= 1000))
);

COMMENT ON TABLE public.soil_moisture_calibrations IS
  'Grower-owned soil moisture dry/wet raw calibration points. Read-time metadata only.';
COMMENT ON COLUMN public.soil_moisture_calibrations.dry_raw IS
  'Raw sensor value observed at the dry reference point.';
COMMENT ON COLUMN public.soil_moisture_calibrations.wet_raw IS
  'Raw sensor value observed at the wet reference point.';
COMMENT ON COLUMN public.soil_moisture_calibrations.source IS
  'Calibration evidence source. Allowed values: manual, csv, demo.';

DO $repair$
DECLARE
  v_shape text[];
  v_names text[];
  v_constraint_defs text[];
BEGIN
  -- Fail closed if a same-named relation exists with the wrong shape.
  -- CREATE TABLE IF NOT EXISTS above is a no-op in that case.
  SELECT array_agg(
    format(
      '%s|%s|%s|%s|%s|%s',
      a.attnum,
      a.attname,
      pg_catalog.format_type(a.atttypid, a.atttypmod),
      CASE WHEN a.attnotnull THEN 'not_null' ELSE 'nullable' END,
      COALESCE(
        regexp_replace(pg_catalog.pg_get_expr(d.adbin, d.adrelid), '\s+', '', 'g'),
        ''
      ),
      a.attidentity::text || a.attgenerated::text
    )
    ORDER BY a.attnum
  )
  INTO v_shape
  FROM pg_catalog.pg_attribute a
  LEFT JOIN pg_catalog.pg_attrdef d
    ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE a.attrelid = 'public.soil_moisture_calibrations'::regclass
    AND a.attnum > 0
    AND NOT a.attisdropped;

  IF v_shape IS DISTINCT FROM ARRAY[
    '1|id|uuid|not_null|gen_random_uuid()|',
    '2|user_id|uuid|not_null|auth.uid()|',
    '3|grow_id|uuid|not_null||',
    '4|tent_id|uuid|not_null||',
    '5|plant_id|uuid|nullable||',
    '6|device_id|text|nullable||',
    '7|label|text|nullable||',
    '8|medium|text|nullable||',
    '9|sensor_depth_cm|numeric|nullable||',
    '10|dry_raw|numeric|not_null||',
    '11|wet_raw|numeric|not_null||',
    '12|source|text|not_null|''manual''::text|',
    '13|is_active|boolean|not_null|true|',
    '14|notes|text|nullable||',
    '15|created_at|timestamp with time zone|not_null|now()|',
    '16|updated_at|timestamp with time zone|not_null|now()|'
  ]::text[] THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected column shape',
      DETAIL = format('columns=%s', v_shape);
  END IF;

  SELECT array_agg(con.conname ORDER BY con.conname)
  INTO v_names
  FROM pg_catalog.pg_constraint con
  WHERE con.conrelid = 'public.soil_moisture_calibrations'::regclass
    AND con.contype <> 'n';

  IF v_names IS DISTINCT FROM ARRAY[
    'soil_moisture_calibrations_depth_check',
    'soil_moisture_calibrations_distinct_points_check',
    'soil_moisture_calibrations_finite_points_check',
    'soil_moisture_calibrations_grow_id_fkey',
    'soil_moisture_calibrations_pkey',
    'soil_moisture_calibrations_plant_id_fkey',
    'soil_moisture_calibrations_source_check',
    'soil_moisture_calibrations_tent_id_fkey'
  ]::text[] THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected constraints',
      DETAIL = format('constraints=%s', v_names);
  END IF;

  -- Exact pg_get_constraintdef text, not a substring. A depth bound of
  -- 10000 and a source list that also allows 'live' both matched the old
  -- regexes and must raise here. public. is stripped so search_path does
  -- not change the foreign-key spelling.
  SELECT array_agg(
    con.conname || '|' || replace(pg_catalog.pg_get_constraintdef(con.oid, false), 'public.', '')
    ORDER BY con.conname
  )
  INTO v_constraint_defs
  FROM pg_catalog.pg_constraint con
  WHERE con.conrelid = 'public.soil_moisture_calibrations'::regclass
    AND con.contype <> 'n';

  IF v_constraint_defs IS DISTINCT FROM ARRAY[
    'soil_moisture_calibrations_depth_check|CHECK (((sensor_depth_cm IS NULL) OR ((sensor_depth_cm >= (0)::numeric) AND (sensor_depth_cm <= (1000)::numeric))))',
    'soil_moisture_calibrations_distinct_points_check|CHECK ((dry_raw <> wet_raw))',
    'soil_moisture_calibrations_finite_points_check|CHECK (((dry_raw <> ''NaN''::numeric) AND (wet_raw <> ''NaN''::numeric)))',
    'soil_moisture_calibrations_grow_id_fkey|FOREIGN KEY (grow_id) REFERENCES grows(id) ON DELETE CASCADE',
    'soil_moisture_calibrations_pkey|PRIMARY KEY (id)',
    'soil_moisture_calibrations_plant_id_fkey|FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE SET NULL',
    'soil_moisture_calibrations_source_check|CHECK ((source = ANY (ARRAY[''manual''::text, ''csv''::text, ''demo''::text])))',
    'soil_moisture_calibrations_tent_id_fkey|FOREIGN KEY (tent_id) REFERENCES tents(id) ON DELETE CASCADE'
  ]::text[] THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused noncanonical constraints',
      DETAIL = format('definitions=%s', v_constraint_defs);
  END IF;
END
$repair$;

CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_user_grow_tent_idx
  ON public.soil_moisture_calibrations (user_id, grow_id, tent_id, is_active, created_at DESC);

CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_plant_idx
  ON public.soil_moisture_calibrations (user_id, plant_id)
  WHERE plant_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS soil_moisture_calibrations_active_probe_uidx
  ON public.soil_moisture_calibrations (
    user_id,
    grow_id,
    tent_id,
    COALESCE(plant_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(device_id, '')
  )
  WHERE is_active;

-- Covering indexes from 20260826020533. Included here so production, which
-- cannot run that file while the table is missing, still gets unindexed-FK
-- coverage in one apply.
CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_grow_id_idx
  ON public.soil_moisture_calibrations (grow_id);
CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_plant_id_idx
  ON public.soil_moisture_calibrations (plant_id);
CREATE INDEX IF NOT EXISTS soil_moisture_calibrations_tent_id_idx
  ON public.soil_moisture_calibrations (tent_id);

DO $repair$
DECLARE
  v_index_defs text[];
BEGIN
  -- Name alone is not enough: a non-unique index can reuse
  -- soil_moisture_calibrations_active_probe_uidx, and an interrupted
  -- CREATE INDEX CONCURRENTLY can leave indisunique and pg_get_indexdef
  -- looking right while indisvalid, indisready, or indislive is false.
  SELECT array_agg(
    format(
      '%s|%s|%s|%s|%s|%s|%s',
      ci.relname,
      CASE WHEN i.indisunique THEN 'unique' ELSE 'nonunique' END,
      CASE WHEN i.indisvalid THEN 'valid' ELSE 'invalid' END,
      CASE WHEN i.indisready THEN 'ready' ELSE 'not_ready' END,
      CASE WHEN i.indislive THEN 'live' ELSE 'not_live' END,
      COALESCE(pg_catalog.pg_get_expr(i.indpred, i.indrelid), ''),
      pg_catalog.pg_get_indexdef(i.indexrelid)
    )
    ORDER BY ci.relname
  )
  INTO v_index_defs
  FROM pg_catalog.pg_index i
  JOIN pg_catalog.pg_class ci ON ci.oid = i.indexrelid
  WHERE i.indrelid = 'public.soil_moisture_calibrations'::regclass;

  IF v_index_defs IS DISTINCT FROM ARRAY[
    'soil_moisture_calibrations_active_probe_uidx|unique|valid|ready|live|is_active|CREATE UNIQUE INDEX soil_moisture_calibrations_active_probe_uidx ON public.soil_moisture_calibrations USING btree (user_id, grow_id, tent_id, COALESCE(plant_id, ''00000000-0000-0000-0000-000000000000''::uuid), COALESCE(device_id, ''''::text)) WHERE is_active',
    'soil_moisture_calibrations_grow_id_idx|nonunique|valid|ready|live||CREATE INDEX soil_moisture_calibrations_grow_id_idx ON public.soil_moisture_calibrations USING btree (grow_id)',
    'soil_moisture_calibrations_pkey|unique|valid|ready|live||CREATE UNIQUE INDEX soil_moisture_calibrations_pkey ON public.soil_moisture_calibrations USING btree (id)',
    'soil_moisture_calibrations_plant_id_idx|nonunique|valid|ready|live||CREATE INDEX soil_moisture_calibrations_plant_id_idx ON public.soil_moisture_calibrations USING btree (plant_id)',
    'soil_moisture_calibrations_plant_idx|nonunique|valid|ready|live|(plant_id IS NOT NULL)|CREATE INDEX soil_moisture_calibrations_plant_idx ON public.soil_moisture_calibrations USING btree (user_id, plant_id) WHERE (plant_id IS NOT NULL)',
    'soil_moisture_calibrations_tent_id_idx|nonunique|valid|ready|live||CREATE INDEX soil_moisture_calibrations_tent_id_idx ON public.soil_moisture_calibrations USING btree (tent_id)',
    'soil_moisture_calibrations_user_grow_tent_idx|nonunique|valid|ready|live||CREATE INDEX soil_moisture_calibrations_user_grow_tent_idx ON public.soil_moisture_calibrations USING btree (user_id, grow_id, tent_id, is_active, created_at DESC)'
  ]::text[] THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected indexes',
      DETAIL = format('indexes=%s', v_index_defs);
  END IF;
END
$repair$;

DROP TRIGGER IF EXISTS soil_moisture_calibrations_set_updated_at
  ON public.soil_moisture_calibrations;
CREATE TRIGGER soil_moisture_calibrations_set_updated_at
  BEFORE UPDATE ON public.soil_moisture_calibrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ENABLE ROW LEVEL SECURITY does not apply policies to the table owner.
-- A pre-existing table owned by authenticated would keep letting that role
-- read and update every row. Same owner check as
-- 20260728090000_production_schema_reconciliation.sql.
DO $repair$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    LEFT JOIN pg_catalog.pg_roles owner_role ON owner_role.oid = c.relowner
    WHERE c.oid = 'public.soil_moisture_calibrations'::regclass
      AND owner_role.rolname IS DISTINCT FROM 'postgres'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected relation owner';
  END IF;
END
$repair$;

ALTER TABLE public.soil_moisture_calibrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own soil moisture calibrations"
  ON public.soil_moisture_calibrations;
DROP POLICY IF EXISTS "Users insert own soil moisture calibrations"
  ON public.soil_moisture_calibrations;
DROP POLICY IF EXISTS "Users update own soil moisture calibrations"
  ON public.soil_moisture_calibrations;
DROP POLICY IF EXISTS "Users delete own soil moisture calibrations"
  ON public.soil_moisture_calibrations;

CREATE POLICY "Users view own soil moisture calibrations"
  ON public.soil_moisture_calibrations
  FOR SELECT
  TO authenticated
  USING (auth.uid() = soil_moisture_calibrations.user_id);

CREATE POLICY "Users insert own soil moisture calibrations"
  ON public.soil_moisture_calibrations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = soil_moisture_calibrations.user_id
    AND EXISTS (
      SELECT 1 FROM public.grows g
      WHERE g.id = soil_moisture_calibrations.grow_id
        AND g.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tents t
      WHERE t.id = soil_moisture_calibrations.tent_id
        AND t.user_id = auth.uid()
        AND t.grow_id = soil_moisture_calibrations.grow_id
    )
    AND (
      soil_moisture_calibrations.plant_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.plants p
        WHERE p.id = soil_moisture_calibrations.plant_id
          AND p.user_id = auth.uid()
          AND (
            p.grow_id IS NULL
            OR p.grow_id = soil_moisture_calibrations.grow_id
          )
          AND (
            p.tent_id IS NULL
            OR p.tent_id = soil_moisture_calibrations.tent_id
          )
      )
    )
  );

CREATE POLICY "Users update own soil moisture calibrations"
  ON public.soil_moisture_calibrations
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = soil_moisture_calibrations.user_id)
  WITH CHECK (
    auth.uid() = soil_moisture_calibrations.user_id
    AND EXISTS (
      SELECT 1 FROM public.grows g
      WHERE g.id = soil_moisture_calibrations.grow_id
        AND g.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.tents t
      WHERE t.id = soil_moisture_calibrations.tent_id
        AND t.user_id = auth.uid()
        AND t.grow_id = soil_moisture_calibrations.grow_id
    )
    AND (
      soil_moisture_calibrations.plant_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.plants p
        WHERE p.id = soil_moisture_calibrations.plant_id
          AND p.user_id = auth.uid()
          AND (
            p.grow_id IS NULL
            OR p.grow_id = soil_moisture_calibrations.grow_id
          )
          AND (
            p.tent_id IS NULL
            OR p.tent_id = soil_moisture_calibrations.tent_id
          )
      )
    )
  );

CREATE POLICY "Users delete own soil moisture calibrations"
  ON public.soil_moisture_calibrations
  FOR DELETE
  TO authenticated
  USING (auth.uid() = soil_moisture_calibrations.user_id);

DO $repair$
DECLARE
  v_policy_names text[];
BEGIN
  SELECT array_agg(p.polname ORDER BY p.polname)
  INTO v_policy_names
  FROM pg_catalog.pg_policy p
  WHERE p.polrelid = 'public.soil_moisture_calibrations'::regclass;

  IF v_policy_names IS DISTINCT FROM ARRAY[
    'Users delete own soil moisture calibrations',
    'Users insert own soil moisture calibrations',
    'Users update own soil moisture calibrations',
    'Users view own soil moisture calibrations'
  ]::text[] THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected policies',
      DETAIL = format('policies=%s', v_policy_names);
  END IF;
END
$repair$;

REVOKE ALL PRIVILEGES ON TABLE public.soil_moisture_calibrations
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.soil_moisture_calibrations TO authenticated;
GRANT ALL PRIVILEGES
  ON TABLE public.soil_moisture_calibrations TO service_role;

DO $repair$
DECLARE
  v_browser_grants text[];
BEGIN
  -- Whole table ACL, not only anon/authenticated/PUBLIC. A TRUNCATE grant
  -- to any other non-owner role survives the REVOKE above. Owner and
  -- service_role keep GRANT ALL; every other grantee must be exactly
  -- authenticated CRUD, not grantable, granted by the relation owner.
  SELECT array_agg(format('%s|%s', role.rolname, acl.privilege_type) ORDER BY role.rolname, acl.privilege_type)
  INTO v_browser_grants
  FROM pg_catalog.pg_class c
  CROSS JOIN LATERAL pg_catalog.aclexplode(
    COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
  ) acl
  LEFT JOIN pg_catalog.pg_roles role ON role.oid = acl.grantee
  LEFT JOIN pg_catalog.pg_roles owner_role ON owner_role.oid = c.relowner
  WHERE c.oid = 'public.soil_moisture_calibrations'::regclass
    AND (
      acl.grantee = 0
      OR role.rolname IS DISTINCT FROM owner_role.rolname
    )
    AND role.rolname IS DISTINCT FROM 'service_role';

  IF v_browser_grants IS DISTINCT FROM ARRAY[
    'authenticated|DELETE',
    'authenticated|INSERT',
    'authenticated|SELECT',
    'authenticated|UPDATE'
  ]::text[] THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected browser grants',
      DETAIL = format('grants=%s', v_browser_grants);
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) acl
    WHERE c.oid = 'public.soil_moisture_calibrations'::regclass
      AND (
        acl.grantor IS DISTINCT FROM c.relowner
        OR acl.is_grantable
      )
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected grantor or grant option';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    CROSS JOIN LATERAL pg_catalog.aclexplode(
      COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))
    ) acl
    JOIN pg_catalog.pg_roles role ON role.oid = acl.grantee
    WHERE c.oid = 'public.soil_moisture_calibrations'::regclass
      AND role.rolname = 'service_role'
      AND acl.privilege_type IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE')
    GROUP BY c.oid
    HAVING count(DISTINCT acl.privilege_type) = 4
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused missing service_role CRUD grants';
  END IF;

  -- Table ACL does not show column grants. Any attacl entry is extra access
  -- this repair did not intend.
  IF EXISTS (
    SELECT 1
    FROM pg_catalog.pg_attribute a
    WHERE a.attrelid = 'public.soil_moisture_calibrations'::regclass
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attacl IS NOT NULL
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'soil moisture calibration forward repair refused unexpected column grants';
  END IF;
END
$repair$;

NOTIFY pgrst, 'reload schema';

COMMIT;
