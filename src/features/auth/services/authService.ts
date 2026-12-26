import { assertSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { setRememberSessionPreference } from '@/lib/supabase/storage';
import { ensureUserProfile } from '@/features/profile/services/profileService';
import type { SignInPayload, SignUpPayload, SignUpResult } from '@/types/auth';
import type { UserRole } from '@/types/database';
import { DEFAULT_TIMEZONE } from '@/utils/timezones';

function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return '';
}

export async function signUpWithEmail(payload: SignUpPayload): Promise<SignUpResult> {
  assertSupabaseConfigured();

  const trimmedName = payload.fullName.trim();
  const normalizedEmail = payload.email.trim().toLowerCase();
  const timezone = payload.timezone ?? DEFAULT_TIMEZONE;

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: payload.password,
    options: {
      emailRedirectTo: `${getAppOrigin()}/auth/callback`,
      data: {
        full_name: trimmedName,
        timezone,
      },
    },
  });

  if (error) {
    throw error;
  }

  // If Supabase returns an active session immediately (email confirmations disabled),
  // guarantee the profile record exists right away.
  if (data.user && data.session) {
    try {
      await ensureUserProfile(data.user, trimmedName);
    } catch {
      // Trigger on auth.users handles profile creation; auth context will also sync on redirect.
    }
  }

  // Supabase obfuscates existing confirmed emails by returning a user with empty identities array.
  const isDuplicateUnconfirmedHint =
    Boolean(data.user) &&
    Array.isArray(data.user?.identities) &&
    data.user.identities.length === 0;

  if (isDuplicateUnconfirmedHint) {
    throw new Error('User already registered');
  }

  return {
    user: data.user,
    session: data.session,
    requiresEmailVerification: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(payload: SignInPayload) {
  assertSupabaseConfigured();

  // Persist storage choice before signing in so Supabase stores the session accordingly.
  setRememberSessionPreference(payload.rememberMe);

  const normalizedEmail = payload.email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: payload.password,
  });

  if (error) {
    throw error;
  }

  if (data.user) {
    try {
      await ensureUserProfile(data.user);
    } catch {
      // Non-fatal here; AuthProvider will retry fetching the profile.
    }
  }

  return data;
}

export async function fetchUserRole(userId: string): Promise<UserRole> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();

    if (error || !data) return 'user';
    if (data.role === 'super_admin' || data.role === 'admin') {
      return data.role;
    }
    return 'user';
  } catch {
    return 'user';
  }
}

export async function resendVerificationEmail(email: string): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: `${getAppOrigin()}/auth/callback`,
    },
  });

  if (error) {
    throw error;
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    {
      redirectTo: `${getAppOrigin()}/reset-password`,
    },
  );

  if (error) {
    throw error;
  }
}

export async function updateUserPassword(newPassword: string): Promise<void> {
  assertSupabaseConfigured();

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}
