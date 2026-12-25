-- Corrective Google proof for the two selected verification findings.
-- Only lov_finding_39ce478e5701dd07 and lov_finding_5e2260304726ef1e.
-- Trust Auth-managed Google identity evidence for the same user AND mailbox,
-- never user-editable metadata or auto-confirmed email-provider identities.
CREATE OR REPLACE FUNCTION public.email_confirmation_has_trusted_identity(
  account_id uuid, account_email text, confirmed_at timestamptz, sent_at timestamptz
) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT public.email_confirmation_has_receipt(confirmed_at, sent_at)
    OR (confirmed_at IS NOT NULL AND NULLIF(btrim(account_email), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM auth.identities i
        WHERE i.user_id = account_id AND i.provider = 'google'
          AND i.identity_data->>'email_verified' = 'true'
          AND lower(i.identity_data->>'email') = lower(account_email)
      ));
$$;
REVOKE ALL ON FUNCTION public.email_confirmation_has_trusted_identity(uuid,text,timestamptz,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_confirmation_has_trusted_identity(uuid,text,timestamptz,timestamptz) TO service_role;

-- Explicit complete definitions preserve all reward and concurrency rules.

CREATE OR REPLACE FUNCTION public.grant_staff_role_for_verified_allowlist()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text;
BEGIN
  IF NOT public.email_confirmation_has_trusted_identity(NEW.id, NEW.email, NEW.email_confirmed_at, NEW.confirmation_sent_at) THEN
    RETURN NEW;
  END IF;
  v_email := lower(NEW.email);
  IF v_email IN ('matt@verdantgrowdiary.com', 'cheekhimself@gmail.com') THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'staff'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.grant_staff_role_for_verified_email()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text := lower(coalesce(NEW.email, ''));
BEGIN
  IF public.email_confirmation_has_trusted_identity(NEW.id, NEW.email, NEW.email_confirmed_at, NEW.confirmation_sent_at)
     AND v_email IN ('matt@verdantgrowdiary.com', 'cheekhimself@gmail.com') THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'staff'::public.app_role)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.convert_referral(p_referrer_user_id uuid, p_referee_user_id uuid, p_code text, p_environment text, p_verified boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  -- Founder-chosen amounts (2026-07-21): give 10, get 10.
  v_reward_per_side    int := 10;
  -- Owner decision (2026-10-03): rewarded conversions per referrer per UTC month.
  v_monthly_reward_cap int := 10;
  v_give_referrer      int := 0;
  v_give_referee       int := 10;
  v_rewarded_this_month int;
  v_existing           public.referrals%ROWTYPE;
  v_referral_id        uuid;
BEGIN
  IF p_referrer_user_id IS NULL OR p_referee_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_input');
  END IF;
  IF p_referrer_user_id = p_referee_user_id THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'self_referral');
  END IF;
  IF p_environment NOT IN ('sandbox', 'live') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_input');
  END IF;

  -- Serialize per referee so concurrent signup + verify calls can't race the
  -- one-referral-per-referee rule.
  PERFORM pg_advisory_xact_lock(hashtext('referral_convert:' || p_referee_user_id::text));

  SELECT * INTO v_existing FROM public.referrals WHERE referee_user_id = p_referee_user_id LIMIT 1;

  IF FOUND THEN
    IF v_existing.referrer_user_id <> p_referrer_user_id THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'referee_already_referred');
    END IF;
    IF v_existing.status = 'converted' THEN
      RETURN jsonb_build_object('ok', true, 'reason', 'idempotent',
        'referral_id', v_existing.id, 'status', 'converted');
    END IF;
    v_referral_id := v_existing.id;
  ELSE
    INSERT INTO public.referrals
      (referrer_user_id, referee_user_id, code, status, environment)
    VALUES
      (p_referrer_user_id, p_referee_user_id, COALESCE(p_code, ''), 'pending', p_environment)
    RETURNING id INTO v_referral_id;
  END IF;

  IF p_verified IS NOT TRUE OR NOT EXISTS (
      SELECT 1 FROM auth.users referee JOIN auth.users referrer
        ON referrer.id = p_referrer_user_id
      WHERE referee.id = p_referee_user_id
        AND public.email_confirmation_has_trusted_identity(referee.id, referee.email, referee.email_confirmed_at, referee.confirmation_sent_at)
        AND public.email_confirmation_has_trusted_identity(referrer.id, referrer.email, referrer.email_confirmed_at, referrer.confirmation_sent_at)
    ) THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'pending',
      'referral_id', v_referral_id, 'status', 'pending');
  END IF;

  -- Serialize per referrer so two referees cannot both read 9 rewarded
  -- conversions and push the referrer past the cap.
  PERFORM pg_advisory_xact_lock(hashtext('referral_reward_referrer:' || p_referrer_user_id::text));

  SELECT count(*) INTO v_rewarded_this_month
    FROM public.referrals
   WHERE referrer_user_id = p_referrer_user_id
     AND environment = p_environment
     AND status = 'converted'
     AND referrer_credits > 0
     AND converted_at >= (date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');

  IF v_rewarded_this_month < v_monthly_reward_cap THEN
    v_give_referrer := v_reward_per_side;
    PERFORM public.grant_lovable_credits(
      p_referrer_user_id, v_give_referrer, 'referral',
      'referral_' || v_referral_id::text || '_referrer', p_environment);
  END IF;

  PERFORM public.grant_lovable_credits(
    p_referee_user_id, v_give_referee, 'referral',
    'referral_' || v_referral_id::text || '_referee', p_environment);

  UPDATE public.referrals
     SET status = 'converted',
         referrer_credits = v_give_referrer,
         referee_credits = v_give_referee,
         converted_at = now(),
         meta = CASE WHEN v_give_referrer = 0
                     THEN meta || jsonb_build_object('referrer_reward', 'capped')
                     ELSE meta END
   WHERE id = v_referral_id;

  RETURN jsonb_build_object('ok', true, 'reason', 'converted',
    'referral_id', v_referral_id, 'status', 'converted',
    'referrer_credits', v_give_referrer, 'referee_credits', v_give_referee,
    'referrer_capped', v_give_referrer = 0);
END;
$function$;

REVOKE ALL ON FUNCTION public.grant_staff_role_for_verified_allowlist() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_staff_role_for_verified_email() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.convert_referral(uuid,uuid,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.convert_referral(uuid,uuid,text,text,boolean) TO service_role;

-- Google identities can be linked after auth.users is inserted. Check again
-- at sign-in so a later verified identity can grant only allowlisted staff.
DROP TRIGGER IF EXISTS on_auth_user_confirmed_grant_staff ON auth.users;
CREATE TRIGGER on_auth_user_confirmed_grant_staff
AFTER UPDATE OF email_confirmed_at, confirmation_sent_at, last_sign_in_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_staff_role_for_verified_allowlist();

-- Restore only eligible allowlisted staff removed by the email-only gate.
-- No historical referral credits, settled referrals, or other roles change.
INSERT INTO public.user_roles(user_id,role)
SELECT u.id, 'staff'::public.app_role FROM auth.users u
WHERE lower(u.email) IN ('matt@verdantgrowdiary.com','cheekhimself@gmail.com')
  AND public.email_confirmation_has_trusted_identity(u.id,u.email,u.email_confirmed_at,u.confirmation_sent_at)
ON CONFLICT (user_id,role) DO NOTHING;