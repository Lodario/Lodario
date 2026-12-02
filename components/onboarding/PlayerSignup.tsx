'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDays, format } from 'date-fns';
import { ArrowLeft, ArrowRight, BatteryMedium, Bell, Brain, Check, CirclePlus, ClipboardList, Eye, EyeOff, Loader2, Moon, ShieldCheck, Trophy, User, UsersRound, X, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { AuthGate } from '@/components/AuthGate';
import { SignupConsentNotice } from '@/components/SignupConsentNotice';
import { EmailCodeEntry } from '@/components/EmailCodeEntry';
import { PlayerAccessGate } from '@/components/guardian/PlayerAccessGate';
import { CountryResidenceSelector } from '@/components/guardian/CountryResidenceSelector';
import { RequiredConsentGate } from '@/components/RequiredConsentGate';
import { Rating } from '@/components/logging/Rating';
import { HomeReadiness } from '@/components/HomeReadiness';
import { RecommendationCard } from '@/components/RecommendationCard';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import { StorageService } from '@/lib/storage';
import { joinTeamByCode } from '@/lib/teamMembership';
import { POSITION_OPTIONS } from '@/lib/onboarding';
import { getPlayerDisplayNameValidationError } from '@/lib/player-names';
import { buildPlayerDailyContext } from '@/lib/player-context';
import { getCalendarOccurrencesInWindow } from '@/lib/calendar/occurrences';
import { parseCoachCalendarMeta } from '@/lib/calendar/events';
import { REQUIRED_CONSENT_DOCUMENTS } from '@/lib/legal';
import { isNativeApp } from '@/lib/native-app';
import { buildFirstWellness, eventTimesOverlap, firstSignupScheduleDate, isSignupSessionLockError, parsePlayerSignupCheckpoint, playerSignupErrorMessage, PLAYER_GOALS, PRIORITY_OPTIONS, PROCESSING_DURATION_MS, sleepDuration, toHeightCm, toWeightKg, WELLNESS_TIPS } from '@/lib/player-signup';
import type { FirstWellnessDraft, PlayerSignupCheckpoint } from '@/lib/player-signup';
import { getPlayerSignupResume, initializePlayerSignupAccount, loadPlayerSignupData, requirePlayerSignupAccess, savePlayerSignupProfile } from '@/lib/player-signup-service';
import { parseSignupDraft, parseSignupEntry, SIGNUP_ENTRY_KEY } from '@/lib/player-signup-draft';
import type { SignupDraft } from '@/lib/player-signup-draft';
import { EMAIL_CODE_LENGTH, EMAIL_CODE_RESEND_DELAY_MS, resendSignupEmailCode, verifySignupEmailCode } from '@/lib/email-verification';
import type { CalendarEvent, Position, Priority, WellnessLog } from '@/lib/types';
import { DOB_REVIEW_EVENT } from '@/lib/guardian/dob-review';

const STEPS = ['welcome','role','team','age','account','goals','measurements','positions','sleep','energy','fatigue','stress','pain','processing','result','schedule','notifications','home'] as const;
type Step = typeof STEPS[number];
type SignupData = Awaited<ReturnType<typeof loadPlayerSignupData>>;
type SessionTime = {start:string;end:string};
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const initialWellness: FirstWellnessDraft = {sleepTime:'',wakeTime:'',sleepQuality:null,energy:null,fatigue:null,stress:null,painActive:false,painLevel:null,painNotes:''};

function Tips() {
  return <aside className="ps-tips" aria-label="Logging tips">{WELLNESS_TIPS.map(tip=><p key={tip}><strong>Tip</strong>{tip}</p>)}</aside>;
}

function AccessReady({ onReady }: {onReady:()=>void}) {
  useEffect(()=>{onReady();},[onReady]);
  return <p className="p-6 text-center">Loading your setup…</p>;
}

function UnitButtons<T extends string>({label,value,options,onChange}: {label:string;value:T;options:{value:T;label:string}[];onChange:(value:T)=>void}) {
  return <div className="ps-units" role="group" aria-label={label}>{options.map(option=><button type="button" key={option.value} aria-pressed={value===option.value} onClick={()=>onChange(option.value)}>{option.label}</button>)}</div>;
}

function WellnessRating({label,value,onChange,color,lowLabel,highLabel}: {label:string;value:number|null;onChange:(value:number)=>void;color:string;lowLabel:string;highLabel:string}) {
  return <div className="ps-rating" style={{'--metric-color':color} as React.CSSProperties}>
    <div className="ps-rating-hero" aria-live="polite">{value===null ? <span>Choose a rating</span> : <><strong>{value}</strong><span> / 10</span></>}</div>
    <Rating label={label} value={value??0} onChange={onChange} color={color} lowLabel={lowLabel} highLabel={highLabel} />
  </div>;
}

export function PlayerSignup() {
  const router = useRouter();
  const {user,userRole,isLoading:authLoading,signUp,signOut} = useAuth();
  const userId=user?.id??null;
  const [step,setStep] = useState<Step>('welcome');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [teamChoice,setTeamChoice] = useState<''|'invite'|'solo'>('');
  const [teamCode,setTeamCode] = useState('');
  const [connectedTeam,setConnectedTeam] = useState('');
  const [teamJoined,setTeamJoined] = useState(false);
  const [dob,setDob] = useState('');
  const [country,setCountry] = useState('');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [showPassword,setShowPassword] = useState(false);
  const [entryReady,setEntryReady] = useState(false);
  const [storageError,setStorageError] = useState('');
  const [setupLoading,setSetupLoading] = useState(false);
  const [verifiedAccount,setVerifiedAccount] = useState<{id:string;email:string}|null>(null);
  const [marketing,setMarketing] = useState(false);
  const [confirmation,setConfirmation] = useState(false);
  const [confirmationCode,setConfirmationCode] = useState('');
  const [confirmedAccountId,setConfirmedAccountId] = useState<string|null>(null);
  const [codeSentAt,setCodeSentAt] = useState(0);
  const [codeClock,setCodeClock] = useState(Date.now());
  const [codeStatus,setCodeStatus] = useState('');
  const [legalOpen,setLegalOpen] = useState(false);
  const legalRef = useRef<HTMLDialogElement>(null);
  const [ready,setReady] = useState(false);
  const [readyUserId,setReadyUserId] = useState<string|null>(null);
  const [data,setData] = useState<SignupData|null>(null);
  const [goals,setGoals] = useState<string[]>([]);
  const [displayName,setDisplayName] = useState('');
  const [heightUnit,setHeightUnit] = useState<'cm'|'imperial'>('cm');
  const [weightUnit,setWeightUnit] = useState<'kg'|'lbs'>('kg');
  const [height,setHeight] = useState('');
  const [feet,setFeet] = useState('');
  const [inches,setInches] = useState('');
  const [weight,setWeight] = useState('');
  const [positions,setPositions] = useState<Position[]>([]);
  const [priorities,setPriorities] = useState<Priority[]>([]);
  const [wellness,setWellness] = useState<FirstWellnessDraft>(initialWellness);
  const [resultLog,setResultLog] = useState<WellnessLog|null>(null);
  const [saved,setSaved] = useState(false);
  const [celebrate,setCelebrate] = useState(false);
  const celebrationRef = useRef<HTMLDialogElement>(null);
  const [training,setTraining] = useState<Record<number,SessionTime>>({});
  const [sameTrainingTimes,setSameTrainingTimes] = useState(true);
  const [matches,setMatches] = useState<Record<number,SessionTime>>({});
  const [scheduleDone,setScheduleDone] = useState(false);
  const [accessAttempt,setAccessAttempt] = useState(0);
  const [resume,setResume] = useState<PlayerSignupCheckpoint|null>(null);
  const previousUser = useRef<string|null>(null);
  const activeUser = useRef<string|null>(userId);
  activeUser.current=userId;
  const inFlight = useRef(false);
  const processingStarted = useRef<number|null>(null);
  const restoredAccount = useRef<string|null>(null);
  const resumedReturn = useRef<string|null>(null);
  const draftRestoredFor = useRef<string|null>(null);
  const entryValues = useRef({teamChoice,teamCode,dob,country,email,marketing,confirmation,verifiedUserId:confirmedAccountId,lastCodeSentAt:codeSentAt});
  const accessGeneration = useRef(0);
  const accessLoad = useRef<{userId:string;generation:number}|null>(null);
  const accessView = useRef({gated:false,ready:false});
  entryValues.current={teamChoice,teamCode,dob,country,email,marketing,confirmation,verifiedUserId:confirmedAccountId,lastCodeSentAt:codeSentAt};
  const stepIndex = STEPS.indexOf(step);
  const gated = stepIndex >= STEPS.indexOf('goals');
  accessView.current={gated,ready:ready&&readyUserId===userId};
  const activeAccount=Boolean(verifiedAccount && verifiedAccount.id===userId && verifiedAccount.email===email.trim().toLowerCase());
  const working=busy||setupLoading;
  const go = useCallback((next:Step)=>{accessGeneration.current++;setError('');setShowPassword(false);setStep(next);window.scrollTo({top:0});},[]);
  const requestAccess = useCallback((id:string,accountEmail?:string)=>{
    accessGeneration.current++;
    const expected=(accountEmail??entryValues.current.email).trim().toLowerCase();
    setEmail(expected);setConfirmedAccountId(id);setConfirmation(false);setConfirmationCode('');setVerifiedAccount({id,email:expected});setReady(false);setReadyUserId(null);setSetupLoading(true);setAccessAttempt(current=>current+1);
    try{localStorage.setItem(SIGNUP_ENTRY_KEY,JSON.stringify({version:1,...entryValues.current,email:expected,verifiedUserId:id,confirmation:false}));}catch{}
  },[]);
  const returnToAge = useCallback(()=>{setReady(false);setReadyUserId(null);setAccessAttempt(0);go('age');},[go]);
  const run = async (action:()=>Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current=true;setBusy(true);setError('');
    try {await action();} catch(reason) {setError(playerSignupErrorMessage(reason));}
    finally {inFlight.current=false;setBusy(false);}
  };

  // Entry choices survive code verification and interruptions. Never store credentials or codes.
  useEffect(()=>{
    try {
      const draft=parseSignupEntry(JSON.parse(localStorage.getItem(SIGNUP_ENTRY_KEY)||'null'));
      const legacy=draft??JSON.parse(sessionStorage.getItem('lodario:signup-entry')||'null');
      if(legacy){setTeamChoice(legacy.teamChoice==='invite'?'invite':legacy.teamChoice==='solo'?'solo':'');setTeamCode(String(legacy.teamCode||''));setDob(String(legacy.dob||''));setCountry(String(legacy.country||''));}
      if(draft){setEmail(draft.email);setMarketing(draft.marketing);setConfirmation(draft.confirmation);setConfirmedAccountId(draft.verifiedUserId??null);setCodeSentAt(draft.lastCodeSentAt??0);}
    } catch {/* Unavailable or stale browser storage does not block signup. */}
    setEntryReady(true);
  },[]);
  useEffect(()=>{
    if(!entryReady)return;
    try {localStorage.setItem(SIGNUP_ENTRY_KEY,JSON.stringify({version:1,teamChoice,teamCode,dob,country,email,marketing,confirmation,verifiedUserId:confirmedAccountId,lastCodeSentAt:codeSentAt}));setStorageError('');}
    catch {setStorageError('Progress could not be saved on this device. Please keep this page open and try again.');}
  },[entryReady,teamChoice,teamCode,dob,country,email,marketing,confirmation,confirmedAccountId,codeSentAt]);

  // Only an explicit return/resume URL restores a signed-in flow; ordinary signup links still open Welcome.
  useEffect(()=>{
    if(!entryReady||authLoading||!userId||userRole!=='player'||new URLSearchParams(window.location.search).get('resume')!=='1'||resumedReturn.current===userId)return;
    resumedReturn.current=userId;let active=true;
    void(async()=>{
      try{
        const current=await supabase.auth.getUser();
        if(active&&current.data.user?.id===userId&&!current.error)requestAccess(userId,current.data.user.email);
      }catch{if(active)setError('Your setup could not be restored. Please sign in again.');}
    })();
    return()=>{active=false;};
  },[entryReady,authLoading,userId,userRole,requestAccess]);

  useEffect(()=>{
    if(typeof window.addEventListener!=='function')return;
    const reviewed=(event:Event)=>{
      const detail=(event as CustomEvent<{dateOfBirth?:string;resume?:boolean}>).detail;
      if(detail?.dateOfBirth)setDob(detail.dateOfBirth);
      accessGeneration.current++;setReady(false);setReadyUserId(null);setError('');
      if(detail?.resume&&userId)requestAccess(userId,user?.email);
    };
    window.addEventListener(DOB_REVIEW_EVENT,reviewed);
    return()=>window.removeEventListener(DOB_REVIEW_EVENT,reviewed);
  },[userId,user?.email,requestAccess]);

  const resendSeconds=Math.max(0,Math.ceil((codeSentAt+EMAIL_CODE_RESEND_DELAY_MS-codeClock)/1000));
  useEffect(()=>{
    if(!confirmation||resendSeconds===0)return;
    const timer=setTimeout(()=>setCodeClock(Date.now()),1000);
    return ()=>clearTimeout(timer);
  },[confirmation,resendSeconds,codeClock]);

  useEffect(()=>{
    if(previousUser.current===userId) return;
    if(previousUser.current){
      setGoals([]);setPassword('');setShowPassword(false);
      setDisplayName('');setHeight('');setFeet('');setInches('');setWeight('');setPositions([]);setPriorities([]);
    }
    previousUser.current=userId;
    if(!userId)resumedReturn.current=null;
    draftRestoredFor.current=null;
    setResume(null);setReady(false);setReadyUserId(null);setData(null);setWellness(initialWellness);setResultLog(null);setSaved(false);setCelebrate(false);
    setTeamJoined(false);setConnectedTeam('');setTraining({});setSameTrainingTimes(true);setMatches({});setScheduleDone(false);
  },[userId]);

  useEffect(()=>{
    setResume(null);
    if(step!=='account' || authLoading || !userId || userRole!=='player' || accessAttempt>0) return;
    let active=true;
    void (async()=>{
      try {
        const value=JSON.parse(localStorage.getItem(`lodario:player-signup:${userId}`)||'null');
        const candidate=await getPlayerSignupResume(userId,value,()=>JSON.parse(localStorage.getItem(`lodario:signup-draft:${userId}`)||'null'));
        if(active && activeUser.current===userId) setResume(candidate);
      } catch { /* No reliable checkpoint means no resume option. */ }
    })();
    return ()=>{active=false;};
  },[step,authLoading,userId,userRole,accessAttempt]);

  useEffect(()=>{
    // A restored session must never replace Welcome on an explicit signup visit.
    // Resume only after the player continues through age/account setup.
    if (!userId || authLoading || accessAttempt===0 || verifiedAccount?.id!==userId) return;
    let active=true;
    void (async()=>{
      try {
        const initialized=await initializePlayerSignupAccount(userId,entryValues.current.dob,entryValues.current.country);
        if(!active) return;
        if(initialized.needsAge){go('age');return;}
        const profile=initialized.profile;
        const age=initialized.age;
        let savedStep:Step='goals';
        try {const checkpoint=parsePlayerSignupCheckpoint(JSON.parse(localStorage.getItem(`lodario:player-signup:${userId}`)||'null'),userId);
          if(checkpoint){savedStep=checkpoint.step;setGoals(checkpoint.goals);if(checkpoint.teamCode){setTeamCode(checkpoint.teamCode);setTeamChoice('invite');}}
        }catch{}
        if(profile){setDisplayName(profile.displayName||'');setHeight(profile.heightCm?.toString()||'');setWeight(profile.weightKg?.toString()||'');setPositions(profile.positions);setPriorities(profile.priorities);}
        if(profile?.teamCode){setTeamCode(profile.teamCode);setTeamChoice('invite');}
        if(age?.dateOfBirth) setDob(age.dateOfBirth);
        if(age?.countryCode) setCountry(age.countryCode);
        // Draft health answers stay in memory; an interrupted, unsaved check-in restarts at Sleep.
        if(STEPS.indexOf(savedStep)>=8&&STEPS.indexOf(savedStep)<=14) savedStep='result';
        if(active) go(savedStep);
      }catch {if(active){setResume(null);go('account');setError('We couldn’t finish setting up your account. Your progress is saved. Please try again.');}}
      finally {if(active)setSetupLoading(false);}
    })();
    return ()=>{active=false;};
  },[userId,authLoading,accessAttempt,verifiedAccount,go]);

  useEffect(()=>{
    if(!user||!ready||readyUserId!==user.id||!gated) return;
    try {
      const draft=parseSignupDraft({version:1,userId:user.id,date:format(new Date(),'yyyy-MM-dd'),step,goals,teamCode:teamChoice==='invite'?teamCode:'',displayName,heightUnit,weightUnit,height,feet,inches,weight,positions,priorities,wellness,training,matches,sameTrainingTimes,scheduleDone},user.id);
      if(!draft)return;
      localStorage.setItem(`lodario:signup-draft:${user.id}`,JSON.stringify(draft));
      localStorage.setItem(`lodario:player-signup:${user.id}`,JSON.stringify({version:1,userId:user.id,step,goals,teamCode:draft.teamCode}));
      setStorageError('');
    }catch{setStorageError('Progress could not be saved on this device. Please keep this page open and try again.');}
  },[user,ready,readyUserId,gated,step,goals,teamCode,teamChoice,displayName,heightUnit,weightUnit,height,feet,inches,weight,positions,priorities,wellness,training,matches,sameTrainingTimes,scheduleDone]);

  useEffect(()=>{
    if(step!=='processing'||!ready||readyUserId!==userId) return;
    processingStarted.current??=performance.now();
    const timer=setTimeout(()=>{processingStarted.current=null;go('result');},Math.max(0,PROCESSING_DURATION_MS-(performance.now()-processingStarted.current)));
    return ()=>clearTimeout(timer);
  },[step,go,ready,readyUserId,userId]);

  useEffect(()=>{if(celebrate) celebrationRef.current?.showModal();},[celebrate]);
  useEffect(()=>{if(legalOpen) legalRef.current?.showModal();},[legalOpen]);

  const finishAccess = useCallback(()=>{
    const expectedUser=activeUser.current;
    const generation=accessGeneration.current;
    if(!expectedUser||!accessView.current.gated||accessView.current.ready) return;
    if(accessLoad.current?.userId===expectedUser&&accessLoad.current.generation===generation) return;
    const pending={userId:expectedUser,generation};
    accessLoad.current=pending;
    const isCurrent=()=>activeUser.current===expectedUser&&accessGeneration.current===generation&&accessView.current.gated;
    setError('');
    void (async()=>{
      try {
        // Only this read can retry. Never replay signup, consent, membership or logging writes.
        const loaded=await loadPlayerSignupData().catch(reason=>{
          if(isSignupSessionLockError(reason)&&isCurrent())return loadPlayerSignupData();
          throw reason;
        });
        if(!isCurrent()||loaded.userId!==expectedUser)return;
        let draft:SignupDraft|null=null;
        if(draftRestoredFor.current!==loaded.userId){
          try{draft=parseSignupDraft(JSON.parse(localStorage.getItem(`lodario:signup-draft:${loaded.userId}`)||'null'),loaded.userId);}catch{}
          draftRestoredFor.current=loaded.userId;
        }
        const todayKey=format(new Date(),'yyyy-MM-dd');
        const today=loaded.wellnessLogs[todayKey];
        if(loaded.activeTeamId){setTeamJoined(true);setConnectedTeam(current=>current||'Your team');}
        if(draft){
          setGoals(draft.goals);setDisplayName(draft.displayName);setHeightUnit(draft.heightUnit);setWeightUnit(draft.weightUnit);
          setHeight(draft.height);setFeet(draft.feet);setInches(draft.inches);setWeight(draft.weight);setPositions(draft.positions);setPriorities(draft.priorities);
          setTraining(draft.training);setMatches(draft.matches);setSameTrainingTimes(draft.sameTrainingTimes);setScheduleDone(draft.scheduleDone);
          if(draft.teamCode){setTeamCode(draft.teamCode);setTeamChoice('invite');}
          if(draft.date===todayKey){
            setWellness(draft.wellness);
            let completeDraft=false;
            try {const result=buildFirstWellness(draft.wellness);if(!today)setResultLog(result);completeDraft=true;}catch{}
            const resumeStep=STEPS.indexOf(draft.step)>=STEPS.indexOf('result')&&!today?(completeDraft?'result':'sleep'):draft.step;
            setStep(loaded.activeTeamId&&resumeStep==='schedule'?'notifications':resumeStep);
          }else setStep(STEPS.indexOf(draft.step)>=STEPS.indexOf('sleep')?'sleep':draft.step);
        }
        setError('');setData(loaded);setReadyUserId(loaded.userId);setReady(true);
        if(today){
          setResultLog(today);setSaved(true);
          if(!draft&&loaded.activeTeamId)setStep(current=>current==='schedule'?'notifications':current);
        }
        else if(!draft)setStep(current=>STEPS.indexOf(current)>=STEPS.indexOf('result')?'sleep':current);
      }catch(reason){if(isCurrent())setError(playerSignupErrorMessage(reason,'Unable to load your setup. Your progress is saved. Please try again.'));}
      finally {if(accessLoad.current===pending)accessLoad.current=null;}
    })();
  },[]);

  const context = useMemo(()=>{
    if(!data||!resultLog) return null;
    return buildPlayerDailyContext({wellnessLogs:{...data.wellnessLogs,[resultLog.date]:resultLog},trainingLogs:data.trainingLogs,calendarEvents:data.calendarEvents,injuries:data.injuries,profile:data.profile});
  },[data,resultLog]);

  const toggle = <T,>(value:T,values:T[],setValues:(values:T[])=>void) => setValues(values.includes(value)?values.filter(item=>item!==value):[...values,value]);
  const updateWellness = (patch:Partial<FirstWellnessDraft>)=>{setWellness(current=>({...current,...patch}));setSaved(false);};
  const resumeSetup = async()=>{
    let confirmed:PlayerSignupCheckpoint|null=null;
    try {if(userId)confirmed=await getPlayerSignupResume(userId,JSON.parse(localStorage.getItem(`lodario:player-signup:${userId}`)||'null'),()=>JSON.parse(localStorage.getItem(`lodario:signup-draft:${userId}`)||'null'));}catch{}
    if(!confirmed || activeUser.current!==confirmed.userId){setResume(null);throw new Error('We couldn’t restore your setup. Please sign in or create an account to continue.');}
    requestAccess(confirmed.userId);
  };

  const verifyCode=async()=>{
    const verified=await verifySignupEmailCode(email,confirmationCode);
    requestAccess(verified.userId,verified.email);
  };
  const resendCode=async()=>{
    if(Date.now()-codeSentAt<EMAIL_CODE_RESEND_DELAY_MS)throw new Error('Please wait before requesting another code.');
    await resendSignupEmailCode(email);
    const sentAt=Date.now();setCodeSentAt(sentAt);setCodeClock(sentAt);setConfirmationCode('');setCodeStatus('A new code has been sent. Check your inbox.');
  };

  useEffect(()=>{
    if(!entryReady||busy||setupLoading||step!=='account'||confirmation||authLoading||!userId||confirmedAccountId!==userId||verifiedAccount?.id===userId)return;
    const key=userId+':'+email.trim().toLowerCase();
    if(restoredAccount.current===key)return;
    restoredAccount.current=key;
    let active=true;
    void(async()=>{
      try{
        const current=await supabase.auth.getUser();
        if(!active)return;
        if(current.error||current.data.user?.id!==userId||current.data.user.email?.toLowerCase()!==email.trim().toLowerCase()||!(current.data.user.email_confirmed_at||current.data.user.confirmed_at)){setConfirmedAccountId(null);return;}
        requestAccess(userId,email);
      }catch{if(active)setConfirmedAccountId(null);}
    })();
    return()=>{active=false;};
  },[entryReady,busy,setupLoading,step,confirmation,authLoading,userId,confirmedAccountId,verifiedAccount,email,requestAccess]);

  const accountSubmit = async()=>{
    if(activeAccount&&verifiedAccount){requestAccess(verifiedAccount.id,verifiedAccount.email);return;}
    if(confirmation){await verifyCode();return;}
    {
      const existing=await supabase.auth.getUser();
      if(!existing.error&&existing.data.user?.email?.toLowerCase()===email.trim().toLowerCase()&&(existing.data.user.email_confirmed_at||existing.data.user.confirmed_at)){
        setConfirmation(false);
        requestAccess(existing.data.user.id,email);return;
      }
      const result=await signUp(email.trim(),password,'player',{marketingEmails:marketing});
      if(result.error) throw new Error(result.error);
      setPassword('');
      setConfirmation(true);setConfirmedAccountId(null);setConfirmationCode('');setCodeStatus('');
      const sentAt=Date.now();setCodeSentAt(sentAt);setCodeClock(sentAt);
      try{localStorage.setItem(SIGNUP_ENTRY_KEY,JSON.stringify({version:1,...entryValues.current,confirmation:true,verifiedUserId:null,lastCodeSentAt:sentAt}));}catch{}
      const session=await supabase.auth.getSession();
      if(!session.data.session)return;
      const confirmed=await supabase.auth.getUser();
      if(confirmed.error || !confirmed.data.user || confirmed.data.user.email?.toLowerCase()!==email.trim().toLowerCase()||!(confirmed.data.user.email_confirmed_at||confirmed.data.user.confirmed_at))return;
      requestAccess(confirmed.data.user.id,email);
    }
  };

  const saveMeasurements = async()=>{
    const nameError=getPlayerDisplayNameValidationError(displayName,{required:true});if(nameError) throw new Error(nameError);
    await savePlayerSignupProfile({displayName,heightCm:toHeightCm(height,feet,inches,heightUnit),weightKg:toWeightKg(weight,weightUnit)});
    setData(current=>current?{...current,profile:{...current.profile,age:current.profile?.age??0,positions,priorities,displayName,heightCm:toHeightCm(height,feet,inches,heightUnit),weightKg:toWeightKg(weight,weightUnit)}}:current);
    go('positions');
  };

  const continueWithScheduleChoice = async()=>{
    const expectedUser=activeUser.current;
    if(!expectedUser)return;
    const loaded=await loadPlayerSignupData();
    if(activeUser.current!==expectedUser||loaded.userId!==expectedUser)return;
    setData(loaded);
    go(loaded.activeTeamId?'notifications':'schedule');
  };

  const saveFirstResult = async()=>{
    if(saved){await continueWithScheduleChoice();return;}
    if(!resultLog) throw new Error('Complete your wellness check-in first.');
    await requirePlayerSignupAccess(userId??undefined);
    await StorageService.saveWellnessLog(resultLog,userId??undefined);
    if(activeUser.current!==userId)return;
    setSaved(true);
    setData(current=>current?{...current,wellnessLogs:{...current.wellnessLogs,[resultLog.date]:resultLog}}:current);
    setCelebrate(true);
  };
  const continueAfterCelebration = ()=>{
    setCelebrate(false);
    celebrationRef.current?.close();
    void run(continueWithScheduleChoice);
  };

  const connectTeam = async()=>{
    const expectedUser=await requirePlayerSignupAccess(userId??undefined);
    const result=await joinTeamByCode(teamCode);
    if(result.status!=='joined'&&result.status!=='already_member') throw new Error(result.message);
    const loaded=await loadPlayerSignupData();
    if(activeUser.current!==expectedUser.id||loaded.userId!==expectedUser.id)return;
    if(!loaded.activeTeamId)throw new Error('Your team connection could not be confirmed. Please try again.');
    setConnectedTeam(result.teamName||'Your team');setTeamJoined(true);setData(loaded);
  };

  const complete = async()=>{
    if(!saved) throw new Error('Save your wellness result before finishing setup.');
    await savePlayerSignupProfile({onboardingCompleted:true});
    try {if(user){localStorage.removeItem(`lodario:player-signup:${user.id}`);localStorage.removeItem(`lodario:signup-draft:${user.id}`);}localStorage.removeItem(SIGNUP_ENTRY_KEY);sessionStorage.removeItem('lodario:signup-entry');}catch{}
    router.replace('/app');
  };

  const changeHeightUnit = (unit:'cm'|'imperial')=>{
    if(unit==='imperial'&&height){const total=Number(height)/2.54;let ft=Math.floor(total/12);let inch=Math.round((total%12)*10)/10;if(inch===12){ft++;inch=0;}setFeet(String(ft));setInches(String(inch));}
    if(unit==='cm'&&feet&&inches) setHeight(String(Math.round((Number(feet)*12+Number(inches))*2.54*10)/10));
    setHeightUnit(unit);
  };
  const changeWeightUnit = (unit:'kg'|'lbs')=>{if(weight&&unit!==weightUnit)setWeight(String(Math.round(Number(weight)*(unit==='lbs'?2.2046226218:1/2.2046226218)*10)/10));setWeightUnit(unit);};

  const saveSchedule = async()=>{
    const expectedUser=await requirePlayerSignupAccess(userId??undefined);
    const loaded=await loadPlayerSignupData();
    if(loaded.userId!==expectedUser.id||activeUser.current!==expectedUser.id)return;
    if(loaded.activeTeamId){setData(loaded);go('notifications');return;}
    const now=new Date();
    for(const [kind,days] of [['team-training',training],['match',matches]] as const){
      for(const [day,time] of Object.entries(days)){
        if(!time.start||!time.end||time.end<=time.start) throw new Error('Each session needs an end time after its start time.');
        const startDay=firstSignupScheduleDate(Number(day),now);
        const date=format(startDay,'yyyy-MM-dd');
        const occurrences=getCalendarOccurrencesInWindow(loaded.calendarEvents,startDay,addDays(startDay,1));
        const similar=occurrences.filter(item=>item.instanceDate===date&&item.eventTypeId===kind&&eventTimesOverlap(time.start,time.end,item.startTime,item.endTime));
        const coachMatches=similar.filter(item=>parseCoachCalendarMeta(item.event.recurrenceConfig)?.coachManaged);
        if(coachMatches.length>1) throw new Error(`More than one coach session overlaps on ${DAYS[Number(day)-1]}. Review your calendar rather than creating a duplicate.`);
        const coachMatch=coachMatches[0];
        // Reuse overlapping coach sessions instead of making a second personal copy.
        if(coachMatch){setConnectedTeam('Your team calendar is already connected');continue;}
        if(similar.some(item=>item.startTime===time.start&&item.endTime===time.end)) continue;
        if(similar.length) throw new Error(`An overlapping ${kind==='match'?'match':'training'} already exists on ${DAYS[Number(day)-1]}. Review it in your calendar or adjust these times.`);
        const stableKey=`lodario:signup-event:${expectedUser.id}:${kind}:${day}`;
        let id:string;
        try {id=localStorage.getItem(stableKey)||crypto.randomUUID();localStorage.setItem(stableKey,id);}catch{id=crypto.randomUUID();}
        const event:CalendarEvent={id,eventTypeId:kind,start:`${date}T${time.start}`,end:`${date}T${time.end}`,recurrence:'weekly',recurrenceConfig:{days:[Number(day)]},title:kind==='match'?'Match':'Team training'};
        // Existing schema, caller identity and RLS; stable IDs make repeated submits idempotent.
        const result=await supabase.from('calendar_events').upsert({id:event.id,user_id:expectedUser.id,event_type_id:event.eventTypeId,title:event.title,start_time:event.start,end_time:event.end,recurrence:event.recurrence,recurrence_config:event.recurrenceConfig},{onConflict:'id'});
        if(result.error) throw new Error('Your week could not be saved. Please retry.');
      }
    }
    setScheduleDone(true);go('notifications');
  };

  if(authLoading&&gated) return <div className="ps-loading"><Loader2 className="animate-spin"/>Checking your account…</div>;
  if(gated&&(!user||!ready||readyUserId!==user.id)) return <AuthGate requiredRole="player"><PlayerAccessGate ageSetup={<AccessReady onReady={returnToAge}/>}><RequiredConsentGate>
    <AccessReady onReady={finishAccess}/>{error&&<div className="p-6"><p role="alert">{playerSignupErrorMessage(new Error(error))}</p><button onClick={finishAccess}>Retry</button></div>}
  </RequiredConsentGate></PlayerAccessGate></AuthGate>;

  let title:React.ReactNode='';let content:React.ReactNode=null;let label='Continue';let next:()=>Promise<void>=async()=>go(STEPS[stepIndex+1]);let Icon:LucideIcon|null=null;let metricColor='';
  if(step==='welcome'){
    title=<>Train with<br/><span className="lv2-gradient">a clearer picture.</span></>;
    content=<><div className="ps-main-mark"><AppLogo size={180} priority/></div><p>Understand how your body is responding and make better decisions throughout the season.</p><button type="button" className="ps-link" onClick={()=>router.push('/sign-in')}>Sign in</button></>;label='Get started';
  }
  if(step==='role'){
    title=<>How will you use<br/><span className="lv2-gradient">Lodario?</span></>;
    content=<><p>Choose the experience that fits you.</p><button type="button" className="lv2-choice ps-selected" onClick={()=>go('team')}><User/><span><strong>Player</strong><small>Understand my training and readiness</small></span><ArrowRight/></button><button type="button" disabled className="lv2-choice ps-disabled"><ClipboardList/><span><strong>Coach</strong><small>Account setup is available on the Lodario website.</small></span></button><button type="button" disabled className="lv2-choice ps-disabled"><UsersRound/><span><strong>Guardian</strong><small>Coming soon</small></span></button></>;
  }
  if(step==='team'){
    title=<>Are you joining<br/><span className="lv2-gradient">a team?</span></>;
    content=<><p>Use Lodario with your team or on your own.</p><button type="button" className={`lv2-choice ${teamChoice==='invite'?'ps-selected':''}`} aria-pressed={teamChoice==='invite'} onClick={()=>setTeamChoice('invite')}><UsersRound/>I have an invite</button>{teamChoice==='invite'&&<div className="ps-team-entry"><label>Team code<input required name="team-code" autoCapitalize="characters" autoComplete="off" maxLength={80} value={teamCode} onChange={event=>{setTeamCode(event.target.value);setTeamJoined(false);}} placeholder="Enter your coach’s code"/></label><p className="lv2-small">We’ll connect your team after your account and required approvals are ready.</p></div>}<button type="button" className={`lv2-choice ${teamChoice==='solo'?'ps-selected':''}`} aria-pressed={teamChoice==='solo'} onClick={()=>setTeamChoice('solo')}><User/><span>I’m using Lodario myself<small>You can add your coach’s code later.</small></span></button></>;
    next=async()=>{if(!teamChoice)throw new Error('Choose how you’ll use Lodario.');if(teamChoice==='invite'&&!teamCode.trim())throw new Error('Enter your team code.');go('age');};
  }
  if(step==='age'){
    title=<>Let’s set up the<br/><span className="lv2-gradient">right account for you.</span></>;
    content=<><p>Your age and country determine whether Guardian approval is required.</p><label>Date of birth<input type="date" required max={format(new Date(),'yyyy-MM-dd')} value={dob} onChange={event=>setDob(event.target.value)}/></label><p className="lv2-small">Enter your real date of birth. Changes require review and can take up to 3 business days.</p><CountryResidenceSelector value={country} onChange={setCountry}/></>;
    next=async()=>{if(!dob||!country||dob>format(new Date(),'yyyy-MM-dd'))throw new Error('Enter your date of birth and country.');if(activeAccount&&verifiedAccount)requestAccess(verifiedAccount.id,verifiedAccount.email);else go('account');};
  }
  if(step==='account'){
    title=confirmation?<>Confirm your<br/><span className="lv2-gradient">email.</span></>:activeAccount?<>Finish setting up<br/><span className="lv2-gradient">your account.</span></>:<>Create your<br/><span className="lv2-gradient">player account.</span></>;
    content=activeAccount?<>
      <p>Your email is verified. Your saved choices are ready to continue.</p>
      <button type="button" className="ps-link" onClick={()=>{setVerifiedAccount(null);setConfirmation(false);go('account');}}>Use a different account</button>
    </>:confirmation?<EmailCodeEntry email={email} value={confirmationCode} onChange={value=>{setConfirmationCode(value);setError('');}} onResend={()=>void run(resendCode)} onChangeEmail={()=>{setConfirmation(false);setConfirmedAccountId(null);setVerifiedAccount(null);setConfirmationCode('');setCodeStatus('');go('account');}} resendSeconds={resendSeconds} busy={working} status={codeStatus}/>:<>
      <label>Email<input type="email" name="email" required autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="you@example.com" maxLength={254}/></label>
      <label htmlFor="ps-password">Password</label><div className="ps-password-field">
        <input id="ps-password" type={showPassword?'text':'password'} name="password" required autoComplete="new-password" minLength={6} value={password} onChange={event=>setPassword(event.target.value)} placeholder="At least 6 characters"/>
        <button type="button" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} aria-controls="ps-password" onClick={()=>setShowPassword(current=>!current)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button>
      </div>
      <SignupConsentNotice marketingEmails={marketing} onMarketingChange={setMarketing} disabled={working}/><button type="button" className="ps-link" onClick={()=>setLegalOpen(true)}>View all required documents</button>
      <button type="button" className="ps-link" onClick={()=>router.push('/sign-in')}>Already have an account? Sign in</button>
      {resume?.userId===userId&&<button type="button" className="lv2-secondary" onClick={()=>void run(resumeSetup)}>Continue setup</button>}
    </>;
    label=confirmation?'Verify email':activeAccount?(error?'Retry setup':'Continue setup'):'Create Account';next=accountSubmit;
  }
  if(step==='goals'){
    title=<>What would you like<br/><span className="lv2-gradient">Lodario to help you with?</span></>;
    content=<><p>Choose everything that matters to you.</p><div className="lv2-goals">{PLAYER_GOALS.map(goal=><button type="button" key={goal} className={`lv2-choice ${goals.includes(goal)?'ps-selected':''}`} aria-pressed={goals.includes(goal)} onClick={()=>toggle(goal,goals,setGoals)}>{goal}</button>)}</div>{teamChoice==='invite'&&<div className="lv2-card"><h3>{teamJoined?connectedTeam:'Connect to your coach'}</h3><label>Team code<input value={teamCode} onChange={event=>{setTeamCode(event.target.value);setTeamJoined(false);}} required maxLength={80}/></label><button type="button" disabled={busy||teamJoined||!teamCode.trim()} className="lv2-secondary" onClick={()=>void run(connectTeam)}>{teamJoined?'Connected':'Connect team'}</button>{teamJoined&&<p role="status">{connectedTeam} · connected</p>}</div>}</>;
    label='Build my check-in';next=async()=>{if(teamChoice==='invite'&&!teamJoined)throw new Error('Connect your team using the code, or go back and choose independent use.');go('measurements');};
  }
  if(step==='measurements'){
    title=<>A little about<br/><span className="lv2-gradient">you.</span></>;
    content=<><label>Display name<input required value={displayName} maxLength={80} autoComplete="nickname" onChange={event=>setDisplayName(event.target.value)} placeholder="How should we call you?"/></label><div className="ps-field-heading"><h3>Height</h3><UnitButtons label="Height units" value={heightUnit} options={[{value:'cm',label:'cm'},{value:'imperial',label:'ft / in'}]} onChange={changeHeightUnit}/></div>{heightUnit==='cm'?<label>Centimetres<input type="number" required min="1" max="260" step="0.1" inputMode="decimal" value={height} onChange={event=>setHeight(event.target.value)}/></label>:<div className="lv2-two"><label>Feet<input type="number" required min="0" max="8" value={feet} onChange={event=>setFeet(event.target.value)}/></label><label>Inches<input type="number" required min="0" max="11.9" step="0.1" value={inches} onChange={event=>setInches(event.target.value)}/></label></div>}<div className="ps-field-heading"><h3>Weight</h3><UnitButtons label="Weight units" value={weightUnit} options={[{value:'kg',label:'kg'},{value:'lbs',label:'lbs'}]} onChange={changeWeightUnit}/></div><label>{weightUnit==='kg'?'Kilograms':'Pounds'}<input required type="number" min="0.1" max={weightUnit==='kg'?250:551} step="0.1" inputMode="decimal" value={weight} onChange={event=>setWeight(event.target.value)}/></label></>;
    next=saveMeasurements;
  }
  if(step==='positions'){
    title=<>Your position.<br/><span className="lv2-gradient">Your priorities.</span></>;
    content=<><p>What’s your position and where do you want to grow?</p><h3>Positions played</h3><div className="lv3-position-grid">{POSITION_OPTIONS.map(position=><button type="button" className={`lv2-choice lv3-tile ${positions.includes(position.id)?'ps-selected':''}`} key={position.id} aria-pressed={positions.includes(position.id)} onClick={()=>toggle(position.id,positions,setPositions)}><span><strong>{position.id}</strong><small>{position.label}</small></span></button>)}</div><h3 className="lv3-priority-heading">Development priorities</h3><div className="lv3-priority-grid">{PRIORITY_OPTIONS.map(priority=><button type="button" key={priority} className={`lv2-choice lv3-tile ${priorities.includes(priority)?'ps-selected':''}`} aria-pressed={priorities.includes(priority)} onClick={()=>toggle(priority,priorities,setPriorities)}><span>{priority==='Decision-making'?<>Decision-<wbr/>making</>:priority==='Acceleration'?<>Accel&shy;eration</>:priority}</span></button>)}</div><p className="lv2-small lv3-selection-note">You can pick multiple; you can edit it in your profile later.</p></>;
    label='Start my check-in';next=async()=>{if(!positions.length)throw new Error('Choose at least one position.');await savePlayerSignupProfile({positions,priorities});setData(current=>current?{...current,profile:{...current.profile,age:current.profile?.age??0,positions,priorities}}:current);go('sleep');};
  }
  if(step==='sleep'){
    Icon=Moon;metricColor='#00bdf4';title=<>How did<br/><span style={{color:metricColor}}>you sleep?</span></>;
    content=<><div className="lv2-two"><label>Fall asleep<input type="time" required value={wellness.sleepTime} onChange={event=>updateWellness({sleepTime:event.target.value})}/></label><label>Wake up<input type="time" required value={wellness.wakeTime} onChange={event=>updateWellness({wakeTime:event.target.value})}/></label></div><p className="ps-duration" style={{color:metricColor}}>Sleep duration: {sleepDuration(wellness.sleepTime,wellness.wakeTime)??'—'} h</p><WellnessRating label="Sleep quality" value={wellness.sleepQuality} onChange={value=>updateWellness({sleepQuality:value})} color={metricColor} lowLabel="0 · Very poor" highLabel="10 · Great"/></>;
    label='Next';next=async()=>{if(!sleepDuration(wellness.sleepTime,wellness.wakeTime)||wellness.sleepQuality===null)throw new Error('Choose sleep times and sleep quality.');go('energy');};
  }
  if(step==='energy'||step==='fatigue'||step==='stress'){
    const metric={energy:{Icon:Zap,color:'#ffd43b',title:'How much energy do you have right now?',label:'Energy',low:'0 · No energy',high:'10 · Full energy'},fatigue:{Icon:BatteryMedium,color:'#ff4d78',title:'How heavy does your body feel?',label:'Fatigue',low:'0 · Rested',high:'10 · Exhausted'},stress:{Icon:Brain,color:'#df00ed',title:'How stressed do you feel?',label:'Mental stress',low:'0 · Relaxed',high:'10 · Very stressed'}}[step];
    Icon=metric.Icon;metricColor=metric.color;title=metric.title;
    content=<>{step==='stress'&&<p>Think about mental pressure, worry or tension.</p>}<WellnessRating label={metric.label} value={wellness[step]} onChange={value=>updateWellness({[step]:value})} color={metricColor} lowLabel={metric.low} highLabel={metric.high}/></>;label='Next';next=async()=>{if(wellness[step]===null)throw new Error('Choose a rating to continue.');go(STEPS[stepIndex+1]);};
  }
  if(step==='pain'){
    Icon=CirclePlus;metricColor='#ff4d78';title='Are you feeling pain anywhere today?';
    content=<><div className="ps-pain-toggle"><span>I’m feeling pain</span><button type="button" role="switch" aria-label="I’m feeling pain" aria-checked={wellness.painActive} onClick={()=>updateWellness({painActive:!wellness.painActive})}><span/></button></div>{wellness.painActive?<><WellnessRating label="Pain level" value={wellness.painLevel} onChange={value=>updateWellness({painLevel:value})} color={metricColor} lowLabel="0 · No pain" highLabel="10 · Severe pain"/><label>Pain area / description<textarea rows={3} maxLength={2000} value={wellness.painNotes} placeholder="For example: calf tightness" onChange={event=>updateWellness({painNotes:event.target.value})}/></label>{(wellness.painLevel??0)>=5&&<p className="ps-pain-note">This entry will flag an injury concern and adjust today’s recommendation. It is not a diagnosis. Avoid training through concerning pain.</p>}</>:<p>No pain reported today.</p>}<details className="lv2-details"><summary>Why we ask</summary><p>Pain can change today’s guidance. Lodario does not diagnose injuries.</p></details></>;
    label='See my result';next=async()=>{const log=buildFirstWellness(wellness);setResultLog(log);processingStarted.current=null;go('processing');};
  }
  if(step==='processing'){
    title='Preparing your starting point';
    content=<><div className="lv2-loading"><Loader2 size={42} className="ps-processing-icon"/></div><div className="lv2-processing" role="status"><span>Reviewing your recovery</span><span>Checking fatigue and pain</span><span>Preparing today’s starting point</span></div><Tips/></>;
  }
  if(step==='result'){
    title=<>Your<br/><span className="lv2-gradient">starting point.</span></>;
    content=context?<><HomeReadiness score={context.readinessLoad.readiness.score} label={context.readinessLoad.readiness.zoneLabel} breakdown={context.readinessLoad.readiness.breakdown} painScore={resultLog?.painActive?(resultLog.painLevel??0)*10:0}/><RecommendationCard recommendation={context.recommendation}/><p className="ps-result-note">Your trends become more useful as you keep logging. Log your wellness every day.</p>{!context.readinessLoad.load.hasAcuteData&&<p className="lv2-small">Training history is limited. Missing history does not mean you have not trained.</p>}</>:<p>Complete the wellness check-in to see your result.</p>;
    label=saved?'Continue':'Save result';next=saveFirstResult;
  }
  if(step==='schedule'){
    const now=new Date();
    title=<>Set up<br/><span className="lv2-gradient">your week.</span></>;
    content=<><p>These events will be added to your calendar. Existing team sessions are not duplicated.</p>{connectedTeam&&<p className="lv2-small">{connectedTeam}</p>}{([['Training days',training,setTraining,'18:00','19:30'],['Match days',matches,setMatches,'15:00','16:45']] as const).map(([heading,selection,setSelection,start,end])=>{
      const isTraining=heading==='Training days';
      const entries=Object.entries(selection);
      const visibleEntries=isTraining&&sameTrainingTimes?entries.slice(0,1):entries;
      const updateTime=(day:string,field:keyof SessionTime,value:string)=>setSelection(current=>Object.fromEntries(Object.entries(current).map(([key,time])=>[key,(isTraining&&sameTrainingTimes)||key===day?{...time,[field]:value}:time])));
      const sameTimesToggle=isTraining&&entries.length>0?<div className="ps-same-times"><span id="ps-same-times-label">Same training times</span><button type="button" className="ps-switch" role="switch" aria-labelledby="ps-same-times-label" aria-checked={sameTrainingTimes} onClick={()=>{
        if(!sameTrainingTimes)setTraining(current=>{const shared=Object.values(current)[0];return Object.fromEntries(Object.keys(current).map(day=>[day,{...shared}]));});
        setSameTrainingTimes(current=>!current);
      }}><span/></button></div>:null;
      const firstDates=entries.map(([day])=>firstSignupScheduleDate(Number(day),now)).sort((a,b)=>a.getTime()-b.getTime());
      return <section className="ps-schedule" key={heading}><h3>{isTraining?<UsersRound size={18}/>:<Trophy size={18}/>} {heading}</h3><div className="lv3-weekdays">{DAYS.map((day,index)=><button type="button" key={day} aria-pressed={Boolean(selection[index+1])} onClick={()=>setSelection(current=>{const next={...current};if(next[index+1])delete next[index+1];else next[index+1]=isTraining&&sameTrainingTimes?{...(Object.values(current)[0]??{start,end})}:{start,end};return next;})}>{day}</button>)}</div>{firstDates.length>0&&<p className="lv2-small">Repeats weekly starting {firstDates.map(date=>format(date,'EEE, MMM d')).join(' · ')}</p>}{visibleEntries.map(([day,time],index)=><div className="lv3-day-row" key={day}><div className="ps-session-heading"><h4>{DAYS[Number(day)-1]}</h4>{index===0&&sameTimesToggle}</div><div className="lv2-two"><label>Start<input type="time" aria-label={`${heading} ${DAYS[Number(day)-1]} start`} required value={time.start} onChange={event=>updateTime(day,'start',event.target.value)}/></label><label>End<input type="time" aria-label={`${heading} ${DAYS[Number(day)-1]} end`} required value={time.end} onChange={event=>updateTime(day,'end',event.target.value)}/></label></div></div>)}</section>;
    })}<p className="lv2-small">You can edit these later. Where a coach session overlaps the same activity, we use the coach’s session.</p><button type="button" className="ps-link" onClick={()=>go('notifications')}>Skip for now</button></>;
    label='Create my week';next=saveSchedule;
  }
  if(step==='notifications'){
    Icon=Bell;title=<>Stay<br/><span className="lv2-gradient">consistent.</span></>;
    content=<><p>Your in-app notifications will always appear in Lodario.</p><div className="lv2-card"><Bell/><h3>Your next check-in</h3><p>Check your home page for wellness and session reminders.</p></div><p className="lv2-small">Device notifications will be an optional choice when available.</p>{goals.includes('Build better habits')&&<Tips/>}{scheduleDone&&<p className="lv2-small">Your week has been saved.</p>}</>;
    label='Go to home';next=complete;
  }
  if(step==='home'){
    Icon=Check;title=<>You’re ready,<br/><span className="lv2-gradient">{displayName||'player'}.</span></>;
    content=<><p>Your first wellness check-in is saved. Your home page is ready.</p>{context&&<HomeReadiness score={context.readinessLoad.readiness.score} label={context.readinessLoad.readiness.zoneLabel} breakdown={context.readinessLoad.readiness.breakdown} painScore={resultLog?.painActive?(resultLog.painLevel??0)*10:0}/>}</>;
    label='Go to home';next=complete;
  }

  return <div id="lodario-player-v2" className="ps-root"><svg width="0" height="0" aria-hidden="true" style={{position:'absolute',pointerEvents:'none'}}><defs><filter id="ps-mark-filter" colorInterpolationFilters="sRGB"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 1 1 1 0 -0.75" result="markMask"/><feComponentTransfer in="markMask" result="solidMask"><feFuncA type="linear" slope="4" intercept="0"/></feComponentTransfer><feComposite in="SourceGraphic" in2="solidMask" operator="in"/></filter></defs></svg><article className="lv2-phone ps-phone" data-step={step}>
    <header><AppLogo size={38}/><span className="lv2-wordmark">Lodario</span></header>
    {step!=='welcome'&&<div className="ps-progress"><div className="ps-progress-track" role="progressbar" aria-label="Onboarding progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((stepIndex+1)/STEPS.length*100)}><div className="ps-progress-fill" style={{width:`${(stepIndex+1)/STEPS.length*100}%`}}><span key={step}/></div></div>{step!=='processing'&&<button type="button" aria-label="Go back" disabled={working} onClick={()=>go(step==='goals'?'team':step==='result'?'pain':step==='notifications'&&data?.activeTeamId?'result':STEPS[Math.max(0,stepIndex-1)])}><ArrowLeft size={20}/></button>}</div>}
    <form onSubmit={event=>{event.preventDefault();if(step!=='processing')void run(next);}}>
      <fieldset disabled={working}>
        <main>
          {Icon&&<div className="lv2-symbol" style={metricColor?{color:metricColor,background:`${metricColor}12`}:undefined}><Icon size={36}/></div>}
          <h1 className="ps-heading">{title}</h1>{content}
          {storageError&&<p className="ps-error" role="status">{storageError}</p>}{error&&<p className="ps-error" role="alert">{playerSignupErrorMessage(new Error(error))}</p>}
          {userRole&&userRole!=='player'&&<p role="alert">This account is a {userRole}. <button type="button" onClick={()=>void signOut()}>Sign out to create a Player account</button></p>}
        </main>
        {step!=='processing'&&<footer><button type="submit" className="lv2-primary" disabled={working||(step==='result'&&!context)||(step==='account'&&confirmation&&confirmationCode.length!==EMAIL_CODE_LENGTH)}>{working?<Loader2 size={18} className="animate-spin"/>:<>{label}<ArrowRight size={18}/></>}</button></footer>}
      </fieldset>
    </form>
    {legalOpen&&<dialog ref={legalRef} className="ps-dialog" aria-labelledby="ps-legal-title" onClose={()=>setLegalOpen(false)}><button type="button" className="ps-dialog-close" aria-label="Close legal documents" onClick={()=>{legalRef.current?.close();setLegalOpen(false);}}><X/></button><h2 id="ps-legal-title">Your documents</h2><nav>{[...REQUIRED_CONSENT_DOCUMENTS.map(item=>({href:item.documentUrl,label:item.label})),{href:'/health-disclaimer',label:'Health Disclaimer'},{href:'/cookies',label:'Cookie information'}].map(item=><a key={item.href} href={item.href} target={isNativeApp()?undefined:'_blank'} rel="noopener noreferrer">{item.label}<ArrowRight size={16}/></a>)}</nav><p>Health-data processing and Coach sharing are reviewed separately before your first check-in.</p></dialog>}
    {celebrate&&<dialog ref={celebrationRef} className="ps-dialog ps-celebration" aria-labelledby="ps-success-title" onCancel={event=>{event.preventDefault();continueAfterCelebration();}} onClose={()=>{if(celebrate){setCelebrate(false);void run(continueWithScheduleChoice);}}}><div className="ps-confetti" aria-hidden="true">{Array.from({length:48},(_,index)=><i key={index} style={{'--side':index%2?'1':'-1','--flight':`${25+(index*19)%65}vw`,'--rise':`${35+(index*13)%55}vh`,'--turn':`${index*137}deg`,'--delay':`${(index%8)*35}ms`,'--piece-color':['#ffd43b','#ff922b','#00bdf4','#df00ed','#00d889'][index%5]} as React.CSSProperties}/>)}</div><button type="button" className="ps-dialog-close" aria-label="Close congratulations and continue" onClick={continueAfterCelebration}><X/></button><ShieldCheck size={42} className="ps-success-icon"/><h2 id="ps-success-title">Congratulations!</h2><p>You’ve logged your first wellness check-in.</p><Tips/></dialog>}
  </article></div>;
}
