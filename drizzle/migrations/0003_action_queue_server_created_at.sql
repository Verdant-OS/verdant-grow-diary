-- Only lov_finding_687793e8f39ba887.
-- Action Queue creation time is decided by the database, never by the caller.
-- Sessions that write directly through the API have their created_at and
-- updated_at replaced with the server clock. The controlled creation function
-- (owned by a trusted role) and trusted server sessions keep the timestamp
-- they stamp themselves, so the row and its 'created' audit event still match.
CREATE OR REPLACE FUNCTION public.action_queue_stamp_server_created_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_now timestamptz := clock_timestamp();
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    NEW.created_at := v_now;
    NEW.updated_at := v_now;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.action_queue_stamp_server_created_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_action_queue_stamp_server_created_at ON public.action_queue;
CREATE TRIGGER trg_action_queue_stamp_server_created_at
  BEFORE INSERT ON public.action_queue
  FOR EACH ROW
  EXECUTE FUNCTION public.action_queue_stamp_server_created_at();

COMMENT ON FUNCTION public.action_queue_stamp_server_created_at() IS
  'Replaces caller-supplied Action Queue timestamps with the server clock for direct API inserts.';