import { supabase } from '@/lib/supabase';

export type CorrectionResult = {saved:boolean;requestId?:string;emailSent:boolean;error?:string};
export async function submitDateOfBirthCorrection(input: {dateOfBirth:string;reason:string} | {requestId:string}): Promise<CorrectionResult> {
  const {data:{session}} = await supabase.auth.getSession();
  if (!session) throw new Error('Please sign in again to request a correction.');
  const response = await fetch('/api/account/dob-correction',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify(input),
  });
  const result = await response.json().catch(()=>null);
  if (!result || (!response.ok && !result.saved)) throw new Error(result?.error || 'The request could not be submitted. Please try again.');
  return {saved:result.saved === true,requestId:result.requestId,emailSent:result.emailSent === true,error:result.error};
}
