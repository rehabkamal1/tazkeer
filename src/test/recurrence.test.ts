import { describe, expect, it } from 'vitest';
import {
  MAX_RECURRENCE_OCCURRENCES,
  formatRecurrenceSummary,
  generateRecurrenceOccurrences,
} from '@/features/lectures/utils/recurrence';

describe('محرك تكرار المحاضرات (Recurrence Engine)', () => {
  it('ينشئ محاضرة واحدة فقط عند اختيار عدم التكرار', () => {
    const result = generateRecurrenceOccurrences({
      startDate: '2026-12-20',
      startTime: '09:00',
      endTime: '10:30',
      timezone: 'Africa/Cairo',
      frequency: 'none',
    });

    expect(result.occurrences).toHaveLength(1);
    expect(result.recurrenceRule).toBeNull();
    expect(result.truncatedByLimit).toBe(false);
    expect(result.occurrences[0].start_at).toBe('2026-12-20T07:00:00.000Z');
  });

  it('يدعم التكرار اليومي والأسبوعي وكل أسبوعين بدقة دون تكرار عشوائي', () => {
    const daily = generateRecurrenceOccurrences({
      startDate: '2026-12-20',
      startTime: '10:00',
      endTime: '11:00',
      timezone: 'Africa/Cairo',
      frequency: 'daily',
      until: '2026-12-24',
    });
    expect(daily.occurrences.map((o) => o.dateStr)).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
    ]);
    expect(daily.recurrenceRule?.frequency).toBe('daily');
    expect(daily.recurrenceRule?.version).toBe(2);

    const weekly = generateRecurrenceOccurrences({
      startDate: '2026-12-20',
      startTime: '10:00',
      endTime: '11:00',
      timezone: 'Africa/Cairo',
      frequency: 'weekly',
      until: '2027-01-10',
    });
    expect(weekly.occurrences.map((o) => o.dateStr)).toEqual([
      '2026-12-20',
      '2026-12-27',
      '2027-01-03',
      '2027-01-10',
    ]);

    const biweekly = generateRecurrenceOccurrences({
      startDate: '2026-12-20',
      startTime: '10:00',
      endTime: '11:00',
      timezone: 'Africa/Cairo',
      frequency: 'biweekly',
      until: '2027-01-20',
    });
    expect(biweekly.occurrences.map((o) => o.dateStr)).toEqual([
      '2026-12-20',
      '2027-01-03',
      '2027-01-17',
    ]);
    expect(biweekly.recurrenceRule?.interval).toBe(2);
  });

  it('يدعم التكرار لأيام محددة من الأسبوع مع صياغة وصف عربي صحيح', () => {
    // 2026-12-19 is Saturday (6), 2026-12-21 is Monday (1), 2026-12-23 is Wednesday (3)
    const custom = generateRecurrenceOccurrences({
      startDate: '2026-12-19',
      startTime: '18:00',
      endTime: '19:30',
      timezone: 'Africa/Cairo',
      frequency: 'custom_weekdays',
      weekdays: [6, 1, 3],
      until: '2026-12-26',
    });

    expect(custom.occurrences.map((o) => o.dateStr)).toEqual([
      '2026-12-19',
      '2026-12-21',
      '2026-12-23',
      '2026-12-26',
    ]);
    expect(formatRecurrenceSummary(custom.recurrenceRule)).toContain('سبت');
  });

  it('يطبق الحد الأقصى الآمن لمنع إنشاء سجلات مكررة غير منضبطة', () => {
    const longRange = generateRecurrenceOccurrences({
      startDate: '2026-01-01',
      startTime: '09:00',
      endTime: '10:00',
      timezone: 'Africa/Cairo',
      frequency: 'daily',
      until: '2026-12-31',
    });

    expect(longRange.occurrences).toHaveLength(MAX_RECURRENCE_OCCURRENCES);
    expect(longRange.truncatedByLimit).toBe(true);
  });
});
