import { z } from 'zod';
import { DEFAULT_LECTURE_COLOR } from '@/utils/colors';

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'يرجى إدخال اسم المادة')
    .max(80, 'اسم المادة يجب ألا يتجاوز 80 حرفاً'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'يرجى اختيار لون صحيح')
    .default(DEFAULT_LECTURE_COLOR),
});

export type SubjectFormValues = z.infer<typeof subjectSchema>;
