import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const require=createRequire(import.meta.url);
function load(file,mocks={}) {
  const module={exports:{}};
  const compiled=ts.transpileModule(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(compiled,{module,exports:module.exports,require:name=>{
    if(name in mocks)return mocks[name];
    const relative=name.startsWith('@/')?name.slice(2):name.startsWith('.')?new URL(name,new URL(`../${file}`,import.meta.url)).pathname.replace(/^\/[A-Za-z]:/,match=>match.slice(1)):null;
    if(relative){
      const base=name.startsWith('@/')?relative:decodeURIComponent(relative).replace(decodeURIComponent(new URL('../',import.meta.url).pathname).replace(/^\/[A-Za-z]:/,match=>match.slice(1)),'');
      for(const extension of ['.ts','.tsx']){try{return load(base+extension,mocks);}catch(error){if(error.code!=='ENOENT')throw error;}}
    }
    return require(name);
  },URL,Date,console:{error(){}}});
  return module.exports;
}
const origin=load('lib/server/request-origin.ts');
function request({originValue='http://127.0.0.1:3005',host='127.0.0.1:3005',url='http://localhost:3005/api/account/delete',authorization='Bearer test-session',body={}}={}) {
  return {url,headers:new Headers({host,...originValue!==null?{origin:originValue}:{},...authorization?{authorization}:{}}),json:async()=>body};
}

test('origin checking accepts matching localhost and deployed browser origins without trusting forwarded headers',()=>{
  for(const input of [
    {},{originValue:'http://localhost:3005',host:'localhost:3005',url:'http://127.0.0.1:3005/api/account/delete'},
    {originValue:'https://lodario.app',host:'lodario.app',url:'https://lodario.app/api/account/delete'},
    {originValue:'https://lodario.vercel.app',host:'lodario.vercel.app',url:'https://internal-host/api/account/delete'},
    {originValue:'https://preview-lodario.vercel.app',host:'preview-lodario.vercel.app',url:'https://internal-host/api/account/delete'},
    {originValue:null},
  ])assert.equal(origin.isSameOrigin(request(input)),true);
  for(const input of [
    {originValue:'https://unrelated.test'},{originValue:'https://127.0.0.1:3005'},
    {originValue:'http://127.0.0.1:3006'},{originValue:'null'},{originValue:''},{originValue:'not a URL'},
    {originValue:'http://person@127.0.0.1:3005'},{originValue:'http://127.0.0.1:3005/path'},
    {originValue:'http://127.0.0.1:3005#fragment'},{originValue:'https://lodario.app.unrelated.test'},
  ])assert.equal(origin.isSameOrigin(request(input)),false,JSON.stringify(input));
  const forged=request({originValue:'https://unrelated.test'});forged.headers.set('x-forwarded-host','unrelated.test');forged.headers.set('x-forwarded-proto','https');
  assert.equal(origin.isSameOrigin(forged),false);
});

const deletionBody={confirmation:'DELETE MY LODARIO ACCOUNT',email:'owner@example.test',subject:'Delete test account',message:''};
function endpoint(file,{validSession=true,eligible=true,deletionError=null,mailFails=false}={}) {
  const calls={clients:0,rpc:[],emails:[],auth:0};
  class ResponseMock {
    constructor(body,options={}){this.body=body;this.status=options.status??200;this.headers=options.headers;}
    static json(body,options={}){return new ResponseMock(body,options);}
  }
  const sdk={auth:{getUser:async()=>{calls.auth++;return {data:{user:validSession?{id:'owner',email:'owner@example.test',user_metadata:{role:'player'}}:null},error:null};}},
    from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{role:'player'},error:null})};return q;},
    rpc:async(name,args)=>{
      calls.rpc.push({name,args});
      if(name==='public_beta_delete_my_account')return {data:deletionError?null:{deleted:true},error:deletionError};
      if(name==='public_beta_get_my_access_status')return {data:{eligible,role:'player'},error:null};
      if(name==='public_beta_export_my_data')return {data:{role:'guardian',profile:null},error:null};
      return {data:null,error:null};
    },
  };
  const config=()=>({user:'smtp@example.test',appPassword:'test-secret',from:'Lodario <support@lodario.app>',to:'support@lodario.app'});
  const mocks={
    'next/server':{NextResponse:ResponseMock},
    '@supabase/supabase-js':{createClient:(_url,_key,options)=>{calls.clients++;assert.equal(options.global.headers.Authorization,'Bearer test-session');return sdk;}},
    nodemailer:{createTransport(){}},
    '@/lib/server/request-origin':origin,
    '@/lib/server/request':{createRequestId:()=> 'test-request',safeServerError(){}},
    '@/lib/env/server':{getSupabaseServerConfig:()=>({url:'https://example.supabase.co',anonKey:'public-key'}),getFeedbackEmailServerConfig:config,getAccountDeletionEmailServerConfig:config,getSafeConfigurationMessage:()=> 'Service unavailable.'},
    '@/lib/email/feedback-delivery.mjs':{deliverFeedbackEmail:async payload=>{if(mailFails)throw new Error('SMTP failed');calls.emails.push(payload);}},
    '@/lib/readiness':{calculatePlayerReadinessForDate(){}},'@/lib/recommendations':{generateRecommendation(){}},
  };
  const route=load(file,mocks);
  return {calls,post:options=>route.POST(request(options))};
}
const routes=['app/api/account/delete/route.ts','app/api/account/export/route.ts','app/api/feedback/route.ts'];

test('all three real endpoints reject unrelated origins before any account, email or deletion operation',async()=>{
  for(const file of routes){
    const page=endpoint(file);const result=await page.post({originValue:'https://unrelated.test',body:deletionBody});
    assert.equal(result.status,403,file);assert.match(result.body.error,/Invalid request origin/);assert.equal(page.calls.clients,0);assert.equal(page.calls.rpc.length,0);assert.equal(page.calls.emails.length,0);
  }
});

test('localhost origin fix retains missing-token and invalid-session rejection on every endpoint',async()=>{
  for(const file of routes){
    const signedOut=endpoint(file);assert.equal((await signedOut.post({authorization:null,body:deletionBody})).status,401,file);assert.equal(signedOut.calls.rpc.length,0);
    const expired=endpoint(file,{validSession:false});assert.equal((await expired.post({body:deletionBody})).status,401,file);assert.equal(expired.calls.rpc.length,0);assert.equal(expired.calls.emails.length,0);
  }
});

test('mocked account deletion passes the local origin check while retaining confirmation, owner email, recent-auth and ownership enforcement',async()=>{
  const file=routes[0];const page=endpoint(file);const result=await page.post({body:deletionBody});
  assert.equal(result.status,200);assert.equal(result.body.deleted,true);assert.equal(page.calls.emails.length,1);
  const deletion=page.calls.rpc.find(call=>call.name==='public_beta_delete_my_account');assert.equal(deletion.args.p_confirmation,deletionBody.confirmation);assert.equal(Object.keys(deletion.args).length,2);
  for(const message of ['Recent authentication required','Transfer or close teams containing other members']){
    const denied=endpoint(file,{deletionError:{message}});const rejected=await denied.post({body:deletionBody});assert.equal(rejected.status,409);assert.notEqual(rejected.body.deleted,true);
  }
  for(const body of [{...deletionBody,confirmation:'DELETE'},{...deletionBody,email:'someone-else@example.test'}]){
    const invalid=endpoint(file);assert.equal((await invalid.post({body})).status,400);assert.equal(invalid.calls.emails.length,0);assert.equal(invalid.calls.rpc.length,0);
  }
  const failedMail=endpoint(file,{mailFails:true});assert.equal((await failedMail.post({body:deletionBody})).status,502);assert.equal(failedMail.calls.rpc.some(call=>call.name==='public_beta_delete_my_account'),false);
});

test('export remains owner-scoped and in-app feedback still enforces account and Guardian eligibility',async()=>{
  const exported=endpoint(routes[1]);assert.equal((await exported.post({})).status,200);
  const rpc=exported.calls.rpc.find(call=>call.name==='public_beta_export_my_data');assert.deepEqual(Object.keys(rpc.args),['p_request_id']);
  const blocked=endpoint(routes[2],{eligible:false});assert.equal((await blocked.post({})).status,403);assert.equal(blocked.calls.emails.length,0);
  const feedback=endpoint(routes[2]);const result=await feedback.post({body:{category:'general',title:'Test feedback',description:'Synthetic feedback from the test harness.'}});
  assert.equal(result.status,200);assert.equal(result.body.ok,true);assert.equal(feedback.calls.emails.length,1);
});
