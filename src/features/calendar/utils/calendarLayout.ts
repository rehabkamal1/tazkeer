import type { LectureWithSubject } from '@/types/database';
import {
  addDaysToDateStr,
  getMonthGridDates,
  getWeekDates,
  isLectureEffectivelyCompleted,
  isLectureEffectivelyUpcoming,
  utcIsoToZonedParts,
  zonedDateTimeToUtcIso,
} from '@/utils/dateTime';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';

export type CalendarStatusFilter = 'all' | 'upcoming' | 'completed' | 'cancelled';

export interface CalendarFilters {
  subjectId: string;
  status: CalendarStatusFilter;
  instructor: string;
}

export const AGENDA_WINDOW_DAYS = 14;

export interface PositionedLecture {
  lecture: LectureWithSubject;
  startMin: number;
  endMin: number;
  column: number;
  totalColumns: number;
}

export function getCalendarRangeUtc(
  view: CalendarViewMode,
  anchorDateStr: string,
  timezone: string,
): { startIso: string; endIso: string; dates: string[] } {
  if (view === 'month') {
    const dates = getMonthGridDates(anchorDateStr);
    const first = dates[0];
    const afterLast = addDaysToDateStr(dates[dates.length - 1], 1);
    return {
      dates,
      startIso: zonedDateTimeToUtcIso(first, '00:00', timezone),
      endIso: zonedDateTimeToUtcIso(afterLast, '00:00', timezone),
    };
  }

  if (view === 'week') {
    const dates = getWeekDates(anchorDateStr);
    const first = dates[0];
    const afterLast = addDaysToDateStr(dates[dates.length - 1], 1);
    return {
      dates,
      startIso: zonedDateTimeToUtcIso(first, '00:00', timezone),
      endIso: zonedDateTimeToUtcIso(afterLast, '00:00', timezone),
    };
  }

  if (view === 'agenda') {
    const dates = Array.from({ length: AGENDA_WINDOW_DAYS }, (_, idx) =>
      addDaysToDateStr(anchorDateStr, idx),
    );
    const first = dates[0];
    const afterLast = addDaysToDateStr(dates[dates.length - 1], 1);
    return {
      dates,
      startIso: zonedDateTimeToUtcIso(first, '00:00', timezone),
      endIso: zonedDateTimeToUtcIso(afterLast, '00:00', timezone),
    };
  }

  const nextDay = addDaysToDateStr(anchorDateStr, 1);
  return {
    dates: [anchorDateStr],
    startIso: zonedDateTimeToUtcIso(anchorDateStr, '00:00', timezone),
    endIso: zonedDateTimeToUtcIso(nextDay, '00:00', timezone),
  };
}

export function filterCalendarLectures(
  lectures: LectureWithSubject[],
  filters: CalendarFilters,
  nowMs = Date.now(),
): LectureWithSubject[] {
  const normalizedInstructor = filters.instructor.trim().toLowerCase();

  return lectures.filter((lecture) => {
    if (filters.subjectId && filters.subjectId !== 'all') {
      if (filters.subjectId === 'unassigned') {
        if (lecture.subject_id !== null) return false;
      } else if (lecture.subject_id !== filters.subjectId) {
        return false;
      }
    }

    if (filters.status === 'upcoming') {
      if (!isLectureEffectivelyUpcoming(lecture, nowMs)) return false;
    } else if (filters.status === 'completed') {
      if (!isLectureEffectivelyCompleted(lecture, nowMs)) return false;
    } else if (filters.status === 'cancelled') {
      if (lecture.status !== 'cancelled') return false;
    }

    if (normalizedInstructor && normalizedInstructor !== 'all') {
      const lecInstructor = (lecture.instructor ?? lecture.subject?.instructor ?? '')
        .trim()
        .toLowerCase();
      if (lecInstructor !== normalizedInstructor) return false;
    }

    return true;
  });
}

export function groupLecturesByDate(
  lectures: LectureWithSubject[],
  timezone: string,
): Record<string, LectureWithSubject[]> {
  const map: Record<string, LectureWithSubject[]> = {};

  for (const lecture of lectures) {
    const parts = utcIsoToZonedParts(lecture.start_at, timezone);
    if (!map[parts.dateStr]) {
      map[parts.dateStr] = [];
    }
    map[parts.dateStr].push(lecture);
  }

  for (const key of Object.keys(map)) {
    map[key].sort(
      (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime(),
    );
  }

  return map;
}

/**
 * Computes side-by-side column positions for overlapping lectures within a single day.
 * Guarantees overlapping lectures never cover each other completely.
 */
export function computeDayOverlapLayout(
  dayLectures: LectureWithSubject[],
  timezone: string,
): PositionedLecture[] {
  if (dayLectures.length === 0) return [];

  const prepared = dayLectures
    .map((lecture) => {
      const startParts = utcIsoToZonedParts(lecture.start_at, timezone);
      const endParts = utcIsoToZonedParts(lecture.end_at, timezone);
      const startMin = startParts.minutesFromMidnight;
      // If lecture ends on the next day, clamp visual end to 24:00 (1440 min)
      const rawEnd =
        endParts.dateStr > startParts.dateStr ? 1440 : endParts.minutesFromMidnight;
      const endMin = Math.max(startMin + 25, rawEnd);
      return { lecture, startMin, endMin };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  // Group into connected overlapping clusters
  const clusters: (typeof prepared)[] = [];
  let currentCluster: typeof prepared = [];
  let clusterMaxEnd = -1;

  for (const item of prepared) {
    if (currentCluster.length === 0) {
      currentCluster = [item];
      clusterMaxEnd = item.endMin;
    } else if (item.startMin < clusterMaxEnd) {
      currentCluster.push(item);
      clusterMaxEnd = Math.max(clusterMaxEnd, item.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterMaxEnd = item.endMin;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const results: PositionedLecture[] = [];

  for (const cluster of clusters) {
    const columnEndTimes: number[] = [];
    const assigned: { item: (typeof prepared)[number]; col: number }[] = [];

    for (const item of cluster) {
      let placedCol = -1;
      for (let c = 0; c < columnEndTimes.length; c += 1) {
        if (columnEndTimes[c] <= item.startMin) {
          placedCol = c;
          columnEndTimes[c] = item.endMin;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = columnEndTimes.length;
        columnEndTimes.push(item.endMin);
      }
      assigned.push({ item, col: placedCol });
    }

    const totalColumns = Math.max(1, columnEndTimes.length);
    for (const { item, col } of assigned) {
      results.push({
        lecture: item.lecture,
        startMin: item.startMin,
        endMin: item.endMin,
        column: col,
        totalColumns,
      });
    }
  }

  return results;
}
