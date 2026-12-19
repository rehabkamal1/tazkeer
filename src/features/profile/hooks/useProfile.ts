import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  fetchProfileByUserId,
  updateUserProfile,
} from '@/features/profile/services/profileService';
import type { ProfileUpdateFormValues } from '@/features/profile/schemas/profileSchema';

export const profileQueryKey = (userId: string) => ['profile', userId] as const;

export function useProfileQuery() {
  const { user, isConfigured } = useAuth();

  return useQuery({
    queryKey: user ? profileQueryKey(user.id) : ['profile', 'guest'],
    queryFn: () => fetchProfileByUserId(user!.id),
    enabled: Boolean(user?.id && isConfigured),
  });
}

export function useUpdateProfileMutation() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: ProfileUpdateFormValues) => {
      if (!user) {
        throw new Error('يجب تسجيل الدخول أولاً لتحديث الملف الشخصي.');
      }

      return updateUserProfile(user.id, {
        full_name: values.fullName.trim(),
        timezone: values.timezone,
      });
    },
    onSuccess: async (updatedProfile) => {
      if (user) {
        queryClient.setQueryData(profileQueryKey(user.id), updatedProfile);
      }
      await refreshProfile();
    },
  });
}
