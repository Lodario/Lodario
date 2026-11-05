'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import { useAuth } from '@/lib/AuthContext';
import { getPlayerAgeState, type PlayerAgeState } from '@/lib/guardian/onboarding';
import { PlayerAgeSetup } from './PlayerAgeSetup';
import { RestrictedPlayerPage } from './RestrictedPlayerPage';
import { AccountPrivacyActions } from '@/components/AccountPrivacyActions';
import { PublicLegalLinks } from '@/components/legal/PublicLegalLinks';
import { DOB_REVIEW_EVENT } from '@/lib/guardian/dob-review';

/** Country and Guardian setup runs before consent and all sporting-data providers. */
export function PlayerAccessGate({ children, ageSetup }: { children: React.ReactNode; ageSetup?: React.ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<PlayerAgeState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getPlayerAgeState();
      setState(result.data);
      setError(result.error || (!result.data ? 'Account eligibility could not be checked.' : null));
    } catch {setState(null);setError('Account eligibility could not be checked. Please try again.');}
    finally {setLoading(false);}
  }, []);

  useEffect(() => { void refresh(); }, [refresh, user?.id]);
  useEffect(()=>{
    if(typeof window==='undefined')return;
    const updated=()=>{void refresh();};
    window.addEventListener(DOB_REVIEW_EVENT,updated);
    return()=>window.removeEventListener(DOB_REVIEW_EVENT,updated);
  },[refresh]);

  if (loading) return <AppLoadingScreen />;
  if (error) return <div className="mx-auto max-w-md space-y-4 p-6"><h1 className="text-xl font-bold">Account setup unavailable</h1><p role="alert">{error}</p><button onClick={() => void refresh()} className="min-h-11 rounded-xl bg-[var(--accent-primary)] px-5 font-bold text-black">Try again</button><PublicLegalLinks /><AccountPrivacyActions compact /></div>;
  if (!state?.hasAgeIdentity) return ageSetup ?? <PlayerAgeSetup onComplete={() => void refresh()} />;
  if (state.restricted || (state.guardianConnectionRequired && !state.hasGuardianConnection)) {
    return <RestrictedPlayerPage state={state} onRefresh={() => void refresh()} />;
  }
  return <>{children}</>;
}
