-- =============================================================================
-- Tazkeer (تذكير) — Phase 4: RBAC, Account Suspension, Audit Logs & Platform Settings
-- =============================================================================
-- Apply AFTER migrations 1, 2, and 3.
-- Security architecture:
--   - Non-recursive SECURITY DEFINER role/status helper functions.
--   - Users NEVER write to user_roles, admin_audit_logs, or platform_settings.
--   - Suspended accounts are blocked at BOTH RLS and Supabase Auth levels.
--   - Audit logs are strictly immutable (no UPDATE or DELETE allowed).
--   - Last Super Admin protection enforced at database trigger level.
-- =============================================================================

-- 1. Create public.user_roles table
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT user_roles_role_valid CHECK (role IN ('user', 'admin', 'super_admin'))
);

COMMENT ON TABLE public.user_roles IS 'أدوار المستخدمين (user / admin / super_admin) — تدار حصرياً من الخادم';

CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles (role);

-- Backfill existing auth.users into user_roles as standard 'user'
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'user'
FROM auth.users
ON CONFLICT (user_id) DO NOTHING;

-- 2. Extend public.profiles with server-managed suspension & activity columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT NULL,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS suspended_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_account_status_valid'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_account_status_valid
      CHECK (account_status IN ('active', 'suspended'));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles (account_status);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles (created_at DESC);

-- Prevent regular users from tampering with their own suspension status columns
CREATE OR REPLACE FUNCTION public.protect_profile_admin_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) IS DISTINCT FROM 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspended_by IS DISTINCT FROM OLD.suspended_by THEN
      RAISE EXCEPTION 'Modifying account suspension status requires administrative privileges';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_admin_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_admin_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_admin_columns();

-- 3. Non-recursive SECURITY DEFINER role & suspension helpers
CREATE OR REPLACE FUNCTION public.get_user_role(p_user_id UUID DEFAULT auth.uid())
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.user_roles WHERE user_id = p_user_id LIMIT 1),
    'user'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = p_user_id
      AND ur.role IN ('admin', 'super_admin')
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = p_user_id
      AND ur.role = 'super_admin'
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_user_suspended(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND account_status = 'suspended'
  );
$$;

GRANT EXECUTE ON FUNCTION public.get_user_role(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_user_suspended(UUID) TO authenticated;

-- 4. Protect the last remaining Super Admin at database level
CREATE OR REPLACE FUNCTION public.protect_last_super_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_remaining INTEGER;
BEGIN
  IF TG_OP = 'DELETE' AND OLD.role = 'super_admin' THEN
    SELECT COUNT(*) INTO v_remaining
    FROM public.user_roles
    WHERE role = 'super_admin' AND user_id <> OLD.user_id;

    IF v_remaining < 1 THEN
      RAISE EXCEPTION 'Cannot remove the last super_admin account';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.role = 'super_admin' AND NEW.role <> 'super_admin' THEN
    SELECT COUNT(*) INTO v_remaining
    FROM public.user_roles
    WHERE role = 'super_admin' AND user_id <> OLD.user_id;

    IF v_remaining < 1 THEN
      RAISE EXCEPTION 'Cannot demote the last super_admin account';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at = NOW();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_last_super_admin ON public.user_roles;
CREATE TRIGGER trg_protect_last_super_admin
  BEFORE UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_last_super_admin();

-- 5. Automatically assign 'user' role to newly registered users (preserving Phase 1 profile trigger)
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_role ON auth.users;
CREATE TRIGGER on_auth_user_created_role
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user_role();

-- 6. Create immutable public.admin_audit_logs table
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NULL,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admin_audit_logs_action_not_empty CHECK (char_length(trim(action)) >= 2),
  CONSTRAINT admin_audit_logs_target_type_not_empty CHECK (char_length(trim(target_type)) >= 2)
);

COMMENT ON TABLE public.admin_audit_logs IS 'سجل التدقيق الإداري غير القابل للتعديل أو الحذف';

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor ON public.admin_audit_logs (actor_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action ON public.admin_audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_type ON public.admin_audit_logs (target_type);

-- Enforce immutability of audit logs even against accidental modifications
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are immutable and cannot be modified or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.admin_audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 7. Create public.platform_settings singleton table
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  platform_name TEXT NOT NULL DEFAULT 'تذكير',
  platform_description TEXT NOT NULL DEFAULT 'جدولك.. في موعده — منصة ذكية لجدولة المحاضرات والتذكير بها',
  support_email TEXT NOT NULL DEFAULT 'support@tazkeer.app',
  default_timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message TEXT NOT NULL DEFAULT 'نعمل حالياً على تحديث وتحسين منصة تذكير. سنعود قريباً!',
  allow_new_registrations BOOLEAN NOT NULL DEFAULT TRUE,
  default_notification_settings JSONB NOT NULL DEFAULT '{
    "reminder_60_minutes": true,
    "reminder_30_minutes": true,
    "reminder_10_minutes": true,
    "reminder_at_start": true,
    "reminder_after_start": false
  }'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT platform_settings_singleton CHECK (id = 1)
);

COMMENT ON TABLE public.platform_settings IS 'إعدادات المنصة العامة — تعديلها محصور بالمدير العام (super_admin)';

INSERT INTO public.platform_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Safe public read-only runtime status RPC (exposes ONLY non-sensitive public fields)
CREATE OR REPLACE FUNCTION public.get_public_platform_status()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'platform_name', platform_name,
    'platform_description', platform_description,
    'support_email', support_email,
    'default_timezone', default_timezone,
    'maintenance_mode', maintenance_mode,
    'maintenance_message', maintenance_message,
    'allow_new_registrations', allow_new_registrations
  )
  FROM public.platform_settings
  WHERE id = 1
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_platform_status() TO anon, authenticated;

-- 8. Enable Row Level Security on ALL Phase 4 tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- RLS: user_roles (SELECT only for own row or active admins; NO direct client writes)
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all user roles" ON public.user_roles;

CREATE POLICY "Users can view their own role"
  ON public.user_roles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all user roles"
  ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

-- RLS: admin_audit_logs (Super Admin sees all; Admins see operational logs; NO client writes)
DROP POLICY IF EXISTS "Super admins can view all audit logs" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Admins can view permitted audit logs" ON public.admin_audit_logs;

CREATE POLICY "Super admins can view all audit logs"
  ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

CREATE POLICY "Admins can view permitted audit logs"
  ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND action NOT IN ('bootstrap.super_admin', 'settings.updated', 'admin.promoted', 'admin.demoted')
  );

-- RLS: platform_settings (Admins/Super Admins can read; writes strictly server-side)
DROP POLICY IF EXISTS "Admins can view platform settings" ON public.platform_settings;

CREATE POLICY "Admins can view platform settings"
  ON public.platform_settings
  FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

-- 9. Strengthen existing user tables to block suspended accounts from creating/modifying data
DROP POLICY IF EXISTS "Users can create their own subjects" ON public.subjects;
CREATE POLICY "Users can create their own subjects"
  ON public.subjects
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND NOT public.is_user_suspended(auth.uid())
  );

DROP POLICY IF EXISTS "Users can create their own lectures" ON public.lectures;
CREATE POLICY "Users can create their own lectures"
  ON public.lectures
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND NOT public.is_user_suspended(auth.uid())
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.subjects s
        WHERE s.id = subject_id
          AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Users can update their own lectures" ON public.lectures;
CREATE POLICY "Users can update their own lectures"
  ON public.lectures
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()))
  WITH CHECK (
    auth.uid() = user_id
    AND NOT public.is_user_suspended(auth.uid())
    AND (
      subject_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.subjects s
        WHERE s.id = subject_id
          AND s.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Users can insert their own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can insert their own push subscriptions"
  ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND NOT public.is_user_suspended(auth.uid())
  );

-- 10. Secure One-Time Initial Super Admin Bootstrap Procedure
-- Executable ONLY from Supabase SQL Editor (postgres) or service_role — NEVER from frontend!
CREATE OR REPLACE FUNCTION public.bootstrap_first_super_admin(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_super_admins INTEGER;
  v_user_exists BOOLEAN;
BEGIN
  SELECT COUNT(*) INTO v_existing_super_admins
  FROM public.user_roles
  WHERE role = 'super_admin';

  IF v_existing_super_admins > 0 THEN
    RAISE EXCEPTION 'Initial super_admin already exists. Use the Admin Dashboard as a super_admin to manage roles.';
  END IF;

  SELECT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) INTO v_user_exists;
  IF NOT v_user_exists THEN
    RAISE EXCEPTION 'Target user_id % does not exist in auth.users', p_user_id;
  END IF;

  INSERT INTO public.user_roles (user_id, role, created_by)
  VALUES (p_user_id, 'super_admin', p_user_id)
  ON CONFLICT (user_id) DO UPDATE
  SET role = 'super_admin',
      updated_at = NOW();

  INSERT INTO public.admin_audit_logs (actor_user_id, action, target_type, target_id, details)
  VALUES (
    p_user_id,
    'bootstrap.super_admin',
    'user',
    p_user_id::TEXT,
    jsonb_build_object('note', 'Initial super_admin assigned via secure server-side bootstrap')
  );

  RETURN 'Super Admin assigned successfully for user_id ' || p_user_id::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_first_super_admin(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_super_admin(UUID) TO service_role;
