import type { Session, User } from '@supabase/supabase-js';
import type { Profile, UserRole } from './database';

export interface SignUpPayload {
  fullName: string;
  email: string;
  password: string;
  timezone?: string;
}

export interface SignInPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  requiresEmailVerification: boolean;
}

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: UserRole;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSuspended: boolean;
  suspensionReason: string | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  refreshProfile: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
}
