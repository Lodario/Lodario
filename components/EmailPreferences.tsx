'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { marketingEmailsRequested, saveMarketingEmailPreference } from '@/lib/email-preferences';
import type { User } from '@supabase/supabase-js';

export function EmailPreferences() {
  const { user } = useAuth();
  return user ? <EmailPreferenceForm key={user.id} user={user} /> : null;
}

function EmailPreferenceForm({ user }: { user: User }) {
  const id = useId();
  const [enabled, setEnabled] = useState(() => marketingEmailsRequested(user.user_metadata));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('Changes save automatically.');
  const [error, setError] = useState(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const changePreference = async (requested: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError(false);
    setMessage('Saving…');
    try {
      await saveMarketingEmailPreference(user.id, requested);
      if (mounted.current) {
        setEnabled(requested);
        setMessage(requested ? 'Marketing emails enabled.' : 'Marketing emails disabled.');
      }
    } catch {
      if (mounted.current) {
        setError(true);
        setMessage('Your preference could not be saved. Please try again.');
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3">
        <input id={id} type="checkbox" checked={enabled} disabled={saving} aria-describedby={`${id}-description ${id}-status`}
          onChange={event => void changePreference(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent-primary)] disabled:opacity-50" />
        <span>
          <span className="block text-sm font-semibold">Marketing emails <span className="font-normal text-gray-400">(optional)</span></span>
          <span id={`${id}-description`} className="mt-1 block text-xs leading-relaxed text-gray-400">Receive news, offers and product updates from Lodario. You can turn these emails off at any time.</span>
        </span>
      </label>
      <p className="text-xs leading-relaxed text-gray-400">Account security, support and essential service emails are separate from this preference.</p>
      <p id={`${id}-status`} role={error ? 'alert' : 'status'} className={`text-xs ${error ? 'text-red-300' : 'text-gray-400'}`}>{message}</p>
    </div>
  );
}
