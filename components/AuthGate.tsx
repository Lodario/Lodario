'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { AppLogo } from '@/components/AppLogo';
import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ArrowRight,
  User,
  ClipboardList,
  UsersRound,
} from 'lucide-react';
import { AppRole, getDefaultRouteForRole } from '@/lib/routeRoles';
import { getNativeSignedOutRoute, isNativeApp } from '@/lib/native-app';
import {
  isPublicBetaRoleEnabled,
  PUBLIC_BETA_FEATURES,
  PUBLIC_BETA_UNAVAILABLE_MESSAGE,
} from '@/lib/betaScope.mjs';
import { PublicLegalLinks } from '@/components/legal/PublicLegalLinks';
import { SignupConsentNotice } from '@/components/SignupConsentNotice';
import { EmailCodeEntry } from '@/components/EmailCodeEntry';
import { EMAIL_CODE_LENGTH, EMAIL_CODE_RESEND_DELAY_MS, resendSignupEmailCode, verifySignupEmailCode } from '@/lib/email-verification';

interface AuthGateProps {
  children: React.ReactNode;
  requiredRole?: AppRole;
}

export function AuthGate({ children, requiredRole }: AuthGateProps) {
  const { user, userRole, isLoading } = useAuth();
  const router = useRouter();
  const nativeSignedOutRoute = requiredRole && !isLoading && !user && isNativeApp()
    ? getNativeSignedOutRoute()
    : null;
  const redirectRoute = !isLoading && user && userRole && requiredRole && userRole !== requiredRole
    ? getDefaultRouteForRole(userRole)
    : nativeSignedOutRoute;

  useEffect(() => {
    if (redirectRoute) router.replace(redirectRoute);
  }, [redirectRoute, router]);

  if (isLoading || redirectRoute) return <AppLoadingScreen />;

  if (!user) {
    return <AuthScreen />;
  }

  if (!userRole) {
    return <RoleSelectionScreen />;
  }

  return <>{children}</>;
}

function RoleSelectionScreen() {
  const router = useRouter();
  const { setUserRole, signOut } = useAuth();
  const [savingRole, setSavingRole] = useState<AppRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelectRole = async (role: AppRole) => {
    if (!isPublicBetaRoleEnabled(role)) {
      setError(PUBLIC_BETA_UNAVAILABLE_MESSAGE);
      return;
    }

    setSavingRole(role);
    setError(null);
    const result = await setUserRole(role);
    if (result.error) {
      setError(result.error);
      setSavingRole(null);
      return;
    }

    router.replace(getDefaultRouteForRole(role));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-md">
        <div className="glass-card p-6 sm:p-8 animate-slide-up">
          <h2 className="text-2xl font-bold text-white">Choose your role</h2>
          <p className="text-sm text-gray-400 mt-2 mb-6 leading-relaxed">
            Select how you use Lodario. Players get personal training guidance. Coaches get team dashboards and planning tools.
          </p>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleSelectRole('player')}
              disabled={savingRole !== null}
              className="w-full p-4 rounded-xl border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] text-left flex items-center space-x-3 hover:border-[rgba(var(--accent-primary-rgb),0.5)] hover:bg-[rgba(var(--accent-primary-rgb),0.08)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <User className="text-[var(--accent-primary)] flex-shrink-0" size={22} />
              <div>
                <p className="text-sm font-bold text-white">Player</p>
                <p className="text-xs text-gray-400">Individual readiness, logging, and athlete profile.</p>
              </div>
              {savingRole === 'player' ? <Loader2 className="ml-auto animate-spin text-[var(--accent-primary)]" size={18} /> : null}
            </button>

            {PUBLIC_BETA_FEATURES.guardianAndMinorAccounts ? (
              <div className="w-full p-4 rounded-xl border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.02)] text-left flex items-center space-x-3 opacity-70">
                <UsersRound className="text-gray-400 flex-shrink-0" size={22} />
                <div>
                  <p className="text-sm font-bold text-white">Guardian</p>
                  <p className="text-xs text-gray-400">Available after a verified player relationship is created.</p>
                </div>
                <span className="ml-auto text-[10px] uppercase tracking-wide text-gray-500">Invite only</span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => handleSelectRole('coach')}
              disabled={savingRole !== null}
              className="w-full p-4 rounded-xl border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] text-left flex items-center space-x-3 hover:border-[rgba(var(--accent-secondary-rgb),0.55)] hover:bg-[rgba(var(--accent-secondary-rgb),0.1)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <ClipboardList className="text-[var(--accent-secondary)] flex-shrink-0" size={22} />
              <div>
                <p className="text-sm font-bold text-white">Coach</p>
                <p className="text-xs text-gray-400">Team overview, planning, and coach-side analytics.</p>
              </div>
              {savingRole === 'coach' ? <Loader2 className="ml-auto animate-spin text-[var(--accent-secondary)]" size={18} /> : null}
            </button>
          </div>

          {error ? (
            <div className="mt-4 flex items-start space-x-2 p-3 rounded-xl bg-[rgba(255,107,107,0.1)] border border-[rgba(255,107,107,0.2)] animate-fade-in">
              <AlertCircle className="text-[#ff6b6b] flex-shrink-0 mt-0.5" size={16} />
              <p className="text-xs text-[#ff6b6b] leading-relaxed">{error}</p>
            </div>
          ) : null}

          <button
            onClick={signOut}
            className="w-full mt-4 py-3 rounded-xl text-sm font-bold text-[var(--accent-primary)] border border-[var(--accent-primary)] hover:bg-[rgba(var(--accent-primary-rgb),0.1)] transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

export function AuthScreen({ preview = false, preferSignIn = false, onSignedIn }: { preview?: boolean; preferSignIn?: boolean; onSignedIn?: (email:string)=>void } = {}) {
  const router = useRouter();
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(preview ? 'signup' : 'signin');
  const [marketingEmails, setMarketingEmails] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signUpSuccess, setSignUpSuccess] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [confirmationCode,setConfirmationCode] = useState('');
  const [codeSentAt,setCodeSentAt] = useState(0);
  const [codeClock,setCodeClock] = useState(Date.now());
  const [codeStatus,setCodeStatus] = useState('');
  const [previewVerified,setPreviewVerified] = useState(false);
  const resendSeconds=Math.max(0,Math.ceil((codeSentAt+EMAIL_CODE_RESEND_DELAY_MS-codeClock)/1000));

  useEffect(()=>{
    if(preview||preferSignIn)return;
    try{const pending=JSON.parse(localStorage.getItem('lodario:auth-email-verification')||'null');if(pending&&typeof pending.email==='string'&&pending.email.length<=254&&Number.isFinite(pending.lastCodeSentAt)){setEmail(pending.email);setCodeSentAt(pending.lastCodeSentAt);setSignUpSuccess(true);setMode('signup');}}catch{}
  },[preview,preferSignIn]);

  useEffect(()=>{
    if(!signUpSuccess||preview||resendSeconds===0)return;
    const timer=setTimeout(()=>setCodeClock(Date.now()),1000);
    return ()=>clearTimeout(timer);
  },[signUpSuccess,preview,resendSeconds,codeClock]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || (mode !== 'forgot' && !password.trim())) {
      setError('Please fill in all required fields.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    let signedIn = false;

    try {
      if (preview) {
        if (mode === 'forgot') setResetSuccess(true);
        else {setPreviewVerified(false);setConfirmationCode('');setCodeStatus('');setSignUpSuccess(true);}
        return;
      }
      if (mode === 'signin') {
        const result = await signIn(email, password);
        if (result.error) setError(result.error);
        else {signedIn = true;onSignedIn?.(email.trim().toLowerCase());}
      } else if (mode === 'signup') {
        const result = await signUp(email, password, undefined, { marketingEmails });
        if (result.error) {
          setError(result.error);
        } else {
          setSignUpSuccess(true);
          const sentAt=Date.now();setCodeSentAt(sentAt);setCodeClock(sentAt);setPassword('');setConfirmPassword('');
          try{localStorage.setItem('lodario:auth-email-verification',JSON.stringify({email:email.trim(),lastCodeSentAt:sentAt}));}catch{}
        }
      } else if (mode === 'forgot') {
        const result = await resetPassword(email);
        if (result.error) {
          setError(result.error);
        } else {
          setResetSuccess(true);
        }
      }
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      // Successful sign-in hands off to AuthGate without flashing the form again.
      if (!signedIn) setLoading(false);
    }
  };

  const switchMode = () => {
    if (!preview && mode === 'signin') {
      router.push('/player-signup');
      return;
    }
    setMode(mode === 'signin' ? 'signup' : 'signin');
    setError(null);
    setSignUpSuccess(false);
    setResetSuccess(false);
    setConfirmPassword('');
    setMarketingEmails(false);
  };

  if (loading && mode === 'signin') return <AppLoadingScreen />;

  if(signUpSuccess&&!resetSuccess&&(!preview||!previewVerified)){
    return <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4"><div className="glass-card w-full max-w-sm p-6">
      <h1 className="mb-5 text-2xl font-bold">Confirm your email</h1>
      <form onSubmit={async event=>{
        event.preventDefault();if(loading)return;setLoading(true);setError(null);
        if(preview){setPreviewVerified(true);setLoading(false);return;}
        try{await verifySignupEmailCode(email,confirmationCode);try{localStorage.removeItem('lodario:auth-email-verification');}catch{}}catch(reason){setError(reason instanceof Error?reason.message:'Verification could not be completed. Please try again.');setLoading(false);}
      }}>
        <EmailCodeEntry preview={preview} email={email} value={confirmationCode} onChange={setConfirmationCode} resendSeconds={resendSeconds} busy={loading} status={codeStatus} onChangeEmail={()=>{setSignUpSuccess(false);setConfirmationCode('');setCodeStatus('');setError(null);try{localStorage.removeItem('lodario:auth-email-verification');}catch{}}} onResend={()=>void(async()=>{
          if(loading||Date.now()-codeSentAt<EMAIL_CODE_RESEND_DELAY_MS)return;
          setLoading(true);setError(null);
          try{if(!preview)await resendSignupEmailCode(email);const sentAt=Date.now();setCodeSentAt(sentAt);setCodeClock(sentAt);setConfirmationCode('');setCodeStatus(preview?'Preview only. No email was sent.':'A new code has been sent. Check your inbox.');if(!preview){try{localStorage.setItem('lodario:auth-email-verification',JSON.stringify({email,lastCodeSentAt:sentAt}));}catch{}}}catch(reason){setError(reason instanceof Error?reason.message:'A new code could not be sent.');}finally{setLoading(false);}
        })()}/>
        {error&&<p role="alert" className="mt-3 text-sm text-[#ff8b8b]">{error}</p>}
        <button type="submit" disabled={loading||confirmationCode.length!==EMAIL_CODE_LENGTH} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-tertiary)] px-4 font-bold text-black disabled:opacity-50">{loading?<Loader2 size={18} className="animate-spin"/>:'Verify email'}</button>
      </form>
    </div></div>;
  }

  if (signUpSuccess || resetSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
        <div className="w-full max-w-sm">
          <div className="glass-card p-8 text-center animate-slide-up">
            <div className="w-16 h-16 rounded-full bg-[rgba(var(--accent-primary-rgb),0.15)] flex items-center justify-center mx-auto mb-4">
              <Mail className="text-[var(--accent-primary)]" size={32} />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">{preview ? 'Signup preview complete' : 'Check Your Email'}</h2>
            <p className="text-sm text-gray-400 mb-6 leading-relaxed">
              {preview ? <>Local preview completed. No account was created and no emails were sent. Marketing choice: {marketingEmails ? 'selected' : 'not selected'}.</> : <>We&apos;ve sent a password reset link to <span className="text-white font-medium">{email}</span>. Click the link to reset your password.</>}
            </p>
            <button
              onClick={() => {
                setSignUpSuccess(false);
                setResetSuccess(false);
                setMode('signin');
                setMarketingEmails(false);
              }}
              className="w-full py-3 rounded-xl text-sm font-bold text-[var(--accent-primary)] border border-[var(--accent-primary)] hover:bg-[rgba(var(--accent-primary-rgb),0.1)] transition-colors"
            >
              Back to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8 animate-fade-in">
          <AppLogo size={80} priority className="mx-auto mb-4 shadow-lg shadow-[0_16px_40px_rgba(var(--accent-tertiary-rgb),0.22)]" />
          <h1 className="text-3xl font-bold text-white tracking-tight">Lodario</h1>
          <p className="text-sm text-gray-400 mt-1">Your personal training guide</p>
        </div>

        <div className="glass-card p-6 animate-slide-up">
          {preview ? <p role="status" className="mb-4 rounded-xl border border-amber-300/25 bg-amber-300/5 p-3 text-xs leading-5 text-amber-200">Local signup preview. Use sample details to try the flow. No accounts or email subscriptions are created.</p> : null}
          <h2 className="text-lg font-bold text-white mb-1">
            {mode === 'signin' && 'Welcome Back'}
            {mode === 'signup' && 'Create Account'}
            {mode === 'forgot' && 'Reset Password'}
          </h2>
          <p className="text-xs text-gray-400 mb-6">
            {mode === 'signin' && 'Sign in to access your training data'}
            {mode === 'signup' && 'Create your account, then choose Player or Coach after sign in'}
            {mode === 'forgot' && 'Enter your email to reset your password'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-gray-400 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="athlete@example.com"
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-xl py-3 pl-10 pr-4 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-[var(--accent-primary)] focus:ring-1 focus:ring-[var(--accent-primary)] transition-colors"
                  autoComplete="email"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-gray-400 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="********"
                    className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-xl py-3 pl-10 pr-12 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-[var(--accent-primary)] focus:ring-1 focus:ring-[var(--accent-primary)] transition-colors"
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {mode === 'signin' && (
                  <div className="mt-2 text-right">
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      className="text-xs text-[var(--accent-secondary)] hover:text-[var(--accent-primary)] transition-colors"
                    >
                      Forgot your password?
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'signup' && (
              <div className="animate-fade-in">
                <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-gray-400 mb-1.5">Confirm Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="********"
                    className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-xl py-3 pl-10 pr-4 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-[var(--accent-primary)] focus:ring-1 focus:ring-[var(--accent-primary)] transition-colors"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

            {mode === 'signup' ? <SignupConsentNotice marketingEmails={marketingEmails} onMarketingChange={setMarketingEmails} disabled={loading} /> : null}

            {error && (
              <div role="alert" className="flex items-start space-x-2 p-3 rounded-xl bg-[rgba(255,107,107,0.1)] border border-[rgba(255,107,107,0.2)] animate-fade-in">
                <AlertCircle className="text-[#ff6b6b] flex-shrink-0 mt-0.5" size={16} />
                <p className="text-xs text-[#ff6b6b] leading-relaxed">{error}</p>
              </div>
            )}

            <button
              id="auth-submit"
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-tertiary)] text-black font-bold py-3.5 rounded-xl shadow-lg shadow-[0_16px_40px_rgba(var(--accent-tertiary-rgb),0.22)] flex items-center justify-center transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <>
                  {mode === 'signin' && 'Sign In'}
                  {mode === 'signup' && 'Create Account'}
                  {mode === 'forgot' && 'Send Reset Link'}
                  <ArrowRight className="ml-2" size={18} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            {mode === 'forgot' ? (
              <p className="text-xs text-gray-500">
                Remember your password?
                <button
                  id="auth-toggle-mode"
                  onClick={() => setMode('signin')}
                  className="ml-1 text-[var(--accent-secondary)] font-bold hover:underline"
                >
                  Sign In
                </button>
              </p>
            ) : (
              <p className="text-xs text-gray-500">
                {mode === 'signin' ? "Don't have an account?" : 'Already have an account?'}
                <button
                  id="auth-toggle-mode"
                  onClick={switchMode}
                  className="ml-1 text-[var(--accent-secondary)] font-bold hover:underline"
                >
                  {mode === 'signin' ? 'Sign Up' : 'Sign In'}
                </button>
              </p>
            )}
          </div>
        </div>

        <PublicLegalLinks className="mt-6" />
      </div>
    </div>
  );
}
