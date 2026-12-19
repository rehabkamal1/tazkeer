import { describe, expect, it } from 'vitest';
import { lectureFormSchema } from '@/features/lectures/schemas/lectureSchema';
import {
  detectDeviceName,
  formatReminderTypeLabel,
  urlBase64ToUint8Array,
} from '@/features/notifications/utils/pushBrowser';

describe('أدوات إشعارات الويب (Web Push) والتذكيرات الذكية', () => {
  it('يحوّل مفتاح VAPID العام من Base64URL إلى Uint8Array بشكل صحيح', () => {
    // 4 bytes = [0x04, 0x01, 0x02, 0x03] -> base64url "BAECAw"
    const bytes = urlBase64ToUint8Array('BAECAw');
    expect(Array.from(bytes)).toEqual([4, 1, 2, 3]);
  });

  it('يميز اسم الجهاز والمتصفح بدقة للعرض في إدارة الأجهزة', () => {
    expect(
      detectDeviceName(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome — Android');

    expect(
      detectDeviceName(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari — iPhone');

    expect(
      detectDeviceName(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      ),
    ).toBe('Microsoft Edge — Windows');
  });

  it('يعرض التسميات العربية الصحيحة لجميع أنواع التذكيرات', () => {
    expect(formatReminderTypeLabel('before_60')).toBe('قبل 60 دقيقة');
    expect(formatReminderTypeLabel('before_30')).toBe('قبل 30 دقيقة');
    expect(formatReminderTypeLabel('before_10')).toBe('قبل 10 دقائق');
    expect(formatReminderTypeLabel('at_start')).toBe('عند بدء المحاضرة');
    expect(formatReminderTypeLabel('after_10')).toBe('متابعة بعد 10 دقائق');
    expect(formatReminderTypeLabel('custom_before_45')).toBe('قبل 45 دقيقة');
    expect(formatReminderTypeLabel('snooze_1734640000')).toBe('تذكير مؤجّل');
  });

  it('يتحقق من تخصيص التذكيرات على مستوى المحاضرة (Per-lecture overrides)', () => {
    const parsed = lectureFormSchema.safeParse({
      title: 'أمن المعلومات',
      date: '2026-12-22',
      startTime: '14:00',
      endTime: '15:30',
      meetingUrl: 'https://zoom.us/j/999888777',
      color: '#7251E8',
      status: 'upcoming',
      recurrenceFrequency: 'none',
      recurrenceWeekdays: [],
      recurrenceUntil: '',
      reminderUseDefaults: false,
      reminderEnabled: true,
      reminderOffsets: [-30, -10, 0, 10],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.reminderUseDefaults).toBe(false);
      expect(parsed.data.reminderOffsets).toEqual([-30, -10, 0, 10]);
    }
  });
});
