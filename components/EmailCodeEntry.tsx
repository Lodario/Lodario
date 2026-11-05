'use client';

import React from 'react';
import { EMAIL_CODE_LENGTH, normalizeEmailCode } from '@/lib/email-verification';

export function EmailCodeEntry({email,value,onChange,onResend,onChangeEmail,resendSeconds=0,busy=false,status='',preview=false}:{
  email:string;value:string;onChange:(code:string)=>void;onResend:()=>void;onChangeEmail:()=>void;resendSeconds?:number;busy?:boolean;status?:string;preview?:boolean;
}){
  return <div className="email-code-entry">
    <p className="mb-5 text-sm leading-relaxed text-gray-400">{preview?<>Preview only: no email was sent. Enter any {EMAIL_CODE_LENGTH} digits to try this screen.</>:<>Enter the {EMAIL_CODE_LENGTH}-digit code sent to <strong className="break-all text-white">{email}</strong>. Keep this page open; your progress is saved.</>}</p>
    <label htmlFor="email-confirmation-code" className="mb-2 block text-sm font-medium text-gray-300">Confirmation code</label>
    <input id="email-confirmation-code" name="confirmation-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern={`[0-9]{${EMAIL_CODE_LENGTH}}`} minLength={EMAIL_CODE_LENGTH} maxLength={EMAIL_CODE_LENGTH} required disabled={busy} value={value} onChange={event=>onChange(normalizeEmailCode(event.target.value))} onPaste={event=>{event.preventDefault();onChange(normalizeEmailCode(event.clipboardData.getData('text')));}} placeholder={'0'.repeat(EMAIL_CODE_LENGTH)} aria-describedby="email-code-help" className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-center font-mono text-2xl tracking-[.35em] text-white"/>
    <p id="email-code-help" className="mt-3 text-xs leading-relaxed text-gray-400">Check your spam folder too. If the code expires, request a new one.</p>
    {status&&<p role="status" className="mt-3 text-sm text-gray-300">{status}</p>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <button type="button" disabled={busy||resendSeconds>0} onClick={onResend} className="min-h-11 text-[var(--accent-secondary)] disabled:cursor-not-allowed disabled:opacity-50">{resendSeconds>0?`Resend in ${resendSeconds}s`:'Resend code'}</button>
      <button type="button" disabled={busy} onClick={onChangeEmail} className="min-h-11 text-[var(--accent-secondary)] disabled:opacity-50">Change email</button>
    </div>
  </div>;
}
