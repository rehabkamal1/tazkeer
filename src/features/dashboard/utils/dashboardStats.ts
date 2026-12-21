import type { LectureWithSubject, UserNotificationSettings } from '@/types/database';
import {
  getTodayDateStr,
  isLectureEffectivelyCompleted,
  isLectureEffectivelyUpcoming,
  utcIsoToZonedParts,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export interface ScheduledDayPreview {
  dateStr: string;
  lectures: LectureWithSubject[];
}

export interface LectureReminderBadge {
  active: boolean;
  isCustom: boolean;
  label: string;
}

export interface DashboardStatistics {
  todayLectures: LectureWithSubject[];
  todayCompletedLectures: LectureWithSubject[];
  todayRemainingLectures: LectureWithSubject[];
  todayCount: number;
  todayCompletedCount: number;
  todayRemainingCount: number;
  upcomingLectures: LectureWithSubject[];
  completedLectures: LectureWithSubject[];
  recentLectures: LectureWithSubject[];
  nextLecture: LectureWithSubject | null;
  nextScheduledDay: ScheduledDayPreview | null;
  totalUpcomingCount: number;
  completedCount: number;
}

export function computeDashboardStatistics(
  lectures: LectureWithSubject[],
  timezone: string = DEFAULT_TIMEZONE,
  nowMs = Date.now(),
): DashboardStatistics {
  const todayStr = getTodayDateStr(timezone, new Date(nowMs));

  const todayLectures = lectures
    .filter((lecture) => {
      if (lecture.status === 'cancelled') return false;
      const startParts = utcIsoToZonedParts(lecture.start_at, timezone);
      return startParts.dateStr === todayStr;
    })
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());

  const todayCompletedLectures = todayLectures.filter((lecture) =>
    isLectureEffectivelyCompleted(lecture, nowMs),
  );

  const todayRemainingLectures = todayLectures.filter(
    (lecture) => !isLectureEffectivelyCompleted(lecture, nowMs),
  );

  const upcomingLectures = lectures
    .filter((lecture) => isLectureEffectivelyUpcoming(lecture, nowMs))
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());

  const completedLectures = lectures
    .filter((lecture) => isLectureEffectivelyCompleted(lecture, nowMs))
    .sort((a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime());

  const completedCount = completedLectures.length;

  const nextLecture =
    upcomingLectures.find((lecture) => new Date(lecture.end_at).getTime() > nowMs) ?? null;

  // Find the earliest scheduled day strictly after today (useful for Smart Empty State)
  let nextScheduledDay: ScheduledDayPreview | null = null;
  for (const lecture of upcomingLectures) {
    const dateStr = utcIsoToZonedParts(lecture.start_at, timezone).dateStr;
    if (dateStr <= todayStr) continue;
    if (!nextScheduledDay) {
      nextScheduledDay = { dateStr, lectures: [lecture] };
    } else if (nextScheduledDay.dateStr === dateStr) {
      nextScheduledDay.lectures.push(lecture);
    } else {
      break;
    }
  }

  const recentLectures = [...lectures]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  return {
    todayLectures,
    todayCompletedLectures,
    todayRemainingLectures,
    todayCount: todayLectures.length,
    todayCompletedCount: todayCompletedLectures.length,
    todayRemainingCount: todayRemainingLectures.length,
    upcomingLectures,
    completedLectures,
    recentLectures,
    nextLecture,
    nextScheduledDay,
    totalUpcomingCount: upcomingLectures.length,
    completedCount,
  };
}

export function resolveLectureReminderStatus(
  lecture: LectureWithSubject,
  settings: UserNotificationSettings | null | undefined,
): LectureReminderBadge {
  if (lecture.status === 'cancelled' || lecture.status === 'completed') {
    return { active: false, isCustom: false, label: 'التذكير منتهٍ' };
  }

  const overrides = lecture.reminder_overrides;
  if (overrides && !overrides.use_defaults) {
    if (!overrides.enabled || overrides.offsets_minutes.length === 0) {
      return { active: false, isCustom: true, label: 'التذكير موقوف' };
    }
    return {
      active: true,
      isCustom: true,
      label: `تذكير مخصص (${overrides.offsets_minutes.length})`,
    };
  }

  if (settings && !settings.notifications_enabled) {
    return { active: false, isCustom: false, label: 'التذكيرات موقوفة' };
  }

  const r60 = settings?.reminder_60_minutes ?? true;
  const r30 = settings?.reminder_30_minutes ?? true;
  const r10 = settings?.reminder_10_minutes ?? true;
  const rStart = settings?.reminder_at_start ?? true;
  const rAfter = settings?.reminder_after_start ?? false;
  const customCount = settings?.custom_reminder_minutes?.length ?? 0;

  const activeCount =
    Number(r60) + Number(r30) + Number(r10) + Number(rStart) + Number(rAfter) + customCount;

  if (activeCount === 0) {
    return { active: false, isCustom: false, label: 'بدون تذكير' };
  }

  return {
    active: true,
    isCustom: false,
    label: `تذكير مفعّل (${activeCount})`,
  };
}
