import { useQuery } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { PublicPlatformStatus } from '@/types/database';

const DEFAULT_PUBLIC_STATUS: PublicPlatformStatus = {
  platform_name: 'تذكير',
  platform_description: 'جدولك.. في موعده — منصة ذكية لجدولة المحاضرات والتذكير بها',
  support_email: 'support@tazkeer.app',
  default_timezone: 'Africa/Cairo',
  maintenance_mode: false,
  maintenance_message: 'نعمل حالياً على تحديث وتحسين منصة تذكير. سنعود قريباً!',
  allow_new_registrations: true,
};

async function fetchPublicPlatformStatus(): Promise<PublicPlatformStatus> {
  if (!isSupabaseConfigured) return DEFAULT_PUBLIC_STATUS;
  try {
    const { data, error } = await supabase.rpc('get_public_platform_status');
    if (error || !data) return DEFAULT_PUBLIC_STATUS;
    return { ...DEFAULT_PUBLIC_STATUS, ...(data as Partial<PublicPlatformStatus>) };
  } catch {
    return DEFAULT_PUBLIC_STATUS;
  }
}

export function usePlatformStatusQuery() {
  return useQuery({
    queryKey: ['platform', 'public-status'],
    queryFn: fetchPublicPlatformStatus,
    staleTime: 60_000,
    retry: 0,
  });
}
