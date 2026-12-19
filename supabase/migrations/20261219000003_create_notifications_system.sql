-- =============================================================================
-- Tazkeer (تذكير) — Phase 3: Smart Reminders, Push Subscriptions & Job Engine
-- =============================================================================
-- Apply AFTER:
--   1) 20261219000001_create_profiles.sql
--   2) 20261219000002_create_subjects_and_lectures.sql
-- Security: RLS is ALWAYS enabled on every user-accessible table.
-- =============================================================================

-- 1. Support per-lecture reminder overrides on public.lectures
ALTER TABLE public.lectures
  ADD COLUMN IF NOT EXISTS reminder_overrides JSONB NULL;

COMMENT ON COLUMN public.lectures.reminder_overrides IS
  'تخصيص تذكيرات المحاضرة بصيغة JSON: {use_defaults: boolean, enabled: boolean, offsets_minutes: number[]}';

-- 2. Create public.user_notification_settings
CREATE TABLE IF NOT EXISTS public.user_notification_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_60_minutes BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_30_minutes BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_10_minutes BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_at_start BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_after_start BOOLEAN NOT NULL DEFAULT FALSE,
  custom_reminder_minutes INTEGER[] NOT NULL DEFAULT '{}',
  timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.user_notification_settings IS 'إعدادات التذكيرات الذكية لكل مستخدم في تذكير';

-- 3. Create public.push_subscriptions (multi-device Web Push support)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device_name TEXT NULL,
  user_agent TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ NULL,
  CONSTRAINT push_subscriptions_user_endpoint_unique UNIQUE (user_id, endpoint),
  CONSTRAINT push_subscriptions_endpoint_https CHECK (endpoint ~* '^https://')
);

COMMENT ON TABLE public.push_subscriptions IS 'اشتراكات Web Push للأجهزة النشطة لكل مستخدم';

-- 4. Create public.notification_jobs (server-managed scheduling queue)
CREATE TABLE IF NOT EXISTS public.notification_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lecture_id UUID NOT NULL REFERENCES public.lectures(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  claimed_at TIMESTAMPTZ NULL,
  sent_at TIMESTAMPTZ NULL,
  error_message TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT notification_jobs_status_valid CHECK (
    status IN ('pending', 'processing', 'sent', 'failed', 'cancelled', 'skipped')
  ),
  CONSTRAINT notification_jobs_lecture_reminder_unique UNIQUE (lecture_id, reminder_type)
);

COMMENT ON TABLE public.notification_jobs IS 'طابور مهام التذكير المجدولة (يُدار بالكامل من الخادم والـ Edge Functions)';

-- 5. Create public.user_notifications (in-app Notification Center history)
CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lecture_id UUID NULL REFERENCES public.lectures(id) ON DELETE SET NULL,
  job_id UUID NULL REFERENCES public.notification_jobs(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  reminder_type TEXT NOT NULL DEFAULT 'general',
  action_url TEXT NULL,
  meeting_url TEXT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.user_notifications IS 'سجل الإشعارات داخل مركز الإشعارات في التطبيق';

-- 6. Required Indexes
CREATE INDEX IF NOT EXISTS idx_user_notification_settings_user_id
  ON public.user_notification_settings (user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_active
  ON public.push_subscriptions (user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_scheduled_at
  ON public.notification_jobs (scheduled_at);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_status
  ON public.notification_jobs (status);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_user_id
  ON public.notification_jobs (user_id);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_lecture_id
  ON public.notification_jobs (lecture_id);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_due_pending
  ON public.notification_jobs (scheduled_at)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON public.user_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_unread
  ON public.user_notifications (user_id, is_read)
  WHERE is_read = FALSE;

-- 7. Maintain updated_at on user_notification_settings
CREATE OR REPLACE FUNCTION public.handle_notification_settings_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_notification_settings_updated ON public.user_notification_settings;
CREATE TRIGGER on_notification_settings_updated
  BEFORE UPDATE ON public.user_notification_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_notification_settings_updated_at();

-- 8. Enable Row Level Security on ALL Phase 3 tables
ALTER TABLE public.user_notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- 9. RLS Policies: user_notification_settings
DROP POLICY IF EXISTS "Users can view their own notification settings" ON public.user_notification_settings;
DROP POLICY IF EXISTS "Users can insert their own notification settings" ON public.user_notification_settings;
DROP POLICY IF EXISTS "Users can update their own notification settings" ON public.user_notification_settings;

CREATE POLICY "Users can view their own notification settings"
  ON public.user_notification_settings
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own notification settings"
  ON public.user_notification_settings
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own notification settings"
  ON public.user_notification_settings
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 10. RLS Policies: push_subscriptions
DROP POLICY IF EXISTS "Users can view their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can insert their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can update their own push subscriptions" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can delete their own push subscriptions" ON public.push_subscriptions;

CREATE POLICY "Users can view their own push subscriptions"
  ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own push subscriptions"
  ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own push subscriptions"
  ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own push subscriptions"
  ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 11. RLS Policies: notification_jobs (READ-ONLY for users; writes restricted to server/service_role/triggers)
DROP POLICY IF EXISTS "Users can view their own notification jobs" ON public.notification_jobs;

CREATE POLICY "Users can view their own notification jobs"
  ON public.notification_jobs
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- 12. RLS Policies: user_notifications (Read, mark-as-read, delete history; inserts server-side)
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.user_notifications;

CREATE POLICY "Users can view their own notifications"
  ON public.user_notifications
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON public.user_notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own notifications"
  ON public.user_notifications
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 13. Trusted Server-Side Job Sync Function (handles create, reschedule, cancel & overrides)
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
  v_offsets INTEGER[] := ARRAY[]::INTEGER[];
  v_offset INTEGER;
  v_type TEXT;
  v_scheduled_at TIMESTAMPTZ;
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

  -- If lecture is not upcoming, cancel snooze jobs as well and stop
  IF v_lecture.status <> 'upcoming' THEN
    UPDATE public.notification_jobs
    SET status = 'cancelled'
    WHERE lecture_id = p_lecture_id
      AND status = 'pending';
    RETURN;
  END IF;

  -- Ensure user has notification settings (defaults if not yet created)
  INSERT INTO public.user_notification_settings (user_id)
  VALUES (v_lecture.user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_settings
  FROM public.user_notification_settings
  WHERE user_id = v_lecture.user_id;

  IF NOT v_settings.notifications_enabled THEN
    RETURN;
  END IF;

  -- Resolve per-lecture overrides vs global user settings
  IF v_lecture.reminder_overrides IS NOT NULL THEN
    v_use_defaults := COALESCE((v_lecture.reminder_overrides ->> 'use_defaults')::BOOLEAN, TRUE);
    v_override_enabled := COALESCE((v_lecture.reminder_overrides ->> 'enabled')::BOOLEAN, TRUE);
  END IF;

  IF NOT v_use_defaults THEN
    IF NOT v_override_enabled THEN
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

    -- Include custom user intervals (stored as positive minutes before lecture -> negative offset)
    IF v_settings.custom_reminder_minutes IS NOT NULL THEN
      FOREACH v_offset IN ARRAY v_settings.custom_reminder_minutes LOOP
        IF v_offset >= 1 AND v_offset <= 1440 THEN
          v_offsets := array_append(v_offsets, -v_offset);
        END IF;
      END LOOP;
    END IF;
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

    -- Schedule only reminders that are still upcoming (with 2-minute grace window)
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

-- Trigger on lectures INSERT / UPDATE
CREATE OR REPLACE FUNCTION public.trg_sync_lecture_jobs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.sync_lecture_notification_jobs(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_lecture_changed_sync_jobs ON public.lectures;
CREATE TRIGGER on_lecture_changed_sync_jobs
  AFTER INSERT OR UPDATE OF start_at, end_at, status, reminder_overrides
  ON public.lectures
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_lecture_jobs();

-- Trigger on user_notification_settings INSERT / UPDATE to re-sync future lectures
CREATE OR REPLACE FUNCTION public.trg_resync_user_upcoming_jobs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lec_id UUID;
BEGIN
  FOR v_lec_id IN
    SELECT id
    FROM public.lectures
    WHERE user_id = NEW.user_id
      AND status = 'upcoming'
      AND start_at > (NOW() - INTERVAL '30 minutes')
  LOOP
    PERFORM public.sync_lecture_notification_jobs(v_lec_id);
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_notification_settings_changed_sync_jobs ON public.user_notification_settings;
CREATE TRIGGER on_notification_settings_changed_sync_jobs
  AFTER INSERT OR UPDATE OF
    notifications_enabled,
    reminder_60_minutes,
    reminder_30_minutes,
    reminder_10_minutes,
    reminder_at_start,
    reminder_after_start,
    custom_reminder_minutes
  ON public.user_notification_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_resync_user_upcoming_jobs();

-- 14. Atomic Concurrency-Safe Job Claiming Function (Server-Side / service_role ONLY)
CREATE OR REPLACE FUNCTION public.claim_due_notification_jobs(p_batch_size INT DEFAULT 50)
RETURNS SETOF public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Recover stale jobs stuck in processing > 5 minutes
  UPDATE public.notification_jobs
  SET status = 'pending',
      claimed_at = NULL
  WHERE status = 'processing'
    AND claimed_at < (NOW() - INTERVAL '5 minutes')
    AND attempts < max_attempts;

  RETURN QUERY
  WITH due AS (
    SELECT id
    FROM public.notification_jobs
    WHERE status = 'pending'
      AND scheduled_at <= NOW()
      AND attempts < max_attempts
    ORDER BY scheduled_at ASC
    LIMIT GREATEST(1, LEAST(p_batch_size, 200))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.notification_jobs j
  SET
    status = 'processing',
    claimed_at = NOW(),
    attempts = j.attempts + 1
  FROM due
  WHERE j.id = due.id
  RETURNING j.*;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_due_notification_jobs(INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_notification_jobs(INT) TO service_role;

-- 15. Authenticated Safe Snooze RPC (creates a new snooze job without duplicating original)
CREATE OR REPLACE FUNCTION public.snooze_lecture_reminder(
  p_lecture_id UUID,
  p_snooze_minutes INT DEFAULT 10
)
RETURNS public.notification_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lecture public.lectures%ROWTYPE;
  v_minutes INT := GREATEST(1, LEAST(COALESCE(p_snooze_minutes, 10), 60));
  v_job public.notification_jobs%ROWTYPE;
  v_reminder_type TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_lecture
  FROM public.lectures
  WHERE id = p_lecture_id
    AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lecture not found or access denied';
  END IF;

  IF v_lecture.status <> 'upcoming' THEN
    RAISE EXCEPTION 'Cannot snooze reminder for a non-upcoming lecture';
  END IF;

  v_reminder_type := 'snooze_' || floor(extract(epoch FROM clock_timestamp()))::BIGINT::TEXT;

  INSERT INTO public.notification_jobs (
    user_id,
    lecture_id,
    reminder_type,
    scheduled_at,
    status
  )
  VALUES (
    v_uid,
    p_lecture_id,
    v_reminder_type,
    NOW() + make_interval(mins => v_minutes),
    'pending'
  )
  RETURNING * INTO v_job;

  RETURN v_job;
END;
$$;

REVOKE ALL ON FUNCTION public.snooze_lecture_reminder(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.snooze_lecture_reminder(UUID, INT) TO authenticated;
