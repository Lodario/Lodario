import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const require=createRequire(import.meta.url);
function load(file,mocks={}) {
  const module={exports:{}};
  const code=ts.transpileModule(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>{
    if(name in mocks)return mocks[name];
    const relative=name.startsWith('@/')?name.slice(2):name.startsWith('.')?new URL(name,new URL(`../${file}`,import.meta.url)).pathname.replace(/^\/[A-Za-z]:/,match=>match.slice(1)):null;
    if(relative){
      const base=name.startsWith('@/')?relative:decodeURIComponent(relative).replace(decodeURIComponent(new URL('../',import.meta.url).pathname).replace(/^\/[A-Za-z]:/,match=>match.slice(1)),'');
      for(const extension of ['.ts','.tsx']){try{return load(base+extension,mocks);}catch(error){if(error.code!=='ENOENT')throw error;}}
    }
    return require(name);
  },console,Date});
  return module.exports;
}
const injury=load('lib/injury-status.ts');
const helpers=load('lib/player-signup.ts',{'./injury-status':injury});
const drafts=load('lib/player-signup-draft.ts',{'./player-signup':helpers});
const draft={sleepTime:'23:30',wakeTime:'07:15',sleepQuality:7,energy:7,fatigue:4,stress:2,painActive:false,painLevel:null,painNotes:'discard when switched off'};

test('first check-in handles midnight and rejects unanswered metrics, invalid times and out-of-range values',()=>{
  assert.equal(helpers.sleepDuration('23:30','07:15'),7.8);
  assert.equal(helpers.sleepDuration('07:15','07:15'),null);
  assert.equal(helpers.sleepDuration('28:00','07:15'),null);
  assert.throws(()=>helpers.buildFirstWellness({...draft,energy:null}),/choose each wellness rating/);
  assert.throws(()=>helpers.buildFirstWellness({...draft,stress:11}),/choose each wellness rating/);
  assert.throws(()=>helpers.buildFirstWellness({...draft,painActive:true,painLevel:null}),/choose each wellness rating/);
  const log=helpers.buildFirstWellness({...draft,energy:0},new Date(2026,9,16,12));
  assert.equal(log.energy,0);assert.equal(log.painLevel,0);assert.equal(log.painNotes,undefined);assert.equal(log.isInjury,false);
});
test('pain uses the existing injury threshold and switching it off clears saved pain details',()=>{
  assert.equal(helpers.buildFirstWellness({...draft,painActive:true,painLevel:4}).isInjury,false);
  assert.equal(helpers.buildFirstWellness({...draft,painActive:true,painLevel:5}).isInjury,true);
  const switchedOff=helpers.buildFirstWellness({...draft,painActive:false,painLevel:9});
  assert.equal(switchedOff.isInjury,false);assert.equal(switchedOff.painLevel,0);assert.equal(switchedOff.painNotes,undefined);
});
test('imperial measurements convert without weakening input boundaries',()=>{
  assert.equal(helpers.toHeightCm('','5','10','imperial'),177.8);
  assert.equal(helpers.toHeightCm('180','','','cm'),180);
  assert.equal(helpers.toWeightKg('154.3','lbs'),70);
  assert.throws(()=>helpers.toHeightCm('','5','12','imperial'),/valid height/);
  assert.throws(()=>helpers.toWeightKg('0','kg'),/valid weight/);
});
test('calendar recognises shifted overlapping sessions and processing stays within the requested interval',()=>{
  assert.equal(helpers.eventTimesOverlap('18:00','19:30','18:15','19:30'),true);
  assert.equal(helpers.eventTimesOverlap('18:00','19:30','19:30','21:00'),false);
  assert.ok(helpers.PROCESSING_DURATION_MS>=5000&&helpers.PROCESSING_DURATION_MS<=10000);
});

const checkpoint={version:1,userId:'player-a',step:'goals',goals:[],teamCode:''};
test('resume checkpoints require an explicit version, matching account and supported saved fields',()=>{
  assert.equal(helpers.parsePlayerSignupCheckpoint(checkpoint,'player-a').step,'goals');
  for(const value of [null,[],{step:'goals'},{...checkpoint,version:0},{...checkpoint,userId:'player-b'},{...checkpoint,step:'made-up'},{...checkpoint,goals:['unrecognised']},{...checkpoint,teamCode:42}])assert.equal(helpers.parsePlayerSignupCheckpoint(value,'player-a'),null);
});

test('database and stale-token details are replaced with a user-facing message',()=>{
  for(const detail of ['insert or update on table "profiles" violates foreign key constraint "profiles_id_fkey"','permission denied for table profiles','JWT expired','Invalid Refresh Token: not found','Lock "lock:sb-test-project-auth-token" was released because another request stole it','Acquiring an exclusive Navigator LockManager lock failed','Supabase auth-js internal failure']) {
    const message=helpers.playerSignupErrorMessage(new Error(detail));
    assert.equal(message,'Something went wrong. Please try again.');
    assert.doesNotMatch(message,/profiles|constraint|JWT|token/);
  }
  assert.equal(helpers.playerSignupErrorMessage(new Error('Choose a rating to continue.')),'Choose a rating to continue.');
  assert.equal(helpers.playerSignupErrorMessage({message:'Internal session failure',isAcquireTimeout:true},'Please try again.'),'Please try again.');
});

function serviceHarness({user={id:'player-a'},role='player',age={hasAgeIdentity:true,restricted:false,dateOfBirth:'2000-05-14',countryCode:'PT'},ageError=null,consent={complete:true},consentError=null,writeError=null,authError=null,profileError=null,profile={id:'player-a',role,onboarding_completed:false,display_name:'Test Player',height_cm:180,weight_kg:72,positions:['CM']},wellness={date:'today'}}={}) {
  const writes=[];const events=[];let currentAge=age;let currentProfile=profile;
  const sdk={
    auth:{getUser:async()=>({data:{user},error:authError})},
    rpc:async()=>({data:consent,error:consentError}),
    from:table=>{
      events.push(table);
      const query={select:()=>query,eq:()=>query,single:async()=>({data:currentProfile,error:query.writing?writeError:profileError}),maybeSingle:async()=>({data:wellness,error:null}),update:values=>{writes.push({table,values});query.writing=true;return query;}};
      return query;
    },
  };
  const service=load('lib/player-signup-service.ts',{'./supabase':{supabase:sdk},'./guardian/onboarding':{getPlayerAgeState:async()=>({data:currentAge,error:ageError}),setInitialPlayerAge:async(dob,country)=>{events.push('age-initialized');writes.push({table:'age',dob,country});currentAge={hasAgeIdentity:true,dateOfBirth:dob,countryCode:country,restricted:true};currentProfile??={id:'player-a',role:'player',onboarding_completed:false};return {data:currentAge,error:null};}},'./storage':{StorageService:{getProfile:async()=>currentProfile?{positions:[],priorities:[]}:null}},'./player-signup':helpers,'./player-signup-draft':drafts});
  return {service,writes,events};
}

test('a verified new account initializes its age/profile before requiring a profile, and never retries account creation',async()=>{
  const harness=serviceHarness({age:{hasAgeIdentity:false},profile:null});
  const result=await harness.service.initializePlayerSignupAccount('player-a','2015-05-14','FR');
  assert.equal(result.needsAge,false);assert.equal(result.age.restricted,true,'Guardian restrictions survive account initialization');
  assert.ok(harness.events.indexOf('age-initialized')<harness.events.indexOf('profiles'));
  assert.equal(harness.writes.length,1);
  const incomplete=serviceHarness({age:{hasAgeIdentity:false},profile:null});
  assert.equal((await incomplete.service.initializePlayerSignupAccount('player-a','','')).needsAge,true);
  assert.equal(incomplete.writes.length,0);
  const invalid=serviceHarness({user:null,age:{hasAgeIdentity:false},profile:null});
  await assert.rejects(invalid.service.initializePlayerSignupAccount('player-a','2015-05-14','FR'));
  assert.equal(invalid.writes.length,0);
});

const fullDraft={version:1,userId:'player-a',date:new Date().toISOString().slice(0,10),step:'energy',goals:[],teamCode:'TEAM',displayName:'Alex',heightUnit:'imperial',weightUnit:'lbs',height:'180',feet:'5',inches:'11',weight:'160',positions:['CM'],priorities:['Passing'],wellness:{...draft,energy:6},training:{2:{start:'18:15',end:'19:30'}},matches:{7:{start:'15:00',end:'16:45'}},sameTrainingTimes:false,scheduleDone:false};
test('approved drafts round-trip partial answers, units and schedule without credentials or cross-account recovery',()=>{
  const value=drafts.parseSignupDraft({...fullDraft,password:'do-not-store',wellness:{...fullDraft.wellness,password:'do-not-store'},training:{2:{...fullDraft.training[2],password:'do-not-store'}}},'player-a');
  assert.equal(value.wellness.energy,6);assert.equal(value.feet,'5');assert.equal(value.training[2].start,'18:15');
  assert.doesNotMatch(JSON.stringify(value),/password|do-not-store/);
  assert.equal(drafts.parseSignupDraft(fullDraft,'player-b'),null);
  assert.equal(drafts.parseSignupDraft({...fullDraft,wellness:{...fullDraft.wellness,stress:99}},'player-a'),null);
  const entry=drafts.parseSignupEntry({version:1,teamChoice:'invite',teamCode:'TEAM',dob:'2015-05-14',country:'FR',email:'sample@example.test',marketing:true,confirmation:true,password:'do-not-store'});
  assert.equal(entry.confirmation,true);assert.equal(entry.teamCode,'TEAM');assert.doesNotMatch(JSON.stringify(entry),/password|do-not-store/);
});

test('partial wellness resume requires an owned current draft and fresh access checks before reading it',async()=>{
  const candidate={...checkpoint,step:'energy'};
  assert.equal((await serviceHarness().service.getPlayerSignupResume('player-a',candidate,()=>fullDraft)).step,'energy');
  let reads=0;
  assert.equal(await serviceHarness({age:{hasAgeIdentity:true,dateOfBirth:'2015-05-14',countryCode:'FR',restricted:true}}).service.getPlayerSignupResume('player-a',candidate,()=>{reads++;return fullDraft;}),null);
  assert.equal(reads,0);
  assert.equal(await serviceHarness().service.getPlayerSignupResume('player-a',candidate,()=>({...fullDraft,userId:'player-b'})),null);
});

test('resume is withheld for invalid accounts, untrusted age, missing progress, unsaved health answers and missing saved results',async()=>{
  const valid=serviceHarness();
  assert.equal((await valid.service.getPlayerSignupResume('player-a',checkpoint)).step,'goals');
  for(const settings of [{user:null},{user:{id:'player-b'}},{authError:{message:'expired'}},{profile:null},{profileError:{message:'offline'}},{profile:{id:'player-a',role:'coach',onboarding_completed:false}},{profile:{id:'player-a',role:'player',onboarding_completed:true}},{age:{hasAgeIdentity:false}},{ageError:'unavailable'}]) {
    const harness=serviceHarness(settings);
    assert.equal(await harness.service.getPlayerSignupResume('player-a',checkpoint),null);
    assert.equal(harness.writes.length,0);
  }
  assert.equal(await valid.service.getPlayerSignupResume('player-a',null),null);
  assert.equal(await valid.service.getPlayerSignupResume('player-a',{...checkpoint,userId:'another-player'}),null);
  for(const step of ['positions','sleep','result','schedule','notifications'])assert.equal(await serviceHarness({profile:{id:'player-a',role:'player',onboarding_completed:false}}).service.getPlayerSignupResume('player-a',{...checkpoint,step}),null);
  for(const step of ['energy','fatigue','stress','pain','processing'])assert.equal(await valid.service.getPlayerSignupResume('player-a',{...checkpoint,step}),null);
  assert.equal(await serviceHarness({wellness:null}).service.getPlayerSignupResume('player-a',{...checkpoint,step:'result'}),null);
  assert.equal(await serviceHarness({consent:{complete:false}}).service.getPlayerSignupResume('player-a',{...checkpoint,step:'schedule'}),null);
  assert.equal((await valid.service.getPlayerSignupResume('player-a',{...checkpoint,step:'schedule'})).step,'schedule');
});
test('unauthenticated, non-player, pending, unknown-age and unconsented callers cannot write onboarding profile data',async()=>{
  for(const settings of [{user:null},{role:'coach'},{age:{hasAgeIdentity:false}},{age:{hasAgeIdentity:true,restricted:true}},{age:{hasAgeIdentity:true,restricted:false,guardianConnectionRequired:true,hasGuardianConnection:false}},{ageError:'unavailable'},{consent:{complete:false}},{consentError:{message:'offline'}}]){
    const harness=serviceHarness(settings);
    await assert.rejects(harness.service.savePlayerSignupProfile({onboardingCompleted:true}));
    assert.equal(harness.writes.length,0);
  }
});
test('completion updates only the current profile and reports a backend rejection',async()=>{
  const harness=serviceHarness();
  await harness.service.savePlayerSignupProfile({displayName:' Alex ',onboardingCompleted:true,age:18,teamCode:'not-a-membership'});
  assert.equal(harness.writes[0].values.display_name,'Alex');
  assert.equal(harness.writes[0].values.onboarding_completed,true);
  assert.equal('age' in harness.writes[0].values,false);assert.equal('team_code' in harness.writes[0].values,false);
  const rejected=serviceHarness({writeError:{message:'RLS rejected'}});
  await assert.rejects(rejected.service.savePlayerSignupProfile({onboardingCompleted:true}),/could not be saved/);
});

test('an account switch cannot save the previous player’s wellness into the new account',async()=>{
  const service=serviceHarness({user:{id:'player-b'}}).service;
  await assert.rejects(service.requirePlayerSignupAccess('player-a'),/account changed/);
  let writes=0;
  const {StorageService}=load('lib/storage.ts',{
    './supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:'player-b'}}})},from:()=>{writes++;throw new Error('Unexpected write');}}},
    './player-names':{normalizePlayerDisplayName:value=>value},'./injury-status':injury,
  });
  await assert.rejects(StorageService.saveWellnessLog(helpers.buildFirstWellness(draft),'player-a'),/account changed/);
  assert.equal(writes,0);
});
