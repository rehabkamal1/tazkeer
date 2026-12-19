import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  clearAllUserNotifications,
  deleteUserNotification,
  fetchLectureNotificationJobs,
  fetchOrCreateNotificationSettings,
  fetchPushSubscriptions,
  fetchUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  removePushSubscription,
  removePushSubscriptionByEndpoint,
  savePushSubscription,
  sendTestPushNotification,
  snoozeLectureReminder,
  updateNotificationSettings,
} from '@/features/notifications/services/notificationService';
import {
  subscribeBrowserToWebPush,
  unsubscribeBrowserFromWebPush,
} from '@/features/notifications/utils/pushBrowser';
import type { UserNotificationSettingsUpdate } from '@/types/database';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export const notificationKeys = {
  all: (userId: string) => ['notifications', userId] as const,
  settings: (userId: string) => ['notifications', userId, 'settings'] as const,
  subscriptions: (userId: string) => ['notifications', userId, 'subscriptions'] as const,
  history: (userId: string) => ['notifications', userId, 'history'] as const,
  lectureJobs: (userId: string, lectureId: string) =>
    ['notifications', userId, 'jobs', lectureId] as const,
};

export function useNotificationSettingsQuery() {
  const { user, profile, isConfigured } = useAuth();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  return useQuery({
    queryKey: user
      ? notificationKeys.settings(user.id)
      : ['notifications', 'guest', 'settings'],
    queryFn: () => fetchOrCreateNotificationSettings(user!.id, timezone),
    enabled: Boolean(user?.id && isConfigured),
  });
}

export function useUpdateNotificationSettingsMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (updates: UserNotificationSettingsUpdate) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return updateNotificationSettings(user.id, updates);
    },
    onSuccess: (updated) => {
      if (user) {
        queryClient.setQueryData(notificationKeys.settings(user.id), updated);
        void queryClient.invalidateQueries({
          queryKey: ['notifications', user.id, 'jobs'],
        });
      }
    },
  });
}

export function usePushSubscriptionsQuery() {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user
      ? notificationKeys.subscriptions(user.id)
      : ['notifications', 'guest', 'subscriptions'],
    queryFn: () => fetchPushSubscriptions(user!.id),
    enabled: Boolean(user?.id && isConfigured),
  });
}

export function useSubscribeCurrentDeviceMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      const keys = await subscribeBrowserToWebPush();
      return savePushSubscription(user.id, keys);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.subscriptions(user.id),
        });
      }
    },
  });
}

export function useUnsubscribeCurrentDeviceMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      const endpoint = await unsubscribeBrowserFromWebPush();
      if (endpoint) {
        await removePushSubscriptionByEndpoint(user.id, endpoint);
      }
      return endpoint;
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.subscriptions(user.id),
        });
      }
    },
  });
}

export function useRemoveDeviceMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subscriptionId: string) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return removePushSubscription(user.id, subscriptionId);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.subscriptions(user.id),
        });
      }
    },
  });
}

export function useUserNotificationsQuery() {
  const { user, isConfigured } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'TAZKEER_PUSH_RECEIVED') {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.history(user.id),
        });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [queryClient, user]);

  return useQuery({
    queryKey: user
      ? notificationKeys.history(user.id)
      : ['notifications', 'guest', 'history'],
    queryFn: () => fetchUserNotifications(user!.id),
    enabled: Boolean(user?.id && isConfigured),
    refetchInterval: 60_000,
  });
}

export function useUnreadNotificationsCount(): number {
  const { data: items = [] } = useUserNotificationsQuery();
  return items.filter((n) => !n.is_read).length;
}

export function useMarkNotificationReadMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return markNotificationRead(user.id, notificationId);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.history(user.id),
        });
      }
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return markAllNotificationsRead(user.id);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.history(user.id),
        });
      }
    },
  });
}

export function useDeleteNotificationMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return deleteUserNotification(user.id, notificationId);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.history(user.id),
        });
      }
    },
  });
}

export function useClearNotificationsMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return clearAllUserNotifications(user.id);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.history(user.id),
        });
      }
    },
  });
}

export function useLectureNotificationJobsQuery(lectureId?: string) {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey:
      user && lectureId
        ? notificationKeys.lectureJobs(user.id, lectureId)
        : ['notifications', 'guest', 'jobs'],
    queryFn: () => fetchLectureNotificationJobs(user!.id, lectureId!),
    enabled: Boolean(user?.id && lectureId && isConfigured),
  });
}

export function useSnoozeReminderMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lectureId, minutes = 10 }: { lectureId: string; minutes?: number }) =>
      snoozeLectureReminder(lectureId, minutes),
    onSuccess: (_job, vars) => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.lectureJobs(user.id, vars.lectureId),
        });
      }
    },
  });
}

export function useSendTestNotificationMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => sendTestPushNotification(),
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.history(user.id),
        });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.subscriptions(user.id),
        });
      }
    },
  });
}
