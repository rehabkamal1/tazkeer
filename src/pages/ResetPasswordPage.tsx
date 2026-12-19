import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordStrengthMeter } from '@/features/auth/components/PasswordStrengthMeter';
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { updateUserPassword } from '@/features/auth/services/authService';
import { AuthLayout } from '@/layouts/AuthLayout';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { getArabicAuthError } from '@/utils/authErrors';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [isReady, setIsReady] = useState(false);
  const [hasValidSession, setHasValidSession] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isUpdated, setIsUpdated] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = watch('password');

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsReady(true);
      setHasValidSession(false);
      return;
    }

    let mounted = true;

    const verifyRecoverySession = async () => {
      try {
        const code = searchParams.get('code');
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (mounted) {
              setServerError(getArabicAuthError(error));
              setHasValidSession(false);
            }
            return;
          }
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (mounted) {
          setHasValidSession(Boolean(session));
        }
      } finally {
        if (mounted) {
          setIsReady(true);
        }
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || session) {
        setHasValidSession(true);
        setIsReady(true);
      }
    });

    void verifyRecoverySession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [searchParams]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      await updateUserPassword(values.password);
      setIsUpdated(true);
    } catch (error) {
      setServerError(getArabicAuthError(error));
    }
  };

  if (!isReady) {
    return (
      <AuthLayout
        title="تعيين كلمة مرور جديدة"
        subtitle="جاري التحقق من رابط الاستعادة..."
      >
        <div className="py-8 text-center text-sm font-semibold text-dark/65 dark:text-white/65">
          يرجى الانتظار لحظة بينما نتحقق من صلاحية الرابط...
        </div>
      </AuthLayout>
    );
  }

  if (isUpdated) {
    return (
      <AuthLayout
        title="تم تحديث كلمة المرور"
        subtitle="يمكنك الآن متابعة استخدام حسابك بأمان"
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="text-sm leading-relaxed text-dark/70 dark:text-white/70">
            تم تغيير كلمة المرور الخاصة بحسابك بنجاح.
          </p>
          <Link to="/dashboard" className="block">
            <Button variant="primary" size="lg" fullWidth>
              الانتقال إلى لوحة التحكم
            </Button>
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (!hasValidSession) {
    return (
      <AuthLayout
        title="الرابط غير صالح أو منتهي"
        subtitle="تعذّر التحقق من رابط إعادة تعيين كلمة المرور"
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-accent">
            <ShieldAlert className="h-8 w-8" />
          </div>
          {serverError && (
            <Alert variant="error" className="text-right">
              {serverError}
            </Alert>
          )}
          <p className="text-sm leading-relaxed text-dark/70 dark:text-white/70">
            قد تكون صلاحية رابط استعادة كلمة المرور قد انتهت أو تم استخدامه مسبقاً. يمكنك طلب
            رابط جديد بسهولة.
          </p>
          <Link to="/forgot-password" className="block">
            <Button variant="primary" size="lg" fullWidth>
              طلب رابط استعادة جديد
            </Button>
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="تعيين كلمة مرور جديدة"
      subtitle="اختر كلمة مرور قوية وآمنة لحسابك في تذكير"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <div>
          <PasswordInput
            label="كلمة المرور الجديدة"
            placeholder="8 أحرف على الأقل (أحرف وأرقام)"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordStrengthMeter password={passwordValue} />
        </div>

        <PasswordInput
          label="تأكيد كلمة المرور الجديدة"
          placeholder="أعد كتابة كلمة المرور الجديدة"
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
          loadingText="جاري حفظ كلمة المرور..."
          leftIcon={<KeyRound className="h-4 w-4" />}
        >
          حفظ كلمة المرور الجديدة
        </Button>
      </form>
    </AuthLayout>
  );
}
