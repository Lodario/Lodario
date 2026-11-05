'use client';
import { AppLoadingScreen } from './AppLoadingScreen';
import { useData } from '@/lib/DataContext';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
/** Age/country and consent are checked before DataProvider in RootAppShell. */
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { profile, isLoading } = useData();
  const router=useRouter();
  useEffect(()=>{if(!isLoading&&!profile?.onboardingCompleted)router.replace('/player-signup?resume=1');},[isLoading,profile?.onboardingCompleted,router]);
  if (isLoading||!profile?.onboardingCompleted) return <AppLoadingScreen />;
  return <>{children}</>;
}
