import { supabase } from '@/lib/supabase';
import { getPlayerAgeState, type PlayerAgeState } from './onboarding';

export const DOB_REVIEW_EVENT='lodario:dob-review-updated';
export const DOB_REQUEST_EVENT='lodario:dob-correction-submitted';
export type GuardianRequirement={approval:boolean;connection:boolean};
export type DobDecision={userId:string;key:string;approved:boolean;dateOfBirth:string;age:PlayerAgeState;current:GuardianRequirement;previous:GuardianRequirement|null};
export function guardianRequirement(value:unknown):GuardianRequirement|null {
  if(!value||typeof value!=='object')return null;
  const state=value as Record<string,unknown>;
  const connection=state.guardianConnectionRequired??state.guardianOverviewRequired;
  return typeof state.guardianApprovalRequired==='boolean'&&typeof connection==='boolean'?{approval:state.guardianApprovalRequired,connection}:null;
}
export function guardianRequirementLabel(value:GuardianRequirement):string {
  return value.approval?'Guardian approval required':value.connection?'Guardian connection required':'No guardian required';
}
export function reviewRequirementsChanged(decision:DobDecision):boolean|null {
  return decision.previous ? decision.previous.approval!==decision.current.approval||decision.previous.connection!==decision.current.connection : null;
}

/** Owner-scoped persisted decisions; no browser flag can approve a request or unlock data. */
export async function loadDobReview(userId:string,seen:ReadonlySet<string>):Promise<{pending:boolean;decision:DobDecision|null}> {
  const result=await supabase.from('player_date_of_birth_corrections')
    .select('id,status,original_date_of_birth,requested_date_of_birth,reviewed_at,created_at')
    .eq('player_user_id',userId).order('created_at',{ascending:false}).limit(20);
  if(result.error)throw new Error('Your request status could not be checked.');
  const rows=result.data??[];
  const pending=rows.some(row=>['submitted','guardian_confirmation_required','under_review'].includes(row.status));
  const record=rows.find(row=>['approved','rejected'].includes(row.status)&&row.reviewed_at&&!seen.has(`${row.id}:${row.reviewed_at}`));
  if(!record)return {pending,decision:null};
  const age=await getPlayerAgeState();
  const current=guardianRequirement(age.data);
  if(age.error||!age.data?.hasAgeIdentity||!age.data.dateOfBirth||!current)throw new Error('Your account requirements could not be checked.');
  let previous:GuardianRequirement|null=current;
  if(record.status==='approved'){
    const evaluated=await supabase.rpc('evaluate_player_age_policy',{
      p_date_of_birth:record.original_date_of_birth,p_country_code:age.data.countryCode,
      p_as_of:record.reviewed_at.slice(0,10),
    });
    previous=evaluated.error?null:guardianRequirement(evaluated.data);
  }
  const verified=await supabase.auth.getUser();
  if(verified.error||verified.data.user?.id!==userId)throw new Error('Your account changed.');
  return {pending,decision:{userId,key:`${record.id}:${record.reviewed_at}`,approved:record.status==='approved',dateOfBirth:age.data.dateOfBirth,age:age.data,current,previous}};
}

export async function dobDecisionDestination(userId:string) {
  const auth=await supabase.auth.getUser();
  if(auth.error||auth.data.user?.id!==userId)throw new Error('Please sign in again to continue.');
  const age=await getPlayerAgeState();
  if(age.error||!age.data?.hasAgeIdentity)throw new Error('Your account could not be refreshed. Please try again.');
  const profile=await supabase.from('profiles').select('onboarding_completed').eq('id',userId).single();
  if(profile.error||!profile.data)throw new Error('Your account could not be refreshed. Please try again.');
  return {age:age.data,path:profile.data.onboarding_completed===true?'/':'/player-signup?resume=1'};
}
