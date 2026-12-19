-- =============================================================================
-- Tazkeer (تذكير) — Smart Academic Timetable & Scheduling UX Upgrade
-- =============================================================================
-- Apply AFTER migrations 1 through 5.
-- Preserves all existing data, RLS policies, and Phase 3 notification triggers.
-- =============================================================================

-- 1. Extend public.subjects with description, instructor, active/archive flag & updated_at
ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS description TEXT NULL,
  ADD COLUMN IF NOT EXISTS instructor TEXT NULL,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

COMMENT ON COLUMN public.subjects.description IS 'وصف اختياري للمادة الدراسية';
COMMENT ON COLUMN public.subjects.instructor IS 'اسم المحاضر الافتراضي للمادة';
COMMENT ON COLUMN public.subjects.is_active IS 'حالة المادة (نشطة / مؤرشفة) — الأرشفة لا تحذف المحاضرات المرتبطة';

CREATE INDEX IF NOT EXISTS idx_subjects_user_active
  ON public.subjects (user_id, is_active);

CREATE OR REPLACE FUNCTION public.handle_subjects_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_subjects_updated ON public.subjects;
CREATE TRIGGER on_subjects_updated
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_subjects_updated_at();

-- 2. Extend public.lectures for recurrence exception tracking & duplicate prevention
ALTER TABLE public.lectures
  ADD COLUMN IF NOT EXISTS is_recurrence_exception BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.lectures.is_recurrence_exception IS
  'يُحدّد ما إذا تم تعديل هذا الموعد بشكل فردي واستثنائي داخل سلسلة متكررة';

-- Prevent accidental duplicate occurrences at the exact same timestamp inside one recurring series
CREATE UNIQUE INDEX IF NOT EXISTS idx_lectures_series_unique_slot
  ON public.lectures (user_id, recurrence_group_id, start_at)
  WHERE recurrence_group_id IS NOT NULL;

-- Ensure suspended check also applies on subjects UPDATE (preserving RLS ownership)
DROP POLICY IF EXISTS "Users can update their own subjects" ON public.subjects;
CREATE POLICY "Users can update their own subjects"
  ON public.subjects
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()))
  WITH CHECK (auth.uid() = user_id AND NOT public.is_user_suspended(auth.uid()));
