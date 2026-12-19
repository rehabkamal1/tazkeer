import { LogOut, ShieldBan, Wrench } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FullPageLoader } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usePlatformStatusQuery } from '@/hooks/usePlatformStatus';

export function ProtectedRoute() {
  const {
    isAuthenticated,
    isLoading,
    isAdmin,
    isSuspended,
    suspensionReason,
    signOut,
  } = useAuth();
  const { data: platformStatus } = usePlatformStatusQuery();
  const location = useLocation();

  if (isLoading) {
    return <FullPageLoader message="جاري التحقق من الجلسة..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Block suspended accounts from accessing any protected application feature
  if (isSuspended) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background bg-soft-hero px-4 dark:bg-dark-bg">
        <Card padding="lg" className="w-full max-w-md space-y-5 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <ShieldBan className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-dark dark:text-white">
              تم إيقاف حسابك مؤقتاً
            </h1>
            <p className="text-sm leading-relaxed text-dark/70 dark:text-white/70">
              لا يمكنك الوصول إلى ميزات المنصة حالياً بسبب إيقاف الحساب من قِبل الإدارة.
            </p>
            {suspensionReason && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
                السبب: {suspensionReason}
              </div>
            )}
            {platformStatus?.support_email && (
              <p className="text-xs text-dark/55 dark:text-white/55">
                للاستفسار أو المراجعة تواصل مع الدعم الفني:{' '}
                <a
                  href={`mailto:${platformStatus.support_email}`}
                  className="font-bold text-primary hover:underline dark:text-lavender"
                >
                  {platformStatus.support_email}
                </a>
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="danger"
            fullWidth
            onClick={() => void signOut()}
            leftIcon={<LogOut className="h-4 w-4" />}
          >
            تسجيل الخروج
          </Button>
        </Card>
      </div>
    );
  }

  // Maintenance mode blocks normal users while allowing admins to continue managing the platform
  if (platformStatus?.maintenance_mode && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background bg-soft-hero px-4 text-center dark:bg-dark-bg">
        <BrandLogo size="md" showTagline />
        <Card padding="lg" className="w-full max-w-md space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-dark dark:bg-accent/15 dark:text-accent">
            <Wrench className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-dark dark:text-white">
            المنصة في وضع الصيانة حالياً
          </h1>
          <p className="text-sm leading-relaxed text-dark/70 dark:text-white/70">
            {platformStatus.maintenance_message}
          </p>
          <Button
            type="button"
            variant="outline"
            fullWidth
            onClick={() => void signOut()}
            leftIcon={<LogOut className="h-4 w-4" />}
          >
            تسجيل الخروج
          </Button>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
