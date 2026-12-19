import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { LectureFormValues } from '@/features/lectures/schemas/lectureSchema';
import {
  createLecturesFromForm,
  deleteLectureWithScope,
  fetchDashboardLectures,
  fetchLectureById,
  fetchLecturesInRange,
  fetchLecturesPaginated,
  updateLectureStatus,
  updateLectureWithScope,
  type LectureListFilters,
  type PaginatedLecturesResult,
  type RecurrenceMutationScope,
} from '@/features/lectures/services/lectureService';
import type { LectureStatus, LectureWithSubject } from '@/types/database';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

export const lectureKeys = {
  all: (userId: string) => ['lectures', userId] as const,
  list: (userId: string, filters: LectureListFilters) =>
    ['lectures', userId, 'list', filters] as const,
  range: (userId: string, startIso: string, endIso: string) =>
    ['lectures', userId, 'range', startIso, endIso] as const,
  dashboard: (userId: string) => ['lectures', userId, 'dashboard'] as const,
  detail: (userId: string, lectureId: string) =>
    ['lectures', userId, 'detail', lectureId] as const,
};

export function useLectureByIdQuery(lectureId?: string) {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey:
      user && lectureId
        ? lectureKeys.detail(user.id, lectureId)
        : ['lectures', 'guest', 'detail'],
    queryFn: () => fetchLectureById(user!.id, lectureId!),
    enabled: Boolean(user?.id && lectureId && isConfigured),
  });
}

export function useLecturesListQuery(filters: LectureListFilters) {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user ? lectureKeys.list(user.id, filters) : ['lectures', 'guest', 'list'],
    queryFn: () => fetchLecturesPaginated(user!.id, filters),
    enabled: Boolean(user?.id && isConfigured),
    placeholderData: (prev) => prev,
  });
}

export function useCalendarLecturesQuery(rangeStartIso: string, rangeEndIso: string) {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user
      ? lectureKeys.range(user.id, rangeStartIso, rangeEndIso)
      : ['lectures', 'guest', 'range'],
    queryFn: () => fetchLecturesInRange(user!.id, rangeStartIso, rangeEndIso),
    enabled: Boolean(user?.id && isConfigured && rangeStartIso && rangeEndIso),
  });
}

export function useDashboardLecturesQuery() {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user ? lectureKeys.dashboard(user.id) : ['lectures', 'guest', 'dashboard'],
    queryFn: () => fetchDashboardLectures(user!.id),
    enabled: Boolean(user?.id && isConfigured),
  });
}

export function useCreateLectureMutation() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  return useMutation({
    mutationFn: (values: LectureFormValues) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return createLecturesFromForm(user.id, values, timezone);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: lectureKeys.all(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
      }
    },
  });
}

export function useUpdateLectureMutation() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const timezone = profile?.timezone || DEFAULT_TIMEZONE;

  return useMutation({
    mutationFn: ({
      originalLecture,
      values,
      scope = 'single',
    }: {
      originalLecture: LectureWithSubject;
      values: LectureFormValues;
      scope?: RecurrenceMutationScope;
    }) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return updateLectureWithScope(user.id, originalLecture, values, timezone, scope);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: lectureKeys.all(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
      }
    },
  });
}

export function useUpdateLectureStatusMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lectureId, status }: { lectureId: string; status: LectureStatus }) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return updateLectureStatus(user.id, lectureId, status);
    },
    onMutate: async ({ lectureId, status }) => {
      if (!user) return undefined;
      await queryClient.cancelQueries({ queryKey: lectureKeys.all(user.id) });

      const previousDash = queryClient.getQueryData<LectureWithSubject[]>(
        lectureKeys.dashboard(user.id),
      );

      if (previousDash) {
        queryClient.setQueryData<LectureWithSubject[]>(
          lectureKeys.dashboard(user.id),
          previousDash.map((item) => (item.id === lectureId ? { ...item, status } : item)),
        );
      }

      const listSnapshots = queryClient.getQueriesData<PaginatedLecturesResult>({
        queryKey: ['lectures', user.id, 'list'],
      });
      for (const [key, data] of listSnapshots) {
        if (!data) continue;
        queryClient.setQueryData<PaginatedLecturesResult>(key, {
          ...data,
          items: data.items.map((item) =>
            item.id === lectureId ? { ...item, status } : item,
          ),
        });
      }

      return { previousDash, listSnapshots };
    },
    onError: (_err, _vars, context) => {
      if (!user || !context) return;
      if (context.previousDash) {
        queryClient.setQueryData(lectureKeys.dashboard(user.id), context.previousDash);
      }
      for (const [key, data] of context.listSnapshots) {
        queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: lectureKeys.all(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
      }
    },
  });
}

export function useDeleteLectureMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      lecture,
      scope,
    }: {
      lecture: Pick<LectureWithSubject, 'id' | 'recurrence_group_id' | 'start_at'>;
      scope: RecurrenceMutationScope;
    }) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return deleteLectureWithScope(user.id, lecture, scope);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: lectureKeys.all(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
      }
    },
  });
}
