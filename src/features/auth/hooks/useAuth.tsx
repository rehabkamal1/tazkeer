import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { ensureUserProfile } from '@/features/profile/services/profileService';
import { signOutUser } from '@/features/auth/services/authService';
import type { AuthContextValue } from '@/types/auth';
import type { Profile, UserRole } from '@/types/database';

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchOwnRoleSafe(userId: string): Promise<UserRole> {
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<UserRole>('user');
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [isProfileLoading, setIsProfileLoading] = useState<boolean>(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const manualSignOutRef = useRef(false);
  const hadActiveSessionRef = useRef(false);
  const lastActiveStampedUserRef = useRef<string | null>(null);

  const syncProfileAndRole = useCallback(
    async (targetUser: User | null): Promise<Profile | null> => {
      if (!targetUser || !isSupabaseConfigured) {
        setProfile(null);
        setRole('user');
        return null;
      }

      setIsProfileLoading(true);
      try {
        const [ensured, resolvedRole] = await Promise.all([
          ensureUserProfile(targetUser),
          fetchOwnRoleSafe(targetUser.id),
        ]);

        setProfile(ensured);
        setRole(resolvedRole);
        queryClient.setQueryData(['profile', targetUser.id], ensured);

        // Stamp last_active_at once per browser session for active accounts
        if (
          ensured.account_status !== 'suspended' &&
          lastActiveStampedUserRef.current !== targetUser.id
        ) {
          lastActiveStampedUserRef.current = targetUser.id;
          void supabase
            .from('profiles')
            .update({ last_active_at: new Date().toISOString() })
            .eq('id', targetUser.id);
        }

        return ensured;
      } catch {
        return null;
      } finally {
        setIsProfileLoading(false);
      }
    },
    [queryClient],
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    const initializeAuth = async () => {
      try {
        const {
          data: { session: initialSession },
          error,
        } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (error) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setRole('user');
          setSessionExpiredMessage('انتهت صلاحية جلستك السابقة. يرجى تسجيل الدخول مجدداً.');
        } else {
          setSession(initialSession);
          setUser(initialSession?.user ?? null);
          hadActiveSessionRef.current = Boolean(initialSession);

          if (initialSession?.user) {
            await syncProfileAndRole(initialSession.user);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      if (event === 'SIGNED_OUT') {
        if (hadActiveSessionRef.current && !manualSignOutRef.current) {
          setSessionExpiredMessage('انتهت صلاحية جلستك. يرجى تسجيل الدخول مرة أخرى للمتابعة.');
        }
        manualSignOutRef.current = false;
        hadActiveSessionRef.current = false;
        lastActiveStampedUserRef.current = null;
        setSession(null);
        setUser(null);
        setProfile(null);
        setRole('user');
        queryClient.clear();
        return;
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        hadActiveSessionRef.current = true;
        setSessionExpiredMessage(null);
        window.setTimeout(() => {
          if (isMounted) {
            void syncProfileAndRole(nextSession.user);
          }
        }, 0);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient, syncProfileAndRole]);

  const refreshProfile = useCallback(async () => {
    return syncProfileAndRole(user);
  }, [syncProfileAndRole, user]);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const signOut = useCallback(async () => {
    manualSignOutRef.current = true;
    try {
      if (isSupabaseConfigured) {
        await signOutUser();
      }
    } finally {
      hadActiveSessionRef.current = false;
      lastActiveStampedUserRef.current = null;
      setSession(null);
      setUser(null);
      setProfile(null);
      setRole('user');
      queryClient.clear();
    }
  }, [queryClient]);

  const isSuspended = profile?.account_status === 'suspended';
  const isSuperAdmin = !isSuspended && role === 'super_admin';
  const isAdmin = !isSuspended && (role === 'admin' || role === 'super_admin');

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      role,
      isAdmin,
      isSuperAdmin,
      isSuspended,
      suspensionReason: profile?.suspension_reason ?? null,
      isLoading,
      isProfileLoading,
      isAuthenticated: Boolean(session && user),
      isConfigured: isSupabaseConfigured,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      refreshProfile,
      signOut,
    }),
    [
      user,
      session,
      profile,
      role,
      isAdmin,
      isSuperAdmin,
      isSuspended,
      isLoading,
      isProfileLoading,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      refreshProfile,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('يجب استخدام useAuth داخل AuthProvider');
  }
  return ctx;
}
