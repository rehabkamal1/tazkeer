import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAlarmEventsQuery } from '@/features/alarm/hooks/useAlarms';
import { findNextDueForegroundAlarm } from '@/features/alarm/utils/alarmLifecycle';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useDashboardLecturesQuery } from '@/features/lectures/hooks/useLectures';
import { useNotificationSettingsQuery } from '@/features/notifications/hooks/useNotifications';

interface SwPushMessage {
  type?: string;
  payload?: {
    data?: {
      lectureId?: string;
      reminderType?: string;
      alarmMode?: boolean;
    };
  };
}

/**
 * Watches for due lecture alarms while the application is open:
 * 1) Listens to Service Worker `TAZKEER_PUSH_RECEIVED` messages -> immediately opens `/alarm/:lectureId`.
 * 2) Evaluates upcoming lectures against persisted `alarm_events` every 15 seconds to trigger foreground alarms reliably.
 */
export function GlobalAlarmWatcher() {
  const { isAuthenticated, isSuspended } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isOnAlarmOrAdmin =
    location.pathname.startsWith('/alarm') || location.pathname.startsWith('/admin');

  const { data: lectures = [] } = useDashboardLecturesQuery();
  const { data: alarmEvents = [] } = useAlarmEventsQuery();
  const { data: settings } = useNotificationSettingsQuery();

  const handledSessionIdsRef = useRef<Set<string>>(new Set());

  // 1. Listen to Service Worker push notifications arriving while app is open
  useEffect(() => {
    if (!isAuthenticated || isSuspended) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const handleSwMessage = (event: MessageEvent<SwPushMessage>) => {
      if (event.data?.type !== 'TAZKEER_PUSH_RECEIVED') return;

      const data = event.data.payload?.data;
      if (!data?.lectureId) return;
      if (data.reminderType === 'test') return;
      if (settings && (!settings.notifications_enabled || settings.alarm_mode_enabled === false)) {
        return;
      }
      if (location.pathname === `/alarm/${data.lectureId}`) return;

      navigate(`/alarm/${data.lectureId}?from=push&reminder=${data.reminderType ?? 'alarm'}`);
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [isAuthenticated, isSuspended, settings, location.pathname, navigate]);

  // 2. Foreground alarm monitor for due lectures while the app is open
  useEffect(() => {
    if (!isAuthenticated || isSuspended || isOnAlarmOrAdmin) return;

    const checkDue = () => {
      const due = findNextDueForegroundAlarm({
        lectures,
        alarmEvents,
        settings,
        handledSessionIds: handledSessionIdsRef.current,
        nowMs: Date.now(),
      });

      if (!due) return;

      const sessionKey = `${due.lecture.id}:${Math.floor(due.triggerAtMs / 60_000)}`;
      handledSessionIdsRef.current.add(sessionKey);

      navigate(`/alarm/${due.lecture.id}?from=foreground`);
    };

    checkDue();
    const interval = window.setInterval(checkDue, 15_000);
    return () => window.clearInterval(interval);
  }, [isAuthenticated, isSuspended, isOnAlarmOrAdmin, lectures, alarmEvents, settings, navigate]);

  return null;
}
