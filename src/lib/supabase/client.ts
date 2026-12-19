import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { authSessionStorage } from './storage';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-public-key'),
);

export const supabaseConfigError = isSupabaseConfigured
  ? null
  : 'متغيرات البيئة VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY غير مضبوطة. يرجى إعداد ملف .env بقيم مشروع Supabase الحقيقي.';

// Fallback placeholder prevents module evaluation crash before UI renders the configuration notice.
// Actual auth calls guard on `isSupabaseConfigured` first.
const effectiveUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const effectiveAnonKey = isSupabaseConfigured
  ? supabaseAnonKey
  : 'placeholder-anon-key-not-configured';

export const supabase: SupabaseClient<Database> = createClient<Database>(
  effectiveUrl,
  effectiveAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storage: authSessionStorage,
      storageKey: 'tazkeer-auth-token',
    },
  },
);

export function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError ?? 'اتصال Supabase غير مهيأ.');
  }
}
