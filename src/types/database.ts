export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type LectureStatus = 'upcoming' | 'completed' | 'cancelled';

export type RecurrenceFrequency =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'biweekly'
  | 'custom_weekdays'
  | 'monthly';

export type RecurrenceEndType = 'never' | 'until_date' | 'after_count';

export type WeekdayTimeSlot = {
  startTime: string; // HH:mm
  endTime: string; // HH:mm
};

/**
 * Documented JSON structure stored in `public.lectures.recurrence_rule`.
 * Supports v1 (legacy) and v2 (per-weekday times, endType: never/until_date/after_count, monthly).
 */
export type RecurrenceRule = {
  frequency: Exclude<RecurrenceFrequency, 'none'>;
  interval: number;
  weekdays?: number[]; // 0 = Sunday .. 6 = Saturday
  weekdaySlots?: Record<string, WeekdayTimeSlot>; // keyed by weekday number string "0".."6"
  endType?: RecurrenceEndType;
  until: string; // YYYY-MM-DD inclusive end date in user's timezone
  count?: number; // when endType === 'after_count'
  timezone: string; // IANA timezone, e.g. 'Africa/Cairo'
  version: 1 | 2;
};

export type AlarmSoundId =
  | 'classic_bell'
  | 'royal_chime'
  | 'urgent_pulse'
  | 'soft_radar'
  | 'digital_beep';

export type AlarmState =
  | 'scheduled'
  | 'ringing'
  | 'snoozed'
  | 'dismissed'
  | 'opened'
  | 'completed'
  | 'cancelled';

/**
 * Documented JSON structure stored in `public.lectures.reminder_overrides`.
 */
export type LectureReminderOverrides = {
  use_defaults: boolean;
  enabled: boolean;
  offsets_minutes: number[]; // e.g. [-60, -30, -10, 0, 10]
  alarm_enabled?: boolean;
  alarm_sound_enabled?: boolean;
};

export type UserRole = 'user' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'suspended';

export type NotificationJobStatus =
  | 'pending'
  | 'processing'
  | 'sent'
  | 'failed'
  | 'cancelled'
  | 'skipped';

export type Profile = {
  id: string;
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  timezone: string;
  account_status?: AccountStatus;
  suspension_reason?: string | null;
  suspended_at?: string | null;
  suspended_by?: string | null;
  last_active_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileInsert = {
  id: string;
  full_name: string;
  email?: string | null;
  avatar_url?: string | null;
  timezone?: string;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = {
  full_name?: string;
  email?: string | null;
  avatar_url?: string | null;
  timezone?: string;
  last_active_at?: string | null;
  updated_at?: string;
};

export type UserRoleRow = {
  user_id: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

export type PublicPlatformStatus = {
  platform_name: string;
  platform_description: string;
  support_email: string;
  default_timezone: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  allow_new_registrations: boolean;
};

export type PlatformSettingsRow = PublicPlatformStatus & {
  id: number;
  default_notification_settings: {
    reminder_60_minutes: boolean;
    reminder_30_minutes: boolean;
    reminder_10_minutes: boolean;
    reminder_at_start: boolean;
    reminder_after_start: boolean;
  };
  updated_at: string;
  updated_by: string | null;
};

export type AdminAuditLogRow = {
  id: string;
  actor_user_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export type Subject = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  description?: string | null;
  instructor?: string | null;
  is_active?: boolean;
  created_at: string;
  updated_at?: string;
};

export type SubjectInsert = {
  id?: string;
  user_id: string;
  name: string;
  color?: string;
  description?: string | null;
  instructor?: string | null;
  is_active?: boolean;
  created_at?: string;
};

export type SubjectUpdate = {
  name?: string;
  color?: string;
  description?: string | null;
  instructor?: string | null;
  is_active?: boolean;
  updated_at?: string;
};

export type Lecture = {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  instructor: string | null;
  description: string | null;
  meeting_url: string | null;
  start_at: string;
  end_at: string;
  color: string | null;
  status: LectureStatus;
  recurrence_rule: RecurrenceRule | null;
  recurrence_group_id: string | null;
  is_recurrence_exception?: boolean;
  reminder_overrides: LectureReminderOverrides | null;
  created_at: string;
  updated_at: string;
};

export type LectureWithSubject = Lecture & {
  subject: Pick<Subject, 'id' | 'name' | 'color' | 'instructor' | 'is_active'> | null;
};

export type LectureInsert = {
  id?: string;
  user_id: string;
  subject_id?: string | null;
  title: string;
  instructor?: string | null;
  description?: string | null;
  meeting_url?: string | null;
  start_at: string;
  end_at: string;
  color?: string | null;
  status?: LectureStatus;
  recurrence_rule?: RecurrenceRule | null;
  recurrence_group_id?: string | null;
  is_recurrence_exception?: boolean;
  reminder_overrides?: LectureReminderOverrides | null;
  created_at?: string;
  updated_at?: string;
};

export type LectureUpdate = {
  subject_id?: string | null;
  title?: string;
  instructor?: string | null;
  description?: string | null;
  meeting_url?: string | null;
  start_at?: string;
  end_at?: string;
  color?: string | null;
  status?: LectureStatus;
  recurrence_rule?: RecurrenceRule | null;
  recurrence_group_id?: string | null;
  is_recurrence_exception?: boolean;
  reminder_overrides?: LectureReminderOverrides | null;
  updated_at?: string;
};

export type UserNotificationSettings = {
  id: string;
  user_id: string;
  notifications_enabled: boolean;
  reminder_60_minutes: boolean;
  reminder_30_minutes: boolean;
  reminder_10_minutes: boolean;
  reminder_at_start: boolean;
  reminder_after_start: boolean;
  custom_reminder_minutes: number[];
  timezone: string;
  alarm_mode_enabled?: boolean;
  alarm_sound?: AlarmSoundId;
  alarm_volume?: number;
  alarm_snooze_minutes?: 5 | 10 | 15;
  alarm_max_repeats?: number;
  alarm_vibration_enabled?: boolean;
  alarm_lead_minutes?: 0 | 5 | 10 | 15 | 30 | 60;
  alarm_recurring_enabled?: boolean;
  created_at: string;
  updated_at: string;
};

export type UserNotificationSettingsInsert = {
  id?: string;
  user_id: string;
  notifications_enabled?: boolean;
  reminder_60_minutes?: boolean;
  reminder_30_minutes?: boolean;
  reminder_10_minutes?: boolean;
  reminder_at_start?: boolean;
  reminder_after_start?: boolean;
  custom_reminder_minutes?: number[];
  timezone?: string;
  alarm_mode_enabled?: boolean;
  alarm_sound?: AlarmSoundId;
  alarm_volume?: number;
  alarm_snooze_minutes?: 5 | 10 | 15;
  alarm_max_repeats?: number;
  alarm_vibration_enabled?: boolean;
  alarm_lead_minutes?: 0 | 5 | 10 | 15 | 30 | 60;
  alarm_recurring_enabled?: boolean;
};

export type AlarmEvent = {
  id: string;
  user_id: string;
  lecture_id: string;
  job_id: string | null;
  state: AlarmState;
  trigger_at: string;
  snooze_until: string | null;
  snooze_count: number;
  acknowledged_at: string | null;
  opened_at: string | null;
  sound_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type AlarmEventInsert = {
  id?: string;
  user_id: string;
  lecture_id: string;
  job_id?: string | null;
  state?: AlarmState;
  trigger_at: string;
  snooze_until?: string | null;
  snooze_count?: number;
  acknowledged_at?: string | null;
  opened_at?: string | null;
  sound_enabled?: boolean;
};

export type AlarmEventUpdate = Partial<Omit<AlarmEventInsert, 'id' | 'user_id' | 'lecture_id'>> & {
  updated_at?: string;
};

export type UserNotificationSettingsUpdate = Partial<
  Omit<UserNotificationSettingsInsert, 'id' | 'user_id'>
> & {
  updated_at?: string;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_name: string | null;
  user_agent: string | null;
  is_active: boolean;
  created_at: string;
  last_used_at: string | null;
};

export type PushSubscriptionInsert = {
  id?: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_name?: string | null;
  user_agent?: string | null;
  is_active?: boolean;
  last_used_at?: string | null;
};

export type NotificationJob = {
  id: string;
  user_id: string;
  lecture_id: string;
  reminder_type: string;
  scheduled_at: string;
  status: NotificationJobStatus;
  attempts: number;
  max_attempts: number;
  claimed_at: string | null;
  sent_at: string | null;
  error_message: string | null;
  created_at: string;
};

export type UserNotification = {
  id: string;
  user_id: string;
  lecture_id: string | null;
  job_id: string | null;
  title: string;
  body: string;
  reminder_type: string;
  action_url: string | null;
  meeting_url: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [];
      };
      subjects: {
        Row: Subject;
        Insert: SubjectInsert;
        Update: SubjectUpdate;
        Relationships: [];
      };
      lectures: {
        Row: Lecture;
        Insert: LectureInsert;
        Update: LectureUpdate;
        Relationships: [
          {
            foreignKeyName: 'lectures_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'subjects';
            referencedColumns: ['id'];
          },
        ];
      };
      user_notification_settings: {
        Row: UserNotificationSettings;
        Insert: UserNotificationSettingsInsert;
        Update: UserNotificationSettingsUpdate;
        Relationships: [];
      };
      push_subscriptions: {
        Row: PushSubscriptionRow;
        Insert: PushSubscriptionInsert;
        Update: Partial<PushSubscriptionInsert>;
        Relationships: [];
      };
      notification_jobs: {
        Row: NotificationJob;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      user_notifications: {
        Row: UserNotification;
        Insert: never;
        Update: {
          is_read?: boolean;
          read_at?: string | null;
        };
        Relationships: [];
      };
      alarm_events: {
        Row: AlarmEvent;
        Insert: AlarmEventInsert;
        Update: AlarmEventUpdate;
        Relationships: [];
      };
      user_roles: {
        Row: UserRoleRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      admin_audit_logs: {
        Row: AdminAuditLogRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      platform_settings: {
        Row: PlatformSettingsRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      snooze_lecture_reminder: {
        Args: {
          p_lecture_id: string;
          p_snooze_minutes?: number;
        };
        Returns: NotificationJob;
      };
      acknowledge_lecture_alarm: {
        Args: {
          p_lecture_id: string;
          p_action: 'ringing' | 'dismissed' | 'opened';
        };
        Returns: AlarmEvent;
      };
      get_public_platform_status: {
        Args: Record<string, never>;
        Returns: PublicPlatformStatus;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
