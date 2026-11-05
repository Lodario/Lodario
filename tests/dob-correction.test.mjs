import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';

const require=createRequire(import.meta.url);
function load(file,mocks,globals={}){
  const module={exports:{}};
  const code=ts.transpileModule(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>mocks[name]??require(name),URL,Date,React,console:{error(){}},...globals});
  return module.exports;
}
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const row={id,status:'under_review',original_date_of_birth:'2000-01-01',requested_date_of_birth:'2000-01-02',reason:'I entered the wrong day.'};
const emailBuilder=load('lib/email/dob-correction.ts',{});
const requestOrigin=load('lib/server/request-origin.ts',{});
const input={dateOfBirth:row.requested_date_of_birth,reason:row.reason};
function harness({existing=null,user={id:'owner'},authError=null,readError=null,rpcError=null}={}){
  const calls={rpc:[],emails:[],filters:[],auth:0};let current=existing;let mailFails=false;
  const client={auth:{getUser:async()=>{calls.auth++;return {data:{user},error:authError};}},from:table=>{
    assert.equal(table,'player_date_of_birth_corrections');
    const query={select(){return query;},eq(key,value){calls.filters.push([key,value]);return query;},in(key,value){assert.equal(key,'status');assert.ok(value.includes('under_review'));return query;},maybeSingle:async()=>({data:current,error:readError})};return query;
  },rpc:async(name,args)=>{calls.rpc.push({name,args});if(!rpcError)current={...row};return {data:rpcError?null:id,error:rpcError};}};
  const {POST}=load('app/api/account/dob-correction/route.ts',{
    'next/server':{NextResponse:{json:(body,{status=200}={})=>({status,body})}},
    '@supabase/supabase-js':{createClient:(_url,_key,options)=>{assert.equal(options.global.headers.Authorization,'Bearer test-token');return client;}},
    nodemailer:{createTransport(){}},
    '@/lib/env/server':{getSupabaseServerConfig:()=>({url:'https://example.test',anonKey:'public-key'}),getSmtpServerConfig:()=>({user:'smtp',appPassword:'secret',from:'Lodario <sender@example.test>'})},
    '@/lib/legal':{SUPPORT_EMAIL:'support@lodario.app'},
    '@/lib/email/dob-correction':emailBuilder,
    '@/lib/server/request-origin':requestOrigin,
    '@/lib/email/feedback-delivery.mjs':{deliverFeedbackEmail:async payload=>{if(mailFails)throw new Error('smtp secret failure');calls.emails.push(payload);}},
  });
  const post=(body=input,{token=true,origin='http://localhost:3005',host='localhost:3005'}={})=>POST({url:'http://localhost:3005/api/account/dob-correction',headers:new Headers({...token?{authorization:'Bearer test-token'}:{},origin,host}),json:async()=>body});
  return {post,calls,failMail:value=>{mailFails=value;}};
}

test('DOB correction saves through the existing owner RPC and emails the stored description, dates and review links to fixed support',async()=>{
  const page=harness();const result=await page.post();
  assert.equal(result.status,200);assert.equal(result.body.saved,true);assert.equal(result.body.emailSent,true);assert.equal(result.body.requestId,id);
  assert.equal(page.calls.rpc.length,1);assert.equal(page.calls.rpc[0].name,'player_request_dob_correction');
  assert.equal(page.calls.rpc[0].args.p_requested_date_of_birth,input.dateOfBirth);
  assert.deepEqual(page.calls.filters[0],['player_user_id','owner']);
  const email=page.calls.emails[0];assert.equal(email.config.to,'support@lodario.app');assert.match(email.message.text,new RegExp(id));
  assert.match(email.message.text,/2000-01-01/);assert.match(email.message.text,/2000-01-02/);assert.match(email.message.text,/I entered the wrong day/);
  assert.match(email.message.html,/Approve in Supabase/);assert.match(email.message.html,/Decline in Supabase/);
  assert.doesNotMatch(email.message.text,/Bearer|secret/);
  assert.equal(page.calls.rpc.some(call=>call.name==='review_player_dob_correction'),false);
});

test('failed notification preserves the request and notification-only retry does not insert twice',async()=>{
  const page=harness();page.failMail(true);const failed=await page.post();
  assert.equal(failed.body.saved,true);assert.equal(failed.body.emailSent,false);assert.equal(failed.body.requestId,id);
  page.failMail(false);const retried=await page.post({requestId:id});
  assert.equal(retried.body.emailSent,true);assert.equal(page.calls.rpc.length,1);
  const throttled=await page.post({requestId:id});assert.equal(throttled.status,429);assert.equal(throttled.body.saved,true);assert.equal(page.calls.emails.length,1);
});

test('DOB requests require authenticated ownership, same origin, valid inputs, and a real saved request',async()=>{
  const signedOut=harness();assert.equal((await signedOut.post(input,{token:false})).status,401);assert.equal(signedOut.calls.auth,0);
  const foreignOrigin=harness();assert.equal((await foreignOrigin.post(input,{origin:'https://other.test'})).status,403);
  assert.equal((await harness({user:null}).post()).status,401);
  assert.equal((await harness().post(input,{token:false,origin:'http://127.0.0.1:3005',host:'127.0.0.1:3005'})).status,401,'The real localhost Host header is accepted, without bypassing authentication');
  assert.equal((await harness().post(input,{origin:'not-a-url'})).status,403);
  for(const invalid of [{...input,dateOfBirth:''},{...input,reason:''},{...input,reason:'          '},{...input,dateOfBirth:'2000-02-31'},{...input,dateOfBirth:'2999-01-01'},{...input,reason:'short'},{...input,reason:'x'.repeat(1001)},{requestId:'bad-id'}]){
    const page=harness();assert.equal((await page.post(invalid)).status,400);assert.equal(page.calls.rpc.length,0);assert.equal(page.calls.emails.length,0);
  }
  const noRecord=harness();assert.equal((await noRecord.post({requestId:id})).status,404);assert.equal(noRecord.calls.emails.length,0);
  const denied=harness({rpcError:{code:'42501',message:'private database details'}});const result=await denied.post();assert.equal(result.status,400);assert.doesNotMatch(result.body.error,/private database/);assert.equal(denied.calls.emails.length,0);
});

test('an existing correction is reused for delivery, while a different open request is not overwritten',async()=>{
  const existing=harness({existing:row});assert.equal((await existing.post()).body.emailSent,true);assert.equal(existing.calls.rpc.length,0);
  const changed=harness({existing:row});const result=await changed.post({...input,dateOfBirth:'2000-01-03'});
  assert.equal(result.status,409);assert.equal(result.body.saved,true);assert.equal(result.body.requestId,id);assert.equal(changed.calls.rpc.length,0);assert.equal(changed.calls.emails.length,0);
});

test('support email escapes the explanation and prepares only single-request actions behind the Supabase dashboard',()=>{
  const explanation='Wrong day. <img src=x onerror="alert(1)">\nPlease correct it. DROP TABLE profiles;';
  const message=emailBuilder.buildDateOfBirthCorrectionEmail({...row,reason:explanation},'https://lodariotestproject.supabase.co','owner@example.test');
  assert.match(message.text,/owner@example.test/);assert.match(message.text,/Wrong day/);assert.match(message.html,/&lt;img/);assert.doesNotMatch(message.html,/<img/);
  const links=[...message.html.matchAll(/href="([^"]+)"/g)].map(match=>new URL(match[1]));
  assert.equal(links.length,3);
  for(const link of links){
    assert.equal(link.origin,'https://supabase.com');assert.equal(link.pathname,'/dashboard/project/lodariotestproject/sql/new');
    const sql=link.searchParams.get('content');assert.match(sql,new RegExp(id));assert.doesNotMatch(sql,/DROP TABLE|Wrong day|2000-01-0[12]|owner@example/);
    assert.equal(link.searchParams.has('run'),false);assert.equal(link.searchParams.has('token'),false);
  }
  assert.match(links[0].searchParams.get('content'),/WHERE c.id = '[a-f0-9-]+'::uuid;/);
  assert.match(links[1].searchParams.get('content'),/review_player_dob_correction\([\s\S]*TRUE/);
  assert.match(links[2].searchParams.get('content'),/review_player_dob_correction\([\s\S]*FALSE/);
  assert.match(message.text,/press Run to confirm/);
  assert.throws(()=>emailBuilder.buildDateOfBirthCorrectionEmail({...row,id:"'; DROP TABLE profiles;"},'https://lodariotestproject.supabase.co'),/Invalid correction reference/);
});

test('resending an existing correction emails database values rather than a replacement description in the request',async()=>{
  const page=harness({existing:row});
  const result=await page.post({requestId:id,reason:'Replace the saved explanation',dateOfBirth:'1999-01-01'});
  assert.equal(result.body.emailSent,true);assert.match(page.calls.emails[0].message.text,/I entered the wrong day/);
  assert.doesNotMatch(page.calls.emails[0].message.text,/Replace the saved explanation|1999-01-01/);assert.equal(page.calls.rpc.length,0);
});

test('correction client keeps saved-but-undelivered requests available for retry and rejects expired authentication',async()=>{
  let session={access_token:'test-token'};let request;
  const {submitDateOfBirthCorrection}=load('lib/guardian/dob-correction.ts',{'@/lib/supabase':{supabase:{auth:{getSession:async()=>({data:{session}})}}}},{
    fetch:async(url,options)=>{request={url,options};return {ok:false,json:async()=>({saved:true,requestId:id,emailSent:false,error:'Wait one minute.'})};},
  });
  const result=await submitDateOfBirthCorrection({requestId:id});assert.equal(result.saved,true);assert.equal(result.emailSent,false);assert.equal(result.requestId,id);
  assert.equal(request.options.headers.Authorization,'Bearer test-token');assert.equal(JSON.parse(request.options.body).requestId,id);
  session=null;await assert.rejects(submitDateOfBirthCorrection(input),/sign in/);
});

test('country search renders its placeholder without an overlaid icon',()=>{
  const {CountryResidenceSelector}=load('components/guardian/CountryResidenceSelector.tsx',{
    react:{...React,useId:()=>':test:',useMemo:fn=>fn(),useState:value=>[value,()=>{}]},'lucide-react':{Check:'Check'},'@/lib/countries':{getCountryOptions:()=>[]},
  });
  const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
  const rendered=nodes(CountryResidenceSelector({value:'',onChange(){}}));
  assert.equal(rendered.find(node=>node.type==='input').props.placeholder,'Search countries');
  assert.equal(rendered.some(node=>typeof node.type==='undefined'),false);
  assert.equal(rendered.filter(node=>node.type==='svg').length,0);
});
