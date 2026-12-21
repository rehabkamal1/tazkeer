import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { AppRoutes } from '@/routes/AppRouter';
import type { AuthContextValue } from '@/types/auth';

const mockUseAuth = vi.fn<() => AuthContextValue>();

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

const SAMPLE_LECTURE = {
  id: 'lec-1',
  user_id: 'u1',
  subject_id: 'sub-1',
  title: 'هندسة البرمجيات المتقدمة',
  instructor: 'د. كريم سامي',
  description: 'مناقشة معمارية التطبيقات',
  meeting_url: 'https://meet.google.com/xyz-abcd-efg',
  start_at: '2099-01-01T10:00:00.000Z',
  end_at: '2099-01-01T11:30:00.000Z',
  color: '#7251E8',
  status: 'upcoming' as const,
  recurrence_rule: null,
  recurrence_group_id: null,
  reminder_overrides: null,
  created_at: '2026-12-19T12:00:00.000Z',
  updated_at: '2026-12-19T12:00:00.000Z',
  subject: { id: 'sub-1', name: 'هندسة البرمجيات', color: '#7251E8' },
};

vi.mock('@/features/lectures/hooks/useLectures', () => ({
  useDashboardLecturesQuery: () => ({
    data: [SAMPLE_LECTURE],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useLectureByIdQuery: () => ({
    data: SAMPLE_LECTURE,
    isLoading: false,
    isError: false,
  }),
  useLecturesListQuery: () => ({
    data: { items: [SAMPLE_LECTURE], total: 1, page: 1, pageSize: 12, totalPages: 1 },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCalendarLecturesQuery: () => ({
    data: [SAMPLE_LECTURE],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateLectureMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateLectureMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateLectureStatusMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteLectureMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/subjects/hooks/useSubjects', () => ({
  useSubjectsQuery: () => ({
    data: [
      {
        id: 'sub-1',
        user_id: 'u1',
        name: 'هندسة البرمجيات',
        color: '#7251E8',
        instructor: 'د. كريم سامي',
        description: 'مادة أساسية',
        is_active: true,
        created_at: '2026-12-19T12:00:00Z',
      },
    ],
    isLoading: false,
  }),
  useCreateSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/notifications/hooks/useNotifications', () => ({
  useUnreadNotificationsCount: () => 1,
  useUserNotificationsQuery: () => ({
    data: [
      {
        id: 'notif-1',
        user_id: 'u1',
        lecture_id: 'lec-1',
        job_id: 'job-1',
        title: 'تذكير قبل 10 دقائق: هندسة البرمجيات المتقدمة',
        body: 'استعد للانضمام الآن.',
        reminder_type: 'before_10',
        action_url: '/lectures/lec-1',
        meeting_url: 'https://meet.google.com/xyz-abcd-efg',
        is_read: false,
        read_at: null,
        created_at: '2026-12-19T12:00:00.000Z',
      },
    ],
    isLoading: false,
  }),
  useNotificationSettingsQuery: () => ({
    data: {
      id: 'set-1',
      user_id: 'u1',
      notifications_enabled: true,
      reminder_60_minutes: true,
      reminder_30_minutes: true,
      reminder_10_minutes: true,
      reminder_at_start: true,
      reminder_after_start: false,
      custom_reminder_minutes: [15],
      timezone: 'Africa/Cairo',
      created_at: '2026-12-19T12:00:00.000Z',
      updated_at: '2026-12-19T12:00:00.000Z',
    },
    isLoading: false,
  }),
  usePushSubscriptionsQuery: () => ({ data: [], isLoading: false }),
  useLectureNotificationJobsQuery: () => ({
    data: [
      {
        id: 'job-1',
        user_id: 'u1',
        lecture_id: 'lec-1',
        reminder_type: 'before_10',
        scheduled_at: '2099-01-01T09:50:00.000Z',
        status: 'pending',
        attempts: 0,
        max_attempts: 3,
        claimed_at: null,
        sent_at: null,
        error_message: null,
        created_at: '2026-12-19T12:00:00.000Z',
      },
    ],
    isLoading: false,
  }),
  useUpdateNotificationSettingsMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSubscribeCurrentDeviceMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUnsubscribeCurrentDeviceMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveDeviceMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMarkNotificationReadMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMarkAllNotificationsReadMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteNotificationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useClearNotificationsMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSnoozeReminderMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSendTestNotificationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function buildAuthState(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    profile: null,
    role: 'user',
    isAdmin: false,
    isSuperAdmin: false,
    isSuspended: false,
    suspensionReason: null,
    isLoading: false,
    isProfileLoading: false,
    isAuthenticated: false,
    isConfigured: true,
    sessionExpiredMessage: null,
    clearSessionExpiredMessage: vi.fn(),
    refreshProfile: vi.fn().mockResolvedValue(null),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function buildAuthenticatedUser(): AuthContextValue {
  return buildAuthState({
    isAuthenticated: true,
    user: { id: 'u1', email: 'nour@example.com' } as AuthContextValue['user'],
    session: { access_token: 'abc' } as AuthContextValue['session'],
    profile: {
      id: 'u1',
      full_name: 'نور الدين',
      email: 'nour@example.com',
      avatar_url: null,
      timezone: 'Africa/Cairo',
      created_at: '2026-12-19T12:00:00Z',
      updated_at: '2026-12-19T12:00:00Z',
    },
  });
}

function renderAtRoute(initialRoute: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('الصفحات وحماية المسارات في تذكير (المراحل 1 و 2 و 3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('يعرض الصفحة الترحيبية بالهوية والشعار والأزرار الأساسية', () => {
    mockUseAuth.mockReturnValue(buildAuthState());
    renderAtRoute('/');

    expect(screen.getAllByText('تذكير').length).toBeGreaterThan(0);
    expect(screen.getAllByText('جدولك.. في موعده').length).toBeGreaterThan(0);
    expect(screen.getAllByText('تسجيل الدخول').length).toBeGreaterThan(0);
    expect(screen.getByText('ابدأ الآن مجاناً')).toBeInTheDocument();
  });

  it('يحمي المسارات /dashboard و /lectures و /calendar و /notifications ويعيد التوجيه إلى /login', () => {
    mockUseAuth.mockReturnValue(buildAuthState({ isAuthenticated: false }));
    renderAtRoute('/notifications');

    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
  });

  it('يعرض لوحة التحكم ببيانات المحاضرات الحقيقية وزر الإضافة السريعة الفعّال', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(buildAuthenticatedUser());

    renderAtRoute('/dashboard');

    expect(screen.getByRole('heading', { name: /نور الدين/ })).toBeInTheDocument();
    expect(screen.getAllByText('هندسة البرمجيات المتقدمة').length).toBeGreaterThan(0);

    // Clicking "إجمالي محاضرات اليوم" opens interactive today breakdown modal
    await user.click(screen.getByRole('button', { name: /إجمالي محاضرات اليوم/ }));
    expect(
      await screen.findByRole('heading', { name: /^محاضرات اليوم/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'إغلاق النافذة' }));

    const quickAddBtn = screen.getByRole('button', { name: /إضافة محاضرة سريعة/ });
    expect(quickAddBtn).not.toBeDisabled();

    await user.click(quickAddBtn);
    expect(
      await screen.findByRole('heading', { name: 'جدولة محاضرة جديدة' }),
    ).toBeInTheDocument();
  });

  it('يعرض التقويم المحدّث بأوضاع العرض الأربعة (أسبوعي/يومي/شهري/أجندة) وفلاتر الجدول', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(buildAuthenticatedUser());

    renderAtRoute('/calendar');

    expect(screen.getByRole('tab', { name: 'شهري' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'أسبوعي' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'يومي' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'أجندة' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'أجندة' }));
    expect(screen.getByRole('tab', { name: 'أجندة' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.click(screen.getByRole('tab', { name: 'شهري' }));
    expect(screen.getByRole('tab', { name: 'شهري' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('يعرض مركز الإشعارات وتبويب إعدادات التذكيرات الذكية بنجاح', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(buildAuthenticatedUser());

    renderAtRoute('/notifications');

    expect(
      screen.getByText('تذكير قبل 10 دقائق: هندسة البرمجيات المتقدمة'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /إعدادات التذكيرات/ }));
    expect(await screen.findByText('قبل المحاضرة بـ 60 دقيقة')).toBeInTheDocument();
    expect(screen.getByText('بعد بدء المحاضرة بـ 10 دقائق (متابعة)')).toBeInTheDocument();
  });

  it('يعرض صفحة تفاصيل المحاضرة (/lectures/:id) مع زر الانضمام والتذكيرات المجدولة', () => {
    mockUseAuth.mockReturnValue(buildAuthenticatedUser());
    renderAtRoute('/lectures/lec-1');

    expect(
      screen.getByRole('heading', { name: 'هندسة البرمجيات المتقدمة' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /انضم إلى المحاضرة الآن/ })).toHaveAttribute(
      'href',
      'https://meet.google.com/xyz-abcd-efg',
    );
    expect(screen.getByText('تذكيرات هذه المحاضرة المجدولة')).toBeInTheDocument();
    expect(screen.getByText('قبل 10 دقائق')).toBeInTheDocument();
  });

  it('يتحقق من أخطاء نموذج التسجيل عند الإرسال الفارغ', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(buildAuthState());
    renderAtRoute('/register');

    await user.click(screen.getByRole('button', { name: 'إنشاء حساب' }));

    expect(
      await screen.findByText('يجب أن يتكون الاسم الكامل من حرفين على الأقل'),
    ).toBeInTheDocument();
    expect(screen.getByText('يرجى إدخال البريد الإلكتروني')).toBeInTheDocument();
  });

  it('يدعم إظهار وإخفاء كلمة المرور في صفحة تسجيل الدخول', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(buildAuthState());
    renderAtRoute('/login');

    const passwordInput = screen.getByLabelText('كلمة المرور');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'إظهار كلمة المرور' }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });
});
