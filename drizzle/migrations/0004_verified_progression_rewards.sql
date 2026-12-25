-- Only lov_finding_6a10c12eff9a62f3.
-- Progression rewards: verified owned source rows, fixed amounts, one award per source.

ALTER TABLE public.nug_events
  ADD COLUMN IF NOT EXISTS source_table text,
  ADD COLUMN IF NOT EXISTS source_id uuid,
  ADD COLUMN IF NOT EXISTS award_day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date);

CREATE UNIQUE INDEX IF NOT EXISTS nug_events_user_kind_source_uidx
  ON public.nug_events (user_id, kind, source_id)
  WHERE source_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS nug_events_user_kind_day_idx
  ON public.nug_events (user_id, kind, award_day);

CREATE OR REPLACE FUNCTION public.award_nugs(
  _kind text,
  _amount integer,
  _meta jsonb DEFAULT '{}'::jsonb,
  _quest_key text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  uid uuid := auth.uid();
  fixed_amount int;
  daily_cap int;
  src_table text;
  src_id uuid;
  verified boolean := false;
  today date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
  used_today int;
  prev_level int;
  new_total bigint;
  lvl_row record;
  capped_level int;
  cap int;
  unlocked text[] := ARRAY[]::text[];
  unlock_map jsonb := '{
    "5": ["grow_badge","strain_library"],
    "10": ["custom_reminders","second_grow"],
    "15": ["vpd_tracker"],
    "20": ["strain_discount"],
    "25": ["breeding_database"],
    "30": ["premium_guides","priority_coach"],
    "35": ["mentor_badge"],
    "40": ["limited_strains","custom_advisory"],
    "45": ["hall_of_growers"],
    "50": ["legendary_cultivator"]
  }'::jsonb;
  k text;
  ukey text;
  final_tier text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;

  -- The caller's _amount is ignored: every kind has one server-fixed amount.
  -- Quest and harvest rewards have no verifiable server event and stay closed.
  IF _quest_key IS NOT NULL THEN RAISE EXCEPTION 'reward kind not available'; END IF;

  CASE _kind
    WHEN 'daily_log' THEN fixed_amount := 25; daily_cap := 1; src_table := 'diary_entries';
    WHEN 'quick_log' THEN fixed_amount := 10; daily_cap := 10; src_table := 'grow_events';
    WHEN 'photo_log' THEN fixed_amount := 15; daily_cap := 5; src_table := 'photo_events';
    WHEN 'sensor_snapshot' THEN fixed_amount := 10; daily_cap := 5; src_table := 'sensor_readings';
    WHEN 'ai_coach' THEN fixed_amount := 20; daily_cap := 5; src_table := 'ai_credit_spends';
    ELSE RAISE EXCEPTION 'reward kind not available';
  END CASE;

  IF _meta IS NULL OR jsonb_typeof(_meta) <> 'object'
     OR (_meta ->> 'source_id') IS NULL
     OR (_meta ->> 'source_id') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RAISE EXCEPTION 'reward source not verified';
  END IF;
  src_id := (_meta ->> 'source_id')::uuid;

  -- One award decision at a time per account, so limits cannot be raced.
  PERFORM pg_advisory_xact_lock(hashtextextended('award_nugs:' || uid::text, 0));

  IF src_table = 'diary_entries' THEN
    verified := EXISTS (
      SELECT 1 FROM public.diary_entries d
      WHERE d.id = src_id AND d.user_id = uid AND d.retracted_at IS NULL);
  ELSIF src_table = 'grow_events' THEN
    verified := EXISTS (
      SELECT 1 FROM public.grow_events g
      WHERE g.id = src_id AND g.user_id = uid AND g.is_deleted IS NOT TRUE);
  ELSIF src_table = 'photo_events' THEN
    verified := EXISTS (
      SELECT 1 FROM public.photo_events p
      WHERE p.event_id = src_id AND p.user_id = uid);
  ELSIF src_table = 'sensor_readings' THEN
    verified := EXISTS (
      SELECT 1 FROM public.sensor_readings s
      WHERE s.id = src_id AND s.user_id = uid AND s.source IN ('live', 'manual', 'csv'));
  ELSIF src_table = 'ai_credit_spends' THEN
    verified := EXISTS (
      SELECT 1 FROM public.ai_credit_spends c
      WHERE c.id = src_id AND c.user_id = uid
        AND c.feature = 'ai_coach' AND c.status = 'spent' AND c.refund_of IS NULL
        AND NOT EXISTS (SELECT 1 FROM public.ai_credit_spends r WHERE r.refund_of = c.id));
  END IF;

  IF NOT verified THEN RAISE EXCEPTION 'reward source not verified'; END IF;

  INSERT INTO public.profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  SELECT nugs_total, level INTO new_total, prev_level FROM public.profiles WHERE user_id = uid;

  IF EXISTS (
    SELECT 1 FROM public.nug_events e
    WHERE e.user_id = uid AND e.kind = _kind AND e.source_id = src_id
  ) THEN
    RETURN jsonb_build_object('awarded', 0, 'new_total', new_total, 'new_level', prev_level,
      'unlocked', '[]'::jsonb, 'duplicate', true);
  END IF;

  SELECT count(*) INTO used_today FROM public.nug_events e
  WHERE e.user_id = uid AND e.kind = _kind AND e.award_day = today;
  IF used_today >= daily_cap THEN
    RETURN jsonb_build_object('awarded', 0, 'new_total', new_total, 'new_level', prev_level,
      'unlocked', '[]'::jsonb, 'daily_limit_reached', true);
  END IF;

  INSERT INTO public.nug_events (user_id, kind, amount, meta, source_table, source_id, award_day)
  VALUES (uid, _kind, fixed_amount,
    jsonb_build_object('source_table', src_table, 'source_id', src_id),
    src_table, src_id, today);

  -- Transaction-local marker read by the profiles guard; cleared right after.
  PERFORM set_config('verdant.reward_write', 'award_nugs', true);

  UPDATE public.profiles SET nugs_total = nugs_total + fixed_amount WHERE user_id = uid
    RETURNING nugs_total INTO new_total;

  SELECT * INTO lvl_row FROM public.compute_level(new_total);
  cap := public.max_level_for_user(uid);
  capped_level := LEAST(lvl_row.level, cap);

  IF capped_level >= 41 THEN final_tier := 'harvest_master';
  ELSIF capped_level >= 31 THEN final_tier := 'fruiting';
  ELSIF capped_level >= 21 THEN final_tier := 'flowering';
  ELSIF capped_level >= 11 THEN final_tier := 'vegetative';
  ELSE final_tier := 'seedling';
  END IF;

  UPDATE public.profiles SET level = capped_level, tier = final_tier WHERE user_id = uid;

  PERFORM set_config('verdant.reward_write', '', true);

  FOR k IN SELECT jsonb_object_keys(unlock_map) LOOP
    IF (k::int) <= capped_level AND (k::int) > prev_level THEN
      FOR ukey IN SELECT jsonb_array_elements_text(unlock_map -> k) LOOP
        BEGIN
          INSERT INTO public.unlocks (user_id, key) VALUES (uid, ukey);
          unlocked := unlocked || ukey;
        EXCEPTION WHEN unique_violation THEN NULL;
        END;
      END LOOP;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'awarded', fixed_amount,
    'new_total', new_total,
    'prev_level', prev_level,
    'new_level', capped_level,
    'uncapped_level', lvl_row.level,
    'level_cap', cap,
    'tier', final_tier,
    'unlocked', to_jsonb(unlocked)
  );
END; $function$;

REVOKE EXECUTE ON FUNCTION public.award_nugs(text, integer, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_nugs(text, integer, jsonb, text) TO authenticated, service_role;

-- The guard now runs as the statement's own role, so it can tell a direct client
-- update (authenticated) from the reward function (owner role plus its marker).
-- A marker set by a client alone never passes: the client is not the owner role.
CREATE OR REPLACE FUNCTION public.profiles_block_gamification_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  reward_write boolean :=
    current_user = 'postgres'
    AND current_setting('verdant.reward_write', true) = 'award_nugs';
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.current_badge IS DISTINCT FROM OLD.current_badge
     OR (NOT reward_write AND (
       NEW.nugs_total IS DISTINCT FROM OLD.nugs_total
       OR NEW.level IS DISTINCT FROM OLD.level
       OR NEW.tier  IS DISTINCT FROM OLD.tier)) THEN
    RAISE EXCEPTION 'gamification fields (nugs_total, level, tier, current_badge) are not directly writable';
  END IF;

  IF NEW.referral_code IS DISTINCT FROM OLD.referral_code THEN
    RAISE EXCEPTION 'referral_code is not directly writable';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.profiles_block_gamification_updates() FROM PUBLIC, anon, authenticated;