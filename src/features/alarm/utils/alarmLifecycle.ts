import type {
  AlarmEvent,
  AlarmSoundId,
  LectureWithSubject,
  UserNotificationSettings,
} from '@/types/database';

export interface EffectiveAlarmConfig {
  enabled: boolean;
  soundEnabled: boolean;
  soundId: AlarmSoundId;
  volume: number;
  snoozeMinutes: 5 | 10 | 15;
  maxRepeats: number;
  vibrationEnabled: boolean;
  leadMinutes: 0 | 5 | 10 | 15 | 30 | 60;
  recurringEnabled: boolean;
}

export const DEFAULT_ALARM_CONFIG: EffectiveAlarmConfig = {
  enabled: true,
  soundEnabled: true,
  soundId: 'classic_bell',
  volume: 0.85,
  snoozeMinutes: 5,
  maxRepeats: 3,
  vibrationEnabled: true,
  leadMinutes: 10,
  recurringEnabled: true,
};

/**
 * Resolves effective alarm configuration by merging user global settings with per-lecture overrides.
 */
export function resolveEffectiveAlarmConfig(
  settings: UserNotificationSettings | null | undefined,
  lecture?: Pick<LectureWithSubject, 'recurrence_group_id' | 'reminder_overrides' | 'status'> | null,
): EffectiveAlarmConfig {
  const globalEnabled =
    (settings?.notifications_enabled ?? true) && (settings?.alarm_mode_enabled ?? true);
  const recurringEnabled = settings?.alarm_recurring_enabled ?? true;

  let enabled = globalEnabled;
  let soundEnabled = true;

  if (lecture) {
    if (lecture.status !== 'upcoming') {
      enabled = false;
    }
    if (lecture.recurrence_group_id && !recurringEnabled) {
      enabled = false;
    }
    const overrides = lecture.reminder_overrides;
    if (overrides) {
      if (overrides.use_defaults === false && overrides.enabled === false) {
        enabled = false;
      }
      if (overrides.alarm_enabled === false) {
        enabled = false;
      }
      if (overrides.alarm_sound_enabled === false) {
        soundEnabled = false;
      }
    }
  }

  return {
    enabled,
    soundEnabled,
    soundId: settings?.alarm_sound ?? DEFAULT_ALARM_CONFIG.soundId,
    volume:
      typeof settings?.alarm_volume === 'number'
        ? Math.min(1, Math.max(0.1, settings.alarm_volume))
        : DEFAULT_ALARM_CONFIG.volume,
    snoozeMinutes: settings?.alarm_snooze_minutes ?? DEFAULT_ALARM_CONFIG.snoozeMinutes,
    maxRepeats: settings?.alarm_max_repeats ?? DEFAULT_ALARM_CONFIG.maxRepeats,
    vibrationEnabled: settings?.alarm_vibration_enabled ?? DEFAULT_ALARM_CONFIG.vibrationEnabled,
    leadMinutes: settings?.alarm_lead_minutes ?? DEFAULT_ALARM_CONFIG.leadMinutes,
    recurringEnabled,
  };
}

/**
 * Evaluates which upcoming lecture (if any) has a due foreground alarm right now.
 * - Never triggers for cancelled, completed, dismissed, or opened alarms.
 * - Handles snoozed alarms cleanly via `snooze_until`.
 * - Handles overlapping lectures deterministically (earliest trigger_at first).
 * - Prevents stale lectures older than 30 minutes past start from popping up unexpectedly.
 */
export function findNextDueForegroundAlarm(params: {
  lectures: LectureWithSubject[];
  alarmEvents: AlarmEvent[];
  settings: UserNotificationSettings | null | undefined;
  handledSessionIds?: Set<string>;
  nowMs?: number;
}): { lecture: LectureWithSubject; triggerAtMs: number; isSnoozed: boolean } | null {
  const {
    lectures,
    alarmEvents,
    settings,
    handledSessionIds = new Set<string>(),
    nowMs = Date.now(),
  } = params;

  if (settings && (!settings.notifications_enabled || settings.alarm_mode_enabled === false)) {
    return null;
  }

  const eventsByLecture = new Map<string, AlarmEvent>();
  for (const ev of alarmEvents) {
    eventsByLecture.set(ev.lecture_id, ev);
  }

  const dueCandidates: Array<{
    lecture: LectureWithSubject;
    triggerAtMs: number;
    isSnoozed: boolean;
  }> = [];

  for (const lecture of lectures) {
    if (lecture.status !== 'upcoming') continue;

    const config = resolveEffectiveAlarmConfig(settings, lecture);
    if (!config.enabled) continue;

    const existingEvent = eventsByLecture.get(lecture.id);

    // Terminal states — NEVER re-ring
    if (
      existingEvent &&
      (existingEvent.state === 'dismissed' ||
        existingEvent.state === 'opened' ||
        existingEvent.state === 'completed' ||
        existingEvent.state === 'cancelled')
    ) {
      continue;
    }

    const startMs = new Date(lecture.start_at).getTime();
    const endMs = new Date(lecture.end_at).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;

    // Ignore lectures that already ended
    if (endMs <= nowMs) continue;

    let triggerAtMs: number;
    let isSnoozed = false;

    if (existingEvent?.state === 'snoozed' && existingEvent.snooze_until) {
      triggerAtMs = new Date(existingEvent.snooze_until).getTime();
      isSnoozed = true;
    } else if (existingEvent?.trigger_at) {
      triggerAtMs = new Date(existingEvent.trigger_at).getTime();
    } else {
      triggerAtMs = startMs - config.leadMinutes * 60 * 1000;
    }

    // Session key includes trigger timestamp so snoozing resets eligibility for the new time
    const sessionKey = `${lecture.id}:${Math.floor(triggerAtMs / 60_000)}`;
    if (handledSessionIds.has(sessionKey)) continue;

    // Due if triggerAtMs <= nowMs and within a sane 30-minute window past trigger
    const isDue = triggerAtMs <= nowMs && nowMs - triggerAtMs <= 30 * 60 * 1000;
    if (isDue) {
      dueCandidates.push({ lecture, triggerAtMs, isSnoozed });
    }
  }

  if (dueCandidates.length === 0) return null;

  // Deterministic ordering for overlapping lectures: earliest trigger first, then earliest start
  dueCandidates.sort(
    (a, b) =>
      a.triggerAtMs - b.triggerAtMs ||
      new Date(a.lecture.start_at).getTime() - new Date(b.lecture.start_at).getTime(),
  );

  return dueCandidates[0];
}
