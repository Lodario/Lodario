'use client';

import { useRouter } from 'next/navigation';
import { ProfileForm } from '@/components/ProfileForm';
import { ProfileSection } from '@/components/ProfileSection';
import { InjuryTracker } from '@/components/InjuryTracker';
import { FeedbackButton } from '@/components/FeedbackModal';
import { useData } from '@/lib/DataContext';
import { useAuth } from '@/lib/AuthContext';
import { ChevronRight, LogOut, ShieldCheck, ShieldPlus, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { PUBLIC_BETA_FEATURES } from '@/lib/betaScope.mjs';
import { PublicLegalLinks } from '@/components/legal/PublicLegalLinks';
import { AccountPrivacyActions } from '@/components/AccountPrivacyActions';
import { EmailPreferences } from '@/components/EmailPreferences';
import { Mail } from 'lucide-react';

export default function ProfilePage() {
  const { profile } = useData();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const name = profile?.displayName || 'Your athlete profile';
  const initials = profile?.displayName?.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();

  const closeProfile = () => {
    let destination = '/app';
    try {
      const previous = sessionStorage.getItem('lodario:profile-return');
      if (previous && ['/app', '/calendar', '/log', '/analytics', '/log/wellness', '/log/training'].includes(previous)) destination = previous;
    } catch { /* Home is the fallback when storage is unavailable. */ }
    router.push(destination);
  };

  return (
    <div className="player-profile-page px-4 pt-7 pb-14 max-w-md mx-auto">
      <header className="profile-topbar">
        <button type="button" className="app-circle-action" onClick={closeProfile} aria-label="Close profile">
          <span className="app-circle-face"><X size={21} /></span>
        </button>
        <span className="text-sm font-medium text-white/60">Account</span>
      </header>

      <section className="profile-identity" aria-label="Athlete profile">
        <div className="profile-avatar" aria-hidden="true">{initials || <UserRound size={38} strokeWidth={1.5} />}</div>
        <h1>{name}</h1>
        {user?.email && <p className="break-all">{user.email}</p>}
        <span className="profile-role">Player</span>
      </section>

      {!profile && <p className="mb-5 text-center text-sm text-gray-300">Complete your athlete profile to get started.</p>}

      <h2 className="profile-group-label">Your training</h2>
      <ProfileForm />

      {profile && (
        <div className="profile-settings-group mt-5">
          <ProfileSection title="Injury support" description="Manage your recovery" icon={ShieldPlus}>
            <InjuryTracker />
          </ProfileSection>
        </div>
      )}

      <h2 className="profile-group-label mt-8">Account & support</h2>
      <div className="profile-settings-group">
        {PUBLIC_BETA_FEATURES.guardianAndMinorAccounts && (
          <Link href="/profile/guardians" className="profile-section-toggle">
            <ShieldCheck size={23} strokeWidth={1.8} aria-hidden="true" />
            <span className="flex-1"><span className="block font-semibold">Guardians & privacy</span><span className="profile-section-description">Connections and permissions</span></span>
            <ChevronRight size={19} aria-hidden="true" />
          </Link>
        )}
        <FeedbackButton contextLabel="Player Profile" className="profile-feedback-button" />
        <ProfileSection title="Email preferences" description="Manage marketing emails" icon={Mail}>
          <EmailPreferences />
        </ProfileSection>
        <ProfileSection title="Your data and account" description="Export data or manage your account" icon={ShieldCheck}>
          <AccountPrivacyActions compact />
        </ProfileSection>
        <button id="sign-out-button" type="button" onClick={() => void signOut()} className="profile-section-toggle text-[#ff9c91]">
          <LogOut size={22} aria-hidden="true" /><span className="font-semibold">Sign out</span>
        </button>
      </div>
      <PublicLegalLinks className="mt-6 px-2 py-3" />
    </div>
  );
}
