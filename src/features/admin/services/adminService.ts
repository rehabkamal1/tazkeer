import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type {
  AdminAuditLogsResponse,
  AdminLectureDetailResponse,
  AdminLecturesResponse,
  AdminNotificationsResponse,
  AdminOverviewData,
  AdminSettingsResponse,
  AdminUserDetailResponse,
  AdminUsersResponse,
} from '@/features/admin/types/admin';
import type { LectureStatus, PlatformSettingsRow, UserRole } from '@/types/database';

async function extractEdgeError(error: unknown, fallback: string): Promise<Error> {
  if (error && typeof error === 'object' && 'context' in error) {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = (await ctx.json()) as { error?: string };
        if (body?.error) return new Error(body.error);
      } catch {
        // ignore JSON parse failure
      }
    }
  }
  if (error instanceof Error && error.message) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

async function callAdminData<T>(
  resource: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.functions.invoke<T>('admin-data', {
    method: 'POST',
    body: { resource, params },
  });

  if (error) {
    throw await extractEdgeError(
      error,
      'تعذّر جلب بيانات لوحة الإدارة. تأكد من نشر دالة admin-data وتطبيق ترحيل المرحلة الرابعة.',
    );
  }

  if (!data) {
    throw new Error('لم يتم استلام استجابة من خادم الإدارة.');
  }

  return data;
}

async function callAdminAction<T = { ok: boolean }>(
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.functions.invoke<T>('admin-actions', {
    method: 'POST',
    body: { action, payload },
  });

  if (error) {
    throw await extractEdgeError(error, 'تعذّر تنفيذ الإجراء الإداري.');
  }

  if (!data) {
    throw new Error('لم يتم استلام تأكيد من خادم الإدارة.');
  }

  return data;
}

// Queries
export const fetchAdminOverview = () => callAdminData<AdminOverviewData>('overview');

export const fetchAdminUsers = (params: {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  sortOrder?: 'asc' | 'desc';
}) => callAdminData<AdminUsersResponse>('users', params);

export const fetchAdminUserDetail = (userId: string) =>
  callAdminData<AdminUserDetailResponse>('user_detail', { userId });

export const fetchAdminLectures = (params: {
  page?: number;
  pageSize?: number;
  search?: string;
  owner?: string;
  status?: string;
  date?: string;
}) => callAdminData<AdminLecturesResponse>('lectures', params);

export const fetchAdminLectureDetail = (lectureId: string, revealMeetingUrl = false) =>
  callAdminData<AdminLectureDetailResponse>('lecture_detail', {
    lectureId,
    revealMeetingUrl,
  });

export const fetchAdminNotifications = (params: {
  page?: number;
  pageSize?: number;
  status?: string;
}) => callAdminData<AdminNotificationsResponse>('notifications', params);

export const fetchAdminAuditLogs = (params: {
  page?: number;
  pageSize?: number;
  search?: string;
  action?: string;
  targetType?: string;
}) => callAdminData<AdminAuditLogsResponse>('audit_logs', params);

export const fetchAdminSettings = () => callAdminData<AdminSettingsResponse>('settings');

// Mutations
export const adminSuspendUser = (userId: string, reason: string) =>
  callAdminAction('suspend_user', { userId, reason });

export const adminReactivateUser = (userId: string) =>
  callAdminAction('reactivate_user', { userId });

export const adminChangeUserRole = (userId: string, role: UserRole) =>
  callAdminAction('change_user_role', { userId, role });

export const adminUpdateLectureStatus = (
  lectureId: string,
  status: LectureStatus,
  reason: string,
) => callAdminAction('update_lecture_status', { lectureId, status, reason });

export const adminDeleteLecture = (lectureId: string, reason: string) =>
  callAdminAction('delete_lecture', { lectureId, reason });

export const adminRetryNotificationJob = (jobId: string) =>
  callAdminAction('retry_notification_job', { jobId });

export const adminCleanupInactiveSubscriptions = () =>
  callAdminAction<{ ok: boolean; removedCount: number }>('cleanup_inactive_subscriptions');

export const adminUpdatePlatformSettings = (
  payload: Omit<PlatformSettingsRow, 'id' | 'updated_at' | 'updated_by'>,
) =>
  callAdminAction<{ ok: boolean; settings: PlatformSettingsRow }>(
    'update_platform_settings',
    payload as unknown as Record<string, unknown>,
  );
