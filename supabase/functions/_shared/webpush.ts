import webpush from 'npm:web-push@3.6.7';

export interface StoredPushSubscription {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_name: string | null;
}

export interface PushPayload {
  title: string;
  body: string;
  icon: string;
  badge: string;
  tag: string;
  data: {
    lectureId?: string;
    url: string;
    meetingUrl?: string | null;
    reminderType: string;
    jobId?: string;
    alarmMode?: boolean;
    snoozeMinutes?: number;
    subjectName?: string | null;
  };
  actions?: Array<{ action: string; title: string }>;
}

export type PushSendResult =
  | { ok: true }
  | { ok: false; permanent: boolean; statusCode?: number; error: string };

let vapidConfigured = false;

export function ensureVapidConfigured(): void {
  if (vapidConfigured) return;

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')?.trim();
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')?.trim();
  const subject = Deno.env.get('VAPID_SUBJECT')?.trim() || 'mailto:support@tazkeer.app';

  if (!publicKey || !privateKey) {
    throw new Error('VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY secrets must be configured.');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

export async function sendWebPush(
  subscription: StoredPushSubscription,
  payload: PushPayload,
): Promise<PushSendResult> {
  ensureVapidConfigured();

  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(payload),
      {
        TTL: 60 * 30, // 30 minutes
        urgency: 'high',
      },
    );
    return { ok: true };
  } catch (err) {
    const pushErr = err as { statusCode?: number; body?: string; message?: string };
    const statusCode = pushErr.statusCode;
    // 404 Not Found and 410 Gone mean the browser subscription is permanently expired/unsubscribed
    const permanent = statusCode === 404 || statusCode === 410;
    return {
      ok: false,
      permanent,
      statusCode,
      error: pushErr.body || pushErr.message || 'Unknown Web Push delivery error',
    };
  }
}

export function formatArabicLectureTime(iso: string, timeZone = 'Africa/Cairo'): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  }
}

export function buildArabicReminderCopy(
  lectureTitle: string,
  startAtIso: string,
  reminderType: string,
  timeZone = 'Africa/Cairo',
): { title: string; body: string } {
  const timeText = formatArabicLectureTime(startAtIso, timeZone);

  if (reminderType === 'before_60') {
    return {
      title: `تذكير قبل ساعة: ${lectureTitle}`,
      body: `تبدأ محاضرتك الساعة ${timeText}. جهّز ملاحظاتك واستعد في موعدك.`,
    };
  }
  if (reminderType === 'before_30') {
    return {
      title: `تذكير قبل 30 دقيقة: ${lectureTitle}`,
      body: `يتبقى نصف ساعة على بدء المحاضرة (${timeText}).`,
    };
  }
  if (reminderType === 'before_10') {
    return {
      title: `تبدأ خلال 10 دقائق: ${lectureTitle}`,
      body: `استعد للانضمام الآن — موعد المحاضرة ${timeText}.`,
    };
  }
  if (reminderType === 'at_start') {
    return {
      title: `حان موعد المحاضرة الآن: ${lectureTitle}`,
      body: `بدأت المحاضرة الآن (${timeText}). اضغط للانضمام مباشرة.`,
    };
  }
  if (reminderType === 'after_10') {
    return {
      title: `تذكير متابعة: ${lectureTitle}`,
      body: `مضى 10 دقائق على بدء المحاضرة (${timeText}). لا يزال بإمكانك الانضمام.`,
    };
  }
  if (reminderType.startsWith('snooze_')) {
    return {
      title: `تذكير مؤجّل: ${lectureTitle}`,
      body: `انتهت فترة التأجيل — موعد المحاضرة ${timeText}.`,
    };
  }
  if (reminderType.startsWith('custom_before_')) {
    const mins = reminderType.replace('custom_before_', '');
    return {
      title: `تذكير قبل ${mins} دقيقة: ${lectureTitle}`,
      body: `موعد محاضرتك الساعة ${timeText}.`,
    };
  }

  return {
    title: `تذكير محاضرة: ${lectureTitle}`,
    body: `موعد المحاضرة الساعة ${timeText}.`,
  };
}
