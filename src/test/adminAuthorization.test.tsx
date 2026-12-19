import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { AppRoutes } from '@/routes/AppRouter';
import type { AuthContextValue } from '@/types/auth';

const mockUseAuth = vi.fn<() => AuthContextValue>();
const mockPlatformStatus = vi.fn();

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/hooks/usePlatformStatus', () => ({
  usePlatformStatusQuery: () => ({ data: mockPlatformStatus() }),
}));

vi.mock('@/features/admin/hooks/useAdmin', () => ({
  useAdminOverviewQuery: () => ({
    data: {
      stats: {
        totalUsers: 42,
        activeUsers: 40,
        suspendedUsers: 2,
        newUsersToday: 3,
        newUsersThisMonth: 18,
        monthlyActiveUsers: 29,
        totalLectures: 120,
        scheduledLectures: 50,
        completedLectures: 65,
        totalNotificationJobs: 310,
        pendingJobs: 20,
        sentJobs: 280,
        failedJobs: 4,
        cancelledJobs: 6,
      },
      charts: {
        registrations: [{ date: '2026-12-19', count: 3 }],
        activeUsers: [{ date: '2026-12-19', daily: 12, monthly: 29 }],
        lectures: [{ date: '2026-12-19', count: 8 }],
        notifications: [{ date: '2026-12-19', sent: 25, failed: 1 }],
      },
      recentActivity: {
        recentUsers: [],
        recentLectures: [],
        recentAdminActions: [],
        latestFailures: [],
      },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useAdminSettingsQuery: () => ({
    data: {
      settings: {
        id: 1,
        platform_name: 'تذكير',
        platform_description: 'جدولك.. في موعده',
        support_email: 'support@tazkeer.app',
        default_timezone: 'Africa/Cairo',
        maintenance_mode: false,
        maintenance_message: 'صيانة',
        allow_new_registrations: true,
        default_notification_settings: {
          reminder_60_minutes: true,
          reminder_30_minutes: true,
          reminder_10_minutes: true,
          reminder_at_start: true,
          reminder_after_start: false,
        },
        updated_at: '2026-12-19T12:00:00Z',
        updated_by: null,
      },
      canEdit: false,
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAdminUpdateSettingsMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function buildAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: { id: 'u1', email: 'user@example.com' } as AuthContextValue['user'],
    session: { access_token: 'tok' } as AuthContextValue['session'],
    profile: {
      id: 'u1',
      full_name: 'سلمى حسام',
      email: 'user@example.com',
      avatar_url: null,
      timezone: 'Africa/Cairo',
      account_status: 'active',
      created_at: '2026-12-19T10:00:00Z',
      updated_at: '2026-12-19T10:00:00Z',
    },
    role: 'user',
    isAdmin: false,
    isSuperAdmin: false,
    isSuspended: false,
    suspensionReason: null,
    isLoading: false,
    isProfileLoading: false,
    isAuthenticated: true,
    isConfigured: true,
    sessionExpiredMessage: null,
    clearSessionExpiredMessage: vi.fn(),
    refreshProfile: vi.fn().mockResolvedValue(null),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderRoute(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('صلاحيات الإدارة وإيقاف الحساب ووضع الصيانة (المرحلة الرابعة)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPlatformStatus.mockReturnValue({
      platform_name: 'تذكير',
      platform_description: 'جدولك.. في موعده',
      support_email: 'support@tazkeer.app',
      default_timezone: 'Africa/Cairo',
      maintenance_mode: false,
      maintenance_message: 'صيانة مجدولة',
      allow_new_registrations: true,
    });
  });

  it('يمنع المستخدم العادي من دخول مسارات /admin ويعرض 403 غير مصرح به', () => {
    mockUseAuth.mockReturnValue(buildAuth({ role: 'user', isAdmin: false }));
    renderRoute('/admin');

    expect(
      screen.getByRole('heading', { name: 'ليس لديك صلاحية الوصول إلى لوحة الإدارة' }),
    ).toBeInTheDocument();
  });

  it('يعيد توجيه غير المسجّل عند زيارة /admin إلى /admin/login', () => {
    mockUseAuth.mockReturnValue(
      buildAuth({ isAuthenticated: false, user: null, session: null }),
    );
    renderRoute('/admin/users');

    expect(screen.getByRole('heading', { name: 'تسجيل دخول الإدارة' })).toBeInTheDocument();
  });

  it('يمنع الحساب الموقوف من الوصول إلى /dashboard ويعرض سبب الإيقاف', () => {
    mockUseAuth.mockReturnValue(
      buildAuth({
        isSuspended: true,
        suspensionReason: 'مخالفة شروط الاستخدام',
      }),
    );
    renderRoute('/dashboard');

    expect(screen.getByRole('heading', { name: 'تم إيقاف حسابك مؤقتاً' })).toBeInTheDocument();
    expect(screen.getByText(/مخالفة شروط الاستخدام/)).toBeInTheDocument();
  });

  it('يعرض وضع الصيانة للمستخدم العادي بينما يسمح للمشرف بالوصول للوحة الإدارة', () => {
    mockPlatformStatus.mockReturnValue({
      platform_name: 'تذكير',
      platform_description: 'جدولك.. في موعده',
      support_email: 'support@tazkeer.app',
      default_timezone: 'Africa/Cairo',
      maintenance_mode: true,
      maintenance_message: 'نعمل على تحديث الخوادم حالياً.',
      allow_new_registrations: false,
    });

    mockUseAuth.mockReturnValue(buildAuth({ role: 'user', isAdmin: false }));
    const { unmount } = renderRoute('/dashboard');
    expect(
      screen.getByRole('heading', { name: 'المنصة في وضع الصيانة حالياً' }),
    ).toBeInTheDocument();
    unmount();

    mockUseAuth.mockReturnValue(
      buildAuth({ role: 'admin', isAdmin: true, isSuperAdmin: false }),
    );
    renderRoute('/admin');
    expect(screen.getByText('إجمالي المستخدمين')).toBeInTheDocument();
  });

  it('يقيّد تعديل إعدادات المنصة عن المشرف العادي ويعرضها للقراءة فقط', () => {
    mockUseAuth.mockReturnValue(
      buildAuth({ role: 'admin', isAdmin: true, isSuperAdmin: false }),
    );
    renderRoute('/admin/settings');

    expect(screen.getByText('وضع القراءة فقط')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حفظ إعدادات المنصة/ })).toBeNull();
  });
});
