import type { User } from '@supabase/supabase-js';
import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Profile, ProfileInsert, ProfileUpdate } from '@/types/database';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

/**
 * Fetches the currently authenticated user's profile.
 * Row Level Security ensures users can only read rows where id = auth.uid().
 */
export async function fetchProfileByUserId(userId: string): Promise<Profile | null> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Guarantees a profile record exists for the authenticated user.
 * The primary creation path is the Postgres trigger `on_auth_user_created`;
 * this method acts as a safe RLS-compliant fallback after login/signup.
 */
export async function ensureUserProfile(user: User, fallbackFullName?: string): Promise<Profile> {
  assertSupabaseConfigured();

  const existing = await fetchProfileByUserId(user.id);
  if (existing) {
    return existing;
  }

  const metadataName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const metadataTimezone =
    typeof user.user_metadata?.timezone === 'string' && user.user_metadata.timezone.trim()
      ? user.user_metadata.timezone.trim()
      : DEFAULT_TIMEZONE;

  const derivedName =
    fallbackFullName?.trim() ||
    metadataName ||
    user.email?.split('@')[0]?.trim() ||
    'مستخدم تذكير';

  const safeFullName = derivedName.length >= 2 ? derivedName : 'مستخدم تذكير';

  const payload: ProfileInsert = {
    id: user.id,
    full_name: safeFullName,
    email: user.email ?? null,
    avatar_url:
      typeof user.user_metadata?.avatar_url === 'string'
        ? user.user_metadata.avatar_url
        : null,
    timezone: metadataTimezone,
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Updates the authenticated user's own profile fields.
 * RLS enforces `auth.uid() = id`.
 */
export async function updateUserProfile(
  userId: string,
  updates: Pick<ProfileUpdate, 'full_name' | 'timezone' | 'avatar_url'>,
): Promise<Profile> {
  assertSupabaseConfigured();

  const { data, error } = await supabase
    .from('profiles')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return data;
}
