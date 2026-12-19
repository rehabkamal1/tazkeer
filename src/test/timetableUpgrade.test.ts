import { describe, expect, it } from 'vitest';
import {
  AGENDA_WINDOW_DAYS,
  filterCalendarLectures,
  getCalendarRangeUtc,
} from '@/features/calendar/utils/calendarLayout';
import {
  computeDashboardStatistics,
  resolveLectureReminderStatus,
} from '@/features/dashboard/utils/dashboardStats';
import { detectScheduleConflicts } from '@/features/lectures/utils/conflictDetection';
import {
  buildRecurrencePreviewText,
  generateRecurrenceOccurrences,
} from '@/features/lectures/utils/recurrence';
import type { LectureWithSubject, UserNotificationSettings } from '@/types/database';
import { utcIsoToZonedParts } from '@/utils/dateTime';

function makeLecture(overrides: Partial<LectureWithSubject> = {}): LectureWithSubject {
  return {
    id: 'lec-default',
    user_id: 'u1',
    subject_id: 'sub-math',
    title: 'التفاضل والتكامل',
    instructor: 'د. أحمد منصور',
    description: null,
    meeting_url: 'https://meet.google.com/abc-defg-hij',
    start_at: '2026-12-20T08:00:00.000Z', // 10:00 Cairo
    end_at: '2026-12-20T10:00:00.000Z', // 12:00 Cairo
    color: '#7251E8',
    status: 'upcoming',
    recurrence_rule: null,
    recurrence_group_id: null,
    is_recurrence_exception: false,
    reminder_overrides: null,
    created_at: '2026-12-19T10:00:00.000Z',
    updated_at: '2026-12-19T10:00:00.000Z',
    subject: {
      id: 'sub-math',
      name: 'الرياضيات',
      color: '#7251E8',
      instructor: 'د. أحمد منصور',
      is_active: true,
    },
    ...overrides,
  };
}

describe('ترقية الجدول الدراسي الذكي وتجربة الجدولة (Academic Timetable Upgrade)', () => {
  it('يدعم تكرار أيام أسبوع متعددة بمواعيد مختلفة لكل يوم (الأحد/الثلاثاء/الخميس) بدقة توقيت القاهرة', () => {
    // 2026-12-20 is Sunday (0), 2026-12-22 is Tuesday (2), 2026-12-24 is Thursday (4)
    const result = generateRecurrenceOccurrences({
      startDate: '2026-12-20',
      startTime: '10:00',
      endTime: '12:00',
      timezone: 'Africa/Cairo',
      frequency: 'weekly',
      weekdays: [0, 2, 4],
      weekdaySlots: {
        0: { startTime: '10:00', endTime: '12:00' },
        2: { startTime: '10:00', endTime: '12:00' },
        4: { startTime: '14:00', endTime: '16:00' },
      },
      endType: 'after_count',
      count: 6,
    });

    expect(result.occurrences).toHaveLength(6);
    expect(result.occurrences.map((o) => o.dateStr)).toEqual([
      '2026-12-20',
      '2026-12-22',
      '2026-12-24',
      '2026-12-27',
      '2026-12-29',
      '2026-12-31',
    ]);

    // Check Thursday has 14:00 - 16:00 Cairo time (12:00Z - 14:00Z)
    const firstThursday = result.occurrences[2];
    expect(utcIsoToZonedParts(firstThursday.start_at, 'Africa/Cairo').timeStr).toBe('14:00');
    expect(utcIsoToZonedParts(firstThursday.end_at, 'Africa/Cairo').timeStr).toBe('16:00');

    // Check Sunday has 10:00 - 12:00 Cairo time
    const firstSunday = result.occurrences[0];
    expect(utcIsoToZonedParts(firstSunday.start_at, 'Africa/Cairo').timeStr).toBe('10:00');
    expect(utcIsoToZonedParts(firstSunday.end_at, 'Africa/Cairo').timeStr).toBe('12:00');

    // Preview text should reflect Arabic weekday names and count
    const preview = buildRecurrencePreviewText(
      {
        frequency: 'weekly',
        startDate: '2026-12-20',
        startTime: '10:00',
        endTime: '12:00',
        timezone: 'Africa/Cairo',
        weekdays: [0, 2, 4],
        weekdaySlots: {
          0: { startTime: '10:00', endTime: '12:00' },
          2: { startTime: '10:00', endTime: '12:00' },
          4: { startTime: '14:00', endTime: '16:00' },
        },
        endType: 'after_count',
        count: 6,
      },
      result.occurrences.length,
    );
    expect(preview).toContain('الأحد');
    expect(preview).toContain('الثلاثاء');
    expect(preview).toContain('الخميس');
    expect(preview).toContain('6');
  });

  it('يدعم التكرار الشهري وخيار التكرار المستمر (never) بحد أقصى آمن', () => {
    const monthly = generateRecurrenceOccurrences({
      startDate: '2026-01-31',
      startTime: '09:00',
      endTime: '10:00',
      timezone: 'Africa/Cairo',
      frequency: 'monthly',
      endType: 'after_count',
      count: 3,
    });
    // Jan 31 -> Feb 28 (clamped safely) -> Mar 31
    expect(monthly.occurrences.map((o) => o.dateStr)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);

    const neverEnds = generateRecurrenceOccurrences({
      startDate: '2026-12-20',
      startTime: '10:00',
      endTime: '11:00',
      timezone: 'Africa/Cairo',
      frequency: 'weekly',
      endType: 'never',
    });
    expect(neverEnds.occurrences.length).toBeGreaterThan(10);
    expect(neverEnds.recurrenceRule?.endType).toBe('never');
  });

  it('يكتشف تعارض الأوقات وتكرار الجداول المتشابهة بدقة', () => {
    const existing = [
      makeLecture({
        id: 'lec-existing-1',
        title: 'التفاضل والتكامل',
        subject_id: 'sub-math',
        start_at: '2026-12-20T08:00:00.000Z', // 10:00-12:00 Cairo
        end_at: '2026-12-20T10:00:00.000Z',
        recurrence_group_id: 'grp-1',
      }),
      makeLecture({
        id: 'lec-cancelled',
        title: 'محاضرة ملغاة',
        status: 'cancelled',
        start_at: '2026-12-20T08:00:00.000Z',
        end_at: '2026-12-20T10:00:00.000Z',
      }),
    ];

    const check = detectScheduleConflicts({
      candidates: [
        {
          dateStr: '2026-12-20',
          start_at: '2026-12-20T08:00:00.000Z', // exact same slot -> overlap + likely duplicate
          end_at: '2026-12-20T10:00:00.000Z',
        },
      ],
      existingLectures: existing,
      candidateTitle: 'التفاضل والتكامل',
      candidateSubjectId: 'sub-math',
      timezone: 'Africa/Cairo',
    });

    expect(check.hasConflicts).toBe(true);
    // Cancelled lecture must NOT trigger conflict
    expect(check.conflicts).toHaveLength(1);
    expect(check.conflicts[0].existingLecture.id).toBe('lec-existing-1');
    expect(check.conflicts[0].isLikelyDuplicate).toBe(true);
    expect(check.duplicateCount).toBe(1);

    // Partial time overlap with different subject -> conflict without duplicate flag
    const partialOverlap = detectScheduleConflicts({
      candidates: [
        {
          dateStr: '2026-12-20',
          start_at: '2026-12-20T09:00:00.000Z',
          end_at: '2026-12-20T11:00:00.000Z',
        },
      ],
      existingLectures: existing,
      candidateTitle: 'فيزياء حديثة',
      candidateSubjectId: 'sub-phys',
      timezone: 'Africa/Cairo',
    });
    expect(partialOverlap.hasConflicts).toBe(true);
    expect(partialOverlap.duplicateCount).toBe(0);

    // Editing the same lecture should exclude itself from conflict check
    const selfEditCheck = detectScheduleConflicts({
      candidates: [
        {
          dateStr: '2026-12-20',
          start_at: '2026-12-20T08:00:00.000Z',
          end_at: '2026-12-20T10:00:00.000Z',
        },
      ],
      existingLectures: existing,
      excludeLectureIds: ['lec-existing-1'],
    });
    expect(selfEditCheck.hasConflicts).toBe(false);
  });

  it('يدعم وضع الأجندة (14 يوماً) وتصفية الجدول حسب المادة والحالة والمحاضر', () => {
    const agendaRange = getCalendarRangeUtc('agenda', '2026-12-20', 'Africa/Cairo');
    expect(agendaRange.dates).toHaveLength(AGENDA_WINDOW_DAYS);
    expect(agendaRange.dates[0]).toBe('2026-12-20');

    const nowMs = new Date('2026-12-20T09:00:00.000Z').getTime();
    const list: LectureWithSubject[] = [
      makeLecture({
        id: 'l1',
        subject_id: 'sub-math',
        instructor: 'د. أحمد منصور',
        status: 'upcoming',
        start_at: '2026-12-20T10:00:00.000Z',
        end_at: '2026-12-20T11:00:00.000Z',
      }),
      makeLecture({
        id: 'l2',
        subject_id: 'sub-phys',
        instructor: 'د. سارة علي',
        status: 'completed',
        start_at: '2026-12-20T06:00:00.000Z',
        end_at: '2026-12-20T07:00:00.000Z',
      }),
    ];

    expect(
      filterCalendarLectures(
        list,
        { subjectId: 'sub-math', status: 'upcoming', instructor: 'د. أحمد منصور' },
        nowMs,
      ).map((l) => l.id),
    ).toEqual(['l1']);

    expect(
      filterCalendarLectures(
        list,
        { subjectId: 'all', status: 'completed', instructor: 'all' },
        nowMs,
      ).map((l) => l.id),
    ).toEqual(['l2']);
  });

  it('يحسب إحصائيات أجندة اليوم واليوم المجدول التالي وحالة التذكيرات بدقة', () => {
    const nowMs = new Date('2026-12-20T11:00:00.000Z').getTime(); // 13:00 Cairo
    const lectures: LectureWithSubject[] = [
      makeLecture({
        id: 'today-done',
        start_at: '2026-12-20T07:00:00.000Z', // 09:00-10:00 Cairo (already ended)
        end_at: '2026-12-20T08:00:00.000Z',
        status: 'upcoming',
      }),
      makeLecture({
        id: 'today-remaining',
        start_at: '2026-12-20T13:00:00.000Z', // 15:00-16:00 Cairo
        end_at: '2026-12-20T14:00:00.000Z',
        status: 'upcoming',
      }),
      makeLecture({
        id: 'future-day-1',
        start_at: '2026-12-22T08:00:00.000Z',
        end_at: '2026-12-22T09:00:00.000Z',
        status: 'upcoming',
      }),
    ];

    const stats = computeDashboardStatistics(lectures, 'Africa/Cairo', nowMs);
    expect(stats.todayCount).toBe(2);
    expect(stats.todayCompletedCount).toBe(1);
    expect(stats.todayRemainingCount).toBe(1);
    expect(stats.nextLecture?.id).toBe('today-remaining');
    expect(stats.nextScheduledDay?.dateStr).toBe('2026-12-22');
    expect(stats.nextScheduledDay?.lectures).toHaveLength(1);

    const settings: UserNotificationSettings = {
      id: 's1',
      user_id: 'u1',
      notifications_enabled: true,
      reminder_60_minutes: true,
      reminder_30_minutes: true,
      reminder_10_minutes: true,
      reminder_at_start: false,
      reminder_after_start: false,
      custom_reminder_minutes: [],
      timezone: 'Africa/Cairo',
      created_at: '2026-12-19T00:00:00Z',
      updated_at: '2026-12-19T00:00:00Z',
    };

    expect(resolveLectureReminderStatus(lectures[1], settings)).toEqual({
      active: true,
      isCustom: false,
      label: 'تذكير مفعّل (3)',
    });

    const disabledOverride = makeLecture({
      reminder_overrides: { use_defaults: false, enabled: false, offsets_minutes: [] },
    });
    expect(resolveLectureReminderStatus(disabledOverride, settings)).toEqual({
      active: false,
      isCustom: true,
      label: 'التذكير موقوف',
    });
  });
});
