-- Only lov_finding_39ce478e5701dd07 and lov_finding_5e2260304726ef1e.
-- Auto-confirm alone is not mailbox proof. Require a server-recorded sent
-- confirmation and a confirmation timestamp at or after that send.
CREATE OR REPLACE FUNCTION public.email_confirmation_has_receipt(
  confirmed_at timestamptz, sent_at timestamptz
) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp
AS $$ SELECT COALESCE(confirmed_at IS NOT NULL AND sent_at IS NOT NULL
  AND confirmed_at >= sent_at, false) $$;
REVOKE ALL ON FUNCTION public.email_confirmation_has_receipt(timestamptz,timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_confirmation_has_receipt(timestamptz,timestamptz) TO service_role;

-- Preserve the live functions verbatim except their verification gates.
DO $patch$
DECLARE original text; patched text;
BEGIN
  original := pg_get_functiondef('public.grant_staff_role_for_verified_allowlist()'::regprocedure);
  IF position('IF NEW.email_confirmed_at IS NULL THEN' in original) = 0 THEN
    RAISE EXCEPTION 'Unexpected staff allowlist function; refusing unverified patch';
  END IF;
  patched := replace(original, 'IF NEW.email_confirmed_at IS NULL THEN',
    'IF NOT public.email_confirmation_has_receipt(NEW.email_confirmed_at, NEW.confirmation_sent_at) THEN');
  EXECUTE patched;

  original := pg_get_functiondef('public.grant_staff_role_for_verified_email()'::regprocedure);
  IF position('IF NEW.email_confirmed_at IS NOT NULL' in original) = 0 THEN
    RAISE EXCEPTION 'Unexpected staff email function; refusing unverified patch';
  END IF;
  patched := replace(original, 'IF NEW.email_confirmed_at IS NOT NULL',
    'IF public.email_confirmation_has_receipt(NEW.email_confirmed_at, NEW.confirmation_sent_at)');
  EXECUTE patched;

  original := pg_get_functiondef('public.convert_referral(uuid,uuid,text,text,boolean)'::regprocedure);
  IF position('IF p_verified IS NOT TRUE THEN' in original) = 0 THEN
    RAISE EXCEPTION 'Unexpected referral function; refusing unverified patch';
  END IF;
  patched := replace(original, 'IF p_verified IS NOT TRUE THEN',
    'IF p_verified IS NOT TRUE OR NOT EXISTS (
      SELECT 1 FROM auth.users referee JOIN auth.users referrer
        ON referrer.id = p_referrer_user_id
      WHERE referee.id = p_referee_user_id
        AND public.email_confirmation_has_receipt(referee.email_confirmed_at, referee.confirmation_sent_at)
        AND public.email_confirmation_has_receipt(referrer.email_confirmed_at, referrer.confirmation_sent_at)
    ) THEN');
  EXECUTE patched;
END;
$patch$;

-- Previously auto-confirmed accounts can later finish a real confirmation.
-- UPDATE with a non-null old timestamp must therefore also check the receipt.
DROP TRIGGER IF EXISTS on_auth_user_confirmed_grant_staff ON auth.users;
CREATE TRIGGER on_auth_user_confirmed_grant_staff
AFTER UPDATE OF email_confirmed_at, confirmation_sent_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_staff_role_for_verified_allowlist();

-- Remove only the automatic allowlist staff grants with no mailbox evidence.
-- Do not change operator roles, other staff assignments, or historical credits.
DELETE FROM public.user_roles r USING auth.users u
WHERE r.user_id = u.id AND r.role = 'staff'::public.app_role
  AND lower(u.email) IN ('matt@verdantgrowdiary.com', 'cheekhimself@gmail.com')
  AND NOT public.email_confirmation_has_receipt(u.email_confirmed_at, u.confirmation_sent_at);