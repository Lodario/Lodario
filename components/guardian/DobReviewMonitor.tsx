'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {CheckCircle2,ShieldCheck,X} from 'lucide-react';
import {useAuth} from '@/lib/AuthContext';
import {DOB_REQUEST_EVENT,DOB_REVIEW_EVENT,dobDecisionDestination,guardianRequirementLabel,loadDobReview,reviewRequirementsChanged,type DobDecision} from '@/lib/guardian/dob-review';

export function DobReviewMonitor(){
  const {user,userRole}=useAuth();
  const userId=userRole==='player'?user?.id:null;
  const router=useRouter();
  const [decision,setDecision]=useState<DobDecision|null>(null);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const current=useRef(userId);current.current=userId;
  const seen=useRef(new Set<string>());
  const showing=useRef(false);
  const closing=useRef(false);

  useEffect(()=>{
    setDecision(null);setError('');setSaving(false);showing.current=false;closing.current=false;
    seen.current=new Set();
    if(!userId)return;
    try{const saved=JSON.parse(localStorage.getItem(`lodario:dob-review-seen:${userId}`)||'[]');if(Array.isArray(saved))seen.current=new Set(saved.filter(value=>typeof value==='string'));}catch{}
    let active=true;let running=false;let scheduled=false;let timer:ReturnType<typeof setTimeout>|undefined;
    const check=async()=>{
      if(!active||showing.current)return;
      if(running){scheduled=true;return;}
      if(document.visibilityState==='hidden')return;
      clearTimeout(timer);running=true;
      let pending=false;
      try{
        const result=await loadDobReview(userId,seen.current);pending=result.pending;
        if(!active||current.current!==userId)return;
        if(result.decision){
          showing.current=true;setDecision(result.decision);setError('');
          // Mounted gates invalidate their cached eligibility before the player continues.
          window.dispatchEvent(new CustomEvent(DOB_REVIEW_EVENT,{detail:{dateOfBirth:result.decision.dateOfBirth}}));
        }
      }catch{pending=true;/* A temporary status failure never unlocks features or exposes provider details. */}
      finally{
        running=false;
        if(active&&!showing.current&&(pending||scheduled)){scheduled=false;timer=setTimeout(()=>void check(),pending?5000:0);}
      }
    };
    const wake=()=>{void check();};
    window.addEventListener('focus',wake);window.addEventListener(DOB_REQUEST_EVENT,wake);
    document.addEventListener('visibilitychange',wake);
    void check();
    return()=>{active=false;clearTimeout(timer);window.removeEventListener('focus',wake);window.removeEventListener(DOB_REQUEST_EVENT,wake);document.removeEventListener('visibilitychange',wake);};
  },[userId]);
  useEffect(()=>{if(decision?.userId===userId&&!dialog.current?.open)dialog.current?.showModal();},[decision,userId]);

  const dismiss=async()=>{
    if(!decision||closing.current||decision.userId!==current.current)return;
    closing.current=true;setSaving(true);setError('');
    try{
      const next=await dobDecisionDestination(decision.userId);
      if(current.current!==decision.userId)return;
      seen.current.add(decision.key);
      try{localStorage.setItem(`lodario:dob-review-seen:${decision.userId}`,JSON.stringify([...seen.current]));}catch{}
      setDecision(null);showing.current=false;
      router.replace(next.path);
      window.dispatchEvent(new CustomEvent(DOB_REVIEW_EVENT,{detail:{dateOfBirth:next.age.dateOfBirth,resume:true}}));
      window.dispatchEvent(new Event(DOB_REQUEST_EVENT));
    }catch{setError('We couldn’t refresh your account. Please try again.');}
    finally{if(current.current===decision.userId){closing.current=false;setSaving(false);}}
  };
  if(!decision||decision.userId!==userId)return null;
  const changed=reviewRequirementsChanged(decision);
  return <dialog ref={dialog} className="dob-review-dialog w-[calc(100%-32px)] max-w-md rounded-2xl border border-white/15 bg-[#181817] p-6 text-white shadow-2xl" aria-labelledby="dob-review-title" onCancel={event=>{event.preventDefault();void dismiss();}}>
    <button type="button" autoFocus disabled={saving} onClick={()=>void dismiss()} aria-label="Close date of birth decision" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl text-gray-400 disabled:opacity-50"><X size={20}/></button>
    <CheckCircle2 size={34} className="mb-5 text-[var(--accent-primary)]"/>
    <h2 id="dob-review-title" className="pr-8 text-xl font-bold">Date of birth change request {decision.approved?'approved':'declined'}</h2>
    <p className="mt-3 text-sm text-gray-400">{decision.approved?'Your date of birth has been updated.':'Your date of birth has not been changed.'}</p>
    <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4"><p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={18}/>Current guardian requirement</p><p className="mt-2 font-bold text-[var(--accent-primary)]">{guardianRequirementLabel(decision.current)}</p><p className="mt-2 text-sm text-gray-400">{changed===true?'Your guardian requirements have changed.':changed===false?'Your guardian requirements are unchanged.':'Your current requirements are shown above.'}</p></div>
    <p className="mt-4 text-sm text-gray-400">Close this message to continue from the correct place in Lodario.</p>
    {error&&<p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    <button disabled={saving} onClick={()=>void dismiss()} className="mt-5 min-h-11 w-full rounded-xl bg-[var(--accent-primary)] font-bold text-black disabled:opacity-50">{saving?'Refreshing…':'Continue'}</button>
  </dialog>;
}
