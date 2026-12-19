import type { LectureWithSubject } from '@/types/database';
import {
  getTodayDateStr,
  isLectureEffectivelyCompleted,
  isLectureEffectivelyUpcoming,
  utcIsoToZonedParts,
} from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export interface DashboardStatistics {
  todayLectures: LectureWithSubject[];
  upcomingLectures: LectureWithSubject[];
  recentLectures: LectureWithSubject[];
  nextLecture: LectureWithSubject | null;
  totalUpcomingCount: number;
  completedCount: number;
  todayCount: number;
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

  const upcomingLectures = lectures
    .filter((lecture) => isLectureEffectivelyUpcoming(lecture, nowMs))
    .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());

  const completedCount = lectures.filter((lecture) =>
    isLectureEffectivelyCompleted(lecture, nowMs),
  ).length;

  const nextLecture =
    upcomingLectures.find((lecture) => new Date(lecture.end_at).getTime() > nowMs) ?? null;

  const recentLectures = [...lectures]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  return {
    todayLectures,
    upcomingLectures,
    recentLectures,
    nextLecture,
    totalUpcomingCount: upcomingLectures.length,
    completedCount,
    todayCount: todayLectures.length,
  };
}
