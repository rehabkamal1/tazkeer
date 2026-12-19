import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  createSubject,
  deleteSubject,
  fetchSubjects,
  toggleSubjectArchive,
  updateSubject,
} from '@/features/subjects/services/subjectService';
import type { SubjectFormValues } from '@/features/subjects/schemas/subjectSchema';

export const subjectsQueryKey = (userId: string) => ['subjects', userId] as const;

export function useSubjectsQuery() {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user ? subjectsQueryKey(user.id) : ['subjects', 'guest'],
    queryFn: () => fetchSubjects(user!.id),
    enabled: Boolean(user?.id && isConfigured),
  });
}

export function useCreateSubjectMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: SubjectFormValues) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return createSubject(user.id, values);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(user.id) });
      }
    },
  });
}

export function useUpdateSubjectMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ subjectId, values }: { subjectId: string; values: SubjectFormValues }) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return updateSubject(user.id, subjectId, {
        name: values.name,
        color: values.color,
        instructor: values.instructor,
        description: values.description,
        is_active: values.isActive,
      });
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['lectures', user.id] });
      }
    },
  });
}

export function useArchiveSubjectMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ subjectId, isActive }: { subjectId: string; isActive: boolean }) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return toggleSubjectArchive(user.id, subjectId, isActive);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['lectures', user.id] });
      }
    },
  });
}

export function useDeleteSubjectMutation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subjectId: string) => {
      if (!user) throw new Error('يجب تسجيل الدخول أولاً.');
      return deleteSubject(user.id, subjectId);
    },
    onSuccess: () => {
      if (user) {
        void queryClient.invalidateQueries({ queryKey: subjectsQueryKey(user.id) });
        void queryClient.invalidateQueries({ queryKey: ['lectures', user.id] });
      }
    },
  });
}
