'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { submitDateOfBirthCorrection } from '@/lib/guardian/dob-correction';
import { SUPPORT_EMAIL } from '@/lib/legal';
import { DOB_REQUEST_EVENT } from '@/lib/guardian/dob-review';

export function DateOfBirthCorrectionForm({panel=false}: {panel?:boolean}) {
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [requestId, setRequestId] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [checking, setChecking] = useState(true);
  useEffect(()=>{
    let active=true;
    void (async()=>{
      try {
        const {data:{user},error} = await supabase.auth.getUser();
        if (error || !user || !active) return;
        const result = await supabase.from('player_date_of_birth_corrections').select('id').eq('player_user_id',user.id).in('status',['submitted','guardian_confirmation_required','under_review']).maybeSingle();
        if (active && !result.error && result.data) {
          setRequestId(result.data.id);
          setMessage('Your correction is awaiting review. You can send support a notification below.');
        }
      } catch { /* Submission rechecks the owner-scoped request on the server. */ }
      finally { if(active)setChecking(false); }
    })();
    return ()=>{active=false;};
  },[]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const result = await submitDateOfBirthCorrection(requestId ? {requestId} : {dateOfBirth:date,reason});
      if (result.saved && result.requestId) {setRequestId(result.requestId);setDate('');setReason('');window.dispatchEvent(new Event(DOB_REQUEST_EVENT));}
      setEmailSent(result.emailSent);
      setMessage(result.error || (result.emailSent
        ? `Correction saved and notification sent to ${SUPPORT_EMAIL}. Your access rules stay in place until review is complete.`
        : 'Your correction was saved, but the support email could not be sent. Retry the notification below, or email support with your reference.'));
    } catch (error) { setMessage(error instanceof Error ? error.message : 'The request could not be submitted. Please try again.'); }
    finally { setSaving(false); }
  };
  const form = <form onSubmit={submit} className="mt-4 space-y-3 text-sm">
      <p className="text-gray-400">We save your request and email its dates and explanation to Lodario support for review. Support checks ownership and Guardian requirements before changing your date of birth.</p>
      {!requestId && <><label className="block">What is your actual date of birth? (required)<input required name="actual-date-of-birth" type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={event => setDate(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-white/10 bg-black/30 p-3" /></label>
      <p className="text-xs text-gray-400">Your date is included automatically. You don’t need to repeat it below.</p>
      <label className="block">Why does it need correcting? (required)<textarea required name="correction-reason" minLength={10} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain why your date of birth needs to be changed." className="mt-1 block min-h-24 w-full rounded-lg border border-white/10 bg-black/30 p-3" /></label></>}
      {!emailSent && <button disabled={saving || checking} className="min-h-11 w-full rounded-lg border border-white/20 px-4 font-semibold disabled:opacity-50">{saving ? 'Submitting…' : checking ? 'Checking requests…' : requestId ? 'Send support notification' : 'Request correction'}</button>}
      {message && <p role="status">{message}</p>}
      {requestId && <p className="break-all text-xs text-gray-400">Request reference: {requestId}</p>}
      {requestId && !emailSent && <a className="inline-block text-[var(--accent-primary)] underline" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Date-of-birth correction ${requestId}`)}`}>Email support</a>}
    </form>;
  return panel ? <section className="glass-card p-5"><h2 className="font-bold">Correct date of birth</h2>{form}</section> : <details className="rounded-xl border border-white/10 p-4 text-left"><summary className="cursor-pointer text-sm font-semibold">Entered the wrong date of birth?</summary>{form}</details>;
}
