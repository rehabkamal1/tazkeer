import { describe, expect, it } from 'vitest';
import {
  addDaysToDateStr,
  formatArabicCountdown,
  getDayOfWeekFromDateStr,
  getMonthGridDates,
  getWeekDates,
  utcIsoToZonedParts,
  zonedDateTimeToUtcIso,
} from '@/utils/dateTime';

describe('التواريخ والمنطقة الزمنية لمصر (Africa/Cairo)', () => {
  it('يحوّل التوقيت الشتوي لمصر (UTC+2) من وإلى UTC بدقة دون انزياح', () => {
    // 15 January is standard winter time in Egypt (UTC+2)
    const utcIso = zonedDateTimeToUtcIso('2026-01-15', '10:30', 'Africa/Cairo');
    expect(utcIso).toBe('2026-01-15T08:30:00.000Z');

    const back = utcIsoToZonedParts(utcIso, 'Africa/Cairo');
    expect(back.dateStr).toBe('2026-01-15');
    expect(back.timeStr).toBe('10:30');
    expect(back.minutesFromMidnight).toBe(630);
  });

  it('يحوّل التوقيت الصيفي لمصر (DST — UTC+3) بدقة دون أخطاء', () => {
    // 15 July is Daylight Saving Time in Egypt (UTC+3)
    const utcIso = zonedDateTimeToUtcIso('2026-07-15', '14:00', 'Africa/Cairo');
    expect(utcIso).toBe('2026-07-15T11:00:00.000Z');

    const back = utcIsoToZonedParts(utcIso, 'Africa/Cairo');
    expect(back.dateStr).toBe('2026-07-15');
    expect(back.timeStr).toBe('14:00');
  });

  it('يبني الأسبوع بدءاً من يوم السبت وحتى الجمعة بشكل صحيح', () => {
    const week = getWeekDates('2026-12-22'); // Tuesday
    expect(week).toHaveLength(7);
    expect(getDayOfWeekFromDateStr(week[0])).toBe(6); // Saturday
    expect(getDayOfWeekFromDateStr(week[6])).toBe(5); // Friday
    expect(week[0]).toBe('2026-12-19');
    expect(week[6]).toBe('2026-12-25');
  });

  it('يبني شبكة الشهر بمضاعفات 7 تبدأ بالسبت وتنتهي بالجمعة', () => {
    const grid = getMonthGridDates('2026-12-19');
    expect(grid.length % 7).toBe(0);
    expect(grid.length).toBeGreaterThanOrEqual(28);
    expect(getDayOfWeekFromDateStr(grid[0])).toBe(6);
    expect(getDayOfWeekFromDateStr(grid[grid.length - 1])).toBe(5);
  });

  it('يحسب إضافة الأيام والعدّ التنازلي بالعربية بشكل صحيح', () => {
    expect(addDaysToDateStr('2026-12-30', 3)).toBe('2027-01-02');

    const now = new Date('2026-12-19T10:00:00Z').getTime();
    expect(formatArabicCountdown('2026-12-19T12:30:00Z', now)).toBe('2 ساعة و 30 دقيقة');
    expect(formatArabicCountdown('2026-12-19T09:00:00Z', now)).toBe('تبدأ الآن');
  });
});
