import { z } from 'zod';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'يجب أن يتكون الاسم الكامل من حرفين على الأقل')
    .max(80, 'الاسم الكامل يجب ألا يتجاوز 80 حرفاً'),
  timezone: z
    .string()
    .trim()
    .min(2, 'يرجى اختيار المنطقة الزمنية')
    .default(DEFAULT_TIMEZONE),
});

export type ProfileUpdateFormValues = z.infer<typeof profileUpdateSchema>;
