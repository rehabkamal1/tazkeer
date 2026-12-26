import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { LectureFormValues } from '@/features/lectures/schemas/lectureSchema';
import { generateRecurrenceOccurrences } from '@/features/lectures/utils/recurrence';
import type {
  LectureInsert,
  LectureStatus,
  LectureUpdate,
  LectureWithSubject,
  WeekdayTimeSlot,
} from '@/types/database';
import { DEFAULT_LECTURE_COLOR } from '@/utils/colors';
import {
  addDaysToDateStr,
  utcIsoToZonedParts,
  zonedDateTimeToUtcIso,
} from '@/utils/dateTime';

const LECTURE_SELECT = `
  *,
  subject:subjects (
    id,
    name,
    color,
    instructor,
    is_active
  )
`;

export type RecurrenceMutationScope = 'single' | 'following' | 'all';

export interface LectureListFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  subjectId?: string;
  instructor?: string;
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

  if (error) throw error;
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
    if (filters.subjectId === 'unassigned') {
      query = query.is('subject_id', null);
    } else {
      query = query.eq('subject_id', filters.subjectId);
    }
  }

  if (filters.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }

  if (filters.instructor?.trim()) {
    const cleanInstructor = filters.instructor.trim().replace(/[,%]/g, '');
    query = query.ilike('instructor', `%${cleanInstructor}%`);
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
  if (error) throw error;

  const total = count ?? 0;

  return {
    items: (data ?? []) as unknown as LectureWithSubject[],
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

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

  if (error) throw error;
  return (data ?? []) as unknown as LectureWithSubject[];
}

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

  if (error) throw error;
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

function buildReminderOverrides(values: LectureFormValues) {
  const hasAlarmOverride =
    values.alarmEnabled === false || values.alarmSoundEnabled === false;

  if (values.reminderUseDefaults && !hasAlarmOverride) {
    return null;
  }

  return {
    use_defaults: values.reminderUseDefaults,
    enabled: values.reminderUseDefaults ? true : values.reminderEnabled,
    offsets_minutes: Array.from(new Set(values.reminderOffsets)).sort((a, b) => a - b),
    alarm_enabled: values.alarmEnabled,
    alarm_sound_enabled: values.alarmSoundEnabled,
  };
}

function toNumericWeekdaySlots(
  slots?: Record<string, WeekdayTimeSlot>,
): Record<number, WeekdayTimeSlot> | undefined {
  if (!slots) return undefined;
  const out: Record<number, WeekdayTimeSlot> = {};
  for (const [k, v] of Object.entries(slots)) {
    const num = Number(k);
    if (!Number.isNaN(num) && v?.startTime && v?.endTime) {
      out[num] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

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
    weekdaySlots: toNumericWeekdaySlots(values.weekdaySlots),
    endType: values.recurrenceEndType,
    until: values.recurrenceUntil,
    count: values.recurrenceCount,
  });

  const isSeries = recurrenceRule !== null && occurrences.length > 1;
  const recurrenceGroupId = isSeries ? generateUuid() : null;
  const reminderOverrides = buildReminderOverrides(values);

  // Deduplicate defensively by start_at
  const seenStarts = new Set<string>();
  const uniqueOccurrences = occurrences.filter((occ) => {
    if (seenStarts.has(occ.start_at)) return false;
    seenStarts.add(occ.start_at);
    return true;
  });

  const rows: LectureInsert[] = uniqueOccurrences.map((occ) => ({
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
    is_recurrence_exception: false,
    reminder_overrides: reminderOverrides,
  }));

  const { data, error } = await supabase
    .from('lectures')
    .insert(rows)
    .select(LECTURE_SELECT);

  if (error) throw error;

  const created = (data ?? []) as unknown as LectureWithSubject[];

  return {
    created,
    count: created.length,
    truncatedByLimit,
  };
}

/**
 * Updates a single occurrence, this + following occurrences, or the entire non-completed series.
 * - Preserves `recurrence_group_id` relationship.
 * - Never unexpectedly mutates past completed occurrences when editing a series.
 * - Triggers Phase 3 Postgres job sync automatically on every updated row.
 */
export async function updateLectureWithScope(
  userId: string,
  originalLecture: LectureWithSubject,
  values: LectureFormValues,
  timezone: string,
  scope: RecurrenceMutationScope = 'single',
): Promise<{ updatedCount: number }> {
  assertSupabaseConfigured();

  const reminderOverrides = buildReminderOverrides(values);
  const nowIso = new Date().toISOString();

  const commonMetadata: Partial<LectureUpdate> = {
    subject_id: values.subjectId ? values.subjectId : null,
    title: values.title.trim(),
    instructor: values.instructor?.trim() || null,
    description: values.description?.trim() || null,
    meeting_url: values.meetingUrl?.trim() || null,
    color: values.color || DEFAULT_LECTURE_COLOR,
    status: values.status,
    reminder_overrides: reminderOverrides,
    updated_at: nowIso,
  };

  if (scope === 'single' || !originalLecture.recurrence_group_id) {
    const startAt = zonedDateTimeToUtcIso(values.date, values.startTime, timezone);
    const endAt = zonedDateTimeToUtcIso(values.date, values.endTime, timezone);

    const { error } = await supabase
      .from('lectures')
      .update({
        ...commonMetadata,
        start_at: startAt,
        end_at: endAt,
        ...(originalLecture.recurrence_group_id ? { is_recurrence_exception: true } : {}),
      })
      .eq('id', originalLecture.id)
      .eq('user_id', userId);

    if (error) throw error;
    return { updatedCount: 1 };
  }

  // Scoped series update ('following' or 'all'): never overwrite past completed occurrences
  let query = supabase
    .from('lectures')
    .select('id, start_at, end_at, status, is_recurrence_exception')
    .eq('user_id', userId)
    .eq('recurrence_group_id', originalLecture.recurrence_group_id)
    .neq('status', 'completed');

  if (scope === 'following') {
    query = query.gte('start_at', originalLecture.start_at);
  }

  const { data: targets, error: fetchErr } = await query;
  if (fetchErr) throw fetchErr;

  const originalStartParts = utcIsoToZonedParts(originalLecture.start_at, timezone);
  const originalEndParts = utcIsoToZonedParts(originalLecture.end_at, timezone);
  const dayShift = Math.round(
    (Date.parse(`${values.date}T00:00:00Z`) -
      Date.parse(`${originalStartParts.dateStr}T00:00:00Z`)) /
      86_400_000,
  );
  const timeChanged =
    values.startTime !== originalStartParts.timeStr ||
    values.endTime !== originalEndParts.timeStr;

  const rowsToUpdate = targets ?? [];
  for (const row of rowsToUpdate) {
    const rowStartParts = utcIsoToZonedParts(row.start_at, timezone);
    const rowEndParts = utcIsoToZonedParts(row.end_at, timezone);
    const targetDate = dayShift !== 0 ? addDaysToDateStr(rowStartParts.dateStr, dayShift) : rowStartParts.dateStr;

    // Preserve individually customized occurrence time unless this is the edited anchor or time changed intentionally
    const preserveExceptionTime =
      row.id !== originalLecture.id && row.is_recurrence_exception && !timeChanged;

    const nextStartTime = preserveExceptionTime
      ? rowStartParts.timeStr
      : timeChanged || row.id === originalLecture.id
        ? values.startTime
        : rowStartParts.timeStr;
    const nextEndTime = preserveExceptionTime
      ? rowEndParts.timeStr
      : timeChanged || row.id === originalLecture.id
        ? values.endTime
        : rowEndParts.timeStr;

    const nextStartAt = zonedDateTimeToUtcIso(targetDate, nextStartTime, timezone);
    const nextEndAt = zonedDateTimeToUtcIso(targetDate, nextEndTime, timezone);

    const { error: updErr } = await supabase
      .from('lectures')
      .update({
        ...commonMetadata,
        start_at: nextStartAt,
        end_at: nextEndAt,
      })
      .eq('id', row.id)
      .eq('user_id', userId);

    if (updErr) throw updErr;
  }

  return { updatedCount: rowsToUpdate.length };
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

  if (error) throw error;
  return data as unknown as LectureWithSubject;
}

export async function deleteLectureWithScope(
  userId: string,
  lecture: Pick<LectureWithSubject, 'id' | 'recurrence_group_id' | 'start_at'>,
  scope: RecurrenceMutationScope = 'single',
): Promise<void> {
  assertSupabaseConfigured();

  if (scope === 'all' && lecture.recurrence_group_id) {
    const { error } = await supabase
      .from('lectures')
      .delete()
      .eq('recurrence_group_id', lecture.recurrence_group_id)
      .eq('user_id', userId);
    if (error) throw error;
    return;
  }

  if (scope === 'following' && lecture.recurrence_group_id) {
    const { error } = await supabase
      .from('lectures')
      .delete()
      .eq('recurrence_group_id', lecture.recurrence_group_id)
      .eq('user_id', userId)
      .gte('start_at', lecture.start_at);
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from('lectures')
    .delete()
    .eq('id', lecture.id)
    .eq('user_id', userId);
  if (error) throw error;
}
