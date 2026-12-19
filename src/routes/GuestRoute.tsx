import { Navigate, Outlet } from 'react-router-dom';
import { FullPageLoader } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/hooks/useAuth';

export function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <FullPageLoader message="جاري تحميل تذكير..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
