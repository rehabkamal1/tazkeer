import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { AlarmEvent, NotificationJob } from '@/types/database';

/**
 * Fetches persisted alarm lifecycle states for the authenticated user.
 * Gracefully returns [] if migration 7 (`alarm_events`) has not been applied yet.
 */
export async function fetchUserAlarmEvents(userId: string): Promise<AlarmEvent[]> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('alarm_events')
    .select('*')
    .eq('user_id', userId)
    .order('trigger_at', { ascending: true });

  if (error) {
    // Graceful fallback if table does not exist yet on an older schema
    if (error.code === '42P01' || error.message.includes('alarm_events')) {
      return [];
    }
    throw error;
  }

  return data ?? [];
}

/**
 * Records an authenticated alarm lifecycle transition (`ringing`, `dismissed`, `opened`) in Supabase.
 */
export async function acknowledgeLectureAlarm(
  lectureId: string,
  action: 'ringing' | 'dismissed' | 'opened',
): Promise<AlarmEvent | null> {
  assertSupabaseConfigured();

  const { data, error } = await supabase.rpc('acknowledge_lecture_alarm', {
    p_lecture_id: lectureId,
    p_action: action,
  });

  if (error) {
    // Graceful fallback if RPC not yet migrated
    if (error.code === '42883' || error.message.includes('acknowledge_lecture_alarm')) {
      return null;
    }
    throw error;
  }

  return data;
}

/**
 * Snoozes an alarm cleanly via authenticated Supabase RPC (creates exactly ONE future snooze job
 * and updates `alarm_events.state = 'snoozed'`).
 */
export async function snoozeLectureAlarm(
  lectureId: string,
  minutes: 5 | 10 | 15 = 5,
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
