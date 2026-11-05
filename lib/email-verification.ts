import { supabase } from './supabase';

export const EMAIL_CODE_LENGTH=6;
export const EMAIL_CODE_RESEND_DELAY_MS=60_000;

export function normalizeEmailCode(value:string){return value.replace(/\D/g,'').slice(0,EMAIL_CODE_LENGTH);}

export async function verifySignupEmailCode(email:string,code:string){
  if(!new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`).test(code))throw new Error(`Enter the ${EMAIL_CODE_LENGTH}-digit code from your email.`);
  const expected=email.trim().toLowerCase();
  const {data,error}=await supabase.auth.verifyOtp({email:expected,token:code,type:'email'});
  if(error){
    if(error.status===429)throw new Error('Too many attempts. Please wait before trying again.');
    throw new Error('That code is incorrect or has expired. Try again or request a new code.');
  }
  if(!data.session||!data.user||data.user.email?.toLowerCase()!==expected||data.session.user.id!==data.user.id)throw new Error('Your verification could not be completed. Please request a new code.');
  return {userId:data.user.id,email:expected};
}

export async function resendSignupEmailCode(email:string){
  const {error}=await supabase.auth.resend({type:'signup',email:email.trim().toLowerCase()});
  if(error){
    if(error.status===429)throw new Error('Please wait before requesting another code.');
    throw new Error('A new code could not be sent. Please try again shortly.');
  }
}
