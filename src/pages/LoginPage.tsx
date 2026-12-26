import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole, LogIn, Mail, RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas/authSchemas';
import {
  fetchUserRole,
  resendVerificationEmail,
  signInWithEmail,
} from '@/features/auth/services/authService';
import { AuthLayout } from '@/layouts/AuthLayout';
import { getRememberSessionPreference } from '@/lib/supabase/storage';
import { getArabicAuthError } from '@/utils/authErrors';

interface LocationState {
  from?: { pathname?: string };
  message?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();

  const [serverError, setServerError] = useState<string | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  const locationState = (location.state as LocationState | null) ?? null;
  const requestedRedirect = locationState?.from?.pathname;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: getRememberSessionPreference(),
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setUnconfirmedEmail(null);
    setResendStatus(null);
    clearSessionExpiredMessage();

    try {
      const authData = await signInWithEmail({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });

      if (requestedRedirect) {
        navigate(requestedRedirect, { replace: true });
        return;
      }

      const role = authData.user ? await fetchUserRole(authData.user.id) : 'user';
      const destination = role === 'admin' || role === 'super_admin' ? '/admin' : '/dashboard';
      navigate(destination, { replace: true });
    } catch (error) {
      const message = getArabicAuthError(error);
      setServerError(message);

      const raw = ((error as { message?: string; code?: string })?.message ?? '').toLowerCase();
      const code = ((error as { code?: string })?.code ?? '').toLowerCase();
      if (raw.includes('email not confirmed') || code === 'email_not_confirmed') {
        setUnconfirmedEmail(values.email.trim().toLowerCase());
      }
    }
  };

  const handleResendConfirmation = async () => {
    if (!unconfirmedEmail) return;
    setIsResending(true);
    setResendStatus(null);
    try {
      await resendVerificationEmail(unconfirmedEmail);
      setResendStatus('تم إعادة إرسال رسالة التفعيل إلى بريدك الإلكتروني بنجاح.');
    } catch (error) {
      setServerError(getArabicAuthError(error));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthLayout
      title="تسجيل الدخول"
      subtitle="مرحباً بعودتك إلى تذكير — تابع محاضراتك وتنبيهاتك بسهولة"
      activeTab="login"
      footer={
        <>
          ليس لديك حساب بعد؟{' '}
          <Link
            to="/register"
            className="font-extrabold text-primary hover:underline dark:text-lavender"
          >
            إنشاء حساب جديد
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {sessionExpiredMessage && (
          <Alert variant="warning">{sessionExpiredMessage}</Alert>
        )}

        {locationState?.message && (
          <Alert variant="success">{locationState.message}</Alert>
        )}

        {serverError && (
          <Alert variant="error">
            <div className="space-y-2">
              <p>{serverError}</p>
              {unconfirmedEmail && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={isResending}
                  loadingText="جاري الإرسال..."
                  onClick={handleResendConfirmation}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  إعادة إرسال رسالة التفعيل
                </Button>
              )}
            </div>
          </Alert>
        )}

        {resendStatus && <Alert variant="success">{resendStatus}</Alert>}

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

        <PasswordInput
          label="كلمة المرور"
          placeholder="أدخل كلمة المرور"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-dark/75 select-none dark:text-white/75">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-primary/30 text-primary accent-primary focus:ring-primary/40"
              {...register('rememberMe')}
            />
            <span>تذكر جلستي</span>
          </label>

          <Link
            to="/forgot-password"
            className="text-xs font-bold text-primary transition-colors hover:text-primary-600 hover:underline dark:text-secondary"
          >
            نسيت كلمة المرور؟
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          loadingText="جاري تسجيل الدخول..."
          leftIcon={<LogIn className="h-4 w-4" />}
          className="mt-2"
        >
          تسجيل الدخول
        </Button>

        <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] font-semibold text-dark/50 dark:text-white/50">
          <LockKeyhole className="h-3.5 w-3.5 text-primary/70 dark:text-lavender/80" />
          <span>تسجيل دخول آمن ومشفّر مع حماية كاملة لبيانات جدولك</span>
        </div>
      </form>
    </AuthLayout>
  );
}
