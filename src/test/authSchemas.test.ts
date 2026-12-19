import { describe, expect, it } from 'vitest';
import {
  evaluatePasswordStrength,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/features/auth/schemas/authSchemas';
import { profileUpdateSchema } from '@/features/profile/schemas/profileSchema';

describe('مخططات التحقق (Zod Schemas)', () => {
  it('يقبل بيانات تسجيل صحيحة ويرفض عدم تطابق كلمة المرور', () => {
    const valid = registerSchema.safeParse({
      fullName: 'أحمد محمود',
      email: 'ahmed@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    expect(valid.success).toBe(true);

    const mismatch = registerSchema.safeParse({
      fullName: 'أحمد محمود',
      email: 'ahmed@example.com',
      password: 'Password123',
      confirmPassword: 'Password456',
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0].message).toContain('غير متطابقتين');
    }
  });

  it('يرفض كلمة مرور قصيرة أو بدون أرقام عند التسجيل', () => {
    const shortPwd = registerSchema.safeParse({
      fullName: 'سارة علي',
      email: 'sara@example.com',
      password: 'abc1',
      confirmPassword: 'abc1',
    });
    expect(shortPwd.success).toBe(false);

    const noNumber = registerSchema.safeParse({
      fullName: 'سارة علي',
      email: 'sara@example.com',
      password: 'OnlyLettersPassword',
      confirmPassword: 'OnlyLettersPassword',
    });
    expect(noNumber.success).toBe(false);
  });

  it('يتحقق من بيانات تسجيل الدخول واستعادة وتعيين كلمة المرور', () => {
    expect(
      loginSchema.safeParse({
        email: 'user@example.com',
        password: 'Password1',
        rememberMe: true,
      }).success,
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: 'not-an-email',
        password: '',
        rememberMe: false,
      }).success,
    ).toBe(false);

    expect(forgotPasswordSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: 'invalid' }).success).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: 'NewPassword9',
        confirmPassword: 'NewPassword9',
      }).success,
    ).toBe(true);
  });

  it('يتحقق من تحديث الملف الشخصي وتقييم قوة كلمة المرور', () => {
    expect(
      profileUpdateSchema.safeParse({
        fullName: 'يوسف حسن',
        timezone: 'Africa/Cairo',
      }).success,
    ).toBe(true);

    expect(
      profileUpdateSchema.safeParse({
        fullName: 'أ',
        timezone: 'Africa/Cairo',
      }).success,
    ).toBe(false);

    expect(evaluatePasswordStrength('').score).toBe(0);
    expect(evaluatePasswordStrength('abc').score).toBe(1);
    expect(evaluatePasswordStrength('Pass1234').score).toBe(2);
    expect(evaluatePasswordStrength('StrongPass123!').score).toBe(3);
  });
});
