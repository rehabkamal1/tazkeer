import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { LectureFormValues } from '@/features/lectures/schemas/lectureSchema';
import { generateRecurrenceOccurrences } from '@/features/lectures/utils/recurrence';
import type {
  LectureInsert,
  LectureStatus,
  LectureUpdate,
  LectureWithSubject,
} from '@/types/database';
import { DEFAULT_LECTURE_COLOR } from '@/utils/colors';
import { zonedDateTimeToUtcIso } from '@/utils/dateTime';

const LECTURE_SELECT = `
  *,
  subject:subjects (
    id,
    name,
    color
  )
`;

export interface LectureListFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  subjectId?: string;
  status?: 'all' | LectureStatus;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedLecturesResult {
  items: LectureWithSubject[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function fetchLectureById(
  userId: string,
  lectureId: string,
): Promise<LectureWithSubject | null> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('lectures')
    .select(LECTURE_SELECT)
    .eq('id', lectureId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data ?? null) as unknown as LectureWithSubject | null;
}

export async function fetchLecturesPaginated(
  userId: string,
  filters: LectureListFilters = {},
): Promise<PaginatedLecturesResult> {
  assertSupabaseConfigured();

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, filters.pageSize ?? 12));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('lectures')
    .select(LECTURE_SELECT, { count: 'exact' })
    .eq('user_id', userId);

  if (filters.subjectId && filters.subjectId !== 'all') {
    query = query.eq('subject_id', filters.subjectId);
  }

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }

  if (filters.search?.trim()) {
    const term = filters.search.trim().replace(/[,%]/g, '');
    query = query.or(
      `title.ilike.%${term}%,instructor.ilike.%${term}%,description.ilike.%${term}%`,
    );
  }

  query = query
    .order('start_at', { ascending: (filters.sortOrder ?? 'asc') === 'asc' })
    .range(from, to);

  const { data, error, count } = await query;

  if (error) {
    throw error;
  }

  const total = count ?? 0;

  return {
    items: (data ?? []) as unknown as LectureWithSubject[],
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/**
 * Fetches lectures overlapping a calendar UTC window [rangeStartIso, rangeEndIso].
 */
export async function fetchLecturesInRange(
  userId: string,
  rangeStartIso: string,
  rangeEndIso: string,
): Promise<LectureWithSubject[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('lectures')
    .select(LECTURE_SELECT)
    .eq('user_id', userId)
    .lt('start_at', rangeEndIso)
    .gt('end_at', rangeStartIso)
    .order('start_at', { ascending: true })
    .limit(500);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as LectureWithSubject[];
}

/**
 * Fetches user lectures for real Dashboard calculations (bounded safely to 500 most relevant records).
 */
export async function fetchDashboardLectures(
  userId: string,
): Promise<LectureWithSubject[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('lectures')
    .select(LECTURE_SELECT)
    .eq('user_id', userId)
    .order('start_at', { ascending: true })
    .limit(500);

  if (error) {
    throw error;
  }

  return (data ?? []) as unknown as LectureWithSubject[];
}

export interface CreateLectureResult {
  created: LectureWithSubject[];
  count: number;
  truncatedByLimit: boolean;
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Creates a single lecture or a bounded recurring series sharing one `recurrence_group_id`.
 */
export async function createLecturesFromForm(
  userId: string,
  values: LectureFormValues,
  timezone: string,
): Promise<CreateLectureResult> {
  assertSupabaseConfigured();

  const { occurrences, recurrenceRule, truncatedByLimit } = generateRecurrenceOccurrences({
    startDate: values.date,
    startTime: values.startTime,
    endTime: values.endTime,
    timezone,
    frequency: values.recurrenceFrequency,
    weekdays: values.recurrenceWeekdays,
    until: values.recurrenceUntil,
  });

  const isSeries = recurrenceRule !== null && occurrences.length > 1;
  const recurrenceGroupId = isSeries ? generateUuid() : null;

  const reminderOverrides = values.reminderUseDefaults
    ? null
    : {
        use_defaults: false,
        enabled: values.reminderEnabled,
        offsets_minutes: Array.from(new Set(values.reminderOffsets)).sort((a, b) => a - b),
      };

  const rows: LectureInsert[] = occurrences.map((occ) => ({
    user_id: userId,
    subject_id: values.subjectId ? values.subjectId : null,
    title: values.title.trim(),
    instructor: values.instructor?.trim() || null,
    description: values.description?.trim() || null,
    meeting_url: values.meetingUrl?.trim() || null,
    start_at: occ.start_at,
    end_at: occ.end_at,
    color: values.color || DEFAULT_LECTURE_COLOR,
    status: values.status,
    recurrence_rule: isSeries ? recurrenceRule : null,
    recurrence_group_id: recurrenceGroupId,
    reminder_overrides: reminderOverrides,
  }));

  const { data, error } = await supabase
    .from('lectures')
    .insert(rows)
    .select(LECTURE_SELECT);

  if (error) {
    throw error;
  }

  const created = (data ?? []) as unknown as LectureWithSubject[];

  return {
    created,
    count: created.length,
    truncatedByLimit,
  };
}

/**
 * Updates ONLY a single lecture occurrence so editing one item never unintentionally
 * modifies the rest of a recurring series.
 */
export async function updateSingleLecture(
  userId: string,
  lectureId: string,
  values: LectureFormValues,
  timezone: string,
): Promise<LectureWithSubject> {
  assertSupabaseConfigured();

  const startAt = zonedDateTimeToUtcIso(values.date, values.startTime, timezone);
  const endAt = zonedDateTimeToUtcIso(values.date, values.endTime, timezone);

  const reminderOverrides = values.reminderUseDefaults
    ? null
    : {
        use_defaults: false,
        enabled: values.reminderEnabled,
        offsets_minutes: Array.from(new Set(values.reminderOffsets)).sort((a, b) => a - b),
      };

  const updates: LectureUpdate = {
    subject_id: values.subjectId ? values.subjectId : null,
    title: values.title.trim(),
    instructor: values.instructor?.trim() || null,
    description: values.description?.trim() || null,
    meeting_url: values.meetingUrl?.trim() || null,
    start_at: startAt,
    end_at: endAt,
    color: values.color || DEFAULT_LECTURE_COLOR,
    status: values.status,
    reminder_overrides: reminderOverrides,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('lectures')
    .update(updates)
    .eq('id', lectureId)
    .eq('user_id', userId)
    .select(LECTURE_SELECT)
    .single();

  if (error) {
    throw error;
  }

  return data as unknown as LectureWithSubject;
}

export async function updateLectureStatus(
  userId: string,
  lectureId: string,
  status: LectureStatus,
): Promise<LectureWithSubject> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('lectures')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', lectureId)
    .eq('user_id', userId)
    .select(LECTURE_SELECT)
    .single();

  if (error) {
    throw error;
  }

  return data as unknown as LectureWithSubject;
}

export async function deleteSingleLecture(
  userId: string,
  lectureId: string,
): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('lectures')
    .delete()
    .eq('id', lectureId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function deleteLectureSeries(
  userId: string,
  recurrenceGroupId: string,
): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('lectures')
    .delete()
    .eq('recurrence_group_id', recurrenceGroupId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}
