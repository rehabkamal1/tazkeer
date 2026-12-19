import { describe, expect, it } from 'vitest';
import { computeDayOverlapLayout } from '@/features/calendar/utils/calendarLayout';
import { computeDashboardStatistics } from '@/features/dashboard/utils/dashboardStats';
import { lectureFormSchema } from '@/features/lectures/schemas/lectureSchema';
import type { LectureWithSubject } from '@/types/database';

function makeLecture(overrides: Partial<LectureWithSubject>): LectureWithSubject {
  return {
    id: overrides.id ?? 'lec-1',
    user_id: 'user-1',
    subject_id: null,
    title: overrides.title ?? 'محاضرة تجريبية',
    instructor: overrides.instructor ?? 'د. أحمد',
    description: null,
    meeting_url: overrides.meeting_url ?? 'https://meet.google.com/abc-defg-hij',
    start_at: overrides.start_at ?? '2026-12-19T08:00:00.000Z',
    end_at: overrides.end_at ?? '2026-12-19T09:30:00.000Z',
    color: '#7657E8',
    status: overrides.status ?? 'upcoming',
    recurrence_rule: null,
    recurrence_group_id: null,
    reminder_overrides: null,
    created_at: overrides.created_at ?? '2026-12-19T07:00:00.000Z',
    updated_at: '2026-12-19T07:00:00.000Z',
    subject: null,
    ...overrides,
  };
}

describe('التحقق من نماذج المحاضرات وتخطيط التقويم وإحصائيات لوحة التحكم', () => {
  it('يرفض وقت نهاية يسبق أو يساوي وقت البداية ويرفض روابط غير آمنة', () => {
    const badTime = lectureFormSchema.safeParse({
      title: 'خوارزميات',
      date: '2026-12-20',
      startTime: '12:00',
      endTime: '11:00',
      meetingUrl: 'https://zoom.us/j/12345',
      color: '#7657E8',
      status: 'upcoming',
      recurrenceFrequency: 'none',
      recurrenceWeekdays: [],
      recurrenceUntil: '',
    });
    expect(badTime.success).toBe(false);

    const badUrl = lectureFormSchema.safeParse({
      title: 'خوارزميات',
      date: '2026-12-20',
      startTime: '10:00',
      endTime: '11:00',
      meetingUrl: 'javascript:alert(1)',
      color: '#7657E8',
      status: 'upcoming',
      recurrenceFrequency: 'none',
      recurrenceWeekdays: [],
      recurrenceUntil: '',
    });
    expect(badUrl.success).toBe(false);

    const valid = lectureFormSchema.safeParse({
      title: 'خوارزميات متقدمة',
      date: '2026-12-20',
      startTime: '10:00',
      endTime: '11:30',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      color: '#7657E8',
      status: 'upcoming',
      recurrenceFrequency: 'weekly',
      recurrenceWeekdays: [],
      recurrenceUntil: '2027-01-20',
    });
    expect(valid.success).toBe(true);
  });

  it('يرتّب المحاضرات المتداخلة في التقويم داخل أعمدة منفصلة دون تغطية', () => {
    const overlapping = [
      makeLecture({
        id: 'a',
        start_at: '2026-12-19T08:00:00.000Z', // 10:00 Cairo
        end_at: '2026-12-19T10:00:00.000Z', // 12:00 Cairo
      }),
      makeLecture({
        id: 'b',
        start_at: '2026-12-19T09:00:00.000Z', // 11:00 Cairo (overlaps with a)
        end_at: '2026-12-19T10:30:00.000Z', // 12:30 Cairo
      }),
      makeLecture({
        id: 'c',
        start_at: '2026-12-19T12:00:00.000Z', // 14:00 Cairo (separate cluster)
        end_at: '2026-12-19T13:00:00.000Z',
      }),
    ];

    const layout = computeDayOverlapLayout(overlapping, 'Africa/Cairo');
    const a = layout.find((x) => x.lecture.id === 'a')!;
    const b = layout.find((x) => x.lecture.id === 'b')!;
    const c = layout.find((x) => x.lecture.id === 'c')!;

    expect(a.totalColumns).toBe(2);
    expect(b.totalColumns).toBe(2);
    expect(a.column).not.toBe(b.column);
    expect(c.totalColumns).toBe(1);
    expect(c.column).toBe(0);
  });

  it('يحسب إحصائيات لوحة التحكم الحقيقية بدقة وفق توقيت القاهرة', () => {
    // Current instant: 2026-12-19 10:00 Cairo (08:00 UTC)
    const nowMs = new Date('2026-12-19T08:00:00.000Z').getTime();

    const lectures = [
      // Past completed today (08:00-09:00 Cairo)
      makeLecture({
        id: 'past-today',
        title: 'محاضرة صباحية',
        start_at: '2026-12-19T06:00:00.000Z',
        end_at: '2026-12-19T07:00:00.000Z',
        status: 'completed',
      }),
      // Upcoming today (12:00-13:00 Cairo) -> should be nextLecture
      makeLecture({
        id: 'next-today',
        title: 'قواعد البيانات',
        start_at: '2026-12-19T10:00:00.000Z',
        end_at: '2026-12-19T11:00:00.000Z',
        status: 'upcoming',
      }),
      // Upcoming tomorrow
      makeLecture({
        id: 'tomorrow',
        title: 'شبكات الحاسوب',
        start_at: '2026-12-20T09:00:00.000Z',
        end_at: '2026-12-20T10:30:00.000Z',
        status: 'upcoming',
      }),
    ];

    const stats = computeDashboardStatistics(lectures, 'Africa/Cairo', nowMs);

    expect(stats.todayCount).toBe(2);
    expect(stats.totalUpcomingCount).toBe(2);
    expect(stats.completedCount).toBe(1);
    expect(stats.nextLecture?.id).toBe('next-today');
    expect(stats.recentLectures).toHaveLength(3);
  });
});
