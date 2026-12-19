import type { RecurrenceFrequency, RecurrenceRule } from '@/types/database';
import {
  ARABIC_WEEKDAYS_SHORT,
  addDaysToDateStr,
  compareDateStr,
  getDayOfWeekFromDateStr,
  zonedDateTimeToUtcIso,
} from '@/utils/dateTime';

export const MAX_RECURRENCE_OCCURRENCES = 90;

export interface RecurrenceGenerationInput {
  startDate: string; // YYYY-MM-DD in user's timezone
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timezone: string;
  frequency: RecurrenceFrequency;
  weekdays?: number[]; // 0=Sun..6=Sat
  until?: string; // YYYY-MM-DD inclusive
}

export interface GeneratedOccurrence {
  dateStr: string;
  start_at: string;
  end_at: string;
}

export interface RecurrenceGenerationResult {
  occurrences: GeneratedOccurrence[];
  recurrenceRule: RecurrenceRule | null;
  truncatedByLimit: boolean;
}

/**
 * Generates bounded, deduplicated lecture occurrences in the user's timezone.
 * Protects against infinite loops or uncontrolled duplicate records with MAX_RECURRENCE_OCCURRENCES.
 */
export function generateRecurrenceOccurrences(
  input: RecurrenceGenerationInput,
): RecurrenceGenerationResult {
  const { startDate, startTime, endTime, timezone, frequency } = input;

  if (frequency === 'none') {
    return {
      occurrences: [
        {
          dateStr: startDate,
          start_at: zonedDateTimeToUtcIso(startDate, startTime, timezone),
          end_at: zonedDateTimeToUtcIso(startDate, endTime, timezone),
        },
      ],
      recurrenceRule: null,
      truncatedByLimit: false,
    };
  }

  const effectiveUntil =
    input.until && compareDateStr(input.until, startDate) >= 0 ? input.until : startDate;

  const anchorDow = getDayOfWeekFromDateStr(startDate);
  const selectedWeekdays =
    frequency === 'custom_weekdays'
      ? Array.from(new Set(input.weekdays && input.weekdays.length > 0 ? input.weekdays : [anchorDow])).sort(
          (a, b) => a - b,
        )
      : undefined;

  const interval = frequency === 'biweekly' ? 2 : 1;

  const recurrenceRule: RecurrenceRule = {
    frequency,
    interval,
    ...(selectedWeekdays ? { weekdays: selectedWeekdays } : {}),
    until: effectiveUntil,
    timezone,
    version: 1,
  };

  const dates: string[] = [];
  let truncatedByLimit = false;

  if (frequency === 'daily') {
    let cursor = startDate;
    while (compareDateStr(cursor, effectiveUntil) <= 0) {
      if (dates.length >= MAX_RECURRENCE_OCCURRENCES) {
        truncatedByLimit = true;
        break;
      }
      dates.push(cursor);
      cursor = addDaysToDateStr(cursor, 1);
    }
  } else if (frequency === 'weekly' || frequency === 'biweekly') {
    const stepDays = frequency === 'biweekly' ? 14 : 7;
    let cursor = startDate;
    while (compareDateStr(cursor, effectiveUntil) <= 0) {
      if (dates.length >= MAX_RECURRENCE_OCCURRENCES) {
        truncatedByLimit = true;
        break;
      }
      dates.push(cursor);
      cursor = addDaysToDateStr(cursor, stepDays);
    }
  } else if (frequency === 'custom_weekdays') {
    const weekdaySet = new Set(selectedWeekdays ?? [anchorDow]);
    let cursor = startDate;
    // Safety cap of 370 scanned days prevents runaway scans
    let scannedDays = 0;
    while (compareDateStr(cursor, effectiveUntil) <= 0 && scannedDays < 370) {
      if (weekdaySet.has(getDayOfWeekFromDateStr(cursor))) {
        if (dates.length >= MAX_RECURRENCE_OCCURRENCES) {
          truncatedByLimit = true;
          break;
        }
        dates.push(cursor);
      }
      cursor = addDaysToDateStr(cursor, 1);
      scannedDays += 1;
    }
  }

  // Ensure at least the initial date is present if user picked weekdays excluding startDate
  if (dates.length === 0) {
    dates.push(startDate);
  }

  // Deduplicate defensively while preserving order
  const uniqueDates = Array.from(new Set(dates));

  const occurrences: GeneratedOccurrence[] = uniqueDates.map((dateStr) => ({
    dateStr,
    start_at: zonedDateTimeToUtcIso(dateStr, startTime, timezone),
    end_at: zonedDateTimeToUtcIso(dateStr, endTime, timezone),
  }));

  return {
    occurrences,
    recurrenceRule,
    truncatedByLimit,
  };
}

export function formatRecurrenceSummary(rule: RecurrenceRule | null | undefined): string {
  if (!rule) return 'لا يتكرر';

  switch (rule.frequency) {
    case 'daily':
      return `يومياً حتى ${rule.until}`;
    case 'weekly':
      return `أسبوعياً حتى ${rule.until}`;
    case 'biweekly':
      return `كل أسبوعين حتى ${rule.until}`;
    case 'custom_weekdays': {
      const days = (rule.weekdays ?? [])
        .map((d) => ARABIC_WEEKDAYS_SHORT[d] ?? '')
        .filter(Boolean)
        .join('، ');
      return days ? `أيام (${days}) حتى ${rule.until}` : `تكرار مخصص حتى ${rule.until}`;
    }
    default:
      return 'تكرار مخصص';
  }
}
