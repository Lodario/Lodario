import { supabase } from './supabase';
import { getPlayerAgeState, setInitialPlayerAge } from './guardian/onboarding';
import { StorageService } from './storage';
import type { UserProfile } from './types';
import { format } from 'date-fns';
import { buildFirstWellness, parsePlayerSignupCheckpoint } from './player-signup';
import { parseSignupDraft } from './player-signup-draft';

/** New accounts get their profile from the trusted age RPC, before profile reads. */
export async function initializePlayerSignupAccount(expectedUserId: string, dateOfBirth: string, countryCode: string) {
  const current=await supabase.auth.getUser();
  if(current.error || current.data.user?.id!==expectedUserId) throw new Error('Please sign in again to continue setup.');
  let age=await getPlayerAgeState();
  if(age.error || !age.data) throw new Error('Account eligibility could not be checked. Please try again.');
  if(!age.data.hasAgeIdentity) {
    if(!dateOfBirth || !countryCode) return {needsAge:true as const,age:age.data,profile:null};
    const initialized=await setInitialPlayerAge(dateOfBirth,countryCode);
    // A second tab may already have completed this exact checkpoint.
    age=await getPlayerAgeState();
    if(age.error || !age.data?.hasAgeIdentity) throw new Error(initialized.error ? 'Your age and country could not be saved. Please check them and try again.' : 'Account setup could not be completed. Please try again.');
  }
  await verifyPlayerSignupAccount(expectedUserId);
  const profile=await StorageService.getProfile();
  if(!profile) throw new Error('Your profile could not be loaded. Please try again.');
  return {needsAge:false as const,age:age.data,profile};
}

export async function verifyPlayerSignupAccount(expectedUserId: string) {
  const current=await supabase.auth.getUser();
  if(current.error || !current.data.user || current.data.user.id!==expectedUserId) throw new Error('Please sign in again to continue setup.');
  const profile=await supabase.from('profiles').select('id,role,onboarding_completed,display_name,height_cm,weight_kg,positions').eq('id',expectedUserId).single();
  if(profile.error || profile.data?.id!==expectedUserId || profile.data.role!=='player') throw new Error('We could not verify your Player account. Please sign in again.');
  return profile.data;
}

/** Offer resume only for a verified account with enough saved state to recover. */
export async function getPlayerSignupResume(expectedUserId: string, savedValue: unknown, loadDraft?:()=>unknown) {
  const checkpoint=parsePlayerSignupCheckpoint(savedValue,expectedUserId);
  if(!checkpoint) return null;
  try {
    const profile=await verifyPlayerSignupAccount(expectedUserId);
    if(profile.onboarding_completed!==false) return null;
    if(!['goals','measurements'].includes(checkpoint.step) && (
      typeof profile.display_name!=='string' || !profile.display_name.trim()
      || !(Number(profile.height_cm)>0 && Number(profile.height_cm)<=260)
      || !(Number(profile.weight_kg)>0 && Number(profile.weight_kg)<=250)
    )) return null;
    if(['sleep','result','schedule','notifications'].includes(checkpoint.step) && (
      !Array.isArray(profile.positions) || !profile.positions.length || !profile.positions.every((position:unknown)=>['GK','CB','FB','CM','AM','W','ST'].includes(String(position)))
    )) return null;
    const age=await getPlayerAgeState();
    if(age.error || !age.data?.hasAgeIdentity || !age.data.dateOfBirth || !age.data.countryCode || typeof age.data.restricted!=='boolean') return null;
    const partialWellness=['energy','fatigue','stress','pain','processing'].includes(checkpoint.step);
    if(partialWellness||['result','schedule','notifications'].includes(checkpoint.step)) {
      await requirePlayerSignupAccess(expectedUserId);
      const today=format(new Date(),'yyyy-MM-dd');
      const draft=loadDraft?parseSignupDraft(loadDraft(),expectedUserId):null;
      const currentDraft=draft?.date===today&&draft.step===checkpoint.step?draft:null;
      if(partialWellness){if(!currentDraft)return null;}
      else {
        const wellness=await supabase.from('wellness_logs').select('date').eq('user_id',expectedUserId).eq('date',today).maybeSingle();
        if(wellness.error)return null;
        if(!wellness.data){if(!currentDraft)return null;try{buildFirstWellness(currentDraft.wellness);}catch{return null;}}
      }
    }
    const current=await supabase.auth.getUser();
    return !current.error && current.data.user?.id===expectedUserId ? checkpoint : null;
  } catch { return null; }
}

/** The UI is public; every sporting-data operation still needs trusted access state and RLS. */
export async function requirePlayerSignupAccess(expectedUserId?: string) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Please sign in to continue setup.');
  if(expectedUserId&&user.id!==expectedUserId) throw new Error('Your account changed. Please resume setup in the current account.');
  const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profileError || profile?.role !== 'player') throw new Error('This setup is available for Player accounts.');
  const age = await getPlayerAgeState();
  if (age.error || !age.data?.hasAgeIdentity || age.data.restricted || (age.data.guardianConnectionRequired && !age.data.hasGuardianConnection)) throw new Error(age.error || 'Complete your age and required Guardian approval first.');
  const consent = await supabase.rpc('public_beta_get_my_consent_status');
  if (consent.error || consent.data?.complete !== true) throw new Error('Review and accept the required documents before continuing.');
  return user;
}

export async function savePlayerSignupProfile(patch: Partial<UserProfile>) {
  const user = await requirePlayerSignupAccess();
  // Update only the onboarding fields; preserve existing account identity and other profile data.
  const values = {
    ...(patch.displayName !== undefined ? {display_name:patch.displayName.trim()} : {}),
    ...(patch.heightCm !== undefined ? {height_cm:patch.heightCm} : {}),
    ...(patch.weightKg !== undefined ? {weight_kg:patch.weightKg} : {}),
    ...(patch.positions !== undefined ? {positions:patch.positions} : {}),
    ...(patch.priorities !== undefined ? {priorities:patch.priorities} : {}),
    ...(patch.onboardingCompleted !== undefined ? {onboarding_completed:patch.onboardingCompleted} : {}),
  };
  const { error } = await supabase.from('profiles').update(values).eq('id',user.id).select('id').single();
  if (error) throw new Error('Your profile could not be saved. Please retry.');
}

export async function loadPlayerSignupData() {
  const user = await requirePlayerSignupAccess();
  const [profile, wellnessLogs, trainingLogs, calendarEvents, injuries, membership] = await Promise.all([
    StorageService.getProfile(),StorageService.getWellnessLogs(),StorageService.getTrainingLogs(),StorageService.getCalendarEvents({syncTeamCalendar:true}),StorageService.getInjuries(),
    supabase.from('team_memberships').select('team_id').eq('user_id',user.id).eq('role','player').eq('status','active').limit(1).maybeSingle(),
  ]);
  if(membership.error) throw new Error('Your team connection could not be checked. Please try again.');
  const current=await supabase.auth.getUser();
  if(current.error||current.data.user?.id!==user.id) throw new Error('Your account changed. Please reload setup.');
  return {userId:user.id,profile,wellnessLogs,trainingLogs,calendarEvents,injuries,activeTeamId:membership.data?.team_id ?? null};
}
