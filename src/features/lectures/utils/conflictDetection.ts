import type { GeneratedOccurrence } from '@/features/lectures/utils/recurrence';
import type { LectureWithSubject } from '@/types/database';
import { formatArabicShortDate, formatArabicTime } from '@/utils/dateTime';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export interface ScheduleConflict {
  candidateDate: string;
  candidateStartIso: string;
  candidateEndIso: string;
  existingLecture: LectureWithSubject;
  isLikelyDuplicate: boolean;
  summary: string;
}

export interface ConflictCheckResult {
  hasConflicts: boolean;
  conflicts: ScheduleConflict[];
  duplicateCount: number;
}

/**
 * Checks candidate one-time or recurring occurrences against existing non-cancelled lectures.
 * Detects both time overlaps and potential duplicate recurring schedules.
 */
export function detectScheduleConflicts(params: {
  candidates: Pick<GeneratedOccurrence, 'dateStr' | 'start_at' | 'end_at'>[];
  existingLectures: LectureWithSubject[];
  excludeLectureIds?: string[];
  candidateTitle?: string;
  candidateSubjectId?: string | null;
  timezone?: string;
}): ConflictCheckResult {
  const {
    candidates,
    existingLectures,
    excludeLectureIds = [],
    candidateTitle = '',
    candidateSubjectId = null,
    timezone = DEFAULT_TIMEZONE,
  } = params;

  const excluded = new Set(excludeLectureIds);
  const normalizedTitle = candidateTitle.trim().toLowerCase();

  const activeExisting = existingLectures.filter(
    (lec) => lec.status !== 'cancelled' && !excluded.has(lec.id),
  );

  const conflicts: ScheduleConflict[] = [];
  const seenPairs = new Set<string>();

  for (const cand of candidates) {
    const cStart = new Date(cand.start_at).getTime();
    const cEnd = new Date(cand.end_at).getTime();
    if (Number.isNaN(cStart) || Number.isNaN(cEnd) || cEnd <= cStart) continue;

    for (const exist of activeExisting) {
      const eStart = new Date(exist.start_at).getTime();
      const eEnd = new Date(exist.end_at).getTime();

      const overlaps = cStart < eEnd && cEnd > eStart;
      if (!overlaps) continue;

      const pairKey = `${cand.start_at}|${exist.id}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const sameStart = Math.abs(cStart - eStart) < 60_000;
      const sameTitle =
        Boolean(normalizedTitle) &&
        exist.title.trim().toLowerCase() === normalizedTitle;
      const sameSubject =
        Boolean(candidateSubjectId) && exist.subject_id === candidateSubjectId;
      const isLikelyDuplicate = sameStart && (sameTitle || sameSubject);

      conflicts.push({
        candidateDate: cand.dateStr,
        candidateStartIso: cand.start_at,
        candidateEndIso: cand.end_at,
        existingLecture: exist,
        isLikelyDuplicate,
        summary: `${exist.title} (${formatArabicShortDate(exist.start_at, timezone)} • ${formatArabicTime(exist.start_at, timezone)} - ${formatArabicTime(exist.end_at, timezone)})`,
      });
    }
  }

  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
    duplicateCount: conflicts.filter((c) => c.isLikelyDuplicate).length,
  };
}
