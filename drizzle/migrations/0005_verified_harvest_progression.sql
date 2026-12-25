-- Only lov_finding_921caf13e99ce6a4.
-- Harvest progression counts verified harvests only: one per owned grow that has a
-- harvest log recorded at least 30 days after an earlier log on the same grow,
-- measured on created_at (set by the database; a caller cannot choose it).
-- Self-entered rows in public.harvests no longer raise the level limit.

CREATE OR REPLACE FUNCTION public.max_level_for_user(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  h INT;
BEGIN
  SELECT COUNT(*) INTO h
  FROM public.grows g
  WHERE g.user_id = _user_id
    AND EXISTS (
      SELECT 1
      FROM public.grow_events hv
      WHERE hv.grow_id = g.id
        AND hv.user_id = _user_id
        AND hv.event_type = 'harvest'
        AND hv.is_deleted IS NOT TRUE
        AND EXISTS (
          SELECT 1
          FROM public.grow_events e
          WHERE e.grow_id = g.id
            AND e.user_id = _user_id
            AND e.event_type <> 'harvest'
            AND e.is_deleted IS NOT TRUE
            AND e.created_at <= hv.created_at - INTERVAL '30 days'
        )
    );
  IF h >= 3 THEN RETURN 20;
  ELSIF h >= 2 THEN RETURN 17;
  ELSIF h >= 1 THEN RETURN 14;
  ELSE RETURN 10;
  END IF;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.max_level_for_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.max_level_for_user(uuid) TO service_role;

-- Harvest rows are a grower's own notes and no longer change progression, so the
-- row trigger keeps its name and does nothing. Level is recomputed, against the
-- verified count above, the next time a verified reward is recorded.
CREATE OR REPLACE FUNCTION public.recompute_level_after_harvest()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN NULL;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.recompute_level_after_harvest() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_level_after_harvest() TO service_role;