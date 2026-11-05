import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';
const require=createRequire(import.meta.url);
function load(file,mocks,globals={}){
  const module={exports:{}};const code=ts.transpileModule(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>mocks[name]??require(name),React,setTimeout,clearTimeout,Error,console,...globals});return module.exports;
}
const record={id:'request-a',status:'approved',original_date_of_birth:'2017-09-09',requested_date_of_birth:'2007-09-09',reviewed_at:'2026-10-29T12:00:00Z',created_at:'2026-10-28T12:00:00Z'};
const adult={hasAgeIdentity:true,dateOfBirth:'2007-09-09',countryCode:'PT',guardianApprovalRequired:false,guardianConnectionRequired:false,restricted:false};
function service({rows=[record],age=adult,old={guardianApprovalRequired:true,guardianConnectionRequired:true},userId='player-a',completed=false,error=null}={}){
  const calls=[];
  const sdk={auth:{getUser:async()=>({data:{user:{id:userId}},error:null})},from:table=>{
    const q={select:()=>q,eq:(key,value)=>{calls.push({table,key,value});return q;},order:()=>q,limit:async()=>({data:rows,error}),single:async()=>({data:{onboarding_completed:completed},error})};return q;
  },rpc:async(name,args)=>{calls.push({name,args});return {data:old,error:null};}};
  return {...load('lib/guardian/dob-review.ts',{'@/lib/supabase':{supabase:sdk},'./onboarding':{getPlayerAgeState:async()=>({data:age,error})}}),calls};
}
test('approved and declined decisions use saved requests and trusted country policy, with current guardian status',async()=>{
  const api=service();const result=await api.loadDobReview('player-a',new Set());
  assert.equal(result.decision.approved,true);assert.equal(api.guardianRequirementLabel(result.decision.current),'No guardian required');assert.equal(api.reviewRequirementsChanged(result.decision),true);
  assert.equal(api.calls[0].value,'player-a');assert.equal(api.calls.find(call=>call.name==='evaluate_player_age_policy').args.p_date_of_birth,record.original_date_of_birth);
  const denied=service({rows:[{...record,status:'rejected'}],age:{...adult,dateOfBirth:'2017-09-09',guardianApprovalRequired:true,guardianConnectionRequired:true,restricted:true}});
  const rejection=(await denied.loadDobReview('player-a',new Set())).decision;
  assert.equal(rejection.approved,false);assert.equal(denied.reviewRequirementsChanged(rejection),false);assert.equal(denied.guardianRequirementLabel(rejection.current),'Guardian approval required');
  const newlyRestricted=service({age:{...adult,guardianApprovalRequired:true,guardianConnectionRequired:true,restricted:true},old:{guardianApprovalRequired:false,guardianConnectionRequired:false}});
  assert.equal(newlyRestricted.reviewRequirementsChanged((await newlyRestricted.loadDobReview('player-a',new Set())).decision),true);
});
test('pending requests continue monitoring, seen decisions stay dismissed, and missing eligibility never unlocks accounts',async()=>{
  const pending=await service({rows:[{...record,status:'under_review',reviewed_at:null}]}).loadDobReview('player-a',new Set());assert.equal(pending.pending,true);assert.equal(pending.decision,null);
  assert.equal((await service().loadDobReview('player-a',new Set([`${record.id}:${record.reviewed_at}`]))).decision,null);
  await assert.rejects(service({userId:'someone-else'}).loadDobReview('player-a',new Set()),/account changed/);
  await assert.rejects(service({age:{hasAgeIdentity:false}}).loadDobReview('player-a',new Set()),/requirements/);
  assert.equal((await service().dobDecisionDestination('player-a')).path,'/player-signup?resume=1');
  assert.equal((await service({completed:true}).dobDecisionDestination('player-a')).path,'/');
});
function nodes(tree){if(!tree||typeof tree!=='object')return [];if(Array.isArray(tree))return tree.flatMap(nodes);return [tree,...nodes(tree.props?.children)];}
function text(tree){if(tree==null||typeof tree==='boolean')return '';if(typeof tree!=='object')return String(tree);return Array.isArray(tree)?tree.map(text).join(''):text(tree.props?.children);}
function monitor({store=new Map(),pending=false,approved=true}={}){
  let cursor=0;const slots=[];const effects=[];const listeners=new Map();const timers=[];const paths=[];const events=[];
  const auth={user:{id:'player-a'},userRole:'player'};
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
  const react={...React,useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},useRef(value){const i=cursor++;return slots[i]??=( {current:value});},useEffect(callback,deps){const i=cursor++;if(!slots[i]||!same(slots[i].deps,deps)){const old=slots[i];slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=callback();});}}};
  let reviewed=!pending;let failDismiss=false;
  const decision={userId:'player-a',key:'request-a:reviewed',approved,dateOfBirth:'2007-09-09',age:adult,current:{approval:false,connection:false},previous:{approval:true,connection:true}};
  const api={...service(),loadDobReview:async(id,seen)=>({pending:!reviewed,decision:reviewed&&!seen.has(decision.key)?{...decision,userId:id}:null}),dobDecisionDestination:async()=>{if(failDismiss)throw new Error('network');return {path:'/player-signup?resume=1',age:adult};}};
  const fakeWindow={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name),dispatchEvent:event=>{events.push(event);listeners.get(event.type)?.();}};
  class BrowserEvent{constructor(type,init={}){this.type=type;this.detail=init.detail;}}
  const {DobReviewMonitor}=load('components/guardian/DobReviewMonitor.tsx',{
    react,'next/navigation':{useRouter:()=>({replace:path=>paths.push(path)})},'lucide-react':{CheckCircle2:'Check',ShieldCheck:'Shield',X:'X'},'@/lib/AuthContext':{useAuth:()=>auth},'@/lib/guardian/dob-review':api,
  },{window:fakeWindow,document:{visibilityState:'visible',addEventListener(){},removeEventListener(){}},Event:BrowserEvent,CustomEvent:BrowserEvent,localStorage:{getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value)},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){}});
  let tree;const settle=async()=>{for(let i=0;i<5;i++){cursor=0;tree=DobReviewMonitor();effects.splice(0).forEach(fn=>fn());await new Promise(resolve=>setImmediate(resolve));}cursor=0;tree=DobReviewMonitor();};
  return {settle,tree:()=>tree,store,paths,events,auth,review:()=>{reviewed=true;timers.shift()?.();},fail:value=>{failDismiss=value;},dismiss:()=>nodes(tree).find(node=>node.props?.['aria-label']==='Close date of birth decision').props.onClick()};
}
test('active pending requests produce a decision popup automatically; dismissal persists and routes to the next setup step',async()=>{
  const page=monitor({pending:true});await page.settle();assert.equal(page.tree(),null);
  page.review();await page.settle();assert.match(text(page.tree()),/request approved/);assert.match(text(page.tree()),/No guardian required/);assert.match(text(page.tree()),/requirements have changed/);
  page.fail(true);await page.dismiss();await page.settle();assert.match(text(page.tree()),/couldn’t refresh/);assert.equal(page.paths.length,0);assert.equal(page.store.size,0);
  page.fail(false);await page.dismiss();await page.settle();assert.equal(page.tree(),null);assert.deepEqual(page.paths,['/player-signup?resume=1']);
  const returned=monitor({store:page.store});await returned.settle();assert.equal(returned.tree(),null,'Closing the popup stays remembered after leaving and returning');
});
test('decisions made while logged out appear on return and cannot leak to a different account',async()=>{
  const page=monitor({approved:false});await page.settle();assert.match(text(page.tree()),/request declined/);
  const newUser=page.auth;newUser.user=null;await page.settle();assert.equal(page.tree(),null);
  newUser.user={id:'player-b'};await page.settle();assert.equal(page.store.has('lodario:dob-review-seen:player-a'),false);
});
