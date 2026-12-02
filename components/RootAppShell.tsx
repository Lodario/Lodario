'use client';

import React from 'react';
import { CoachThemeProvider } from '@/components/coach/CoachThemeProvider';
import { usePathname } from 'next/navigation';
import { AuthGate } from '@/components/AuthGate';
import { DataProvider } from '@/lib/DataContext';
import { BottomNav } from '@/components/BottomNav';
import { PlayerSwipeNavigation } from '@/components/PlayerSwipeNavigation';
import { SystemBarFades } from '@/components/SystemBarFades';
import { NativeAppEntry } from '@/components/NativeAppEntry';
import { OfflineBanner } from '@/components/OfflineBanner';
import { OnboardingGate } from '@/components/OnboardingGate';
import { PublicBetaAgeGate } from '@/components/PublicBetaAgeGate';
import { RequiredConsentGate } from '@/components/RequiredConsentGate';
import { PlayerAccessGate } from '@/components/guardian/PlayerAccessGate';
import { isCoachRoute, isGuardianRoute } from '@/lib/routeRoles';
import { useNativeApp } from '@/hooks/useNativeApp';
import { isMarketingPath, NATIVE_APP_ENTRY } from '@/lib/native-app';
import {
  getPublicBetaDisabledRouteRule,
  isPublicBetaPublicRoute,
  PUBLIC_BETA_FEATURES,
} from '@/lib/betaScope.mjs';

interface RootAppShellProps {
  children: React.ReactNode;
}

export function RootAppShell({ children }: RootAppShellProps) {
  const pathname = usePathname();
  const native = useNativeApp();
  if (pathname === NATIVE_APP_ENTRY) return <>{children}</>;
  if (native && isMarketingPath(pathname)) return <NativeAppEntry />;
  // Signup owns its age/consent gates and checks them before any sporting-data access.
  if (pathname === '/player-signup') return <>{children}</>;
  const disabledRoute = getPublicBetaDisabledRouteRule(pathname);
  const publicRoute = isPublicBetaPublicRoute(pathname)
    || (PUBLIC_BETA_FEATURES.guardianAndMinorAccounts && pathname.startsWith('/guardian/invite/'));
  const coachRoute = isCoachRoute(pathname);
  const guardianRoute = isGuardianRoute(pathname);
  const navigationRoute = ['/app', '/log', '/calendar', '/analytics'].includes(pathname);

  if (disabledRoute) {
    return null;
  }

  if (publicRoute) {
    return (
      <div className="min-h-screen bg-[var(--background)]">
        {children}
      </div>
    );
  }

  if (coachRoute) {
    return (
      <AuthGate requiredRole="coach">
        <PublicBetaAgeGate>
          <RequiredConsentGate>
            <CoachThemeProvider>
              {children}
            </CoachThemeProvider>
          </RequiredConsentGate>
        </PublicBetaAgeGate>
      </AuthGate>
    );
  }

  if (guardianRoute && PUBLIC_BETA_FEATURES.guardianAndMinorAccounts) {
    return (
      <AuthGate requiredRole="guardian">
        <RequiredConsentGate>
        <div className="min-h-screen bg-[var(--background)]">
          {children}
        </div>
        </RequiredConsentGate>
      </AuthGate>
    );
  }

  return (
    <AuthGate requiredRole="player">
      <PlayerAccessGate>
        <RequiredConsentGate>
          <DataProvider>
            <OnboardingGate>
              <div className={`player-app-shell max-w-md mx-auto min-h-screen relative overflow-hidden flex flex-col ${native ? 'native-player-app-shell' : ''} ${pathname.startsWith('/profile') ? 'player-profile-shell' : ''}`}>
                <OfflineBanner />
                <PlayerSwipeNavigation />
                <main data-page-scroll className={`flex-1 overflow-y-auto ${navigationRoute ? 'pb-24' : ''}`}>
                  {children}
                </main>
                {navigationRoute && <BottomNav />}
                <SystemBarFades />
              </div>
            </OnboardingGate>
          </DataProvider>
        </RequiredConsentGate>
      </PlayerAccessGate>
    </AuthGate>
  );
}
