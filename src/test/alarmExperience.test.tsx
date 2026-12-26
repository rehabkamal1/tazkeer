import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findNextDueForegroundAlarm,
  resolveEffectiveAlarmConfig,
} from '@/features/alarm/utils/alarmLifecycle';
import { ThemeProvider } from '@/hooks/useTheme';
import { ToastProvider } from '@/hooks/useToast';
import { AppRoutes } from '@/routes/AppRouter';
import type { AuthContextValue } from '@/types/auth';
import type {
  AlarmEvent,
  LectureWithSubject,
  UserNotificationSettings,
} from '@/types/database';

const mockUseAuth = vi.fn<() => AuthContextValue>();
const mockAcknowledge = vi.fn();
const mockSnooze = vi.fn();

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

const SAMPLE_ALARM_LECTURE: LectureWithSubject = {
  id: 'lec-alarm-1',
  user_id: 'u1',
  subject_id: 'sub-1',
  title: 'الذكاء الاصطناعي وتعلم الآلة',
  instructor: 'د. هاني محمود',
  description: 'مناقشة الشبكات العصبية العميقة',
  meeting_url: 'https://meet.google.com/alarm-test-room',
  start_at: '2099-05-10T08:00:00.000Z',
  end_at: '2099-05-10T09:30:00.000Z',
  color: '#7251E8',
  status: 'upcoming',
  recurrence_rule: null,
  recurrence_group_id: null,
  is_recurrence_exception: false,
  reminder_overrides: null,
  created_at: '2026-12-26T10:00:00.000Z',
  updated_at: '2026-12-26T10:00:00.000Z',
  subject: {
    id: 'sub-1',
    name: 'علوم الحاسب',
    color: '#7251E8',
    instructor: 'د. هاني محمود',
    is_active: true,
  },
};

const SAMPLE_SETTINGS: UserNotificationSettings = {
  id: 'set-1',
  user_id: 'u1',
  notifications_enabled: true,
  reminder_60_minutes: true,
  reminder_30_minutes: true,
  reminder_10_minutes: true,
  reminder_at_start: true,
  reminder_after_start: false,
  custom_reminder_minutes: [],
  timezone: 'Africa/Cairo',
  alarm_mode_enabled: true,
  alarm_sound: 'classic_bell',
  alarm_volume: 0.85,
  alarm_snooze_minutes: 5,
  alarm_max_repeats: 3,
  alarm_vibration_enabled: true,
  alarm_lead_minutes: 10,
  alarm_recurring_enabled: true,
  created_at: '2026-12-26T10:00:00.000Z',
  updated_at: '2026-12-26T10:00:00.000Z',
};

vi.mock('@/features/lectures/hooks/useLectures', () => ({
  useDashboardLecturesQuery: () => ({
    data: [SAMPLE_ALARM_LECTURE],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useLectureByIdQuery: (id?: string) => ({
    data: id === SAMPLE_ALARM_LECTURE.id ? SAMPLE_ALARM_LECTURE : null,
    isLoading: false,
    isError: false,
  }),
  useLecturesListQuery: () => ({
    data: { items: [SAMPLE_ALARM_LECTURE], total: 1, page: 1, pageSize: 12, totalPages: 1 },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCalendarLecturesQuery: () => ({
    data: [SAMPLE_ALARM_LECTURE],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateLectureMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateLectureMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateLectureStatusMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteLectureMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/alarm/hooks/useAlarms', () => ({
  useAlarmEventsQuery: () => ({ data: [], isLoading: false }),
  useAcknowledgeAlarmMutation: () => ({
    mutateAsync: mockAcknowledge,
    isPending: false,
  }),
  useSnoozeAlarmMutation: () => ({
    mutateAsync: mockSnooze,
    isPending: false,
  }),
}));

vi.mock('@/features/notifications/hooks/useNotifications', () => ({
  useUnreadNotificationsCount: () => 0,
  useUserNotificationsQuery: () => ({ data: [], isLoading: false }),
  useNotificationSettingsQuery: () => ({
    data: SAMPLE_SETTINGS,
    isLoading: false,
    isError: false,
  }),
  usePushSubscriptionsQuery: () => ({ data: [], isLoading: false }),
  useLectureNotificationJobsQuery: () => ({ data: [], isLoading: false }),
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

vi.mock('@/features/subjects/hooks/useSubjects', () => ({
  useSubjectsQuery: () => ({ data: [], isLoading: false }),
  useCreateSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteSubjectMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function buildAuth(authenticated = true): AuthContextValue {
  return {
    user: authenticated ? ({ id: 'u1', email: 'rehab@example.com' } as AuthContextValue['user']) : null,
    session: authenticated ? ({ access_token: 'tok' } as AuthContextValue['session']) : null,
    profile: authenticated
      ? {
          id: 'u1',
          full_name: 'رحاب كمال',
          email: 'rehab@example.com',
          avatar_url: null,
          timezone: 'Africa/Cairo',
          created_at: '2026-12-26T10:00:00Z',
          updated_at: '2026-12-26T10:00:00Z',
        }
      : null,
    role: 'user',
    isAdmin: false,
    isSuperAdmin: false,
    isSuspended: false,
    suspensionReason: null,
    isLoading: false,
    isProfileLoading: false,
    isAuthenticated: authenticated,
    isConfigured: true,
    sessionExpiredMessage: null,
    clearSessionExpiredMessage: vi.fn(),
    refreshProfile: vi.fn().mockResolvedValue(null),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
}

function renderRoute(route: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('تجربة المنبّه الكامل بنمط الاتصال الوارد (Full-Screen Alarm Experience)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAcknowledge.mockResolvedValue(null);
    mockSnooze.mockResolvedValue({ id: 'job-snooze-1' });
  });

  it('يحسب إعدادات المنبّه الفعلية مع احترام التخصيص لكل محاضرة والمحاضرات المتكررة والملغاة', () => {
    const recurringLecture: LectureWithSubject = {
      ...SAMPLE_ALARM_LECTURE,
      recurrence_group_id: 'grp-weekly',
    };

    const disabledRecurring = resolveEffectiveAlarmConfig(
      { ...SAMPLE_SETTINGS, alarm_recurring_enabled: false },
      recurringLecture,
    );
    expect(disabledRecurring.enabled).toBe(false);

    const mutedLecture: LectureWithSubject = {
      ...SAMPLE_ALARM_LECTURE,
      reminder_overrides: {
        use_defaults: true,
        enabled: true,
        offsets_minutes: [-10, 0],
        alarm_enabled: true,
        alarm_sound_enabled: false,
      },
    };
    const mutedConfig = resolveEffectiveAlarmConfig(SAMPLE_SETTINGS, mutedLecture);
    expect(mutedConfig.enabled).toBe(true);
    expect(mutedConfig.soundEnabled).toBe(false);

    const cancelledConfig = resolveEffectiveAlarmConfig(SAMPLE_SETTINGS, {
      ...SAMPLE_ALARM_LECTURE,
      status: 'cancelled',
    });
    expect(cancelledConfig.enabled).toBe(false);
  });

  it('يدير دورة حياة المنبّه بدقة ويمنع التكرار ويتعامل مع الغفوة والمحاضرات المتداخلة', () => {
    const nowMs = new Date('2026-12-26T10:00:00.000Z').getTime();

    const lecEarlier: LectureWithSubject = {
      ...SAMPLE_ALARM_LECTURE,
      id: 'lec-1',
      start_at: '2026-12-26T10:08:00.000Z', // 8 min from now -> due (lead 10m)
      end_at: '2026-12-26T11:30:00.000Z',
    };
    const lecOverlapping: LectureWithSubject = {
      ...SAMPLE_ALARM_LECTURE,
      id: 'lec-2',
      start_at: '2026-12-26T10:09:00.000Z', // overlapping 9 min from now -> also due
      end_at: '2026-12-26T11:00:00.000Z',
    };
    const lecCancelled: LectureWithSubject = {
      ...SAMPLE_ALARM_LECTURE,
      id: 'lec-cancelled',
      status: 'cancelled',
      start_at: '2026-12-26T10:05:00.000Z',
      end_at: '2026-12-26T11:00:00.000Z',
    };

    // Overlapping lectures -> deterministic earliest due first (ignores cancelled)
    const firstDue = findNextDueForegroundAlarm({
      lectures: [lecCancelled, lecOverlapping, lecEarlier],
      alarmEvents: [],
      settings: SAMPLE_SETTINGS,
      nowMs,
    });
    expect(firstDue?.lecture.id).toBe('lec-1');

    // Once lec-1 is dismissed in DB, lec-2 becomes next due (never re-rings lec-1)
    const dismissedEvent: AlarmEvent = {
      id: 'ev-1',
      user_id: 'u1',
      lecture_id: 'lec-1',
      job_id: null,
      state: 'dismissed',
      trigger_at: '2026-12-26T09:58:00.000Z',
      snooze_until: null,
      snooze_count: 0,
      acknowledged_at: '2026-12-26T09:59:00.000Z',
      opened_at: null,
      sound_enabled: true,
      created_at: '2026-12-26T09:00:00.000Z',
      updated_at: '2026-12-26T09:59:00.000Z',
    };

    const secondDue = findNextDueForegroundAlarm({
      lectures: [lecOverlapping, lecEarlier],
      alarmEvents: [dismissedEvent],
      settings: SAMPLE_SETTINGS,
      nowMs,
    });
    expect(secondDue?.lecture.id).toBe('lec-2');

    // Snoozed alarm in the future must NOT ring until snooze_until arrives
    const snoozedFuture: AlarmEvent = {
      ...dismissedEvent,
      id: 'ev-2',
      lecture_id: 'lec-2',
      state: 'snoozed',
      snooze_until: '2026-12-26T10:05:00.000Z',
      snooze_count: 1,
    };
    expect(
      findNextDueForegroundAlarm({
        lectures: [lecOverlapping],
        alarmEvents: [snoozedFuture],
        settings: SAMPLE_SETTINGS,
        nowMs,
      }),
    ).toBeNull();

    // Once snooze_until arrives, it triggers cleanly
    const snoozeReady = findNextDueForegroundAlarm({
      lectures: [lecOverlapping],
      alarmEvents: [snoozedFuture],
      settings: SAMPLE_SETTINGS,
      nowMs: new Date('2026-12-26T10:05:30.000Z').getTime(),
    });
    expect(snoozeReady?.lecture.id).toBe('lec-2');
    expect(snoozeReady?.isSnoozed).toBe(true);
  });

  it('يحمي مسار المنبّه /alarm/:lectureId من المستخدمين غير المسجلين', () => {
    mockUseAuth.mockReturnValue(buildAuth(false));
    renderRoute('/alarm/lec-alarm-1');

    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
  });

  it('يعرض شاشة المنبّه الكاملة بكافة تفاصيل المحاضرة وأزرار إيقاف المنبّه والغفوة ودخول المحاضرة', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    mockUseAuth.mockReturnValue(buildAuth(true));

    renderRoute('/alarm/lec-alarm-1');

    expect(screen.getByText('حان موعد محاضرتك!')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'الذكاء الاصطناعي وتعلم الآلة' }),
    ).toBeInTheDocument();
    expect(screen.getByText('علوم الحاسب')).toBeInTheDocument();
    expect(screen.getByText('د. هاني محمود')).toBeInTheDocument();

    // Switch snooze to 10 minutes and trigger snooze
    await user.click(screen.getByRole('button', { name: '10 دقائق' }));
    await user.click(screen.getByRole('button', { name: 'غفوة 10 دقائق' }));

    expect(mockSnooze).toHaveBeenCalledWith({
      lectureId: 'lec-alarm-1',
      minutes: 10,
    });

    openSpy.mockRestore();
  });

  it('ينفّذ زر إيقاف المنبّه وزر دخول المحاضرة بشكل صحيح مع تحديث حالة المنبّه', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    mockUseAuth.mockReturnValue(buildAuth(true));

    const { unmount } = renderRoute('/alarm/lec-alarm-1');

    await user.click(screen.getByRole('button', { name: 'دخول المحاضرة' }));
    expect(mockAcknowledge).toHaveBeenCalledWith({
      lectureId: 'lec-alarm-1',
      action: 'opened',
    });
    expect(openSpy).toHaveBeenCalledWith(
      'https://meet.google.com/alarm-test-room',
      '_blank',
      'noopener,noreferrer',
    );
    unmount();

    mockAcknowledge.mockClear();
    renderRoute('/alarm/lec-alarm-1');
    await user.click(screen.getByRole('button', { name: 'إيقاف المنبّه' }));
    expect(mockAcknowledge).toHaveBeenCalledWith({
      lectureId: 'lec-alarm-1',
      action: 'dismissed',
    });

    openSpy.mockRestore();
  });

  it('يعرض تبويب إعدادات المنبّه الكامل مع تفعيل الصوت والنغمات وزر اختبار المنبّه', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue(buildAuth(true));

    renderRoute('/notifications');

    await user.click(screen.getByRole('tab', { name: /إعدادات المنبّه/ }));
    expect(await screen.findByText('فعّل صوت المنبّه على جهازك')).toBeInTheDocument();
    expect(screen.getByText('رنين كلاسيكي قوي')).toBeInTheDocument();
    expect(screen.getByText('نغمة تذكير الملكية')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'اختبار المنبّه' })).toBeInTheDocument();
  });
});
