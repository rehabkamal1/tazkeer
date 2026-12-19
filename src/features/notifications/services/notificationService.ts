import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { BrowserPushKeys } from '@/features/notifications/utils/pushBrowser';
import type {
  NotificationJob,
  PushSubscriptionRow,
  UserNotification,
  UserNotificationSettings,
  UserNotificationSettingsUpdate,
} from '@/types/database';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export async function fetchOrCreateNotificationSettings(
  userId: string,
  timezone: string = DEFAULT_TIMEZONE,
): Promise<UserNotificationSettings> {
  assertSupabaseConfigured();

  const { data: existing, error: fetchError } = await supabase
    .from('user_notification_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchError) {
    throw fetchError;
  }

  if (existing) {
    return existing;
  }

  const { data: created, error: createError } = await supabase
    .from('user_notification_settings')
    .upsert(
      {
        user_id: userId,
        timezone: timezone || DEFAULT_TIMEZONE,
      },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single();

  if (createError) {
    throw createError;
  }

  return created;
}

export async function updateNotificationSettings(
  userId: string,
  updates: UserNotificationSettingsUpdate,
): Promise<UserNotificationSettings> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('user_notification_settings')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function fetchPushSubscriptions(
  userId: string,
): Promise<PushSubscriptionRow[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function savePushSubscription(
  userId: string,
  keys: BrowserPushKeys,
): Promise<PushSubscriptionRow> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('push_subscriptions')
    .upsert(
      {
        user_id: userId,
        endpoint: keys.endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        device_name: keys.deviceName,
        user_agent: keys.userAgent,
        is_active: true,
        last_used_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,endpoint' },
    )
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function removePushSubscription(
  userId: string,
  subscriptionId: string,
): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('id', subscriptionId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function removePushSubscriptionByEndpoint(
  userId: string,
  endpoint: string,
): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function fetchUserNotifications(
  userId: string,
  limit = 60,
): Promise<UserNotification[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('user_notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('user_notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('user_notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw error;
  }
}

export async function deleteUserNotification(
  userId: string,
  notificationId: string,
): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('user_notifications')
    .delete()
    .eq('id', notificationId)
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function clearAllUserNotifications(userId: string): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase
    .from('user_notifications')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw error;
  }
}

export async function fetchLectureNotificationJobs(
  userId: string,
  lectureId: string,
): Promise<NotificationJob[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('notification_jobs')
    .select('*')
    .eq('user_id', userId)
    .eq('lecture_id', lectureId)
    .order('scheduled_at', { ascending: true });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function snoozeLectureReminder(
  lectureId: string,
  minutes = 10,
): Promise<NotificationJob> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.rpc('snooze_lecture_reminder', {
    p_lecture_id: lectureId,
    p_snooze_minutes: minutes,
  });

  if (error) {
    throw error;
  }

  return data;
}

export interface TestPushResponse {
  ok: boolean;
  devicesAttempted: number;
  sentCount: number;
  removedExpired: number;
  failures: string[];
}

export async function sendTestPushNotification(): Promise<TestPushResponse> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.functions.invoke<TestPushResponse>(
    'send-test-notification',
    { method: 'POST' },
  );

  if (error) {
    throw new Error(
      'تعذّر استدعاء دالة الإشعار التجريبي. تأكد من نشر Edge Function (send-test-notification) وضبط مفاتيح VAPID في Supabase Secrets.',
    );
  }

  if (!data) {
    throw new Error('لم يتم استلام استجابة من خادم الإشعارات.');
  }

  return data;
}
