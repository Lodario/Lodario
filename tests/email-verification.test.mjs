import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';

const require=createRequire(import.meta.url);
function load(file,mocks){
  const module={exports:{}};
  const code=ts.transpileModule(readFileSync(new URL(`../${file}`,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>mocks[name]??require(name),Error});
  return module.exports;
}
const user={id:'sample-player',email:'sample@example.test'};
function harness(response={data:{user,session:{user}},error:null},resendError=null){
  const calls=[];const resends=[];
  const helpers=load('lib/email-verification.ts',{'./supabase':{supabase:{auth:{verifyOtp:async payload=>{calls.push(payload);return response;},resend:async payload=>{resends.push(payload);return {error:resendError};}}}}});
  return {helpers,calls,resends};
}

test('six-digit verification preserves leading zeroes and delegates authentication to Supabase',async()=>{
  const {helpers,calls}=harness();
  const result=await helpers.verifySignupEmailCode(' Sample@Example.Test ','012345');
  assert.equal(result.userId,user.id);assert.equal(calls.length,1);
  assert.equal(calls[0].email,user.email);assert.equal(calls[0].token,'012345');assert.equal(calls[0].type,'email');
  assert.equal('options' in calls[0],false,'No redirect or link handoff');
  for(const code of ['1234','12345','1234567','12ab56'])await assert.rejects(helpers.verifySignupEmailCode(user.email,code),/6-digit/);
  assert.equal(calls.length,1,'Malformed codes never reach the provider');
});

test('incorrect, expired, rate-limited and mismatched responses cannot complete verification',async()=>{
  for(const response of [
    {data:{user:null,session:null},error:{status:403,message:'provider token details'}},
    {data:{user:null,session:null},error:{status:429}},
    {data:{user,session:null},error:null},
    {data:{user:{...user,email:'someone-else@example.test'},session:{user}},error:null},
    {data:{user,session:{user:{id:'someone-else'}}},error:null},
  ]){
    const {helpers}=harness(response);
    await assert.rejects(helpers.verifySignupEmailCode(user.email,'012345'),error=>{assert.doesNotMatch(error.message,/provider token details/);return true;});
  }
});

test('resend uses the pending-signup endpoint without registering another user or generating a client code',async()=>{
  const {helpers,resends}=harness();await helpers.resendSignupEmailCode(' Sample@Example.Test ');
  assert.equal(resends[0].type,'signup');assert.equal(resends[0].email,user.email);assert.equal('options' in resends[0],false);
  await assert.rejects(harness(undefined,{status:429}).helpers.resendSignupEmailCode(user.email),/wait/);
  await assert.rejects(harness(undefined,{status:500}).helpers.resendSignupEmailCode(user.email),/could not be sent/);
});

function nodes(tree){if(!tree||typeof tree!=='object')return [];if(Array.isArray(tree))return tree.flatMap(nodes);return [tree,...nodes(tree.props?.children)];}
test('code entry supports numeric keyboards, autofill and grouped paste without losing leading zeroes',()=>{
  const {helpers}=harness();const values=[];
  const {EmailCodeEntry}=load('components/EmailCodeEntry.tsx',{react:React,'@/lib/email-verification':helpers});
  const tree=EmailCodeEntry({email:user.email,value:'',onChange:value=>values.push(value),onResend(){},onChangeEmail(){},resendSeconds:12});
  const input=nodes(tree).find(node=>node.type==='input');
  assert.equal(input.props.autoComplete,'one-time-code');assert.equal(input.props.inputMode,'numeric');assert.equal(input.props.maxLength,6);
  let prevented=false;input.props.onPaste({preventDefault(){prevented=true;},clipboardData:{getData:()=> '012 345'}});
  assert.equal(prevented,true);assert.equal(values[0],'012345');
  assert.equal(nodes(tree).find(node=>node.type==='button').props.disabled,true);
});

test('local configuration and the email template agree on code-only confirmation',()=>{
  const config=readFileSync(new URL('../supabase/config.toml',import.meta.url),'utf8');
  const email=config.split('[auth.email]')[1].split('[auth.email.template.confirmation]')[0];
  assert.match(email,/enable_confirmations = true/);assert.match(email,/otp_length = 6/);assert.match(email,/otp_expiry = 600/);assert.match(email,/max_frequency = "60s"/);
  const template=readFileSync(new URL('../supabase/templates/confirmation-code.html',import.meta.url),'utf8');
  assert.match(template,/\{\{ \.Token \}\}/);assert.doesNotMatch(template,/ConfirmationURL|TokenHash|href=/);
});
