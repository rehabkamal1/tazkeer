-- =============================================================================
-- Tazkeer (تذكير) — Full-Screen Alarm Experience (Incoming Call Style)
-- =============================================================================
-- Apply AFTER migrations 1 through 6.
-- Preserves all existing tables, RLS policies, recurring lectures, and Phase 3 push jobs.
-- =============================================================================

-- 1. Extend public.user_notification_settings with Alarm preferences
ALTER TABLE public.user_notification_settings
  ADD COLUMN IF NOT EXISTS alarm_mode_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS alarm_sound TEXT NOT NULL DEFAULT 'classic_bell',
  ADD COLUMN IF NOT EXISTS alarm_volume NUMERIC(3,2) NOT NULL DEFAULT 0.85,
  ADD COLUMN IF NOT EXISTS alarm_snooze_minutes INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS alarm_max_repeats INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS alarm_vibration_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS alarm_lead_minutes INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS alarm_recurring_enabled BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_alarm_sound_valid'
  ) THEN
    ALTER TABLE public.user_notification_settings
      ADD CONSTRAINT chk_alarm_sound_valid
      CHECK (alarm_sound IN ('classic_bell', 'royal_chime', 'urgent_pulse', 'soft_radar', 'digital_beep'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_alarm_volume_range'
  ) THEN
    ALTER TABLE public.user_notification_settings
      ADD CONSTRAINT chk_alarm_volume_range
      CHECK (alarm_volume >= 0.0 AND alarm_volume <= 1.0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_alarm_snooze_minutes'
  ) THEN
    ALTER TABLE public.user_notification_settings
      ADD CONSTRAINT chk_alarm_snooze_minutes
      CHECK (alarm_snooze_minutes IN (5, 10, 15));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_alarm_max_repeats'
  ) THEN
    ALTER TABLE public.user_notification_settings
      ADD CONSTRAINT chk_alarm_max_repeats
      CHECK (alarm_max_repeats BETWEEN 1 AND 10);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_alarm_lead_minutes'
  ) THEN
    ALTER TABLE public.user_notification_settings
      ADD CONSTRAINT chk_alarm_lead_minutes
      CHECK (alarm_lead_minutes IN (0, 5, 10, 15, 30, 60));
  END IF;
END;
$$;

-- 2. Create public.alarm_events to persist Alarm Lifecycle per lecture occurrence
CREATE TABLE IF NOT EXISTS public.alarm_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lecture_id UUID NOT NULL REFERENCES public.lectures(id) ON DELETE CASCADE,
  job_id UUID NULL REFERENCES public.notification_jobs(id) ON DELETE SET NULL,
  state TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (state IN ('scheduled', 'ringing', 'snoozed', 'dismissed', 'opened', 'completed', 'cancelled')),
  trigger_at TIMESTAMPTZ NOT NULL,
  snooze_until TIMESTAMPTZ NULL,
  snooze_count INTEGER NOT NULL DEFAULT 0 CHECK (snooze_count >= 0),
  acknowledged_at TIMESTAMPTZ NULL,
  opened_at TIMESTAMPTZ NULL,
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_alarm_events_lecture UNIQUE (lecture_id)
);

COMMENT ON TABLE public.alarm_events IS
  'دورة حياة منبّه كل محاضرة لمنع التكرار وتتبع حالات الرنين والغفوة والإيقاف والدخول';

CREATE INDEX IF NOT EXISTS idx_alarm_events_user_state_trigger
  ON public.alarm_events (user_id, state, trigger_at);

CREATE INDEX IF NOT EXISTS idx_alarm_events_lecture
  ON public.alarm_events (lecture_id);

-- Updated_at trigger for alarm_events
CREATE OR REPLACE FUNCTION public.handle_alarm_events_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_alarm_events_updated ON public.alarm_events;
CREATE TRIGGER on_alarm_events_updated
  BEFORE UPDATE ON public.alarm_events
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_alarm_events_updated_at();

-- 3. Enable RLS on public.alarm_events
ALTER TABLE public.alarm_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own alarm events" ON public.alarm_events;
CREATE POLICY "Users can view their own alarm events"
  ON public.alarm_events
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own alarm events" ON public.alarm_events;
CREATE POLICY "Users can insert their own alarm events"
  ON public.alarm_events
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND NOT public.is_user_suspended(auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.lectures l
      WHERE l.id = lecture_id AND l.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update their own alarm events" ON public.alarm_events;
CREATE POLICY "Users can update their own alarm events"
  ON public.alarm_events
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()))
  WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));

-- 4. Update sync_lecture_notification_jobs to also synchronize public.alarm_events
CREATE OR REPLACE FUNCTION public.sync_lecture_notification_jobs(p_lecture_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lecture public.lectures%ROWTYPE;
  v_settings public.user_notification_settings%ROWTYPE;
  v_use_defaults BOOLEAN := TRUE;
  v_override_enabled BOOLEAN := TRUE;
  v_alarm_enabled BOOLEAN := TRUE;
  v_alarm_sound_enabled BOOLEAN := TRUE;
  v_offsets INTEGER[] := ARRAY[]::INTEGER[];
  v_offset INTEGER;
  v_type TEXT;
  v_scheduled_at TIMESTAMPTZ;
  v_alarm_trigger_at TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_lecture FROM public.lectures WHERE id = p_lecture_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Cancel pending non-snooze jobs first before recalculating
  UPDATE public.notification_jobs
  SET status = 'cancelled'
  WHERE lecture_id = p_lecture_id
    AND status = 'pending'
    AND reminder_type NOT LIKE 'snooze_%';

  -- If lecture is not upcoming, cancel snooze jobs and alarm event as well
  IF v_lecture.status <> 'upcoming' THEN
    UPDATE public.notification_jobs
    SET status = 'cancelled'
    WHERE lecture_id = p_lecture_id
      AND status = 'pending';

    UPDATE public.alarm_events
    SET state = CASE WHEN v_lecture.status = 'completed' THEN 'completed' ELSE 'cancelled' END,
        updated_at = NOW()
    WHERE lecture_id = p_lecture_id
      AND state IN ('scheduled', 'ringing', 'snoozed');

    RETURN;
  END IF;

  -- Ensure user has notification settings
  INSERT INTO public.user_notification_settings (user_id)
  VALUES (v_lecture.user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_settings
  FROM public.user_notification_settings
  WHERE user_id = v_lecture.user_id;

  IF NOT v_settings.notifications_enabled THEN
    UPDATE public.alarm_events
    SET state = 'cancelled', updated_at = NOW()
    WHERE lecture_id = p_lecture_id AND state IN ('scheduled', 'snoozed');
    RETURN;
  END IF;

  -- Resolve per-lecture overrides vs global user settings
  IF v_lecture.reminder_overrides IS NOT NULL THEN
    v_use_defaults := COALESCE((v_lecture.reminder_overrides ->> 'use_defaults')::BOOLEAN, TRUE);
    v_override_enabled := COALESCE((v_lecture.reminder_overrides ->> 'enabled')::BOOLEAN, TRUE);
    v_alarm_enabled := COALESCE((v_lecture.reminder_overrides ->> 'alarm_enabled')::BOOLEAN, TRUE);
    v_alarm_sound_enabled := COALESCE((v_lecture.reminder_overrides ->> 'alarm_sound_enabled')::BOOLEAN, TRUE);
  END IF;

  -- Respect recurring alarm toggle if lecture belongs to a recurring series
  IF v_lecture.recurrence_group_id IS NOT NULL AND NOT v_settings.alarm_recurring_enabled THEN
    v_alarm_enabled := FALSE;
  END IF;

  IF NOT v_settings.alarm_mode_enabled THEN
    v_alarm_enabled := FALSE;
  END IF;

  IF NOT v_use_defaults THEN
    IF NOT v_override_enabled THEN
      UPDATE public.alarm_events
      SET state = 'cancelled', updated_at = NOW()
      WHERE lecture_id = p_lecture_id AND state IN ('scheduled', 'snoozed');
      RETURN;
    END IF;

    SELECT COALESCE(ARRAY_AGG(DISTINCT val::INTEGER), ARRAY[]::INTEGER[])
    INTO v_offsets
    FROM jsonb_array_elements_text(
      COALESCE(v_lecture.reminder_overrides -> 'offsets_minutes', '[]'::JSONB)
    ) AS val
    WHERE val ~ '^-?[0-9]+$';
  ELSE
    IF v_settings.reminder_60_minutes THEN v_offsets := array_append(v_offsets, -60); END IF;
    IF v_settings.reminder_30_minutes THEN v_offsets := array_append(v_offsets, -30); END IF;
    IF v_settings.reminder_10_minutes THEN v_offsets := array_append(v_offsets, -10); END IF;
    IF v_settings.reminder_at_start THEN v_offsets := array_append(v_offsets, 0); END IF;
    IF v_settings.reminder_after_start THEN v_offsets := array_append(v_offsets, 10); END IF;

    IF v_settings.custom_reminder_minutes IS NOT NULL THEN
      FOREACH v_offset IN ARRAY v_settings.custom_reminder_minutes LOOP
        IF v_offset >= 1 AND v_offset <= 1440 THEN
          v_offsets := array_append(v_offsets, -v_offset);
        END IF;
      END LOOP;
    END IF;
  END IF;

  -- Ensure alarm lead offset also triggers a server push when alarm mode is active
  IF v_alarm_enabled THEN
    v_offsets := array_append(v_offsets, -COALESCE(v_settings.alarm_lead_minutes, 10));
    v_alarm_trigger_at := v_lecture.start_at - make_interval(mins => COALESCE(v_settings.alarm_lead_minutes, 10));

    IF v_alarm_trigger_at >= (NOW() - INTERVAL '5 minutes') THEN
      INSERT INTO public.alarm_events (
        user_id,
        lecture_id,
        state,
        trigger_at,
        sound_enabled
      )
      VALUES (
        v_lecture.user_id,
        v_lecture.id,
        'scheduled',
        v_alarm_trigger_at,
        v_alarm_sound_enabled
      )
      ON CONFLICT (lecture_id) DO UPDATE
      SET
        trigger_at = EXCLUDED.trigger_at,
        sound_enabled = EXCLUDED.sound_enabled,
        state = CASE
          WHEN public.alarm_events.state IN ('cancelled', 'scheduled') THEN 'scheduled'
          WHEN public.alarm_events.trigger_at <> EXCLUDED.trigger_at THEN 'scheduled'
          ELSE public.alarm_events.state
        END,
        snooze_until = CASE
          WHEN public.alarm_events.trigger_at <> EXCLUDED.trigger_at THEN NULL
          ELSE public.alarm_events.snooze_until
        END,
        updated_at = NOW();
    END IF;
  ELSE
    UPDATE public.alarm_events
    SET state = 'cancelled', updated_at = NOW()
    WHERE lecture_id = p_lecture_id AND state IN ('scheduled', 'snoozed');
  END IF;

  -- Deduplicate and schedule each valid future reminder idempotently
  FOREACH v_offset IN ARRAY (
    SELECT COALESCE(ARRAY_AGG(DISTINCT x ORDER BY x), ARRAY[]::INTEGER[])
    FROM unnest(v_offsets) AS x
  ) LOOP
    v_type := CASE
      WHEN v_offset = -60 THEN 'before_60'
      WHEN v_offset = -30 THEN 'before_30'
      WHEN v_offset = -10 THEN 'before_10'
      WHEN v_offset = 0 THEN 'at_start'
      WHEN v_offset = 10 THEN 'after_10'
      WHEN v_offset < 0 THEN 'custom_before_' || abs(v_offset)::TEXT
      ELSE 'custom_after_' || v_offset::TEXT
    END;

    v_scheduled_at := v_lecture.start_at + make_interval(mins => v_offset);

    IF v_scheduled_at >= (NOW() - INTERVAL '2 minutes') THEN
      INSERT INTO public.notification_jobs (
        user_id,
        lecture_id,
        reminder_type,
        scheduled_at,
        status,
        attempts,
        error_message
      )
      VALUES (
        v_lecture.user_id,
        v_lecture.id,
        v_type,
        v_scheduled_at,
        'pending',
        0,
        NULL
      )
      ON CONFLICT (lecture_id, reminder_type) DO UPDATE
      SET
        scheduled_at = EXCLUDED.scheduled_at,
        status = 'pending',
        attempts = 0,
        error_message = NULL,
        claimed_at = NULL
      WHERE public.notification_jobs.status IN ('pending', 'cancelled', 'failed');
    END IF;
  END LOOP;
END;
$$;

-- Re-sync alarm events when alarm settings change
DROP TRIGGER IF EXISTS on_notification_settings_changed_sync_jobs ON public.user_notification_settings;
CREATE TRIGGER on_notification_settings_changed_sync_jobs
  AFTER INSERT OR UPDATE OF
    notifications_enabled,
    reminder_60_minutes,
    reminder_30_minutes,
    reminder_10_minutes,
    reminder_at_start,
    reminder_after_start,
    custom_reminder_minutes,
    alarm_mode_enabled,
    alarm_lead_minutes,
    alarm_recurring_enabled
  ON public.user_notification_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_resync_user_upcoming_jobs();

-- 5. Update snooze_lecture_reminder so ONLY ONE pending snooze job exists per lecture
CREATE OR REPLACE FUNCTION public.snooze_lecture_reminder(
  p_lecture_id UUID,
  p_snooze_minutes INT DEFAULT 5
)
RETURNS public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lecture public.lectures%ROWTYPE;
  v_minutes INT := GREATEST(1, LEAST(COALESCE(p_snooze_minutes, 5), 60));
  v_target TIMESTAMPTZ := NOW() + make_interval(mins => v_minutes);
  v_type TEXT := 'snooze_' || floor(extract(epoch FROM v_target) / 60)::BIGINT::TEXT;
  v_job public.notification_jobs%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF public.is_user_suspended(v_uid) THEN
    RAISE EXCEPTION 'Account suspended';
  END IF;

  SELECT * INTO v_lecture
  FROM public.lectures
  WHERE id = p_lecture_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lecture not found or access denied';
  END IF;

  IF v_lecture.status <> 'upcoming' THEN
    RAISE EXCEPTION 'Cannot snooze a completed or cancelled lecture';
  END IF;

  -- Prevent duplicate snooze reminders: cancel any prior pending snooze jobs for this lecture
  UPDATE public.notification_jobs
  SET status = 'cancelled', error_message = 'Replaced by newer snooze'
  WHERE lecture_id = p_lecture_id
    AND user_id = v_uid
    AND status = 'pending'
    AND reminder_type LIKE 'snooze_%';

  INSERT INTO public.notification_jobs (
    user_id,
    lecture_id,
    reminder_type,
    scheduled_at,
    status,
    attempts
  )
  VALUES (
    v_uid,
    p_lecture_id,
    v_type,
    v_target,
    'pending',
    0
  )
  ON CONFLICT (lecture_id, reminder_type) DO UPDATE
  SET scheduled_at = EXCLUDED.scheduled_at,
      status = 'pending',
      attempts = 0,
      error_message = NULL
  RETURNING * INTO v_job;

  -- Persist snoozed alarm lifecycle state
  INSERT INTO public.alarm_events (
    user_id,
    lecture_id,
    job_id,
    state,
    trigger_at,
    snooze_until,
    snooze_count
  )
  VALUES (
    v_uid,
    p_lecture_id,
    v_job.id,
    'snoozed',
    v_target,
    v_target,
    1
  )
  ON CONFLICT (lecture_id) DO UPDATE
  SET job_id = v_job.id,
      state = 'snoozed',
      snooze_until = v_target,
      snooze_count = public.alarm_events.snooze_count + 1,
      updated_at = NOW();

  RETURN v_job;
END;
$$;

-- 6. Authenticated RPC to record Alarm Lifecycle Transitions (ringing / dismissed / opened)
CREATE OR REPLACE FUNCTION public.acknowledge_lecture_alarm(
  p_lecture_id UUID,
  p_action TEXT
)
RETURNS public.alarm_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lecture public.lectures%ROWTYPE;
  v_event public.alarm_events%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_action NOT IN ('ringing', 'dismissed', 'opened') THEN
    RAISE EXCEPTION 'Invalid alarm action: %', p_action;
  END IF;

  SELECT * INTO v_lecture
  FROM public.lectures
  WHERE id = p_lecture_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lecture not found or access denied';
  END IF;

  -- Cancel pending snooze jobs when user explicitly dismisses or joins
  IF p_action IN ('dismissed', 'opened') THEN
    UPDATE public.notification_jobs
    SET status = 'cancelled', error_message = 'Alarm acknowledged by user'
    WHERE lecture_id = p_lecture_id
      AND user_id = v_uid
      AND status = 'pending'
      AND reminder_type LIKE 'snooze_%';
  END IF;

  INSERT INTO public.alarm_events (
    user_id,
    lecture_id,
    state,
    trigger_at,
    acknowledged_at,
    opened_at
  )
  VALUES (
    v_uid,
    p_lecture_id,
    p_action,
    NOW(),
    CASE WHEN p_action IN ('dismissed', 'opened') THEN NOW() ELSE NULL END,
    CASE WHEN p_action = 'opened' THEN NOW() ELSE NULL END
  )
  ON CONFLICT (lecture_id) DO UPDATE
  SET state = p_action,
      snooze_until = CASE WHEN p_action IN ('dismissed', 'opened') THEN NULL ELSE public.alarm_events.snooze_until END,
      acknowledged_at = CASE WHEN p_action IN ('dismissed', 'opened') THEN NOW() ELSE public.alarm_events.acknowledged_at END,
      opened_at = CASE WHEN p_action = 'opened' THEN NOW() ELSE public.alarm_events.opened_at END,
      updated_at = NOW()
  RETURNING * INTO v_event;

  RETURN v_event;
END;
$$;

REVOKE ALL ON FUNCTION public.acknowledge_lecture_alarm(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.acknowledge_lecture_alarm(UUID, TEXT) TO authenticated;
