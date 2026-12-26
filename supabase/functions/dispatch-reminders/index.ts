import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  buildArabicReminderCopy,
  sendWebPush,
  type PushPayload,
  type StoredPushSubscription,
} from '../_shared/webpush.ts';

interface NotificationJobRow {
  id: string;
  user_id: string;
  lecture_id: string;
  reminder_type: string;
  scheduled_at: string;
  status: string;
  attempts: number;
  max_attempts: number;
}

interface LectureRow {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  start_at: string;
  end_at: string;
  meeting_url: string | null;
  status: string;
  recurrence_group_id: string | null;
  reminder_overrides: {
    use_defaults?: boolean;
    enabled?: boolean;
    offsets_minutes?: number[];
    alarm_enabled?: boolean;
    alarm_sound_enabled?: boolean;
  } | null;
  subject?: { name: string } | null;
}

interface SettingsRow {
  notifications_enabled: boolean;
  reminder_60_minutes: boolean;
  reminder_30_minutes: boolean;
  reminder_10_minutes: boolean;
  reminder_at_start: boolean;
  reminder_after_start: boolean;
  custom_reminder_minutes: number[] | null;
  timezone: string;
  alarm_mode_enabled?: boolean;
  alarm_snooze_minutes?: number;
  alarm_recurring_enabled?: boolean;
}

function isReminderStillEnabled(
  reminderType: string,
  settings: SettingsRow | null,
  lecture: LectureRow,
): boolean {
  if (settings && !settings.notifications_enabled) {
    return false;
  }

  // Explicit snoozes are always honored as long as master notifications are enabled
  if (reminderType.startsWith('snooze_')) {
    return true;
  }

  // Respect per-lecture override if configured
  if (lecture.reminder_overrides && lecture.reminder_overrides.use_defaults === false) {
    return lecture.reminder_overrides.enabled !== false;
  }

  if (!settings) return true;

  switch (reminderType) {
    case 'before_60':
      return settings.reminder_60_minutes;
    case 'before_30':
      return settings.reminder_30_minutes;
    case 'before_10':
      return settings.reminder_10_minutes;
    case 'at_start':
      return settings.reminder_at_start;
    case 'after_10':
      return settings.reminder_after_start;
    default:
      return true;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const cronSecret = Deno.env.get('CRON_SECRET');

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment is misconfigured.' }, 500);
  }

  // Protect endpoint: accept valid x-cron-secret OR service_role Bearer token
  const providedSecret = req.headers.get('x-cron-secret');
  const authHeader = req.headers.get('authorization');
  const isAuthorizedCron = Boolean(cronSecret && providedSecret === cronSecret);
  const isServiceRole = authHeader === `Bearer ${serviceRoleKey}`;

  if (!isAuthorizedCron && !isServiceRole) {
    return jsonResponse({ error: 'Unauthorized dispatch request' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Atomically claim due pending jobs using FOR UPDATE SKIP LOCKED
  const { data: claimedJobs, error: claimError } = await supabaseAdmin.rpc(
    'claim_due_notification_jobs',
    { p_batch_size: 50 },
  );

  if (claimError) {
    return jsonResponse({ error: 'Failed to claim due jobs', details: claimError.message }, 500);
  }

  const jobs = (claimedJobs ?? []) as NotificationJobRow[];
  const summary = {
    claimed: jobs.length,
    sent: 0,
    skipped: 0,
    retried: 0,
    failed: 0,
    cleanedSubscriptions: 0,
  };

  for (const job of jobs) {
    try {
      // 2. Validate lecture exists and is still upcoming
      const { data: lecture } = await supabaseAdmin
        .from('lectures')
        .select(
          'id, user_id, subject_id, title, start_at, end_at, meeting_url, status, recurrence_group_id, reminder_overrides, subject:subjects(name)',
        )
        .eq('id', job.lecture_id)
        .maybeSingle<LectureRow>();

      if (!lecture || lecture.status !== 'upcoming') {
        await supabaseAdmin
          .from('notification_jobs')
          .update({ status: 'cancelled', error_message: 'Lecture missing or no longer upcoming' })
          .eq('id', job.id);
        summary.skipped += 1;
        continue;
      }

      // 3. Re-check user's notification & alarm settings
      const { data: settings } = await supabaseAdmin
        .from('user_notification_settings')
        .select('*')
        .eq('user_id', job.user_id)
        .maybeSingle<SettingsRow>();

      if (!isReminderStillEnabled(job.reminder_type, settings ?? null, lecture)) {
        await supabaseAdmin
          .from('notification_jobs')
          .update({ status: 'skipped', error_message: 'Reminder disabled by user preferences' })
          .eq('id', job.id);
        summary.skipped += 1;
        continue;
      }

      const timezone = settings?.timezone || 'Africa/Cairo';
      const subjectName = lecture.subject?.name ?? null;
      const snoozeMinutes = settings?.alarm_snooze_minutes ?? 5;
      const isAlarmMode =
        (settings?.alarm_mode_enabled ?? true) &&
        lecture.reminder_overrides?.alarm_enabled !== false &&
        !(lecture.recurrence_group_id && settings?.alarm_recurring_enabled === false);

      const copy = buildArabicReminderCopy(
        lecture.title,
        lecture.start_at,
        job.reminder_type,
        timezone,
      );
      const title = isAlarmMode ? `⏰ ${copy.title}` : copy.title;
      const body = subjectName ? `المادة: ${subjectName} • ${copy.body}` : copy.body;

      // 4. Load active push subscriptions for the user
      const { data: subscriptions } = await supabaseAdmin
        .from('push_subscriptions')
        .select('id, user_id, endpoint, p256dh, auth, device_name')
        .eq('user_id', job.user_id)
        .eq('is_active', true);

      const activeSubs = (subscriptions ?? []) as StoredPushSubscription[];

      const actions: Array<{ action: string; title: string }> = [];
      if (isAlarmMode) {
        actions.push({ action: 'open_alarm', title: 'فتح المنبّه' });
      }
      if (lecture.meeting_url) {
        actions.push({ action: 'join', title: 'دخول المحاضرة' });
      }
      actions.push({ action: 'snooze', title: `غفوة ${snoozeMinutes} د` });

      const targetUrl = isAlarmMode
        ? `/alarm/${lecture.id}?from=push&reminder=${encodeURIComponent(job.reminder_type)}`
        : `/lectures/${lecture.id}`;

      const payload: PushPayload = {
        title,
        body,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-192x192.png',
        tag: `tazkeer-${lecture.id}-${job.reminder_type}`,
        data: {
          lectureId: lecture.id,
          url: targetUrl,
          meetingUrl: lecture.meeting_url,
          reminderType: job.reminder_type,
          jobId: job.id,
          alarmMode: isAlarmMode,
          snoozeMinutes,
          subjectName,
        },
        actions: actions.slice(0, 3),
      };

      let deliveredCount = 0;
      let temporaryFailureCount = 0;
      const errorMessages: string[] = [];

      // 5. Deliver Web Push to all active devices
      const results = await Promise.all(
        activeSubs.map(async (sub) => ({
          sub,
          res: await sendWebPush(sub, payload),
        })),
      );

      for (const { sub, res } of results) {
        if (res.ok) {
          deliveredCount += 1;
          await supabaseAdmin
            .from('push_subscriptions')
            .update({ last_used_at: new Date().toISOString() })
            .eq('id', sub.id);
        } else if (res.permanent) {
          // Clean up permanently expired/unsubscribed device
          await supabaseAdmin.from('push_subscriptions').delete().eq('id', sub.id);
          summary.cleanedSubscriptions += 1;
        } else {
          temporaryFailureCount += 1;
          errorMessages.push(res.error);
        }
      }

      // 6. Decide final job status (sent, retry pending, or failed)
      if (activeSubs.length === 0 || deliveredCount > 0 || temporaryFailureCount === 0) {
        // Record in-app Notification Center entry once per job
        await supabaseAdmin.from('user_notifications').insert({
          user_id: job.user_id,
          lecture_id: lecture.id,
          job_id: job.id,
          title,
          body,
          reminder_type: job.reminder_type,
          action_url: targetUrl,
          meeting_url: lecture.meeting_url,
        });

        // Update persisted alarm lifecycle state to ringing when alarm mode is active
        if (isAlarmMode) {
          try {
            await supabaseAdmin.from('alarm_events').upsert(
              {
                user_id: job.user_id,
                lecture_id: lecture.id,
                job_id: job.id,
                state: 'ringing',
                trigger_at: job.scheduled_at,
              },
              { onConflict: 'lecture_id' },
            );
          } catch {
            // Gracefully ignore if migration 7 (alarm_events) has not been applied yet
          }
        }

        await supabaseAdmin
          .from('notification_jobs')
          .update({
            status: 'sent',
            sent_at: new Date().toISOString(),
            error_message:
              activeSubs.length === 0
                ? 'Delivered to in-app notification center (no active Web Push devices)'
                : null,
          })
          .eq('id', job.id);

        summary.sent += 1;
      } else if (job.attempts < job.max_attempts) {
        // Temporary failure -> safe retry with 2-minute backoff
        const retryAt = new Date(Date.now() + 2 * 60 * 1000).toISOString();
        await supabaseAdmin
          .from('notification_jobs')
          .update({
            status: 'pending',
            scheduled_at: retryAt,
            claimed_at: null,
            error_message: errorMessages.join(' | ').slice(0, 500),
          })
          .eq('id', job.id);

        summary.retried += 1;
      } else {
        await supabaseAdmin
          .from('notification_jobs')
          .update({
            status: 'failed',
            error_message: errorMessages.join(' | ').slice(0, 500),
          })
          .eq('id', job.id);

        summary.failed += 1;
      }
    } catch (jobError) {
      const errMsg = jobError instanceof Error ? jobError.message : String(jobError);
      const canRetry = job.attempts < job.max_attempts;
      await supabaseAdmin
        .from('notification_jobs')
        .update({
          status: canRetry ? 'pending' : 'failed',
          scheduled_at: canRetry
            ? new Date(Date.now() + 2 * 60 * 1000).toISOString()
            : job.scheduled_at,
          claimed_at: null,
          error_message: errMsg.slice(0, 500),
        })
        .eq('id', job.id);

      if (canRetry) summary.retried += 1;
      else summary.failed += 1;
    }
  }

  return jsonResponse({ ok: true, summary });
});
