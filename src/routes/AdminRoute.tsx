import { ArrowRight, ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FullPageLoader } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/hooks/useAuth';

interface AdminRouteProps {
  requireSuperAdmin?: boolean;
}

export function AdminRoute({ requireSuperAdmin = false }: AdminRouteProps) {
  const { isAuthenticated, isLoading, isProfileLoading, isAdmin, isSuperAdmin } =
    useAuth();
  const location = useLocation();

  if (isLoading || (isAuthenticated && isProfileLoading && !isAdmin)) {
    return <FullPageLoader message="جاري التحقق من صلاحيات الإدارة..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  const authorized = requireSuperAdmin ? isSuperAdmin : isAdmin;

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background bg-soft-hero px-4 dark:bg-dark-bg">
        <Card padding="lg" className="w-full max-w-md space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              403 — وصول غير مصرح به
            </p>
            <h1 className="text-xl font-extrabold text-dark dark:text-white">
              {requireSuperAdmin
                ? 'هذه الصفحة مخصصة للمدير العام فقط'
                : 'ليس لديك صلاحية الوصول إلى لوحة الإدارة'}
            </h1>
            <p className="text-sm leading-relaxed text-dark/65 dark:text-white/65">
              حسابك لا يمتلك الصلاحيات الإدارية المطلوبة لعرض هذا القسم.
            </p>
          </div>
          <Link to="/dashboard" className="block">
            <Button variant="primary" fullWidth leftIcon={<ArrowRight className="h-4 w-4" />}>
              العودة إلى لوحة المستخدم
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
