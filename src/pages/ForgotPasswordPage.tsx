import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2, Mail, RefreshCw, Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { requestPasswordReset } from '@/features/auth/services/authService';
import { AuthLayout } from '@/layouts/AuthLayout';
import { getArabicAuthError } from '@/utils/authErrors';

export function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      await requestPasswordReset(values.email);
      setSubmittedEmail(values.email.trim().toLowerCase());
      setCooldown(60);
    } catch (error) {
      setServerError(getArabicAuthError(error));
    }
  };

  const handleResend = async () => {
    if (!submittedEmail || cooldown > 0) return;
    setIsResending(true);
    setServerError(null);
    try {
      await requestPasswordReset(submittedEmail);
      setCooldown(60);
    } catch (error) {
      setServerError(getArabicAuthError(error));
    } finally {
      setIsResending(false);
    }
  };

  if (submittedEmail) {
    return (
      <AuthLayout
        title="تحقّق من بريدك الإلكتروني"
        subtitle="أرسلنا تعليمات إعادة تعيين كلمة المرور"
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-extrabold text-dark dark:text-white">
              تم إرسال رابط استعادة كلمة المرور
            </h2>
            <p className="text-sm leading-relaxed text-dark/70 dark:text-white/70">
              إذا كان البريد الإلكتروني مسجلاً لدينا، فستصلك رسالة تحتوي على رابط لإعادة تعيين
              كلمة المرور على:
            </p>
            <p
              dir="ltr"
              className="inline-block rounded-xl bg-primary-50/80 px-3.5 py-1.5 text-sm font-bold text-primary dark:bg-dark-elevated dark:text-secondary"
            >
              {submittedEmail}
            </p>
          </div>

          {serverError && (
            <Alert variant="error" className="text-right">
              {serverError}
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
                ? `إعادة الإرسال بعد ${cooldown} ثانية`
                : 'إعادة إرسال الرابط'}
            </Button>

            <Link to="/login" className="block">
              <Button
                type="button"
                variant="primary"
                fullWidth
                leftIcon={<ArrowRight className="h-4 w-4" />}
              >
                العودة إلى تسجيل الدخول
              </Button>
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="استعادة كلمة المرور"
      subtitle="أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة"
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-extrabold text-primary hover:underline dark:text-secondary"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى تسجيل الدخول</span>
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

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

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          loadingText="جاري إرسال الرابط..."
          leftIcon={<Send className="h-4 w-4" />}
        >
          إرسال رابط الاستعادة
        </Button>
      </form>
    </AuthLayout>
  );
}
