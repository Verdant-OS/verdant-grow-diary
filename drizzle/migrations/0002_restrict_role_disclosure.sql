-- Only lov_finding_20b7b9596bc5cc0a and lov_finding_2ec1a3a60c83703f.
-- Preserve the function signature and SECURITY DEFINER policy path while
-- preventing ordinary authenticated callers from probing arbitrary accounts.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_caller uuid := auth.uid();
  v_is_service_role boolean := COALESCE(current_setting('role', true), '') = 'service_role';
BEGIN
  IF _user_id IS NULL OR _role IS NULL THEN
    RETURN false;
  END IF;

  IF NOT v_is_service_role THEN
    IF v_caller IS NULL THEN
      RETURN false;
    END IF;

    IF _user_id IS DISTINCT FROM v_caller
       AND NOT EXISTS (
         SELECT 1
         FROM public.user_roles AS caller_roles
         WHERE caller_roles.user_id = v_caller
           AND caller_roles.role = 'operator'::public.app_role
       ) THEN
      RETURN false;
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles AS target_roles
    WHERE target_roles.user_id = _user_id
      AND target_roles.role = _role
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

COMMENT ON FUNCTION public.has_role(uuid, public.app_role) IS
  'SECURITY DEFINER required for non-recursive role policies. Returns role membership only for the caller, an operator, or the trusted service role.';