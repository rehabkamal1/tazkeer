import { Navigate, Outlet } from 'react-router-dom';
import { FullPageLoader } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/hooks/useAuth';

export function GuestRoute() {
  const { isAuthenticated, isAdmin, isLoading, isProfileLoading } = useAuth();

  if (isLoading || (isAuthenticated && isProfileLoading)) {
    return <FullPageLoader message="جاري تحميل تذكير..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
  }

  return <Outlet />;
}
