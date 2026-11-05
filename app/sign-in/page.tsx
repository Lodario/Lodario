'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {AuthScreen} from '@/components/AuthGate';
import {AppLoadingScreen} from '@/components/AppLoadingScreen';
import {useAuth} from '@/lib/AuthContext';
import {getDefaultRouteForRole} from '@/lib/routeRoles';
import {supabase} from '@/lib/supabase';

export default function SignInPage(){
  const {user,userRole,isLoading,signOut}=useAuth();
  const router=useRouter();
  const [error,setError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [submittedEmail,setSubmittedEmail]=useState<string|null>(null);
  useEffect(()=>{
    // Opening Sign in is an explicit request for the form, even during an authenticated signup.
    // Wait for the account the player actually signed in to before choosing its destination.
    if(!submittedEmail||isLoading||!user||!userRole||user.email?.toLowerCase()!==submittedEmail)return;
    let active=true;setError(false);
    void(async()=>{
      try{
        let path=getDefaultRouteForRole(userRole);
        if(userRole==='player'){
          const profile=await supabase.from('profiles').select('onboarding_completed').eq('id',user.id).maybeSingle();
          if(profile.error)throw new Error('Profile unavailable');
          if(profile.data?.onboarding_completed!==true)path='/player-signup?resume=1';
        }
        if(active)router.replace(path);
      }catch{if(active)setError(true);}
    })();
    return()=>{active=false;};
  },[user,userRole,isLoading,router,attempt,submittedEmail]);
  if(error)return <main className="mx-auto max-w-md space-y-4 p-6 text-white"><p role="alert">Your account could not be loaded. Your progress is saved.</p><button onClick={()=>setAttempt(value=>value+1)}>Try again</button><button onClick={()=>void signOut()}>Sign out</button></main>;
  if(isLoading||submittedEmail)return <AppLoadingScreen/>;
  return <AuthScreen preferSignIn onSignedIn={setSubmittedEmail}/>;
}
