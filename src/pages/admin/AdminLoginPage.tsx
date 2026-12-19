import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { loginSchema, type LoginFormValues } from '@/features/auth/schemas/authSchemas';
import { signInWithEmail, signOutUser } from '@/features/auth/services/authService';
import { AuthLayout } from '@/layouts/AuthLayout';
import { supabase } from '@/lib/supabase/client';
import { getArabicAuthError } from '@/utils/authErrors';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [isLoading, isAuthenticated, isAdmin, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const data = await signInWithEmail({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });

      if (!data.user) {
        setServerError('تعذّر التحقق من بيانات الدخول.');
        return;
      }

      const [{ data: roleRow }, { data: profileRow }] = await Promise.all([
        supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', data.user.id)
          .maybeSingle(),
        supabase
          .from('profiles')
          .select('account_status')
          .eq('id', data.user.id)
          .maybeSingle(),
      ]);

      if (profileRow?.account_status === 'suspended') {
        await signOutUser();
        setServerError('هذا الحساب موقوف ولا يملك صلاحية الدخول للوحة الإدارة.');
        return;
      }

      if (roleRow?.role !== 'admin' && roleRow?.role !== 'super_admin') {
        await signOutUser();
        setServerError('هذا الحساب لا يملك صلاحيات إدارية للوصول إلى لوحة التحكم.');
        return;
      }

      navigate('/admin', { replace: true });
    } catch (error) {
      setServerError(getArabicAuthError(error));
    }
  };

  return (
    <AuthLayout
      title="تسجيل دخول الإدارة"
      subtitle="بوابة محمية لمشرفي ومديري منصة تذكير فقط"
      footer={
        <Link
          to="/login"
          className="font-bold text-primary hover:underline dark:text-lavender"
        >
          الانتقال إلى تسجيل دخول المستخدمين العاديين
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-2xl border border-primary/15 bg-primary-50/60 px-3.5 py-2.5 text-xs font-semibold text-primary dark:border-lavender/20 dark:bg-primary/15 dark:text-lavender">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>يتم التحقق من صلاحية الدور من الخادم عند كل عملية.</span>
        </div>

        {serverError && <Alert variant="error">{serverError}</Alert>}

        <Input
          label="البريد الإلكتروني الإداري"
          type="email"
          dir="ltr"
          className="text-right"
          placeholder="admin@tazkeer.app"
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

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          loadingText="جاري التحقق من الصلاحيات..."
          leftIcon={<ShieldCheck className="h-4 w-4" />}
        >
          دخول لوحة الإدارة
        </Button>
      </form>
    </AuthLayout>
  );
}
