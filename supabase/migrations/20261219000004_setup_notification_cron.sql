-- =============================================================================
-- Tazkeer (تذكير) — Phase 3: pg_cron + pg_net Background Scheduling Setup
-- =============================================================================
-- Prerequisites in Supabase Dashboard:
--   1. Enable extensions: pg_cron, pg_net (Database -> Extensions).
--   2. Deploy Edge Function `dispatch-reminders`.
--   3. Store secrets in Supabase Vault (run once in SQL Editor with your values):
--        SELECT vault.create_secret('https://vkbacdvmucrrnvedswwj.supabase.co', 'tazkeer_project_url');
--        SELECT vault.create_secret('REPLACE_WITH_STRONG_RANDOM_CRON_SECRET', 'tazkeer_cron_secret');
--      And set the EXACT same CRON_SECRET in Supabase Edge Function Secrets:
--        supabase secrets set CRON_SECRET=REPLACE_WITH_STRONG_RANDOM_CRON_SECRET
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Helper function invoked by pg_cron every minute
CREATE OR REPLACE FUNCTION public.invoke_dispatch_reminders()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_project_url TEXT;
  v_cron_secret TEXT;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'tazkeer_project_url'
  LIMIT 1;

  SELECT decrypted_secret INTO v_cron_secret
  FROM vault.decrypted_secrets
  WHERE name = 'tazkeer_cron_secret'
  LIMIT 1;

  IF v_project_url IS NULL OR v_cron_secret IS NULL THEN
    RAISE NOTICE 'Tazkeer cron skipped: Vault secrets tazkeer_project_url or tazkeer_cron_secret not set.';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/dispatch-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_cron_secret
    ),
    body := jsonb_build_object('trigger', 'pg_cron', 'triggered_at', NOW())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.invoke_dispatch_reminders() FROM PUBLIC, anon, authenticated;

-- Idempotently register the every-minute cron schedule
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'tazkeer-dispatch-reminders') THEN
    PERFORM cron.unschedule('tazkeer-dispatch-reminders');
  END IF;
END;
$$;

SELECT cron.schedule(
  'tazkeer-dispatch-reminders',
  '* * * * *',
  $$SELECT public.invoke_dispatch_reminders();$$
);
