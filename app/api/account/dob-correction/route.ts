import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { getSmtpServerConfig, getSupabaseServerConfig } from '@/lib/env/server';
import { deliverFeedbackEmail } from '@/lib/email/feedback-delivery.mjs';
import { SUPPORT_EMAIL } from '@/lib/legal';
import { buildDateOfBirthCorrectionEmail } from '@/lib/email/dob-correction';
import { isSameOrigin } from '@/lib/server/request-origin';

export const runtime = 'nodejs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPEN = ['submitted', 'guardian_confirmation_required', 'under_review'];
const attempts = new Map<string, { count: number; resetAt: number }>();
const notifications = new Map<string, number>();
const headers = { 'Cache-Control': 'no-store' };

export async function POST(request: NextRequest) {
  const reply = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, {status, headers});
  if (!isSameOrigin(request)) return reply({error:'Invalid request origin.'},403);
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return reply({error:'Please sign in to request a correction.'},401);
  let config;
  try { config = getSupabaseServerConfig(); }
  catch { return reply({error:'Account services are unavailable. Please try again.'},503); }
  const client = createClient(config.url,config.anonKey,{
    global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false},
  });
  const {data:{user},error:authError} = await client.auth.getUser();
  if (authError || !user) return reply({error:'Please sign in again to request a correction.'},401);
  const now = Date.now();
  for (const [key,value] of attempts) if (value.resetAt <= now) attempts.delete(key);
  for (const [key,value] of notifications) if (value <= now - 60_000) notifications.delete(key);
  const previous = attempts.get(user.id);
  if (previous && previous.count >= 6) return reply({error:'Too many attempts. Please try again later.'},429);
  attempts.set(user.id,{count:(previous?.count ?? 0)+1,resetAt:previous?.resetAt ?? now+600_000});

  const payload = await request.json().catch(()=>null);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return reply({error:'Invalid correction request.'},400);
  const requestId = payload.requestId;
  const date = typeof payload.dateOfBirth === 'string' ? payload.dateOfBirth : '';
  const reason = typeof payload.reason === 'string' ? payload.reason.trim() : '';
  if (requestId !== undefined && (typeof requestId !== 'string' || !UUID.test(requestId))) return reply({error:'Invalid request reference.'},400);
  if (requestId === undefined) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date || date > new Date().toISOString().slice(0,10) || reason.length < 10 || reason.length > 1000) {
      return reply({error:'Enter a valid date and a reason between 10 and 1,000 characters.'},400);
    }
  }
  // Read with the caller's JWT and an explicit owner filter; never use a service key.
  const columns = 'id,status,original_date_of_birth,requested_date_of_birth,reason';
  let query = client.from('player_date_of_birth_corrections').select(columns).eq('player_user_id',user.id).in('status',OPEN);
  if (requestId !== undefined) query = query.eq('id',requestId);
  const existing = await query.maybeSingle();
  if (existing.error) return reply({error:'Your correction request could not be checked. Please try again.'},503);
  let correction = existing.data;
  if (requestId !== undefined && !correction) return reply({error:'An open correction request could not be found for this account.'},404);
  if (requestId === undefined && correction && (correction.requested_date_of_birth !== date || correction.reason !== reason)) {
    return reply({error:'You already have a correction awaiting review. Notify support about that request before submitting another.',requestId:correction.id,saved:true,emailSent:false},409);
  }
  if (!correction) {
    const saved = await client.rpc('player_request_dob_correction',{p_requested_date_of_birth:date,p_reason:reason});
    if (saved.error || typeof saved.data !== 'string' || !UUID.test(saved.data)) {
      // A concurrent submission may have won the unique open-request constraint.
      if (saved.error?.code === '23505') return reply({error:'A correction is already awaiting review. Reopen this form to see its reference.'},409);
      return reply({error:'The correction could not be saved. Check the date and try again.'},400);
    }
    const stored = await client.from('player_date_of_birth_corrections').select(columns).eq('player_user_id',user.id).eq('id',saved.data).maybeSingle();
    if (stored.error || !stored.data) return reply({saved:true,requestId:saved.data,emailSent:false});
    correction = stored.data;
  }
  const savedReply = {saved:true,requestId:correction.id};
  if (notifications.has(correction.id)) return reply({...savedReply,emailSent:false,error:'Your request is saved. Wait one minute before notifying support again.'},429);
  notifications.set(correction.id,now);
  try {
    await deliverFeedbackEmail({
      createTransport:nodemailer.createTransport,
      config:{...getSmtpServerConfig(),to:SUPPORT_EMAIL},
      message:buildDateOfBirthCorrectionEmail(correction,config.url,user.email),
    });
    return reply({...savedReply,emailSent:true});
  } catch {
    // Keep the database request and allow a notification-only retry; no fake delivery success.
    notifications.delete(correction.id);
    console.error('[dob-correction] Support email delivery failed.');
    return reply({...savedReply,emailSent:false});
  }
}
