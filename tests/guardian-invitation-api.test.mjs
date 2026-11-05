import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const require=createRequire(import.meta.url);
const originModule={exports:{}};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/server/request-origin.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:originModule,exports:originModule.exports,URL});
function harness({denied=false,mailFailure=false}={}) {
  const calls={rpc:[],emails:[],authorization:[],built:[]};
  const invitation={invitationId:'test-invite',token:'test-only-token',guardianEmail:'guardian@example.test',guardianName:'Test Guardian',invitationType:'under13_approval'};
  const module={exports:{}};
  const mocks={
    '@/lib/server/request-origin':originModule.exports,
    'next/server':{NextResponse:{json:(body,{status=200}={})=>({body,status})}},
    '@supabase/supabase-js':{createClient:(_url,_key,options)=>{
      calls.authorization.push(options.global.headers.Authorization);
      return {rpc:async(name,args)=>{
        calls.rpc.push({name,args});
        if(denied)return {data:null,error:{message:'Not authorised for this Player.'}};
        return {data:name==='guardian_mark_invitation_delivery'||name==='guardian_cancel_invitation'?null:invitation,error:null};
      }};
    }},
    '@/lib/guardian/email':{
      buildGuardianEmail:(kind,values)=>{calls.built.push({kind,values});return {subject:'Guardian invitation',text:values.actionUrl};},
      sendGuardianEmail:async(to,message)=>{if(mailFailure)throw new Error('SMTP failed');calls.emails.push({to,message});return {delivered:true,development:false};},
    },
    '@/lib/betaScope.mjs':{PUBLIC_BETA_FEATURES:{guardianAndMinorAccounts:true}},
    '@/lib/env/server':{getSupabaseServerConfig:()=>({url:'https://example.test',anonKey:'public-key'}),getSafeConfigurationMessage:()=> 'Configuration unavailable.'},
  };
  const code=ts.transpileModule(readFileSync(new URL('../app/api/guardian/invitations/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(code,{module,exports:module.exports,require:name=>mocks[name]??require(name),URL,Date,console:{error(){}}});
  const post=({origin='http://127.0.0.1:3005',host='127.0.0.1:3005',authorization='Bearer test-session',url='http://localhost:3005/api/guardian/invitations',action='create'}={})=>module.exports.POST({
    url,headers:new Headers({...origin!==null?{origin}:{},host,...authorization?{authorization}:{}}),
    json:async()=>({action,playerId:'test-player',guardianEmail:invitation.guardianEmail,guardianName:invitation.guardianName,invitationId:invitation.invitationId,relationshipType:'parent',isPrimary:true,invitationType:'under13_approval'}),
  });
  return {post,calls};
}

test('guardian invitation accepts the actual localhost Host, retains caller permissions and uses the browser origin in the email',async()=>{
  const page=harness();const result=await page.post();
  assert.equal(result.status,200);assert.equal(result.body.ok,true);assert.equal(page.calls.authorization[0],'Bearer test-session');
  assert.equal(page.calls.rpc[0].name,'guardian_create_invitation');assert.equal(page.calls.rpc[0].args.p_player_id,'test-player');
  assert.equal(page.calls.emails[0].to,'guardian@example.test');assert.equal(page.calls.built[0].values.actionUrl,'http://127.0.0.1:3005/guardian/invite/test-only-token');
  assert.equal(page.calls.rpc[1].name,'guardian_mark_invitation_delivery');assert.equal(page.calls.rpc[1].args.p_delivered,true);
  assert.equal(page.calls.rpc.some(call=>call.name==='guardian_decide_player_account'),false,'Sending never approves the Player account');
});

test('host mismatch fix does not permit foreign origins, protocol changes, malformed origins or anonymous sends',async()=>{
  for(const input of [{origin:'https://untrusted.test'},{origin:'http://localhost:3005',host:'other.test',url:'http://internal.test/api/guardian/invitations'},{origin:'https://127.0.0.1:3005'},{origin:'null'},{origin:'not a URL'}]){
    const page=harness();assert.equal((await page.post(input)).status,403);assert.equal(page.calls.rpc.length,0);assert.equal(page.calls.emails.length,0);
  }
  const signedOut=harness();assert.equal((await signedOut.post({authorization:null})).status,401);assert.equal(signedOut.calls.rpc.length,0);
  const rejected=harness({denied:true});assert.equal((await rejected.post()).status,400);assert.equal(rejected.calls.emails.length,0);
});

test('normal production origin, resend, cancel and SMTP failure keep existing invitation behavior',async()=>{
  const production=harness();assert.equal((await production.post({origin:'https://lodario.app',host:'lodario.app',url:'https://lodario.app/api/guardian/invitations'})).status,200);
  assert.equal(production.calls.built[0].values.actionUrl,'https://lodario.app/guardian/invite/test-only-token');
  const resend=harness();assert.equal((await resend.post({action:'resend'})).status,200);assert.equal(resend.calls.rpc[0].name,'guardian_resend_invitation');assert.equal(resend.calls.built[0].kind,'reminder');
  const cancel=harness();assert.equal((await cancel.post({action:'cancel'})).status,200);assert.equal(cancel.calls.rpc[0].name,'guardian_cancel_invitation');assert.equal(cancel.calls.emails.length,0);
  const failed=harness({mailFailure:true});const result=await failed.post();assert.equal(result.status,200);assert.match(result.body.warning,/could not be delivered/);assert.equal(failed.calls.rpc[1].args.p_delivered,false);
});
