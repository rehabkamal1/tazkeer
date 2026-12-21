import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail, RefreshCw, ShieldCheck, User, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordStrengthMeter } from '@/features/auth/components/PasswordStrengthMeter';
import {
  registerSchema,
  type RegisterFormValues,
} from '@/features/auth/schemas/authSchemas';
import {
  resendVerificationEmail,
  signUpWithEmail,
} from '@/features/auth/services/authService';
import { AuthLayout } from '@/layouts/AuthLayout';
import { usePlatformStatusQuery } from '@/hooks/usePlatformStatus';
import { getArabicAuthError } from '@/utils/authErrors';

export function RegisterPage() {
  const navigate = useNavigate();
  const { data: platformStatus } = usePlatformStatusQuery();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = watch('password');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const result = await signUpWithEmail({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      });

      if (result.requiresEmailVerification) {
        setVerificationEmail(values.email.trim().toLowerCase());
        setCooldown(60);
        return;
      }

      navigate('/dashboard', { replace: true });
    } catch (error) {
      setServerError(getArabicAuthError(error));
    }
  };

  const handleResend = async () => {
    if (!verificationEmail || cooldown > 0) return;
    setIsResending(true);
    setResendMessage(null);
    setResendError(null);
    try {
      await resendVerificationEmail(verificationEmail);
      setResendMessage('تم إعادة إرسال رسالة التفعيل إلى بريدك الإلكتروني بنجاح.');
      setCooldown(60);
    } catch (error) {
      setResendError(getArabicAuthError(error));
    } finally {
      setIsResending(false);
    }
  };

  if (platformStatus && !platformStatus.allow_new_registrations) {
    return (
      <AuthLayout
        title="التسجيل مغلق مؤقتاً"
        subtitle="أوقفت إدارة المنصة إنشاء الحسابات الجديدة مؤقتاً"
      >
        <div className="space-y-4 text-center">
          <Alert variant="warning" className="text-right">
            التسجيل غير متاح حالياً. إذا كان لديك حساب بالفعل يمكنك تسجيل الدخول مباشرة، أو
            التواصل مع الدعم الفني عبر {platformStatus.support_email}.
          </Alert>
          <Link to="/login" className="block">
            <Button variant="primary" fullWidth>
              الانتقال إلى تسجيل الدخول
            </Button>
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (verificationEmail) {
    return (
      <AuthLayout
        title="تأكيد البريد الإلكتروني"
        subtitle="خطوة واحدة أخيرة لتفعيل حسابك في تذكير"
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-primary-50 text-primary dark:bg-primary/20 dark:text-secondary">
            <Mail className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-extrabold text-dark dark:text-white">
              تم إنشاء حسابك بنجاح!
            </h2>
            <p className="text-sm leading-relaxed text-dark/70 dark:text-white/70">
              أرسلنا رابط التفعيل إلى بريدك الإلكتروني:
            </p>
            <p
              dir="ltr"
              className="inline-block rounded-xl bg-primary-50/80 px-3.5 py-1.5 text-sm font-bold text-primary dark:bg-dark-elevated dark:text-secondary"
            >
              {verificationEmail}
            </p>
            <p className="text-xs leading-relaxed text-dark/60 dark:text-white/60">
              افتح رسالة التفعيل واضغط على الرابط لتأكيد حسابك والانتقال مباشرة إلى لوحة التحكم.
              تحقّق أيضاً من مجلد الرسائل غير المرغوب فيها (Spam) إن لم تجد الرسالة.
            </p>
          </div>

          {resendMessage && (
            <Alert variant="success" className="text-right">
              {resendMessage}
            </Alert>
          )}
          {resendError && (
            <Alert variant="error" className="text-right">
              {resendError}
            </Alert>
          )}

          <div className="space-y-3 pt-2">
            <Button
              type="button"
              variant="outline"
              fullWidth
              isLoading={isResending}
              loadingText="جاري إعادة الإرسال..."
              disabled={cooldown > 0}
              onClick={handleResend}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              {cooldown > 0
                ? `إعادة إرسال رابط التفعيل بعد ${cooldown} ثانية`
                : 'إعادة إرسال رابط التفعيل'}
            </Button>

            <Link to="/login" className="block">
              <Button
                type="button"
                variant="primary"
                fullWidth
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                الانتقال إلى تسجيل الدخول
              </Button>
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="إنشاء حساب جديد"
      subtitle="أنشئ حسابك المجاني وابدأ بتنظيم محاضراتك وتنبيهاتك في موعدها"
      activeTab="register"
      footer={
        <>
          لديك حساب بالفعل؟{' '}
          <Link
            to="/login"
            className="font-extrabold text-primary hover:underline dark:text-lavender"
          >
            تسجيل الدخول
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Input
          label="الاسم الكامل"
          placeholder="مثال: أحمد محمد علي"
          autoComplete="name"
          startIcon={<User className="h-4 w-4" />}
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Input
          label="البريد الإلكتروني"
          type="email"
          dir="ltr"
          className="text-right"
          placeholder="name@example.com"
          autoComplete="email"
          startIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <div>
          <PasswordInput
            label="كلمة المرور"
            placeholder="8 أحرف على الأقل (أحرف وأرقام)"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordStrengthMeter password={passwordValue} />
        </div>

        <PasswordInput
          label="تأكيد كلمة المرور"
          placeholder="أعد كتابة كلمة المرور"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          loadingText="جاري إنشاء الحساب..."
          leftIcon={<UserPlus className="h-4 w-4" />}
          className="mt-2"
        >
          إنشاء حساب
        </Button>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-[11px] font-semibold text-dark/55 dark:text-white/55">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>مجاني بالكامل</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-primary dark:text-lavender" />
            <span>خصوصية وأمان لكل حساب</span>
          </span>
        </div>
      </form>
    </AuthLayout>
  );
}
