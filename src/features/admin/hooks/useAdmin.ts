import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  adminChangeUserRole,
  adminCleanupInactiveSubscriptions,
  adminDeleteLecture,
  adminReactivateUser,
  adminRetryNotificationJob,
  adminSuspendUser,
  adminUpdateLectureStatus,
  adminUpdatePlatformSettings,
  fetchAdminAuditLogs,
  fetchAdminLectureDetail,
  fetchAdminLectures,
  fetchAdminNotifications,
  fetchAdminOverview,
  fetchAdminSettings,
  fetchAdminUserDetail,
  fetchAdminUsers,
} from '@/features/admin/services/adminService';
import type { LectureStatus, PlatformSettingsRow, UserRole } from '@/types/database';

export const adminKeys = {
  all: ['admin'] as const,
  overview: ['admin', 'overview'] as const,
  users: (params: Record<string, unknown>) => ['admin', 'users', params] as const,
  userDetail: (userId: string) => ['admin', 'user-detail', userId] as const,
  lectures: (params: Record<string, unknown>) => ['admin', 'lectures', params] as const,
  lectureDetail: (lectureId: string, reveal: boolean) =>
    ['admin', 'lecture-detail', lectureId, reveal] as const,
  notifications: (params: Record<string, unknown>) =>
    ['admin', 'notifications', params] as const,
  auditLogs: (params: Record<string, unknown>) => ['admin', 'audit-logs', params] as const,
  settings: ['admin', 'settings'] as const,
};

export function useAdminOverviewQuery() {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: adminKeys.overview,
    queryFn: fetchAdminOverview,
    enabled: isAdmin,
  });
}

export function useAdminUsersQuery(params: Parameters<typeof fetchAdminUsers>[0]) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => fetchAdminUsers(params),
    enabled: isAdmin,
    placeholderData: (prev) => prev,
  });
}

export function useAdminUserDetailQuery(userId: string | null) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: userId ? adminKeys.userDetail(userId) : ['admin', 'user-detail', 'none'],
    queryFn: () => fetchAdminUserDetail(userId!),
    enabled: Boolean(isAdmin && userId),
  });
}

export function useAdminLecturesQuery(params: Parameters<typeof fetchAdminLectures>[0]) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: adminKeys.lectures(params),
    queryFn: () => fetchAdminLectures(params),
    enabled: isAdmin,
    placeholderData: (prev) => prev,
  });
}

export function useAdminLectureDetailQuery(
  lectureId: string | null,
  revealMeetingUrl = false,
) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: lectureId
      ? adminKeys.lectureDetail(lectureId, revealMeetingUrl)
      : ['admin', 'lecture-detail', 'none'],
    queryFn: () => fetchAdminLectureDetail(lectureId!, revealMeetingUrl),
    enabled: Boolean(isAdmin && lectureId),
  });
}

export function useAdminNotificationsQuery(
  params: Parameters<typeof fetchAdminNotifications>[0],
) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: adminKeys.notifications(params),
    queryFn: () => fetchAdminNotifications(params),
    enabled: isAdmin,
    placeholderData: (prev) => prev,
  });
}

export function useAdminAuditLogsQuery(
  params: Parameters<typeof fetchAdminAuditLogs>[0],
) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: adminKeys.auditLogs(params),
    queryFn: () => fetchAdminAuditLogs(params),
    enabled: isAdmin,
    placeholderData: (prev) => prev,
  });
}

export function useAdminSettingsQuery() {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: adminKeys.settings,
    queryFn: fetchAdminSettings,
    enabled: isAdmin,
  });
}

// Mutations
export function useAdminSuspendUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      adminSuspendUser(userId, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminReactivateUserMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminReactivateUser(userId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminChangeRoleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) =>
      adminChangeUserRole(userId, role),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminUpdateLectureStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      lectureId,
      status,
      reason,
    }: {
      lectureId: string;
      status: LectureStatus;
      reason: string;
    }) => adminUpdateLectureStatus(lectureId, status, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminDeleteLectureMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lectureId, reason }: { lectureId: string; reason: string }) =>
      adminDeleteLecture(lectureId, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminRetryNotificationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) => adminRetryNotificationJob(jobId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminCleanupSubscriptionsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => adminCleanupInactiveSubscriptions(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useAdminUpdateSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      payload: Omit<PlatformSettingsRow, 'id' | 'updated_at' | 'updated_by'>,
    ) => adminUpdatePlatformSettings(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
      void qc.invalidateQueries({ queryKey: ['platform', 'public-status'] });
    },
  });
}
