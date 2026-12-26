import { z } from 'zod';
import { DEFAULT_LECTURE_COLOR } from '@/utils/colors';
import { compareDateStr } from '@/utils/dateTime';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const weekdaySlotSchema = z.object({
  startTime: z.string().regex(timeRegex, 'وقت بداية غير صحيح'),
  endTime: z.string().regex(timeRegex, 'وقت نهاية غير صحيح'),
});

export const lectureFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'يجب أن يتكون عنوان المحاضرة من حرفين على الأقل')
      .max(120, 'عنوان المحاضرة يجب ألا يتجاوز 120 حرفاً'),
    subjectId: z.string().optional().default(''),
    instructor: z
      .string()
      .trim()
      .max(80, 'اسم المحاضر يجب ألا يتجاوز 80 حرفاً')
      .optional()
      .default(''),
    date: z.string().regex(dateRegex, 'يرجى اختيار تاريخ صحيح للمحاضرة'),
    startTime: z.string().regex(timeRegex, 'يرجى تحديد وقت بداية صحيح'),
    endTime: z.string().regex(timeRegex, 'يرجى تحديد وقت نهاية صحيح'),
    meetingUrl: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((val) => !val || isSafeHttpUrl(val), {
        message: 'يرجى إدخال رابط اجتماع صحيح يبدأ بـ https:// أو http://',
      }),
    description: z
      .string()
      .trim()
      .max(1000, 'الوصف يجب ألا يتجاوز 1000 حرف')
      .optional()
      .default(''),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, 'يرجى اختيار لون صحيح')
      .default(DEFAULT_LECTURE_COLOR),
    status: z.enum(['upcoming', 'completed', 'cancelled']).default('upcoming'),
    recurrenceFrequency: z
      .enum(['none', 'daily', 'weekly', 'biweekly', 'custom_weekdays', 'monthly'])
      .default('none'),
    recurrenceWeekdays: z.array(z.number().int().min(0).max(6)).default([]),
    weekdaySlots: z.record(z.string(), weekdaySlotSchema).optional().default({}),
    recurrenceEndType: z.enum(['never', 'until_date', 'after_count']).default('until_date'),
    recurrenceUntil: z.string().optional().default(''),
    recurrenceCount: z.coerce.number().int().min(1).max(90).optional().default(12),
    reminderUseDefaults: z.boolean().default(true),
    reminderEnabled: z.boolean().default(true),
    reminderOffsets: z
      .array(z.number().int().min(-1440).max(60))
      .default([-60, -30, -10, 0]),
    alarmEnabled: z.boolean().default(true),
    alarmSoundEnabled: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (timeRegex.test(data.startTime) && timeRegex.test(data.endTime)) {
      if (data.endTime <= data.startTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'يجب أن يكون وقت النهاية بعد وقت البداية',
          path: ['endTime'],
        });
      }
    }

    if (data.recurrenceFrequency !== 'none') {
      if (data.recurrenceEndType === 'until_date') {
        if (!data.recurrenceUntil || !dateRegex.test(data.recurrenceUntil)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'يرجى تحديد تاريخ انتهاء التكرار',
            path: ['recurrenceUntil'],
          });
        } else if (
          dateRegex.test(data.date) &&
          compareDateStr(data.recurrenceUntil, data.date) < 0
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'تاريخ انتهاء التكرار يجب أن يكون مساوياً لتاريخ المحاضرة أو بعده',
            path: ['recurrenceUntil'],
          });
        }
      }

      if (
        data.recurrenceFrequency === 'custom_weekdays' &&
        data.recurrenceWeekdays.length === 0
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'يرجى اختيار يوم واحد على الأقل للتكرار المخصص',
          path: ['recurrenceWeekdays'],
        });
      }

      // Validate per-weekday custom slots if provided
      for (const day of data.recurrenceWeekdays) {
        const slot = data.weekdaySlots?.[String(day)];
        if (slot && slot.endTime <= slot.startTime) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'يجب أن يكون وقت النهاية بعد وقت البداية لكل يوم محدد',
            path: ['recurrenceWeekdays'],
          });
          break;
        }
      }
    }
  });

export type LectureFormValues = z.infer<typeof lectureFormSchema>;
