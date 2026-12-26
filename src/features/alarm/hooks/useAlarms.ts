import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  acknowledgeLectureAlarm,
  fetchUserAlarmEvents,
  snoozeLectureAlarm,
} from '@/features/alarm/services/alarmService';
import { notificationKeys } from '@/features/notifications/hooks/useNotifications';

export const alarmKeys = {
  all: (userId: string) => ['alarms', userId] as const,
  events: (userId: string) => ['alarms', userId, 'events'] as const,
};

export function useAlarmEventsQuery() {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user ? alarmKeys.events(user.id) : ['alarms', 'guest', 'events'],
    queryFn: () => fetchUserAlarmEvents(user!.id),
    enabled: Boolean(user?.id && isConfigured),
    refetchInterval: 60_000,
  });
}

export function useAcknowledgeAlarmMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      lectureId,
      action,
    }: {
      lectureId: string;
      action: 'ringing' | 'dismissed' | 'opened';
    }) => acknowledgeLectureAlarm(lectureId, action),
    onSuccess: (_data, vars) => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: alarmKeys.events(user.id) });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.lectureJobs(user.id, vars.lectureId),
        });
      }
    },
  });
}

export function useSnoozeAlarmMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      lectureId,
      minutes,
    }: {
      lectureId: string;
      minutes: 5 | 10 | 15;
    }) => snoozeLectureAlarm(lectureId, minutes),
    onSuccess: (_job, vars) => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: alarmKeys.events(user.id) });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.lectureJobs(user.id, vars.lectureId),
        });
      }
    },
  });
}
