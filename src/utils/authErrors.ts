interface AuthLikeError {
  message?: string;
  code?: string;
  status?: number;
}

/**
 * Translates Supabase authentication and network errors into clear, friendly Arabic messages.
 */
export function getArabicAuthError(error: unknown): string {
  if (!error) {
    return 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.';
  }

  const err = error as AuthLikeError;
  const rawMessage = (err.message ?? '').toLowerCase();
  const code = (err.code ?? '').toLowerCase();

  if (
    rawMessage.includes('invalid login credentials') ||
    code === 'invalid_credentials'
  ) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مجدداً.';
  }

  if (
    rawMessage.includes('email not confirmed') ||
    code === 'email_not_confirmed'
  ) {
    return 'لم يتم تفعيل بريدك الإلكتروني بعد. يرجى فتح رسالة التفعيل المرسلة إلى بريدك أو إعادة إرسالها.';
  }

  if (
    rawMessage.includes('user already registered') ||
    rawMessage.includes('already been registered') ||
    code === 'user_already_exists' ||
    code === 'email_exists'
  ) {
    return 'هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول أو استعادة كلمة المرور.';
  }

  if (
    rawMessage.includes('password should be at least') ||
    code === 'weak_password'
  ) {
    return 'كلمة المرور ضعيفة جداً. يجب أن تتكون من 8 أحرف على الأقل وتحتوي على أحرف وأرقام.';
  }

  if (
    rawMessage.includes('same password') ||
    rawMessage.includes('new password should be different') ||
    code === 'same_password'
  ) {
    return 'يجب أن تكون كلمة المرور الجديدة مختلفة عن كلمة المرور الحالية.';
  }

  if (
    rawMessage.includes('rate limit') ||
    rawMessage.includes('too many requests') ||
    rawMessage.includes('for security purposes') ||
    err.status === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit'
  ) {
    return 'لقد قمت بمحاولات كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مجدداً.';
  }

  if (
    rawMessage.includes('invalid email') ||
    rawMessage.includes('unable to validate email') ||
    code === 'email_address_invalid'
  ) {
    return 'صيغة البريد الإلكتروني غير صالحة. يرجى إدخال بريد إلكتروني صحيح.';
  }

  if (
    rawMessage.includes('expired') ||
    rawMessage.includes('otp_expired') ||
    code === 'otp_expired'
  ) {
    return 'انتهت صلاحية الرابط أو رمز التحقق. يرجى طلب رابط جديد.';
  }

  if (
    rawMessage.includes('signup is disabled') ||
    code === 'signup_disabled'
  ) {
    return 'إنشاء الحسابات الجديدة معطل حالياً في إعدادات النظام.';
  }

  if (
    rawMessage.includes('failed to fetch') ||
    rawMessage.includes('network') ||
    rawMessage.includes('load failed')
  ) {
    return 'تعذّر الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت ثم المحاولة مرة أخرى.';
  }

  if (rawMessage.includes('supabase غير مهيأ') || rawMessage.includes('supabase')) {
    return 'إعدادات الاتصال بـ Supabase غير مكتملة. يرجى التحقق من متغيرات البيئة.';
  }

  return 'حدث خطأ أثناء تنفيذ العملية. يرجى المحاولة مرة أخرى.';
}
