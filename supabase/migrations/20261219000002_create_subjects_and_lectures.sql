-- =============================================================================
-- Tazkeer (تذكير) — Phase 2: Subjects & Lectures Tables, Indexes & Strict RLS
-- =============================================================================
-- Apply this migration AFTER 20261219000001_create_profiles.sql.
-- Security note: Row Level Security (RLS) is ALWAYS enabled and enforced.
-- =============================================================================

-- 1. Create public.subjects table
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#7657E8',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT subjects_name_not_empty CHECK (char_length(trim(name)) >= 1 AND char_length(trim(name)) <= 80),
  CONSTRAINT subjects_color_hex CHECK (color ~* '^#[0-9a-f]{6}$')
);

COMMENT ON TABLE public.subjects IS 'المواد الدراسية الخاصة بكل مستخدم في تطبيق تذكير (Tazkeer)';

-- 2. Create public.lectures table
CREATE TABLE IF NOT EXISTS public.lectures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NULL REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  instructor TEXT NULL,
  description TEXT NULL,
  meeting_url TEXT NULL,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  color TEXT NULL DEFAULT '#7657E8',
  status TEXT NOT NULL DEFAULT 'upcoming',
  recurrence_rule JSONB NULL,
  recurrence_group_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT lectures_title_not_empty CHECK (char_length(trim(title)) >= 2 AND char_length(trim(title)) <= 120),
  CONSTRAINT lectures_end_after_start CHECK (end_at > start_at),
  CONSTRAINT lectures_status_valid CHECK (status IN ('upcoming', 'completed', 'cancelled')),
  CONSTRAINT lectures_color_hex CHECK (color IS NULL OR color ~* '^#[0-9a-f]{6}$'),
  CONSTRAINT lectures_meeting_url_protocol CHECK (
    meeting_url IS NULL OR meeting_url = '' OR meeting_url ~* '^https?://'
  )
);

COMMENT ON TABLE public.lectures IS 'محاضرات المستخدم المجدولة والفردية والمتكررة في تطبيق تذكير (Tazkeer)';
COMMENT ON COLUMN public.lectures.recurrence_rule IS 'قاعدة التكرار بصيغة JSON موثّقة: {frequency, interval, weekdays?, until, timezone, version}';
COMMENT ON COLUMN public.lectures.recurrence_group_id IS 'معرّف مشترك يربط المحاضرات التابعة لنفس السلسلة المتكررة';

-- 3. Indexes for fast per-user queries, calendar ranges, and recurrence series operations
CREATE INDEX IF NOT EXISTS idx_subjects_user_id
  ON public.subjects (user_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_user_name_unique
  ON public.subjects (user_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_lectures_user_id
  ON public.lectures (user_id);

CREATE INDEX IF NOT EXISTS idx_lectures_start_at
  ON public.lectures (start_at);

CREATE INDEX IF NOT EXISTS idx_lectures_status
  ON public.lectures (status);

CREATE INDEX IF NOT EXISTS idx_lectures_subject_id
  ON public.lectures (subject_id);

CREATE INDEX IF NOT EXISTS idx_lectures_recurrence_group_id
  ON public.lectures (recurrence_group_id)
  WHERE recurrence_group_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_lectures_user_start_at
  ON public.lectures (user_id, start_at);

-- 4. Automatically maintain updated_at on lectures
CREATE OR REPLACE FUNCTION public.handle_lectures_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_lectures_updated ON public.lectures;
CREATE TRIGGER on_lectures_updated
  BEFORE UPDATE ON public.lectures
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_lectures_updated_at();

-- 5. Enable Row Level Security on BOTH tables (NEVER disable RLS)
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;

-- 6. Subjects RLS Policies (strict ownership via auth.uid())
DROP POLICY IF EXISTS "Users can view their own subjects" ON public.subjects;
DROP POLICY IF EXISTS "Users can create their own subjects" ON public.subjects;
DROP POLICY IF EXISTS "Users can update their own subjects" ON public.subjects;
DROP POLICY IF EXISTS "Users can delete their own subjects" ON public.subjects;

CREATE POLICY "Users can view their own subjects"
  ON public.subjects
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own subjects"
  ON public.subjects
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own subjects"
  ON public.subjects
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own subjects"
  ON public.subjects
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 7. Lectures RLS Policies (strict ownership via auth.uid() + subject ownership guard)
DROP POLICY IF EXISTS "Users can view their own lectures" ON public.lectures;
DROP POLICY IF EXISTS "Users can create their own lectures" ON public.lectures;
DROP POLICY IF EXISTS "Users can update their own lectures" ON public.lectures;
DROP POLICY IF EXISTS "Users can delete their own lectures" ON public.lectures;

CREATE POLICY "Users can view their own lectures"
  ON public.lectures
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own lectures"
  ON public.lectures
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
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

CREATE POLICY "Users can update their own lectures"
  ON public.lectures
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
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

CREATE POLICY "Users can delete their own lectures"
  ON public.lectures
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
