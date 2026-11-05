'use client';

import { useEffect, useRef, useState } from 'react';
import { createProfileAutosave, type ProfileSaveStatus } from '@/lib/profile-autosave';
import type { UserProfile } from '@/lib/types';

export function useProfileAutosave(profile: UserProfile | null, save: (profile: UserProfile) => Promise<void>) {
  const [status, setStatus] = useState<ProfileSaveStatus>('idle');
  const workingProfile = useRef(profile);
  const mounted = useRef(false);
  const queue = useRef<ReturnType<typeof createProfileAutosave<UserProfile>> | null>(null);
  if (!queue.current) {
    // Keep the writer bound to the account that opened this form.
    queue.current = createProfileAutosave<UserProfile>({ save, onStatus: next => { if (mounted.current) setStatus(next); } });
  }
  if (!workingProfile.current && profile) workingProfile.current = profile;

  useEffect(() => {
    mounted.current = true;
    const writer = queue.current!;
    const flush = () => { void writer.flush(); };
    window.addEventListener('pagehide', flush);
    return () => {
      mounted.current = false;
      window.removeEventListener('pagehide', flush);
      // A quick SPA navigation must not discard the last pending edit.
      void writer.flush();
    };
  }, []);

  return {
    status,
    updateProfile(patch: Partial<UserProfile>) {
      if (!workingProfile.current) return;
      workingProfile.current = { ...workingProfile.current, ...patch };
      queue.current!.update(workingProfile.current);
    },
    flush: queue.current.flush,
    retry: queue.current.retry,
  };
}
