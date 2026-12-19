import type {
  AccountStatus,
  LectureStatus,
  PlatformSettingsRow,
  UserRole,
} from '@/types/database';

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    newUsersToday: number;
    newUsersThisMonth: number;
    monthlyActiveUsers: number;
    totalLectures: number;
    scheduledLectures: number;
    completedLectures: number;
    totalNotificationJobs: number;
    pendingJobs: number;
    sentJobs: number;
    failedJobs: number;
    cancelledJobs: number;
  };
  charts: {
    registrations: Array<{ date: string; count: number }>;
    activeUsers: Array<{ date: string; daily: number; monthly: number }>;
    lectures: Array<{ date: string; count: number }>;
    notifications: Array<{ date: string; sent: number; failed: number }>;
  };
  recentActivity: {
    recentUsers: Array<{
      id: string;
      full_name: string;
      email: string | null;
      account_status: AccountStatus;
      role: UserRole;
      created_at: string;
    }>;
    recentLectures: Array<{
      id: string;
      title: string;
      status: LectureStatus;
      start_at: string;
      created_at: string;
      owner_name: string;
      owner_email: string | null;
    }>;
    recentAdminActions: Array<{
      id: string;
      actor_user_id: string | null;
      actor_name: string;
      action: string;
      target_type: string;
      target_id: string | null;
      details: Record<string, unknown>;
      created_at: string;
    }>;
    latestFailures: Array<{
      id: string;
      lecture_id: string;
      reminder_type: string;
      scheduled_at: string;
      error_message: string;
      owner_name: string;
    }>;
  };
}

export interface AdminUserItem {
  id: string;
  full_name: string;
  email: string | null;
  timezone: string;
  account_status: AccountStatus;
  suspension_reason: string | null;
  suspended_at: string | null;
  last_active_at: string | null;
  created_at: string;
  role: UserRole;
  total_lectures: number;
  active_push_devices: number;
}

export interface AdminUsersResponse {
  items: AdminUserItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminUserDetailResponse {
  profile: {
    id: string;
    full_name: string;
    email: string | null;
    timezone: string;
    account_status: AccountStatus;
    suspension_reason: string | null;
    suspended_at: string | null;
    suspended_by: string | null;
    last_active_at: string | null;
    created_at: string;
    updated_at: string;
  };
  role: UserRole;
  lectureStats: {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
  };
  upcomingLectures: Array<{
    id: string;
    title: string;
    start_at: string;
    end_at: string;
    status: LectureStatus;
    instructor: string | null;
  }>;
  notificationSettings: {
    notifications_enabled: boolean;
    reminder_60_minutes: boolean;
    reminder_30_minutes: boolean;
    reminder_10_minutes: boolean;
    reminder_at_start: boolean;
    reminder_after_start: boolean;
    timezone: string;
  } | null;
  pushStatus: {
    totalDevices: number;
    activeDevices: number;
    devices: Array<{
      id: string;
      device_name: string | null;
      is_active: boolean;
      created_at: string;
      last_used_at: string | null;
    }>;
  };
}

export interface AdminLectureItem {
  id: string;
  user_id: string;
  title: string;
  instructor: string | null;
  start_at: string;
  end_at: string;
  status: LectureStatus;
  color: string | null;
  has_meeting_url: boolean;
  is_recurring: boolean;
  subject: { id: string; name: string; color: string } | null;
  created_at: string;
  owner_name: string;
  owner_email: string | null;
  flags: string[];
}

export interface AdminLecturesResponse {
  items: AdminLectureItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminLectureDetailResponse {
  lecture: {
    id: string;
    user_id: string;
    title: string;
    instructor: string | null;
    description: string | null;
    start_at: string;
    end_at: string;
    status: LectureStatus;
    color: string | null;
    has_meeting_url: boolean;
    meeting_url: string | null;
    created_at: string;
    subject: { id: string; name: string; color: string } | null;
  };
  owner: {
    id: string;
    full_name: string;
    email: string | null;
    account_status: AccountStatus;
  } | null;
}

export interface AdminNotificationsResponse {
  stats: {
    total: number;
    pending: number;
    processing: number;
    sent: number;
    failed: number;
    cancelled: number;
    skipped: number;
    activeSubscriptions: number;
    inactiveSubscriptions: number;
  };
  trends: Array<{ date: string; sent: number; failed: number }>;
  items: Array<{
    id: string;
    user_id: string;
    lecture_id: string;
    reminder_type: string;
    scheduled_at: string;
    status: string;
    attempts: number;
    max_attempts: number;
    sent_at: string | null;
    error_message: string | null;
    created_at: string;
    owner_name: string;
    owner_email: string | null;
    lecture_title: string;
  }>;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  suspiciousSubscriptions: Array<{
    id: string;
    device_name: string;
    is_active: boolean;
    last_used_at: string;
    owner_name: string;
  }>;
}

export interface AdminAuditLogItem {
  id: string;
  actor_user_id: string | null;
  actor_name: string;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminAuditLogsResponse {
  items: AdminAuditLogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminSettingsResponse {
  settings: PlatformSettingsRow;
  canEdit: boolean;
}
