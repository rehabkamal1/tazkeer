import { z } from 'zod';

const emailField = z
  .string()
  .trim()
  .min(1, 'يرجى إدخال البريد الإلكتروني')
  .email('يرجى إدخال بريد إلكتروني صحيح');

const strongPasswordField = z
  .string()
  .min(8, 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل')
  .max(72, 'كلمة المرور طويلة جداً (الحد الأقصى 72 حرفاً)')
  .regex(/[A-Za-z\u0600-\u06FF]/, 'يجب أن تحتوي كلمة المرور على حرف واحد على الأقل')
  .regex(/[0-9]/, 'يجب أن تحتوي كلمة المرور على رقم واحد على الأقل');

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'يجب أن يتكون الاسم الكامل من حرفين على الأقل')
      .max(80, 'الاسم الكامل يجب ألا يتجاوز 80 حرفاً'),
    email: emailField,
    password: strongPasswordField,
    confirmPassword: z.string().min(1, 'يرجى تأكيد كلمة المرور'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'كلمتا المرور غير متطابقتين',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'يرجى إدخال كلمة المرور'),
  rememberMe: z.boolean().default(true),
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z
  .object({
    password: strongPasswordField,
    confirmPassword: z.string().min(1, 'يرجى تأكيد كلمة المرور الجديدة'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'كلمتا المرور غير متطابقتين',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3;
  label: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: '' };
  }

  let points = 0;
  if (password.length >= 8) points += 1;
  if (/[A-Za-z\u0600-\u06FF]/.test(password) && /[0-9]/.test(password)) points += 1;
  if (password.length >= 12 || /[^A-Za-z0-9\u0600-\u06FF]/.test(password)) points += 1;

  if (points <= 1) return { score: 1, label: 'ضعيفة' };
  if (points === 2) return { score: 2, label: 'متوسطة' };
  return { score: 3, label: 'قوية' };
}
