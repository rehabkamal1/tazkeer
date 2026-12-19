import type { Lecture, LectureStatus } from '@/types/database';
import { DEFAULT_TIMEZONE } from './timezones';

export interface ZonedDateTimeParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm
  weekday: number; // 0=Sunday .. 6=Saturday
  minutesFromMidnight: number;
}

export const ARABIC_WEEKDAYS_FULL = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
] as const;

/** Saturday-first display order for Arabic calendars */
export const CALENDAR_WEEKDAY_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;

export const ARABIC_WEEKDAYS_SHORT: Record<number, string> = {
  0: 'أحد',
  1: 'إثنين',
  2: 'ثلاثاء',
  3: 'أربعاء',
  4: 'خميس',
  5: 'جمعة',
  6: 'سبت',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function safeTimeZone(timeZone?: string | null): string {
  if (!timeZone) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return timeZone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * Extracts wall-clock date/time parts of an instant in a specific IANA timezone.
 */
export function utcIsoToZonedParts(
  isoOrDate: string | Date,
  timeZone: string = DEFAULT_TIMEZONE,
): ZonedDateTimeParts {
  const tz = safeTimeZone(timeZone);
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
  const timeStr = `${pad2(hour)}:${pad2(minute)}`;
  const weekday = getDayOfWeekFromDateStr(dateStr);

  return {
    year,
    month,
    day,
    hour,
    minute,
    dateStr,
    timeStr,
    weekday,
    minutesFromMidnight: hour * 60 + minute,
  };
}

/**
 * Computes timezone offset in milliseconds (local - UTC) at a given UTC instant.
 */
function getTimeZoneOffsetMs(utcDate: Date, timeZone: string): number {
  const parts = utcIsoToZonedParts(utcDate, timeZone);
  const asUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    0,
    0,
  );
  // Truncate seconds/ms from utcDate for exact minute comparison
  const truncatedUtcMs = Math.floor(utcDate.getTime() / 60000) * 60000;
  return asUtcMs - truncatedUtcMs;
}

/**
 * Accurately converts wall-clock dateStr (YYYY-MM-DD) + timeStr (HH:mm) in a target IANA
 * timezone (e.g. Africa/Cairo with or without DST) into a UTC ISO-8601 string.
 */
export function zonedDateTimeToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const tz = safeTimeZone(timeZone);
  const [yStr, mStr, dStr] = dateStr.split('-');
  const [hStr, minStr] = timeStr.split(':');

  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  const wallUtcGuessMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  // Two-pass offset resolution handles DST transitions accurately
  const offset1 = getTimeZoneOffsetMs(new Date(wallUtcGuessMs), tz);
  const candidateMs = wallUtcGuessMs - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidateMs), tz);
  const finalMs = wallUtcGuessMs - offset2;

  return new Date(finalMs).toISOString();
}

export function getTodayDateStr(timeZone: string = DEFAULT_TIMEZONE, now = new Date()): string {
  return utcIsoToZonedParts(now, timeZone).dateStr;
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function addMonthsToDateStr(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const firstOfTarget = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDayOfTarget = new Date(
    Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(d, lastDayOfTarget);
  return `${firstOfTarget.getUTCFullYear()}-${pad2(firstOfTarget.getUTCMonth() + 1)}-${pad2(clampedDay)}`;
}

export function compareDateStr(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Returns the 7 date strings (Saturday .. Friday) of the week containing `anchorDateStr`.
 */
export function getWeekDates(anchorDateStr: string): string[] {
  const dow = getDayOfWeekFromDateStr(anchorDateStr);
  // Saturday (6) -> offset 0, Sunday (0) -> offset 1, ..., Friday (5) -> offset 6
  const daysSinceSaturday = (dow + 1) % 7;
  const saturday = addDaysToDateStr(anchorDateStr, -daysSinceSaturday);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateStr(saturday, i));
}

/**
 * Returns 35 or 42 YYYY-MM-DD cells for the month containing `anchorDateStr`, starting on Saturday.
 */
export function getMonthGridDates(anchorDateStr: string): string[] {
  const [year, month] = anchorDateStr.split('-').map(Number);
  const firstOfMonth = `${year}-${pad2(month)}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastOfMonth = `${year}-${pad2(month)}-${pad2(lastDay)}`;

  const startDow = getDayOfWeekFromDateStr(firstOfMonth);
  const leadingDays = (startDow + 1) % 7;
  const gridStart = addDaysToDateStr(firstOfMonth, -leadingDays);

  const endDow = getDayOfWeekFromDateStr(lastOfMonth);
  const trailingDays = 6 - ((endDow + 1) % 7);
  const totalCells = leadingDays + lastDay + trailingDays;

  return Array.from({ length: totalCells }, (_, i) => addDaysToDateStr(gridStart, i));
}

export function formatArabicTime(
  iso: string,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const tz = safeTimeZone(timeZone);
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function formatArabicDateFromDateStr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utcNoon);
}

export function formatArabicMonthYear(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  const utcNoon = new Date(Date.UTC(y, m - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(utcNoon);
}

export function formatArabicShortDate(
  iso: string,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  const tz = safeTimeZone(timeZone);
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso));
}

export function formatDurationMinutes(startIso: string, endIso: string): string {
  const diffMin = Math.max(
    1,
    Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000),
  );
  const hours = Math.floor(diffMin / 60);
  const minutes = diffMin % 60;
  if (hours === 0) return `${minutes} دقيقة`;
  if (minutes === 0) return hours === 1 ? 'ساعة واحدة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`;
  return `${hours} س ${minutes} د`;
}

export function formatArabicCountdown(targetIso: string, nowMs = Date.now()): string {
  const diffMs = new Date(targetIso).getTime() - nowMs;
  if (diffMs <= 0) return 'تبدأ الآن';

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((diffMs % 60000) / 1000);

  if (days > 0) {
    return `${days} يوم و ${hours} ساعة`;
  }
  if (hours > 0) {
    return `${hours} ساعة و ${minutes} دقيقة`;
  }
  if (minutes > 0) {
    return `${minutes} دقيقة و ${seconds} ثانية`;
  }
  return `${seconds} ثانية`;
}

export type DisplayLectureStatus = LectureStatus | 'ongoing';

export function getDisplayLectureStatus(
  lecture: Pick<Lecture, 'status' | 'start_at' | 'end_at'>,
  nowMs = Date.now(),
): DisplayLectureStatus {
  if (lecture.status === 'cancelled') return 'cancelled';
  if (lecture.status === 'completed') return 'completed';

  const startMs = new Date(lecture.start_at).getTime();
  const endMs = new Date(lecture.end_at).getTime();

  if (nowMs >= endMs) return 'completed';
  if (nowMs >= startMs && nowMs < endMs) return 'ongoing';
  return 'upcoming';
}

export function isLectureEffectivelyCompleted(
  lecture: Pick<Lecture, 'status' | 'start_at' | 'end_at'>,
  nowMs = Date.now(),
): boolean {
  return getDisplayLectureStatus(lecture, nowMs) === 'completed';
}

export function isLectureEffectivelyUpcoming(
  lecture: Pick<Lecture, 'status' | 'start_at' | 'end_at'>,
  nowMs = Date.now(),
): boolean {
  const state = getDisplayLectureStatus(lecture, nowMs);
  return state === 'upcoming' || state === 'ongoing';
}
