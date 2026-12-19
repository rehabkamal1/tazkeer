import { describe, expect, it } from 'vitest';
import { getArabicAuthError } from '@/utils/authErrors';

describe('ترجمة أخطاء المصادقة إلى العربية', () => {
  it('يترجم خطأ بيانات الدخول غير الصحيحة', () => {
    expect(getArabicAuthError({ message: 'Invalid login credentials' })).toContain(
      'البريد الإلكتروني أو كلمة المرور غير صحيحة',
    );
  });

  it('يترجم خطأ عدم تفعيل البريد الإلكتروني', () => {
    expect(getArabicAuthError({ message: 'Email not confirmed' })).toContain(
      'لم يتم تفعيل بريدك الإلكتروني',
    );
  });

  it('يترجم خطأ البريد المسجل مسبقاً', () => {
    expect(getArabicAuthError({ message: 'User already registered' })).toContain('مسجل بالفعل');
  });

  it('يترجم خطأ كثرة المحاولات', () => {
    expect(getArabicAuthError({ status: 429, message: 'Too many requests' })).toContain(
      'محاولات كثيرة',
    );
  });
});
