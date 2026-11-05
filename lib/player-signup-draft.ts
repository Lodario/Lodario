import { PLAYER_GOALS, PRIORITY_OPTIONS } from './player-signup';
import type { FirstWellnessDraft, PlayerSignupCheckpoint } from './player-signup';
import type { Position, Priority } from './types';

export const SIGNUP_ENTRY_KEY='lodario:signup-entry-v2';
export type SignupEntry = {
  version:1; teamChoice:''|'invite'|'solo'; teamCode:string; dob:string; country:string;
  email:string; marketing:boolean; confirmation:boolean;
  verifiedUserId?:string|null;lastCodeSentAt?:number;
};
type SessionTime={start:string;end:string};
export type SignupDraft={
  version:1; userId:string; date:string; step:PlayerSignupCheckpoint['step'];
  goals:string[]; teamCode:string; displayName:string; heightUnit:'cm'|'imperial'; weightUnit:'kg'|'lbs';
  height:string; feet:string; inches:string; weight:string; positions:Position[]; priorities:Priority[];
  wellness:FirstWellnessDraft; training:Record<number,SessionTime>; matches:Record<number,SessionTime>;
  sameTrainingTimes:boolean; scheduleDone:boolean;
};
const object=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
const string=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max;
const time=(value:unknown)=>typeof value==='string'&&(!value||/^([01]\d|2[0-3]):[0-5]\d$/.test(value));
const days=(value:unknown)=>object(value)&&Object.entries(value).every(([key,item])=>/^[1-7]$/.test(key)&&object(item)&&time(item.start)&&time(item.end));
const copyDays=(value:unknown):Record<number,SessionTime>=>Object.fromEntries(Object.entries(value as Record<string,SessionTime>).map(([day,item])=>[day,{start:item.start,end:item.end}]));
const positions=['GK','CB','FB','CM','AM','W','ST'];
const steps=['goals','measurements','positions','sleep','energy','fatigue','stress','pain','processing','result','schedule','notifications'];

export function parseSignupEntry(value:unknown):SignupEntry|null {
  if(!object(value)||value.version!==1||!['','invite','solo'].includes(String(value.teamChoice)))return null;
  if(!string(value.teamCode,80)||!string(value.dob,10)||!string(value.country,2)||!string(value.email,254)||typeof value.marketing!=='boolean'||typeof value.confirmation!=='boolean')return null;
  if(value.verifiedUserId!=null&&!string(value.verifiedUserId,80))return null;
  if(value.lastCodeSentAt!=null&&(!Number.isFinite(value.lastCodeSentAt)||Number(value.lastCodeSentAt)<0))return null;
  return {version:1,teamChoice:value.teamChoice as SignupEntry['teamChoice'],teamCode:value.teamCode,dob:value.dob,country:value.country,email:value.email,marketing:value.marketing,confirmation:value.confirmation,verifiedUserId:typeof value.verifiedUserId==='string'?value.verifiedUserId:null,lastCodeSentAt:Number(value.lastCodeSentAt)||0};
}

export function parseSignupDraft(value:unknown,userId:string):SignupDraft|null {
  if(!object(value)||value.version!==1||value.userId!==userId||!steps.includes(String(value.step))||typeof value.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.date))return null;
  if(!Array.isArray(value.goals)||!value.goals.every(goal=>PLAYER_GOALS.includes(goal))||!string(value.teamCode,80))return null;
  if(!string(value.displayName,80)||!['cm','imperial'].includes(String(value.heightUnit))||!['kg','lbs'].includes(String(value.weightUnit)))return null;
  if(!['height','feet','inches','weight'].every(key=>string(value[key],20)))return null;
  if(!Array.isArray(value.positions)||!value.positions.every(position=>positions.includes(position))||!Array.isArray(value.priorities)||!value.priorities.every(priority=>PRIORITY_OPTIONS.includes(priority)))return null;
  const wellness=value.wellness;
  if(!object(wellness)||!time(wellness.sleepTime)||!time(wellness.wakeTime)||typeof wellness.painActive!=='boolean'||!string(wellness.painNotes,2000))return null;
  if(!['sleepQuality','energy','fatigue','stress','painLevel'].every(key=>wellness[key]===null||(Number.isInteger(wellness[key])&&Number(wellness[key])>=0&&Number(wellness[key])<=10)))return null;
  if(!days(value.training)||!days(value.matches)||typeof value.sameTrainingTimes!=='boolean'||typeof value.scheduleDone!=='boolean')return null;
  // Explicit fields prevent credentials or arbitrary extra data from being retained.
  return {
    version:1,userId,date:value.date,step:value.step as SignupDraft['step'],goals:[...value.goals],teamCode:value.teamCode,
    displayName:value.displayName,heightUnit:value.heightUnit as SignupDraft['heightUnit'],weightUnit:value.weightUnit as SignupDraft['weightUnit'],
    height:value.height as string,feet:value.feet as string,inches:value.inches as string,weight:value.weight as string,
    positions:[...value.positions],priorities:[...value.priorities],
    wellness:{sleepTime:wellness.sleepTime as string,wakeTime:wellness.wakeTime as string,sleepQuality:wellness.sleepQuality as number|null,energy:wellness.energy as number|null,fatigue:wellness.fatigue as number|null,stress:wellness.stress as number|null,painActive:wellness.painActive,painLevel:wellness.painLevel as number|null,painNotes:wellness.painNotes},
    training:copyDays(value.training),matches:copyDays(value.matches),sameTrainingTimes:value.sameTrainingTimes,scheduleDone:value.scheduleDone,
  };
}
