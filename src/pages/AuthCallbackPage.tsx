import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FullPageLoader } from '@/components/ui/Spinner';
import { AuthLayout } from '@/layouts/AuthLayout';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { getArabicAuthError } from '@/utils/authErrors';

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setErrorMessage('إعدادات Supabase غير مكتملة حالياً.');
      return;
    }

    let mounted = true;

    const completeAuth = async () => {
      const errorDescription =
        searchParams.get('error_description') || searchParams.get('error');
      if (errorDescription) {
        if (mounted) {
          setErrorMessage(getArabicAuthError({ message: errorDescription }));
        }
        return;
      }

      const code = searchParams.get('code');
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (mounted) {
            setErrorMessage(getArabicAuthError(error));
          }
          return;
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) return;

      if (session) {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/login', {
          replace: true,
          state: {
            message: 'تم التحقق من بريدك الإلكتروني بنجاح. يمكنك الآن تسجيل الدخول.',
          },
        });
      }
    };

    void completeAuth();

    return () => {
      mounted = false;
    };
  }, [navigate, searchParams]);

  if (!errorMessage) {
    return <FullPageLoader message="جاري تأكيد حسابك وتجهيز لوحة التحكم..." />;
  }

  return (
    <AuthLayout
      title="تعذّر إتمام التحقق"
      subtitle="لم نتمكن من تأكيد رابط التفعيل الخاص بك"
    >
      <div className="space-y-5 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <Alert variant="error" className="text-right">
          {errorMessage}
        </Alert>
        <Link to="/login" className="block">
          <Button variant="primary" size="lg" fullWidth>
            الانتقال إلى تسجيل الدخول
          </Button>
        </Link>
      </div>
    </AuthLayout>
  );
}
