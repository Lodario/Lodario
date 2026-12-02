'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { AppRole, isAppRole } from './routeRoles';
import { buildSignupEmailPreference } from './signup-consent';
import { isNativeApp, rememberNativeAccount, NATIVE_SIGN_IN } from './native-app';
import {
  isPublicBetaRoleEnabled,
  PUBLIC_BETA_UNAVAILABLE_MESSAGE,
} from './betaScope.mjs';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userRole: AppRole | null;
  availableRoles: AppRole[];
  isLoading: boolean;
  signUp: (email: string, password: string, role?: AppRole, choices?: { marketingEmails: boolean; emailRedirectTo?: string }) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  setUserRole: (role: AppRole) => Promise<{ error: string | null }>;
  switchRole: (role: AppRole) => Promise<{ error: string | null }>;
  refreshUserRoles: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  updateDisplayName: (fullName: string) => Promise<{ error: string | null }>;
  updateEmail: (email: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  userRole: null,
  availableRoles: [],
  isLoading: true,
  signUp: async () => ({ error: null }),
  signIn: async () => ({ error: null }),
  setUserRole: async () => ({ error: null }),
  switchRole: async () => ({ error: null }),
  refreshUserRoles: async () => {},
  signOut: async () => {},
  resetPassword: async () => ({ error: null }),
  updatePassword: async () => ({ error: null }),
  updateDisplayName: async () => ({ error: null }),
  updateEmail: async () => ({ error: null }),
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRoleState] = useState<AppRole | null>(null);
  const [availableRoles, setAvailableRoles] = useState<AppRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const resolveUserRole = async (activeUser: User): Promise<{ active: AppRole | null; roles: AppRole[] }> => {
    const metadataRole = isAppRole(activeUser.user_metadata?.role) ? activeUser.user_metadata.role : null;
    const enabledMetadataRole = isPublicBetaRoleEnabled(metadataRole) ? metadataRole : null;
    const needsRoleSelection = activeUser.user_metadata?.needs_role_selection === true;

    const [{ data: profile, error }, { data: roleRows }] = await Promise.all([
      supabase.from('profiles').select('id, role').eq('id', activeUser.id).maybeSingle(),
      supabase.from('user_account_roles').select('role').eq('user_id', activeUser.id).eq('status', 'active'),
    ]);

    if (error) {
      console.error('[auth] Unable to resolve account role.');
    }

    const profileRole = isAppRole(profile?.role)
      ? profile.role
      : enabledMetadataRole ?? (needsRoleSelection ? null : 'player');
    const roles = Array.from(
      new Set([profileRole, ...(roleRows ?? []).map(row => row.role).filter(isAppRole)]),
    ).filter((role): role is AppRole => isAppRole(role) && isPublicBetaRoleEnabled(role));
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(`lodario-active-role:${activeUser.id}`);
    } catch {
      // Account routing must also work when browser storage is unavailable.
    }
    const active = isAppRole(saved) && roles.includes(saved)
      ? saved
      : isPublicBetaRoleEnabled(profileRole)
        ? profileRole
        : roles[0] ?? null;
    return { active, roles };
  };

  useEffect(() => {
    let isMounted = true;
    let activeUserId: string | null | undefined;
    let syncVersion = 0;
    let authEventReceived = false;
    let authTimer: ReturnType<typeof setTimeout> | undefined;

    const syncSession = async (nextSession: Session | null, updateUser = false) => {
      if (!isMounted) return;
      if (nextSession?.user) rememberNativeAccount();

      setSession(nextSession);
      setUser(current => current?.id === nextSession?.user.id && !updateUser ? current : nextSession?.user ?? null);

      const nextUserId = nextSession?.user.id ?? null;
      // INITIAL_SESSION/getSession and token refreshes can report the same user.
      // Keep the current workspace mounted and reuse any role lookup in progress.
      if (activeUserId === nextUserId) return;
      activeUserId = nextUserId;
      const version = ++syncVersion;

      if (!nextSession?.user) {
        setUserRoleState(null);
        setAvailableRoles([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const resolvedRole = await resolveUserRole(nextSession.user);
      if (!isMounted || version !== syncVersion) return;
      setUserRoleState(resolvedRole.active);
      setAvailableRoles(resolvedRole.roles);
      setIsLoading(false);
    };

    const getInitialSession = async () => {
      setIsLoading(true);
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!authEventReceived) await syncSession(currentSession);
    };

    void getInitialSession();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        authEventReceived = true;
        clearTimeout(authTimer);
        // Supabase invokes listeners under its auth lock. Start database requests
        // after the callback returns so they do not wait on that same lock.
        authTimer = setTimeout(() => {
          void syncSession(newSession, event === 'USER_UPDATED');
        }, 0);
      }
    );

    return () => {
      isMounted = false;
      clearTimeout(authTimer);
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string, role?: AppRole, choices?: { marketingEmails: boolean; emailRedirectTo?: string }): Promise<{ error: string | null }> => {
    if (role && !isPublicBetaRoleEnabled(role)) {
      return { error: PUBLIC_BETA_UNAVAILABLE_MESSAGE };
    }

    const metadata: Record<string, unknown> = role
      ? { role, needs_role_selection: false }
      : { needs_role_selection: true };
    metadata.marketing_signup_preference = buildSignupEmailPreference(choices?.marketingEmails);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: metadata, ...(choices?.emailRedirectTo ? {emailRedirectTo:choices.emailRedirectTo} : {}) },
    });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const setUserRole = async (role: AppRole): Promise<{ error: string | null }> => {
    if (!user) return { error: 'You must be signed in to choose a role.' };
    if (!isPublicBetaRoleEnabled(role)) return { error: PUBLIC_BETA_UNAVAILABLE_MESSAGE };

    const { error: profileError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          role,
        },
        { onConflict: 'id' }
      );

    if (profileError) {
      return { error: profileError.message };
    }

    const { data, error: metadataError } = await supabase.auth.updateUser({
      data: {
        ...(user.user_metadata ?? {}),
        role,
        needs_role_selection: null,
      },
    });

    if (metadataError) {
      console.error('[auth] Unable to save account-role metadata.');
    }

    if (data.user) {
      setUser(data.user);
    }

    setUserRoleState(role);
    setAvailableRoles(current => Array.from(new Set([...current, role])));
    return { error: null };
  };

  const refreshUserRoles = async () => {
    if (!user) return;
    const resolved = await resolveUserRole(user);
    setAvailableRoles(resolved.roles);
    setUserRoleState(current => current && resolved.roles.includes(current) ? current : resolved.active);
  };

  const switchRole = async (role: AppRole): Promise<{ error: string | null }> => {
    if (!user) return { error: 'Sign in to change workspace.' };
    if (!isPublicBetaRoleEnabled(role)) return { error: PUBLIC_BETA_UNAVAILABLE_MESSAGE };
    let roles = availableRoles;
    if (!roles.includes(role)) {
      const resolved = await resolveUserRole(user);
      roles = resolved.roles;
      setAvailableRoles(roles);
    }
    if (!roles.includes(role)) return { error: 'That workspace is not available for this account.' };
    window.localStorage.setItem(`lodario-active-role:${user.id}`, role);
    setUserRoleState(role);
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    rememberNativeAccount();
    setUser(null);
    setSession(null);
    setUserRoleState(null);
    setAvailableRoles([]);
    // Account deletion shows its confirmation and password reset owns its redirect.
    if (isNativeApp() && ![NATIVE_SIGN_IN, '/delete-account', '/reset-password'].includes(window.location.pathname)) {
      window.location.replace(NATIVE_SIGN_IN);
    }
  };

  const resetPassword = async (email: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return { error: error.message };
    return { error: null };
  };

  const updatePassword = async (password: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const updateDisplayName = async (fullName: string): Promise<{ error: string | null }> => {
    if (!user) return { error: 'You must be signed in to update your name.' };

    const trimmedName = fullName.trim();
    if (!trimmedName) return { error: 'Name cannot be empty.' };

    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...(user.user_metadata ?? {}),
        full_name: trimmedName,
      },
    });

    if (error) return { error: error.message };
    if (data.user) setUser(data.user);
    return { error: null };
  };

  const updateEmail = async (email: string): Promise<{ error: string | null }> => {
    if (!user) return { error: 'You must be signed in to update your email.' };

    const trimmedEmail = email.trim();
    if (!trimmedEmail) return { error: 'Email cannot be empty.' };

    const { data, error } = await supabase.auth.updateUser({ email: trimmedEmail });
    if (error) return { error: error.message };
    if (data.user) setUser(data.user);
    return { error: null };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        userRole,
        availableRoles,
        isLoading,
        signUp,
        signIn,
        setUserRole,
        switchRole,
        refreshUserRoles,
        signOut,
        resetPassword,
        updatePassword,
        updateDisplayName,
        updateEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
