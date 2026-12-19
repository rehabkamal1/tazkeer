import type {
  RecurrenceEndType,
  RecurrenceFrequency,
  RecurrenceRule,
  WeekdayTimeSlot,
} from '@/types/database';
import {
  ARABIC_WEEKDAYS_FULL,
  ARABIC_WEEKDAYS_SHORT,
  addDaysToDateStr,
  addMonthsToDateStr,
  compareDateStr,
  getDayOfWeekFromDateStr,
  zonedDateTimeToUtcIso,
} from '@/utils/dateTime';

export const MAX_RECURRENCE_OCCURRENCES = 90;
const NEVER_END_HORIZON_DAYS = 112; // 16-week academic term rolling horizon
const NEVER_END_MONTHLY_COUNT = 12;

export interface RecurrenceGenerationInput {
  startDate: string; // YYYY-MM-DD in user's timezone
  startTime: string; // HH:mm default
  endTime: string; // HH:mm default
  timezone: string;
  frequency: RecurrenceFrequency;
  weekdays?: number[]; // 0=Sun..6=Sat
  weekdaySlots?: Record<number, WeekdayTimeSlot>; // optional per-weekday custom times
  endType?: RecurrenceEndType;
  until?: string; // YYYY-MM-DD inclusive
  count?: number; // when endType === 'after_count'
}

export interface GeneratedOccurrence {
  dateStr: string;
  weekday: number;
  startTime: string;
  endTime: string;
  start_at: string;
  end_at: string;
}

export interface RecurrenceGenerationResult {
  occurrences: GeneratedOccurrence[];
  recurrenceRule: RecurrenceRule | null;
  truncatedByLimit: boolean;
}

function resolveSlotForDay(
  dow: number,
  defaultStart: string,
  defaultEnd: string,
  weekdaySlots?: Record<number, WeekdayTimeSlot>,
): WeekdayTimeSlot {
  const custom = weekdaySlots?.[dow];
  if (custom && custom.startTime && custom.endTime && custom.endTime > custom.startTime) {
    return custom;
  }
  return { startTime: defaultStart, endTime: defaultEnd };
}

function formatArabicClockTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h < 12 ? 'ص' : 'م';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Generates bounded, deduplicated lecture occurrences in the user's timezone.
 * Supports daily, weekly, biweekly, custom_weekdays (with per-weekday times!), and monthly,
 * plus duration modes: never, until_date, and after_count.
 */
export function generateRecurrenceOccurrences(
  input: RecurrenceGenerationInput,
): RecurrenceGenerationResult {
  const { startDate, startTime, endTime, timezone, frequency, weekdaySlots } = input;

  if (frequency === 'none') {
    const dow = getDayOfWeekFromDateStr(startDate);
    return {
      occurrences: [
        {
          dateStr: startDate,
          weekday: dow,
          startTime,
          endTime,
          start_at: zonedDateTimeToUtcIso(startDate, startTime, timezone),
          end_at: zonedDateTimeToUtcIso(startDate, endTime, timezone),
        },
      ],
      recurrenceRule: null,
      truncatedByLimit: false,
    };
  }

  const endType: RecurrenceEndType = input.endType ?? 'until_date';
  const targetCount =
    endType === 'after_count'
      ? Math.max(1, Math.min(MAX_RECURRENCE_OCCURRENCES, Math.round(input.count ?? 10)))
      : MAX_RECURRENCE_OCCURRENCES;

  const effectiveUntil =
    endType === 'until_date'
      ? input.until && compareDateStr(input.until, startDate) >= 0
        ? input.until
        : startDate
      : endType === 'never'
        ? frequency === 'monthly'
          ? addMonthsToDateStr(startDate, NEVER_END_MONTHLY_COUNT - 1)
          : addDaysToDateStr(startDate, NEVER_END_HORIZON_DAYS)
        : addDaysToDateStr(startDate, 370 * 2);

  const anchorDow = getDayOfWeekFromDateStr(startDate);
  const usesMultipleWeekdays =
    frequency === 'custom_weekdays' ||
    ((frequency === 'weekly' || frequency === 'biweekly') &&
      Boolean(input.weekdays && input.weekdays.length > 0));

  const selectedWeekdays = usesMultipleWeekdays
    ? Array.from(
        new Set(input.weekdays && input.weekdays.length > 0 ? input.weekdays : [anchorDow]),
      ).sort((a, b) => a - b)
    : undefined;

  const interval = frequency === 'biweekly' ? 2 : 1;

  const serializedSlots: Record<string, WeekdayTimeSlot> | undefined =
    weekdaySlots && selectedWeekdays
      ? Object.fromEntries(
          selectedWeekdays.map((d) => [
            String(d),
            resolveSlotForDay(d, startTime, endTime, weekdaySlots),
          ]),
        )
      : undefined;

  const dates: string[] = [];
  let truncatedByLimit = false;

  const reachedCap = () => {
    if (endType === 'after_count') {
      return dates.length >= targetCount;
    }
    if (dates.length >= MAX_RECURRENCE_OCCURRENCES) {
      truncatedByLimit = true;
      return true;
    }
    return false;
  };

  if (frequency === 'daily') {
    let cursor = startDate;
    let guard = 0;
    while (compareDateStr(cursor, effectiveUntil) <= 0 && guard < 800) {
      if (reachedCap()) break;
      dates.push(cursor);
      cursor = addDaysToDateStr(cursor, 1);
      guard += 1;
    }
  } else if (frequency === 'monthly') {
    let monthOffset = 0;
    while (monthOffset < 120) {
      const candidate = addMonthsToDateStr(startDate, monthOffset);
      if (compareDateStr(candidate, effectiveUntil) > 0) break;
      if (reachedCap()) break;
      dates.push(candidate);
      monthOffset += 1;
    }
  } else if ((frequency === 'weekly' || frequency === 'biweekly') && !selectedWeekdays) {
    const stepDays = frequency === 'biweekly' ? 14 : 7;
    let cursor = startDate;
    let guard = 0;
    while (compareDateStr(cursor, effectiveUntil) <= 0 && guard < 400) {
      if (reachedCap()) break;
      dates.push(cursor);
      cursor = addDaysToDateStr(cursor, stepDays);
      guard += 1;
    }
  } else {
    // Weekly / Biweekly with multi-weekday selection OR custom_weekdays
    const weekdaySet = new Set(selectedWeekdays ?? [anchorDow]);
    const anchorWeekStart = addDaysToDateStr(startDate, -((anchorDow + 1) % 7)); // Saturday of start week
    let cursor = startDate;
    let scannedDays = 0;
    const maxScanDays = endType === 'after_count' ? 740 : 400;

    while (compareDateStr(cursor, effectiveUntil) <= 0 && scannedDays < maxScanDays) {
      const cursorDow = getDayOfWeekFromDateStr(cursor);
      const daysSinceAnchorSat = Math.floor(
        (Date.parse(`${cursor}T00:00:00Z`) - Date.parse(`${anchorWeekStart}T00:00:00Z`)) /
          86_400_000,
      );
      const weekIndex = Math.floor(daysSinceAnchorSat / 7);
      const matchesWeekCadence = interval === 1 || weekIndex % interval === 0;

      if (matchesWeekCadence && weekdaySet.has(cursorDow)) {
        if (reachedCap()) break;
        dates.push(cursor);
      }

      cursor = addDaysToDateStr(cursor, 1);
      scannedDays += 1;
    }
  }

  if (dates.length === 0) {
    dates.push(startDate);
  }

  // Deduplicate defensively preserving chronological order
  const uniqueDates = Array.from(new Set(dates));
  const lastGeneratedDate = uniqueDates[uniqueDates.length - 1];

  const recurrenceRule: RecurrenceRule = {
    frequency,
    interval,
    ...(selectedWeekdays ? { weekdays: selectedWeekdays } : {}),
    ...(serializedSlots ? { weekdaySlots: serializedSlots } : {}),
    endType,
    until: endType === 'until_date' ? effectiveUntil : lastGeneratedDate,
    ...(endType === 'after_count' ? { count: targetCount } : {}),
    timezone,
    version: 2,
  };

  const occurrences: GeneratedOccurrence[] = uniqueDates.map((dateStr) => {
    const dow = getDayOfWeekFromDateStr(dateStr);
    const slot = resolveSlotForDay(dow, startTime, endTime, weekdaySlots);
    return {
      dateStr,
      weekday: dow,
      startTime: slot.startTime,
      endTime: slot.endTime,
      start_at: zonedDateTimeToUtcIso(dateStr, slot.startTime, timezone),
      end_at: zonedDateTimeToUtcIso(dateStr, slot.endTime, timezone),
    };
  });

  return {
    occurrences,
    recurrenceRule,
    truncatedByLimit,
  };
}

export function buildRecurrencePreviewText(
  input: RecurrenceGenerationInput,
  occurrenceCount: number,
): string {
  if (input.frequency === 'none') {
    return `محاضرة لمرة واحدة يوم ${input.startDate} من ${formatArabicClockTime(input.startTime)} إلى ${formatArabicClockTime(input.endTime)}.`;
  }

  const days =
    input.weekdays && input.weekdays.length > 0
      ? input.weekdays
      : [getDayOfWeekFromDateStr(input.startDate)];

  let cadencePhrase = '';
  if (input.frequency === 'daily') {
    cadencePhrase = `ستتكرر محاضرتك يومياً الساعة ${formatArabicClockTime(input.startTime)}`;
  } else if (input.frequency === 'monthly') {
    cadencePhrase = `ستتكرر محاضرتك شهرياً الساعة ${formatArabicClockTime(input.startTime)}`;
  } else {
    // Group weekdays that share the same start/end time for a clean, readable Arabic preview
    const bySlot = new Map<string, number[]>();
    for (const d of days) {
      const slot = resolveSlotForDay(d, input.startTime, input.endTime, input.weekdaySlots);
      const key = `${slot.startTime}|${slot.endTime}`;
      bySlot.set(key, [...(bySlot.get(key) ?? []), d]);
    }

    const prefix = input.frequency === 'biweekly' ? 'كل أسبوعين أيام' : 'كل';
    const parts = Array.from(bySlot.entries()).map(([key, groupDays]) => {
      const [s, e] = key.split('|');
      const names = groupDays.map((d) => ARABIC_WEEKDAYS_FULL[d]).join(' و');
      return `${names} (${formatArabicClockTime(s)} – ${formatArabicClockTime(e)})`;
    });

    cadencePhrase = `ستتكرر محاضرتك ${prefix} ${parts.join('، و')}`;
  }

  const endPhrase =
    input.endType === 'never'
      ? ` — بدون تاريخ انتهاء (يتم جدولة ${occurrenceCount} موعداً تلقائياً)`
      : input.endType === 'after_count'
        ? ` — بإجمالي ${occurrenceCount} محاضرة`
        : ` حتى ${input.until} (${occurrenceCount} محاضرة)`;

  return `${cadencePhrase}${endPhrase}.`;
}

export function formatRecurrenceSummary(rule: RecurrenceRule | null | undefined): string {
  if (!rule) return 'لا يتكرر';

  const endSuffix =
    rule.endType === 'never'
      ? ' (مستمر)'
      : rule.endType === 'after_count' && rule.count
        ? ` (${rule.count} محاضرة)`
        : ` حتى ${rule.until}`;

  switch (rule.frequency) {
    case 'daily':
      return `يومياً${endSuffix}`;
    case 'monthly':
      return `شهرياً${endSuffix}`;
    case 'weekly':
      if (rule.weekdays && rule.weekdays.length > 0) {
        const days = rule.weekdays.map((d) => ARABIC_WEEKDAYS_SHORT[d]).join('، ');
        return `أسبوعياً (${days})${endSuffix}`;
      }
      return `أسبوعياً${endSuffix}`;
    case 'biweekly':
      return `كل أسبوعين${endSuffix}`;
    case 'custom_weekdays': {
      const days = (rule.weekdays ?? [])
        .map((d) => ARABIC_WEEKDAYS_SHORT[d] ?? '')
        .filter(Boolean)
        .join('، ');
      return days ? `أيام (${days})${endSuffix}` : `تكرار مخصص${endSuffix}`;
    }
    default:
      return 'تكرار مخصص';
  }
}
