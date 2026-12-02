import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import React from 'react';
import ts from 'typescript';

const require=createRequire(import.meta.url);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function compile(file,mocks,extra={}) {
  const module={exports:{}};
  const code=ts.transpileModule(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>mocks[name]??(name==='@/lib/native-app'?{isNativeApp:()=>false}:name==='@/lib/guardian/dob-review'?{DOB_REVIEW_EVENT:'lodario:dob-review-updated'}:name==='@/lib/player-signup-draft'?signupDraftHelpers:name==='@/components/EmailCodeEntry'?{EmailCodeEntry:'EmailCodeEntry'}:name==='@/lib/email-verification'?{EMAIL_CODE_LENGTH:6,EMAIL_CODE_RESEND_DELAY_MS:60000,verifySignupEmailCode:async()=>{throw new Error('Unexpected verification');},resendSignupEmailCode:async()=>{throw new Error('Unexpected resend');}}:require(name)),console,Error,URLSearchParams,setTimeout,clearTimeout,performance,...extra});
  return module.exports;
}
function hookRuntime(){
  const slots=[];let cursor=0;const effects=[];
  const equal=(a,b)=>a&&b&&a.length===b.length&&a.every((item,index)=>Object.is(item,b[index]));
  const memo=(factory,deps)=>{const i=cursor++;if(!slots[i]||!equal(slots[i].deps,deps))slots[i]={deps,value:factory()};return slots[i].value;};
  return {react:{...React,useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},useRef(initial){return memo(()=>({current:initial}),[]);},useMemo:memo,useCallback:(callback,deps)=>memo(()=>callback,deps),useEffect(callback,deps){const i=cursor++;if(!slots[i]||!equal(slots[i].deps,deps)){const old=slots[i];slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=callback();});}}},render(Component){cursor=0;return Component();},flush(){effects.splice(0).forEach(effect=>effect());}};
}
function nodes(tree){if(!tree||typeof tree!=='object')return [];if(Array.isArray(tree))return tree.flatMap(nodes);return [tree,...nodes(tree.props?.children)];}
function text(tree){if(tree==null||typeof tree==='boolean')return '';if(typeof tree!=='object')return String(tree);if(Array.isArray(tree))return tree.map(text).join('');return text(tree.props?.children);}
const signupHelpers=compile('lib/player-signup.ts',{'./injury-status':compile('lib/injury-status.ts',{})});
const signupDraftHelpers=compile('lib/player-signup-draft.ts',{'./player-signup':signupHelpers});

test('the signed-in landing page keeps login and signup alongside the workspace link', () => {
  const auth = { user: { id: 'existing-player' }, userRole: 'player' };
  const { LandingAccountLink } = compile('components/landing/LandingAccountLink.tsx', {
    'next/link': 'Link',
    'lucide-react': { ArrowRight: 'ArrowRight' },
    '@/lib/AuthContext': { useAuth: () => auth },
    '@/lib/routeRoles': { getDefaultRouteForRole: () => '/app' },
  }, { React });
  const login = LandingAccountLink({ variant: 'signin' });
  assert.equal(login.props.href, '/sign-in');
  assert.equal(text(login), 'Log in');
  const actions = nodes(LandingAccountLink({})).filter(node => node.type === 'Link');
  assert.deepEqual(actions.map(link => [link.props.href, text(link)]), [
    ['/app', 'Open your workspace'], ['/player-signup', 'Sign Up'],
  ]);
});

function draftHarness({store=new Map(),confirmationReturn=false,resumeReturn=false,user=null,checkpoint=null}={}){
  const runtime=hookRuntime();const calls={paths:[],signup:0,signin:0,initializations:[],verifications:[],resends:[],loads:0};
  const verified={id:'draft-player',email:'sample@example.test',email_confirmed_at:'2026-10-27T12:00:00Z'};
  const auth={user,userRole:user?'player':null,isLoading:false,signIn:async()=>{calls.signin++;auth.user=verified;auth.userRole='player';return {error:null};},signUp:async()=>{calls.signup++;auth.user=verified;auth.userRole='player';return {error:null};}};
  const profile={age:26,displayName:'Saved Player',heightCm:180,weightKg:72,positions:['CM'],priorities:['Passing']};
  const fixture={userId:verified.id,profile,wellnessLogs:{},trainingLogs:[],calendarEvents:[],injuries:[]};
  const sdk={auth:{getUser:async()=>({data:{user:auth.user},error:null}),getSession:async()=>({data:{session:auth.user?{user:auth.user}:null}}),verifyOtp:async payload=>{calls.verifications.push(payload);if(payload.token!=='012345')return {data:{user:null,session:null},error:{status:403}};auth.user=verified;auth.userRole='player';return {data:{user:verified,session:{user:verified}},error:null};},resend:async payload=>{calls.resends.push(payload);return {error:null};}}};
  let rejectInitialization=false;
  let dataLoader=async()=>fixture;
  const service={getPlayerSignupResume:async()=>checkpoint,initializePlayerSignupAccount:async(id,dob,country)=>{calls.initializations.push({id,dob,country});if(rejectInitialization)throw new Error('Temporary setup failure');return {needsAge:false,profile,age:{hasAgeIdentity:true,dateOfBirth:dob,countryCode:country}};},loadPlayerSignupData:async()=>{calls.loads++;return dataLoader();}};
  const storage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
  const modules={react:runtime.react,'next/navigation':{useRouter:()=>({replace(path){calls.paths.push(path);},push(path){calls.paths.push(path);}})},'lucide-react':new Proxy({},{get:(_,key)=>key}),
    '@/lib/AuthContext':{useAuth:()=>auth},'@/lib/supabase':{supabase:sdk},'@/lib/storage':{StorageService:{}},
    '@/lib/teamMembership':{},'@/lib/onboarding':{POSITION_OPTIONS:[]},'@/lib/player-names':{},'@/lib/player-context':{buildPlayerDailyContext:()=>({})},
    '@/lib/calendar/occurrences':{},'@/lib/calendar/events':{},'@/lib/legal':{REQUIRED_CONSENT_DOCUMENTS:[]},'@/lib/player-signup':signupHelpers,'@/lib/player-signup-service':service,'@/lib/email-verification':compile('lib/email-verification.ts',{'./supabase':{supabase:sdk}}),
  };
  for(const [module,name] of [['AppLogo','AppLogo'],['AuthGate','AuthGate'],['SignupConsentNotice','SignupConsentNotice'],['guardian/PlayerAccessGate','PlayerAccessGate'],['guardian/CountryResidenceSelector','CountryResidenceSelector'],['RequiredConsentGate','RequiredConsentGate'],['logging/Rating','Rating'],['HomeReadiness','HomeReadiness'],['RecommendationCard','RecommendationCard']])modules[`@/components/${module}`]={[name]:name};
  const {PlayerSignup}=compile('components/onboarding/PlayerSignup.tsx',modules,{window:{scrollTo(){},location:{origin:'http://127.0.0.1:3005',search:resumeReturn?'?resume=1':confirmationReturn?'?confirmation=1':''}},localStorage:storage,sessionStorage:{getItem:()=>null,removeItem(){}}});
  let tree;const render=()=>{tree=runtime.render(PlayerSignup);};
  const settle=async()=>{for(let i=0;i<6;i++){render();runtime.flush();await tick();}render();};
  const find=predicate=>{const node=nodes(tree).find(predicate);assert.ok(node,'Expected element');return node;};
  const button=name=>find(node=>node.type==='button'&&text(node)===name);
  const submit=async()=>{find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();};
  return {auth,verified,calls,store,fixture,settle,find,button,submit,view:()=>tree,openAccount:()=>openSignupAccount({settle,view:()=>tree}),rejectInitialization:value=>{rejectInitialization=value;},setDataLoader:loader=>{dataLoader=loader;}};
}

async function openSignupAccount({settle,view}){
  await settle();
  const find=predicate=>{const found=nodes(view()).find(predicate);assert.ok(found,'Expected signup element');return found;};
  const click=async label=>{const button=find(node=>node.type==='button'&&text(node)===label);if(button.props.onClick)button.props.onClick();else find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();};
  const submit=async()=>{find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();};
  await click('Get started');await click('PlayerUnderstand my training and readiness');
  const choices=nodes(view()).filter(node=>node.type==='button'&&typeof node.props['aria-pressed']==='boolean');
  if(!choices.some(node=>node.props['aria-pressed']))await click('I’m using Lodario myselfYou can add your coach’s code later.');
  await submit();
  const date=find(node=>node.type==='input'&&node.props.type==='date');if(!date.props.value)date.props.onChange({target:{value:'2000-05-14'}});
  const country=find(node=>node.type==='CountryResidenceSelector');if(!country.props.value)country.props.onChange('PT');await settle();await submit();
}

const savedEntry={version:1,teamChoice:'invite',teamCode:'SAVED-TEAM',dob:'2010-05-14',country:'FR',email:'sample@example.test',marketing:true,confirmation:true};

test('signup Sign in links navigate to the original sign-in route and explicit returns resume the verified account',async()=>{
  const page=draftHarness({store:new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify({...savedEntry,confirmation:false})]])});
  await page.settle();page.button('Sign in').props.onClick();await page.settle();assert.deepEqual(page.calls.paths,['/sign-in']);assert.match(text(page.view()),/Train witha clearer picture/);
  await page.openAccount();page.button('Already have an account? Sign in').props.onClick();await page.settle();assert.deepEqual(page.calls.paths,['/sign-in','/sign-in']);
  const returned=draftHarness({store:page.store,user:{id:'draft-player',email:savedEntry.email},resumeReturn:true});await returned.settle();
  assert.equal(returned.calls.initializations.length,1);assert.equal(returned.calls.signup,0);assert.equal(returned.calls.signin,0);assert.equal(returned.view().type,'AuthGate');
});

test('the original sign-in page stays visible with a cached signup session and routes only after explicit sign-in',async()=>{
  const runtime=hookRuntime();const paths=[];const router={replace:path=>paths.push(path)};
  const auth={user:null,userRole:null,isLoading:false};let complete=false;
  const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{onboarding_completed:complete},error:null})};
  const {default:SignInPage}=compile('app/sign-in/page.tsx',{
    react:runtime.react,'next/navigation':{useRouter:()=>router},'@/components/AuthGate':{AuthScreen:'OriginalAuthScreen'},'@/components/AppLoadingScreen':{AppLoadingScreen:'Loading'},
    '@/lib/AuthContext':{useAuth:()=>auth},'@/lib/routeRoles':{getDefaultRouteForRole:role=>role==='coach'?'/coach/dashboard':'/'},'@/lib/supabase':{supabase:{from:()=>q}},
  },{React:runtime.react});
  let tree;const settle=async()=>{for(let i=0;i<4;i++){tree=runtime.render(SignInPage);runtime.flush();await tick();}tree=runtime.render(SignInPage);};
  await settle();assert.equal(tree.type,'OriginalAuthScreen');assert.equal(tree.props.preferSignIn,true);
  const signedIn=tree.props.onSignedIn;
  auth.user={id:'returning-player',email:'player@example.test'};auth.userRole='player';await settle();
  assert.equal(tree.type,'OriginalAuthScreen');assert.equal(paths.length,0,'The saved session must not bounce back into onboarding');
  tree.props.onSignedIn('player@example.test');await settle();assert.equal(paths.at(-1),'/player-signup?resume=1');
  complete=true;auth.user={id:'returning-player',email:'player@example.test'};await settle();assert.equal(paths.at(-1),'/');
  auth.user={id:'coach',email:'coach@example.test'};auth.userRole='coach';await settle();assert.equal(paths.at(-1),'/','A different cached account cannot satisfy the submitted login');
  signedIn('coach@example.test');await settle();assert.equal(paths.at(-1),'/coach/dashboard');
});
test('code verification keeps entry choices, rejects a wrong code and continues without another sign-in',async()=>{
  const store=new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify(savedEntry)]]);
  const page=draftHarness({store});await page.settle();await page.openAccount();
  const entry=()=>page.find(node=>node.type==='EmailCodeEntry');
  assert.equal(entry().props.email,savedEntry.email);
  entry().props.onChange('000000');await page.settle();await page.submit();
  assert.match(text(page.view()),/incorrect or has expired/);assert.equal(page.calls.initializations.length,0);
  entry().props.onChange('012345');await page.settle();await page.submit();
  assert.equal(page.calls.signin,0);assert.equal(page.calls.signup,0);
  assert.equal(page.calls.verifications.at(-1).type,'email');
  assert.equal(page.calls.initializations[0].dob,savedEntry.dob);assert.equal(page.calls.initializations[0].country,'FR');
  assert.equal(page.view().type,'AuthGate','Guardian and consent checks still precede Goals');
  assert.doesNotMatch([...store.values()].join(''),/012345|000000/);
  page.find(node=>node.type?.name==='AccessReady').props.onReady();await page.settle();
  assert.match(text(page.view()),/Lodario to help you/);
  assert.ok(nodes(page.view()).some(node=>node.type==='input'&&node.props.value==='SAVED-TEAM'));
});

test('pending code survives reopening; resend is throttled and changing email retains the other entry answers',async()=>{
  const store=new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify(savedEntry)]]);
  let page=draftHarness({store});await page.settle();await page.openAccount();
  page.find(node=>node.type==='EmailCodeEntry').props.onResend();await page.settle();assert.equal(page.calls.resends.length,1);
  assert.equal(page.find(node=>node.type==='EmailCodeEntry').props.resendSeconds,60);
  page.find(node=>node.type==='EmailCodeEntry').props.onResend();await page.settle();assert.equal(page.calls.resends.length,1);
  page=draftHarness({store});await page.settle();await page.openAccount();
  const entry=page.find(node=>node.type==='EmailCodeEntry');assert.equal(entry.props.value,'');assert.ok(entry.props.resendSeconds>0);
  entry.props.onChangeEmail();await page.settle();
  assert.equal(page.find(node=>node.type==='input'&&node.props.name==='email').props.value,savedEntry.email);
  assert.equal(JSON.parse(store.get(signupDraftHelpers.SIGNUP_ENTRY_KEY)).teamCode,'SAVED-TEAM');
  assert.equal(JSON.parse(store.get(signupDraftHelpers.SIGNUP_ENTRY_KEY)).dob,savedEntry.dob);
});

test('password visibility toggles without changing the value, and setup retry never creates the account twice',async()=>{
  const page=draftHarness({store:new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify({...savedEntry,confirmation:false})]])});await page.settle();
  await page.openAccount();
  page.find(node=>node.type==='input'&&node.props.name==='password').props.onChange({target:{value:'not-persisted'}});await page.settle();
  page.find(node=>node.props?.['aria-label']==='Show password').props.onClick();await page.settle();
  assert.equal(page.find(node=>node.type==='input'&&node.props.name==='password').props.type,'text');
  assert.equal(page.find(node=>node.type==='input'&&node.props.name==='password').props.value,'not-persisted');
  page.find(node=>node.props?.['aria-label']==='Hide password').props.onClick();await page.settle();
  assert.equal(page.find(node=>node.type==='input'&&node.props.name==='password').props.type,'password');
  page.rejectInitialization(true);await page.submit();assert.equal(page.calls.signup,1);assert.ok(page.button('Retry setup'));
  assert.doesNotMatch([...page.store.values()].join(''),/not-persisted/);
  assert.equal(JSON.parse(page.store.get(signupDraftHelpers.SIGNUP_ENTRY_KEY)).verifiedUserId,page.verified.id,'A setup error must retain the verified account handoff');
  const reopened=draftHarness({store:page.store,user:page.verified});await reopened.settle();await reopened.openAccount();
  assert.equal(reopened.calls.signup,0);assert.equal(reopened.calls.signin,0);assert.equal(reopened.calls.initializations[0].dob,savedEntry.dob);
  assert.equal(reopened.view().type,'AuthGate');
  page.rejectInitialization(false);await page.submit();assert.equal(page.calls.signup,1);assert.equal(page.calls.initializations.length,2);
  assert.equal(page.view().type,'AuthGate');
});

test('returning to Create Account for the already verified email continues the same account without another signup',async()=>{
  const page=draftHarness({store:new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify({...savedEntry,confirmation:false})]])});
  page.auth.user=page.verified;page.auth.userRole='player';await page.settle();
  await page.openAccount();
  page.find(node=>node.type==='input'&&node.props.name==='password').props.onChange({target:{value:'sample-password'}});await page.settle();await page.submit();
  assert.equal(page.calls.signup,0);assert.equal(page.calls.initializations.length,1);assert.equal(page.view().type,'AuthGate');
});

test('approved wellness, measurements and schedule drafts survive closing and reopening, and stay gated until access is verified',async()=>{
  const draft={version:1,userId:'draft-player',date:new Date().toISOString().slice(0,10),step:'energy',goals:['Track my progress'],teamCode:'',displayName:'Draft Player',heightUnit:'imperial',weightUnit:'lbs',height:'180',feet:'5',inches:'11',weight:'160',positions:['CM'],priorities:['Passing'],wellness:{sleepTime:'23:15',wakeTime:'07:45',sleepQuality:7,energy:6,fatigue:3,stress:2,painActive:false,painLevel:null,painNotes:''},training:{2:{start:'18:15',end:'19:30'}},matches:{7:{start:'15:00',end:'16:45'}},sameTrainingTimes:false,scheduleDone:false};
  const checkpoint={version:1,userId:'draft-player',step:'energy',goals:draft.goals,teamCode:''};
  const store=new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify({...savedEntry,confirmation:false,teamChoice:'solo',teamCode:''})],['lodario:player-signup:draft-player',JSON.stringify(checkpoint)],['lodario:signup-draft:draft-player',JSON.stringify(draft)]]);
  for(const expected of [6,8]){
    const page=draftHarness({store});await page.settle();await page.openAccount();await page.submit();
    assert.equal(page.view().type,'AuthGate');assert.equal(nodes(page.view()).some(node=>node.type?.name==='WellnessRating'),false);
    assert.equal(JSON.parse(store.get('lodario:signup-draft:draft-player')).wellness.energy,expected,'Initial mounting must not overwrite saved answers');
    page.find(node=>node.type?.name==='AccessReady').props.onReady();await page.settle();
    const rating=page.find(node=>node.type?.name==='WellnessRating');assert.equal(rating.props.value,expected);
    rating.props.onChange(8);await page.settle();
    const persisted=JSON.parse(store.get('lodario:signup-draft:draft-player'));
    assert.equal(persisted.heightUnit,'imperial');assert.equal(persisted.feet,'5');assert.equal(persisted.training[2].start,'18:15');assert.equal(persisted.wellness.sleepTime,'23:15');assert.equal(persisted.wellness.energy,8);
  }
});

test('returning after approval loads setup once, recovers one session-lock read and preserves selected goals',async()=>{
  const page=draftHarness({store:new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify({...savedEntry,teamChoice:'solo',teamCode:''})]])});
  await page.settle();await page.openAccount();
  page.find(node=>node.type==='EmailCodeEntry').props.onChange('012345');await page.settle();await page.submit();
  let resolveRead;
  page.setDataLoader(()=>new Promise(resolve=>{resolveRead=resolve;}));
  const ready=page.find(node=>node.type?.name==='AccessReady').props.onReady;
  ready();ready();await page.settle();assert.equal(page.calls.loads,1,'Duplicate gate mounts share the same load');
  resolveRead(page.fixture);await page.settle();
  ready();await page.settle();assert.equal(page.calls.loads,1,'A completed page cannot restart its background load');
  page.button('Track my progress').props.onClick();await page.settle();
  page.find(node=>node.props?.['aria-label']==='Go back').props.onClick();await page.settle();
  assert.match(text(page.view()),/Are you joining/);await page.submit();await page.submit();
  let tries=0;page.setDataLoader(async()=>{if(++tries===1)throw Object.assign(new Error('Lock "lock:sb-test-auth-token" was released because another request stole it'),{isAcquireTimeout:true});return page.fixture;});
  page.find(node=>node.type?.name==='AccessReady').props.onReady();await page.settle();
  assert.equal(tries,2);assert.equal(page.calls.signup,0);assert.equal(page.calls.signin,0);
  assert.equal(page.button('Track my progress').props['aria-pressed'],true);
  assert.doesNotMatch(text(page.view()),/lock:|stole|Unable to load/);
});

test('outdated setup failures cannot reappear after back navigation and persistent session errors stay friendly',async()=>{
  const page=draftHarness({store:new Map([[signupDraftHelpers.SIGNUP_ENTRY_KEY,JSON.stringify({...savedEntry,teamChoice:'solo',teamCode:''})]])});
  await page.settle();await page.openAccount();
  page.find(node=>node.type==='EmailCodeEntry').props.onChange('012345');await page.settle();await page.submit();
  page.find(node=>node.type?.name==='AccessReady').props.onReady();await page.settle();
  const back=page.find(node=>node.props?.['aria-label']==='Go back').props.onClick;
  back();await page.settle();await page.submit();await page.submit();
  let rejectRead;page.setDataLoader(()=>new Promise((_,reject)=>{rejectRead=reject;}));
  page.find(node=>node.type?.name==='AccessReady').props.onReady();await page.settle();
  back();await page.settle();rejectRead(new Error('Lock "lock:sb-test-auth-token" was released because another request stole it'));await page.settle();
  assert.match(text(page.view()),/Are you joining/);assert.doesNotMatch(text(page.view()),/stole|Unable to load|Please try again/);
  await page.submit();await page.submit();let tries=0;
  page.setDataLoader(async()=>{tries++;throw Object.assign(new Error('Internal lock details'),{isAcquireTimeout:true});});
  page.find(node=>node.type?.name==='AccessReady').props.onReady();await page.settle();
  assert.equal(tries,2,'A persistent error does not cause an endless retry loop');
  assert.match(text(page.view()),/Your progress is saved/);assert.doesNotMatch(text(page.view()),/Internal lock|auth-token/);
  assert.ok(page.button('Retry'));page.setDataLoader(async()=>page.fixture);page.button('Retry').props.onClick();await page.settle();
  assert.match(text(page.view()),/Lodario to help you/);assert.doesNotMatch(text(page.view()),/Your progress is saved|Internal lock/);
});

test('opening the signup link stays at Welcome after session hydration, including completed and pending accounts',async()=>{
  for(const existing of ['missing-age','pending-guardian','completed']){
    const runtime=hookRuntime();const routes=[];const reads=[];
    const auth={user:null,userRole:null,isLoading:true,signIn:async()=>({error:null})};
    const store=new Map([['lodario:player-signup:existing-player',JSON.stringify({step:'sleep'})]]);
    const storage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
    let ageKnown=existing!=='missing-age';
    const modules={react:runtime.react,'next/navigation':{useRouter:()=>({replace:path=>routes.push(path),push:path=>routes.push(path)})},'lucide-react':new Proxy({},{get:(_,key)=>key}),
      '@/lib/AuthContext':{useAuth:()=>auth},'@/lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:'existing-player',email:'existing@example.test',email_confirmed_at:'2026-10-29T12:00:00Z'}},error:null})}}},
      '@/lib/storage':{StorageService:{getProfile:async()=>{reads.push('profile');return {onboardingCompleted:existing==='completed',positions:[],priorities:[]};}}},
      '@/lib/guardian/onboarding':{getPlayerAgeState:async()=>{reads.push('age');return {data:{hasAgeIdentity:ageKnown,restricted:existing==='pending-guardian'}};},setInitialPlayerAge:async(dob,country)=>{reads.push(['set-age',dob,country]);ageKnown=true;return {data:{hasAgeIdentity:true},error:null};}},
      '@/lib/teamMembership':{},'@/lib/onboarding':{POSITION_OPTIONS:[]},'@/lib/player-names':{},'@/lib/player-context':{},
      '@/lib/calendar/occurrences':{},'@/lib/calendar/events':{},'@/lib/legal':{REQUIRED_CONSENT_DOCUMENTS:[]},
      '@/lib/player-signup':signupHelpers,'@/lib/player-signup-service':{getPlayerSignupResume:async()=>null,initializePlayerSignupAccount:async(id,dob,country)=>{reads.push('age');if(!ageKnown){reads.push(['set-age',dob,country]);ageKnown=true;}return {needsAge:false,age:{hasAgeIdentity:true},profile:{positions:[],priorities:[]}};}},
    };
    for(const [module,name] of [['AppLogo','AppLogo'],['AuthGate','AuthGate'],['SignupConsentNotice','SignupConsentNotice'],['guardian/PlayerAccessGate','PlayerAccessGate'],['guardian/CountryResidenceSelector','CountryResidenceSelector'],['RequiredConsentGate','RequiredConsentGate'],['logging/Rating','Rating'],['HomeReadiness','HomeReadiness'],['RecommendationCard','RecommendationCard']])modules[`@/components/${module}`]={[name]:name};
    const {PlayerSignup}=compile('components/onboarding/PlayerSignup.tsx',modules,{window:{scrollTo(){},location:{origin:'http://127.0.0.1:3005'}},localStorage:storage,sessionStorage:storage});
    let tree;const render=()=>{tree=runtime.render(PlayerSignup);};
    const settle=async()=>{for(let i=0;i<5;i++){render();runtime.flush();await tick();}render();};
    const find=predicate=>{const node=nodes(tree).find(predicate);assert.ok(node,'Expected element');return node;};
    const submit=async()=>{find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();};
    await settle();assert.match(text(tree),/Train witha clearer picture/);
    auth.user={id:'existing-player',email:'existing@example.test'};auth.userRole='player';auth.isLoading=false;await settle();
    assert.match(text(tree),/Train witha clearer picture/);assert.deepEqual(reads,[]);assert.deepEqual(routes,[]);
    assert.equal(nodes(tree).some(node=>node.type==='PlayerAccessGate'),false);
    await submit();assert.match(text(tree),/How will you use/);
    await submit();find(node=>node.type==='button'&&text(node).includes('I’m using Lodario myself')).props.onClick();await settle();await submit();
    assert.match(text(tree),/Let’s set up the/);assert.deepEqual(reads,[]);
    find(node=>node.type==='input'&&node.props.type==='date').props.onChange({target:{value:'2015-05-14'}});
    find(node=>node.type==='CountryResidenceSelector').props.onChange('FR');await settle();await submit();
    assert.match(text(tree),/Create yourplayer account/);
    assert.equal(nodes(tree).some(node=>node.type==='button'&&text(node)==='Continue setup'),false);
    find(node=>node.type==='button'&&text(node)==='Already have an account? Sign in').props.onClick();await settle();find(node=>node.type==='input'&&node.props.name==='email').props.onChange({target:{value:'existing@example.test'}});await settle();await submit();
    assert.ok(reads.includes('age'));assert.deepEqual(routes,['/sign-in'],'Sign-in uses the original page without skipping the signup welcome on entry');
    const gate=find(node=>node.type==='PlayerAccessGate');
    assert.ok(gate.props.ageSetup,'Missing identity must use the onboarding age screen');
    if(existing==='missing-age')assert.ok(reads.some(read=>Array.isArray(read)&&read[0]==='set-age'));
    gate.props.ageSetup.props.onReady();await settle();assert.match(text(tree),/Let’s set up the/);
  }
});

test('the normal Sign Up button opens the agreed flow while the standalone auth preview keeps its mode switch',()=>{
  for(const preview of [false,true]){
    const runtime=hookRuntime();const paths=[];
    const {AuthScreen}=compile('components/AuthGate.tsx',{
      react:runtime.react,'next/navigation':{useRouter:()=>({push:path=>paths.push(path)})},'@/lib/AuthContext':{useAuth:()=>({})},
      'lucide-react':new Proxy({},{get:(_,key)=>key}),'@/components/AppLogo':{AppLogo:'Logo'},'@/components/AppLoadingScreen':{AppLoadingScreen:'Loading'},
      '@/components/legal/PublicLegalLinks':{PublicLegalLinks:'LegalLinks'},'@/components/SignupConsentNotice':{SignupConsentNotice:'SignupConsentNotice'},
      '@/lib/routeRoles':{},'@/lib/betaScope.mjs':{},
    },{process:{env:{NODE_ENV:'development'}}});
    const tree=runtime.render(()=>AuthScreen({preview}));
    nodes(tree).find(node=>node.props?.id==='auth-toggle-mode').props.onClick();
    assert.deepEqual(paths,preview?[]:['/player-signup']);
  }
});

test('the original login form reports success only after a valid explicit sign-in, ignoring pending signup state',async()=>{
  for(const rejected of [true,false]){
    const runtime=hookRuntime();const successes=[];const logins=[];let storageReads=0;
    const {AuthScreen}=compile('components/AuthGate.tsx',{
      react:runtime.react,'next/navigation':{useRouter:()=>({push(){}})},'@/lib/AuthContext':{useAuth:()=>({user:{id:'cached-signup-user'},signIn:async(email,password)=>{logins.push({email,password});return {error:rejected?'Invalid login credentials':null};}})},
      'lucide-react':new Proxy({},{get:(_,key)=>key}),'@/components/AppLogo':{AppLogo:'Logo'},'@/components/AppLoadingScreen':{AppLoadingScreen:'Loading'},
      '@/components/legal/PublicLegalLinks':{PublicLegalLinks:'LegalLinks'},'@/components/SignupConsentNotice':{SignupConsentNotice:'SignupConsentNotice'},'@/lib/routeRoles':{},'@/lib/betaScope.mjs':{},
    },{localStorage:{getItem(){storageReads++;return JSON.stringify({email:'pending@example.test',lastCodeSentAt:Date.now()});}}});
    let tree;const render=()=>{tree=runtime.render(()=>AuthScreen({preferSignIn:true,onSignedIn:email=>successes.push(email)}));};
    const settle=async()=>{for(let i=0;i<4;i++){render();runtime.flush();await tick();}render();};
    await settle();assert.match(text(tree),/Welcome Back/);assert.equal(storageReads,0);assert.equal(successes.length,0);
    nodes(tree).find(node=>node.type==='input'&&node.props.type==='email').props.onChange({target:{value:'Player@Example.Test'}});
    nodes(tree).find(node=>node.type==='input'&&node.props.type==='password').props.onChange({target:{value:'synthetic-password'}});await settle();
    await nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();
    assert.equal(logins.length,1);assert.deepEqual(successes,rejected?[]:['player@example.test']);
    if(rejected)assert.match(text(tree),/Invalid login credentials/);
  }
});

test('Guardian invitation signup verifies a code in place without accepting the invitation or signing in twice',async()=>{
  const runtime=hookRuntime();let signins=0;let signups=0;let accepts=0;
  const auth={user:null,signIn:async()=>{signins++;return {error:null};},signUp:async()=>{signups++;return {error:null};},refreshUserRoles:async()=>{}};
  const store=new Map();const storage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
  const {default:GuardianPage}=compile('app/guardian/invite/[token]/page.tsx',{
    react:runtime.react,'next/navigation':{useParams:()=>({token:'fictional-invitation'}),useRouter:()=>({})},'lucide-react':new Proxy({},{get:(_,key)=>key}),
    '@/lib/AuthContext':{useAuth:()=>auth},'@/components/AppLogo':{AppLogo:'Logo'},'@/components/RequiredConsentGate':{RequiredConsentGate:'Consent'},
    '@/lib/guardian/onboarding':{previewGuardianInvitation:async()=>({data:{valid:true,guardianEmail:'guardian@example.test',playerName:'Fictional Player',status:'pending'}}),acceptGuardianInvitation:async()=>{accepts++;}},
    '@/lib/email-verification':{EMAIL_CODE_LENGTH:6,EMAIL_CODE_RESEND_DELAY_MS:60000,verifySignupEmailCode:async(email,code)=>{assert.equal(email,'guardian@example.test');assert.equal(code,'012345');auth.user={id:'guardian-a',email};return {userId:'guardian-a',email};}},
  },{React:runtime.react,localStorage:storage});
  let tree;const render=()=>{tree=runtime.render(GuardianPage);};const settle=async()=>{for(let i=0;i<5;i++){render();runtime.flush();await tick();}render();};
  await settle();
  assert.ok(nodes(tree).find(node=>node.type==='button'&&text(node)==='Create Guardian account'),'Invitations open with account creation selected');
  assert.ok(nodes(tree).find(node=>node.type==='button'&&text(node)==='Sign in'),'Existing Guardians can still choose sign-in');
  nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();assert.equal(signups,1);
  const codeEntry=nodes(tree).find(node=>node.type==='EmailCodeEntry');assert.ok(codeEntry);codeEntry.props.onChange('012345');await settle();
  nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();
  assert.equal(signins,0);assert.equal(signups,1);assert.equal(accepts,0);
  assert.equal(store.has('lodario:auth-email-verification'),false);assert.match(text(tree),/Your name/);
});

test('Continue setup stays hidden until verified, and disappears if rechecking or restoring fails',async()=>{
  for(const failure of ['expired-before-click','restore-rejected']){
    const runtime=hookRuntime();const auth={user:{id:'player-a'},userRole:'player',isLoading:false,signUp:async()=>({error:null})};
    const checkpoint={version:1,userId:'player-a',step:'measurements',goals:[],teamCode:''};
    const storage={getItem:()=>JSON.stringify(checkpoint),setItem(){},removeItem(){}};
    let resolveCheck;let checks=0;let verificationCalls=0;
    const modules={react:runtime.react,'next/navigation':{useRouter:()=>({})},'lucide-react':new Proxy({},{get:(_,key)=>key}),
      '@/lib/AuthContext':{useAuth:()=>auth},'@/lib/supabase':{supabase:{auth:{getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:{id:'player-a',email:'previous@example.test'}},error:null})}}},'@/lib/storage':{StorageService:{}},
      '@/lib/guardian/onboarding':{},'@/lib/teamMembership':{},'@/lib/onboarding':{POSITION_OPTIONS:[]},'@/lib/player-names':{},'@/lib/player-context':{},
      '@/lib/calendar/occurrences':{},'@/lib/calendar/events':{},'@/lib/legal':{REQUIRED_CONSENT_DOCUMENTS:[]},'@/lib/player-signup':signupHelpers,
      '@/lib/player-signup-service':{
        getPlayerSignupResume:()=>{checks++;if(checks===1)return new Promise(resolve=>{resolveCheck=resolve;});return Promise.resolve(failure==='expired-before-click'?null:checkpoint);},
        initializePlayerSignupAccount:async()=>{verificationCalls++;throw new Error('insert or update on table "profiles" violates foreign key constraint "profiles_id_fkey"');},
      },
    };
    for(const [module,name] of [['AppLogo','AppLogo'],['AuthGate','AuthGate'],['SignupConsentNotice','SignupConsentNotice'],['guardian/PlayerAccessGate','PlayerAccessGate'],['guardian/CountryResidenceSelector','CountryResidenceSelector'],['RequiredConsentGate','RequiredConsentGate'],['logging/Rating','Rating'],['HomeReadiness','HomeReadiness'],['RecommendationCard','RecommendationCard']])modules[`@/components/${module}`]={[name]:name};
    const {PlayerSignup}=compile('components/onboarding/PlayerSignup.tsx',modules,{window:{scrollTo(){},location:{origin:'http://127.0.0.1:3005'}},localStorage:storage,sessionStorage:storage});
    let tree;const render=()=>{tree=runtime.render(PlayerSignup);};
    const settle=async()=>{for(let i=0;i<5;i++){render();runtime.flush();await tick();}render();};
    await openSignupAccount({settle,view:()=>tree});
    const continueButton=()=>nodes(tree).find(node=>node.type==='button'&&text(node)==='Continue setup');
    assert.equal(continueButton(),undefined,'Do not flash an unverified resume button');
    resolveCheck(checkpoint);await settle();assert.ok(continueButton());
    continueButton().props.onClick();await settle();
    assert.match(text(tree),failure==='restore-rejected'?/Your progress is saved/:/Please sign in or create an account to continue/);
    assert.doesNotMatch(text(tree),/profiles_id_fkey|foreign key|constraint/);
    assert.equal(verificationCalls,failure==='restore-rejected'?1:0);
    if(failure==='expired-before-click')assert.equal(continueButton(),undefined);
    else {nodes(tree).find(node=>node.type==='button'&&text(node)==='Use a different account').props.onClick();await settle();}
    assert.ok(nodes(tree).some(node=>node.type==='input'&&node.props.name==='email'));
    // A leftover session for a different email cannot skip new-account verification.

    nodes(tree).find(node=>node.type==='input'&&node.props.name==='email').props.onChange({target:{value:'new@example.test'}});
    nodes(tree).find(node=>node.type==='input'&&node.props.name==='password').props.onChange({target:{value:'sample-password'}});await settle();
    nodes(tree).find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();
    assert.match(text(tree),/Confirm youremail/);
    assert.equal(verificationCalls,failure==='restore-rejected'?1:0,'Do not resume the previous account after a new signup');
  }
});

for (const connectToTeam of [true, false]) test(`onboarding saves wellness and ${connectToTeam ? 'skips the schedule for a connected player' : 'saves the weekly schedule for a solo player'}`, async()=>{
  const runtime=hookRuntime();const routes=[];const savedLogs=[];const profilePatches=[];const joins=[];const signupChoices=[];const timers=[];const calendarRows=[];
  const store=new Map();const browserStorage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
  let rejectSave=false;
  const auth={user:null,userRole:null,isLoading:false,signOut:async()=>{},signIn:async()=>({error:null}),signUp:async(email,password,role,choices)=>{signupChoices.push({email,password,role,choices});auth.user={id:'fictional-player'};auth.userRole='player';return {error:null};}};
  const profile={age:26,displayName:'',positions:[],priorities:[],onboardingCompleted:false};
  const fixture={userId:'fictional-player',profile,wellnessLogs:{},trainingLogs:[],calendarEvents:[],injuries:[],activeTeamId:null};
  const service={getPlayerSignupResume:async()=>null,initializePlayerSignupAccount:async()=>({needsAge:false,profile,age:{hasAgeIdentity:true}}),requirePlayerSignupAccess:async()=>auth.user,loadPlayerSignupData:async()=>fixture,savePlayerSignupProfile:async patch=>{profilePatches.push(patch);}};
  class SignupDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-11-20T12:00:00'])); }
  }
  const injury=compile('lib/injury-status.ts',{});
  const helpers=compile('lib/player-signup.ts',{'./injury-status':injury},{Date:SignupDate});
  const placeholders=new Proxy({},{get:(_,name)=>name});
  const router={replace:path=>routes.push(path)};
  const modules={react:runtime.react,'next/navigation':{useRouter:()=>router},'lucide-react':placeholders,
    '@/lib/AuthContext':{useAuth:()=>auth},'@/lib/supabase':{supabase:{auth:{getSession:async()=>({data:{session:{}}}),getUser:async()=>({data:{user:auth.user?{id:'fictional-player',email:'fictional@example.test',email_confirmed_at:'2026-10-28T12:00:00Z'}:null},error:null})},from:table=>({upsert:async row=>{assert.equal(table,'calendar_events');calendarRows.push(row);return {error:null};}})}},
    '@/lib/storage':{StorageService:{getProfile:async()=>profile,saveWellnessLog:async log=>{if(rejectSave)throw new Error('Backend rejected the save');savedLogs.push(log);}}},
    '@/lib/guardian/onboarding':{getPlayerAgeState:async()=>({data:{hasAgeIdentity:true,dateOfBirth:'2000-05-14',countryCode:'PT'}})},
    '@/lib/teamMembership':{joinTeamByCode:async code=>{joins.push(code);fixture.activeTeamId='test-team';return {status:'joined',teamName:'Fictional team',teamId:'test-team'};}},
    '@/lib/onboarding':{POSITION_OPTIONS:[{id:'GK',label:'Goalkeeper'},{id:'CM',label:'Center Mid'}]},
    '@/lib/player-names':{getPlayerDisplayNameValidationError:(name)=>name?'':'Display name is required.'},
    '@/lib/player-context':{buildPlayerDailyContext:()=>({readinessLoad:{readiness:{score:62,zoneLabel:'Okay',breakdown:{}},load:{hasAcuteData:false}},recommendation:{}})},
    '@/lib/calendar/occurrences':{getCalendarOccurrencesInWindow:()=>[]},'@/lib/calendar/events':{parseCoachCalendarMeta:()=>null},'@/lib/legal':{REQUIRED_CONSENT_DOCUMENTS:[]},
    '@/lib/player-signup':helpers,'@/lib/player-signup-service':service,
  };
  for(const [module,name] of [['AppLogo','AppLogo'],['AuthGate','AuthGate'],['SignupConsentNotice','SignupConsentNotice'],['guardian/PlayerAccessGate','PlayerAccessGate'],['guardian/CountryResidenceSelector','CountryResidenceSelector'],['RequiredConsentGate','RequiredConsentGate'],['logging/Rating','Rating'],['HomeReadiness','HomeReadiness'],['RecommendationCard','RecommendationCard']]) modules[`@/components/${module}`]={[name]:name};
  const {PlayerSignup}=compile('components/onboarding/PlayerSignup.tsx',modules,{Date:SignupDate,window:{scrollTo(){},location:{origin:'http://127.0.0.1:3005'}},localStorage:browserStorage,sessionStorage:browserStorage,crypto:{randomUUID:()=>`event-${calendarRows.length}`},performance:{now:()=>100},setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout(){}});
  let tree;
  const render=()=>{tree=runtime.render(PlayerSignup);return tree;};
  const settle=async()=>{for(let i=0;i<5;i++){render();runtime.flush();await tick();}render();};
  const find=predicate=>{const result=nodes(tree).find(predicate);assert.ok(result,'Expected element not found');return result;};
  const button=name=>find(node=>node.type==='button'&&text(node)===name);
  const submit=async()=>{find(node=>node.type==='form').props.onSubmit({preventDefault(){}});await settle();};
  await settle();await submit();
  assert.equal(button('CoachAccount setup is available on the Lodario website.').props.disabled,true);
  assert.equal(button('GuardianComing soon').props.disabled,true);
  await submit();button(connectToTeam?'I have an invite':'I’m using Lodario myselfYou can add your coach’s code later.').props.onClick();render();
  if(connectToTeam)find(node=>node.type==='input'&&node.props.name==='team-code').props.onChange({target:{value:'TEST-CODE'}});
  await settle();await submit();
  find(node=>node.type==='input'&&node.props.type==='date').props.onChange({target:{value:'2000-05-14'}});
  find(node=>node.type==='CountryResidenceSelector').props.onChange('PT');await settle();await submit();
  assert.equal(find(node=>node.type==='input'&&node.props.name==='email').props.value,'');
  assert.equal(find(node=>node.type==='input'&&node.props.name==='password').props.value,'');
  assert.equal(find(node=>node.type==='SignupConsentNotice').props.marketingEmails,false);
  find(node=>node.type==='input'&&node.props.name==='email').props.onChange({target:{value:'fictional@example.test'}});
  find(node=>node.type==='input'&&node.props.name==='password').props.onChange({target:{value:'fictional-password'}});await settle();await submit();
  assert.equal(signupChoices[0].choices.marketingEmails,false);
  assert.equal('emailRedirectTo' in signupChoices[0].choices,false);
  find(node=>node.type?.name==='AccessReady').props.onReady();await settle();
  if(connectToTeam){button('Connect team').props.onClick();await settle();}
  assert.deepEqual(joins,connectToTeam?['TEST-CODE']:[]);
  await submit();
  const nameInput=find(node=>node.type==='input'&&node.props.autoComplete==='nickname');nameInput.props.onChange({target:{value:'Test Player'}});
  const numberInputs=nodes(tree).filter(node=>node.type==='input'&&node.props.type==='number');
  numberInputs[0].props.onChange({target:{value:'180'}});numberInputs[1].props.onChange({target:{value:'72'}});await settle();await submit();
  button('CMCenter Mid').props.onClick();button('Speed').props.onClick();await settle();await submit();
  const times=nodes(tree).filter(node=>node.type==='input'&&node.props.type==='time');
  assert.equal(times.length,2);assert.equal(times[0].props.value,'');
  times[0].props.onChange({target:{value:'23:30'}});times[1].props.onChange({target:{value:'07:15'}});
  find(node=>node.type?.name==='WellnessRating').props.onChange(7);await settle();await submit();
  for(const value of [8,3,2]){find(node=>node.type?.name==='WellnessRating').props.onChange(value);await settle();await submit();}
  const painSwitch=find(node=>node.type==='button'&&node.props.role==='switch');assert.equal(painSwitch.props['aria-checked'],false);painSwitch.props.onClick();await settle();
  find(node=>node.type?.name==='WellnessRating').props.onChange(5);
  assert.equal(find(node=>node.type==='textarea').props.value,'');assert.match(find(node=>node.type==='textarea').props.placeholder,/calf tightness/);
  await settle();await submit();assert.match(text(tree),/Preparing your starting point/);
  await submit();assert.match(text(tree),/Preparing your starting point/);
  const timer=timers.find(timer=>timer.ms>=5000&&timer.ms<=10000);assert.ok(timer);timer.fn();await settle();
  rejectSave=true;await submit();assert.match(text(tree),/Backend rejected the save/);assert.equal(nodes(tree).some(node=>node.type==='dialog'&&node.props.className.includes('celebration')),false);
  rejectSave=false;await submit();assert.equal(savedLogs.length,1);assert.equal(savedLogs[0].isInjury,true);
  assert.equal(find(node=>node.type==='RecommendationCard').props.playerContext,undefined,'Use the same single-paragraph card configuration as home');
  assert.equal(nodes(tree).filter(node=>node.props?.role==='progressbar').length,1);
  assert.doesNotMatch(text(tree),/15 \/ 18/);
  assert.ok(nodes(tree).some(node=>node.type==='dialog'&&node.props.className.includes('celebration')));
  find(node=>node.type==='button'&&node.props['aria-label']==='Close congratulations and continue').props.onClick();await settle();
  if(connectToTeam){
    assert.match(text(tree),/Stayconsistent/);
    assert.equal(calendarRows.length,0);
    find(node=>node.type==='button'&&node.props['aria-label']==='Go back').props.onClick();await settle();
    assert.match(text(tree),/Yourstarting point/);
    await submit();
    assert.match(text(tree),/Stayconsistent/);
  } else {
  assert.match(text(tree),/Set upyour week/);assert.equal(savedLogs.length,1);
  for(const day of ['Tue','Thu','Fri']){button(day).props.onClick();await settle();}
  const timeInputs=()=>nodes(tree).filter(node=>node.type==='input'&&node.props.type==='time');
  const sameTimes=()=>find(node=>node.props?.role==='switch'&&node.props['aria-labelledby']==='ps-same-times-label');
  const setTime=async(label,value)=>{find(node=>node.type==='input'&&node.props['aria-label']===label).props.onChange({target:{value}});await settle();};
  assert.equal(sameTimes().props['aria-checked'],true);assert.equal(timeInputs().length,2);
  await setTime('Training days Tue start','20:15');await setTime('Training days Tue end','21:30');
  sameTimes().props.onClick();await settle();assert.equal(timeInputs().length,6);
  assert.equal(find(node=>node.props?.['aria-label']==='Training days Fri start').props.value,'20:15');
  await setTime('Training days Thu start','18:15');
  assert.equal(find(node=>node.props?.['aria-label']==='Training days Tue start').props.value,'20:15');
  sameTimes().props.onClick();await settle();assert.equal(timeInputs().length,2);
  sameTimes().props.onClick();await settle();
  assert.equal(find(node=>node.props?.['aria-label']==='Training days Thu start').props.value,'20:15');
  await setTime('Training days Thu start','18:15');await setTime('Training days Fri start','17:00');
  const matchSection=find(node=>node.type==='section'&&text(node).includes('Match days'));
  nodes(matchSection).find(node=>node.type==='button'&&text(node)==='Sun').props.onClick();await settle();
  assert.equal(find(node=>node.props?.['aria-label']==='Match days Sun start').props.value,'15:00');
  assert.match(text(tree),/Repeats weekly starting Fri, Nov 20 · Tue, Nov 24 · Thu, Nov 26/);
  assert.match(text(tree),/Repeats weekly starting Sun, Nov 22/);
  await submit();assert.equal(calendarRows.length,4);
  assert.deepEqual(calendarRows.map(row=>row.start_time.slice(0,10)),['2026-11-24','2026-11-26','2026-11-20','2026-11-22']);
  assert.deepEqual(calendarRows.filter(row=>row.event_type_id==='team-training').map(row=>row.start_time.slice(-5)),['20:15','18:15','17:00']);
  assert.equal(calendarRows.find(row=>row.event_type_id==='match').start_time.slice(-5),'15:00');
  find(node=>node.type==='button'&&node.props['aria-label']==='Go back').props.onClick();await settle();
  button('Skip for now').props.onClick();await settle();
  }
  await submit();
  assert.equal(profilePatches.at(-1).onboardingCompleted,true);assert.equal(routes.at(-1),'/app');
  assert.equal([...store.values()].some(value=>value.includes('fictional-password')||value.includes('painLevel')),false);
  auth.user=null;auth.userRole=null;await settle();
  assert.equal(tree.type,'AuthGate');
  assert.equal(nodes(tree).some(node=>node.type?.name==='WellnessRating'),false);
  // A saved result resumes at Result; an interrupted, unsaved check-in restarts at Sleep.
  store.set('lodario:player-signup:fictional-player',JSON.stringify({version:1,userId:'fictional-player',step:'result',goals:[],teamCode:''}));
  fixture.wellnessLogs={[savedLogs[0].date]:savedLogs[0]};
  auth.user={id:'fictional-player'};auth.userRole='player';await settle();
  find(node=>node.type?.name==='AccessReady').props.onReady();await settle();
  assert.match(text(tree),/Yourstarting point/);assert.equal(button('Continue').props.type,'submit');
  auth.user=null;await settle();fixture.wellnessLogs={};
  auth.user={id:'fictional-player'};await settle();
  find(node=>node.type?.name==='AccessReady').props.onReady();await settle();
  assert.equal(nodes(tree).filter(node=>node.type==='input'&&node.props.type==='time').length,2);
  assert.equal(find(node=>node.type?.name==='WellnessRating').props.value,null);
  // A late load from the previous account cannot populate a newly signed-in account.
  auth.user=null;await settle();auth.user={id:'fictional-player'};await settle();
  let resolveOldLoad;service.loadPlayerSignupData=()=>new Promise(resolve=>{resolveOldLoad=resolve;});
  find(node=>node.type?.name==='AccessReady').props.onReady();
  auth.user={id:'another-player'};await settle();resolveOldLoad(fixture);await settle();
  assert.equal(tree.type,'AuthGate');
});

test('the actual guardian gate blocks missing identity, pending, expired and declined approval, then resumes only from server eligibility',async()=>{
  const runtime=hookRuntime();
  let state={hasAgeIdentity:true,restricted:true,guardianApprovalRequired:true,countryCode:'FR',accountState:'guardian_pending'};
  let serverError=null;
  const {PlayerAccessGate}=compile('components/guardian/PlayerAccessGate.tsx',{
    react:runtime.react,'@/lib/AuthContext':{useAuth:()=>({user:{id:'young-player'}})},
    '@/lib/guardian/onboarding':{getPlayerAgeState:async()=>({data:state,error:serverError})},
    '@/lib/guardian/dob-review':{DOB_REVIEW_EVENT:'lodario:dob-review-updated'},'@/components/AppLoadingScreen':{AppLoadingScreen:'Loading'},'./PlayerAgeSetup':{PlayerAgeSetup:'AgeSetup'},
    './RestrictedPlayerPage':{RestrictedPlayerPage:'Restricted'},'@/components/AccountPrivacyActions':{AccountPrivacyActions:'AccountActions'},
    '@/components/legal/PublicLegalLinks':{PublicLegalLinks:'LegalLinks'},
  },{React:runtime.react});
  let tree;
  const children=React.createElement('div',null,'Goals and wellness');
  const render=()=>{tree=runtime.render(()=>PlayerAccessGate({children}));};
  const settle=async()=>{for(let i=0;i<4;i++){render();runtime.flush();await tick();}render();};
  await settle();assert.equal(tree.type,'Restricted');assert.doesNotMatch(text(tree),/Goals and wellness/);
  for(const accountState of ['guardian_expired','guardian_declined']){
    state={...state,accountState};await tree.props.onRefresh();await settle();assert.equal(tree.type,'Restricted');
  }
  state={...state,hasAgeIdentity:false};await tree.props.onRefresh();await settle();assert.equal(tree.type,'AgeSetup');
  state={...state,hasAgeIdentity:true,restricted:false,guardianConnectionRequired:true,hasGuardianConnection:false};
  tree.props.onComplete();await settle();assert.equal(tree.type,'Restricted');
  const refresh=tree.props.onRefresh;
  state={...state,hasGuardianConnection:true,accountState:'active'};await refresh();await settle();assert.match(text(tree),/Goals and wellness/);
  serverError='Policy check unavailable';await refresh();await settle();assert.match(text(tree),/Policy check unavailable/);assert.doesNotMatch(text(tree),/Goals and wellness/);
  serverError=null;state={...state,countryCode:'PT',guardianApprovalRequired:false,guardianConnectionRequired:false,hasGuardianConnection:false};
  await refresh();await settle();assert.match(text(tree),/Goals and wellness/);
});
