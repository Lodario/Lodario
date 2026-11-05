import fs from 'node:fs';
import dotenv from 'dotenv';
dotenv.config({path:'.env.local',quiet:true});
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if(!url||!key)throw new Error('Local Supabase configuration is missing');
const headers={apikey:key,Authorization:`Bearer ${key}`};
const report={checkedAt:new Date().toISOString(),emailsSent:0,databaseWrites:0};
const settings=await fetch(`${url}/auth/v1/settings`,{headers,signal:AbortSignal.timeout(15000)});
if(settings.ok){const data=await settings.json();report.auth={emailEnabled:data.external?.email,confirmEmailRequired:data.mailer_autoconfirm===false,template:'Not exposed by the public settings endpoint; preserve the working hosted template.'};}
else report.auth={status:settings.status};
report.schema={};
for(const column of ['calendar_event_id','calendar_event_date','calendar_occurrence_date','body_areas']){
 const response=await fetch(`${url}/rest/v1/training_logs?select=${column}&limit=0`,{headers,signal:AbortSignal.timeout(15000)});
 const body=await response.json();report.schema[column]={available:response.ok,status:response.status,...(!response.ok?{code:body.code}:{} )};
}
fs.mkdirSync('docs/integration',{recursive:true});
fs.writeFileSync('docs/integration/service-check.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
