'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import { useAuth } from '@/lib/AuthContext';
import { getNativeSignedOutRoute, isNativeApp } from '@/lib/native-app';
import { getDefaultRouteForRole } from '@/lib/routeRoles';

export function NativeAppEntry() {
  const router = useRouter();
  const { user, userRole, isLoading } = useAuth();

  useEffect(() => {
    if (!isNativeApp()) {
      router.replace('/');
      return;
    }
    if (isLoading) return;

    // Workspace gates resume unfinished onboarding with the restored session.
    router.replace(user ? getDefaultRouteForRole(userRole ?? 'player') : getNativeSignedOutRoute());
  }, [isLoading, router, user, userRole]);

  return <AppLoadingScreen />;
}
