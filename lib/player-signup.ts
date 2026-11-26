import { addDays, format, startOfDay, startOfWeek } from 'date-fns';
import { isAutomaticInjuryPainLevel } from './injury-status';
import type { WellnessLog } from './types';

export const WELLNESS_TIPS = [
  'Log your wellness within the first hour of waking up—ideally within 15 minutes.',
  'Log each training session right after you finish, while it is still fresh in your mind.',
] as const;
export const PROCESSING_DURATION_MS = 6500;
export const PRIORITY_OPTIONS = ['Speed', 'Acceleration', 'Finishing', 'Dribbling', 'Control', 'Passing', 'Reflexes', 'Decision-making', 'Stamina', 'Strength'] as const;
export const PLAYER_GOALS = ['Avoid overload and injury', 'Know how hard to train', 'Track my progress', 'Improve recovery', 'Keep my coach updated', 'Build better habits'] as const;

export function firstSignupScheduleDate(day: number, now: Date): Date {
  const dayThisWeek = addDays(startOfWeek(now, { weekStartsOn: 1 }), day - 1);
  return dayThisWeek < startOfDay(now) ? addDays(dayThisWeek, 7) : dayThisWeek;
}

const CHECKPOINT_STEPS = ['goals','measurements','positions','sleep','energy','fatigue','stress','pain','processing','result','schedule','notifications'] as const;
export type PlayerSignupCheckpoint = {
  version: 1;
  userId: string;
  step: typeof CHECKPOINT_STEPS[number];
  goals: string[];
  teamCode: string;
};

export function parsePlayerSignupCheckpoint(value: unknown, userId: string): PlayerSignupCheckpoint | null {
  if(!value || typeof value!=='object' || Array.isArray(value)) return null;
  const item=value as Record<string,unknown>;
  if(item.version!==1 || item.userId!==userId || !CHECKPOINT_STEPS.includes(item.step as PlayerSignupCheckpoint['step'])) return null;
  if(!Array.isArray(item.goals) || !item.goals.every(goal=>typeof goal==='string' && PLAYER_GOALS.includes(goal as typeof PLAYER_GOALS[number]))) return null;
  if(typeof item.teamCode!=='string' || item.teamCode.length>80) return null;
  return {version:1,userId,step:item.step as PlayerSignupCheckpoint['step'],goals:[...item.goals],teamCode:item.teamCode};
}

export function isSignupSessionLockError(reason: unknown): boolean {
  if (!reason || typeof reason!=='object') return false;
  if ('isAcquireTimeout' in reason && reason.isAcquireTimeout===true) return true;
  const message='message' in reason && typeof reason.message==='string' ? reason.message : '';
  return /(?:Navigator|Process)LockAcquireTimeoutError|lock[:\s"].*(?:stole|stolen|acquir|released|timed out)|LockManager/i.test(message);
}

export function playerSignupErrorMessage(reason: unknown, fallback='Something went wrong. Please try again.'): string {
  const message=reason && typeof reason==='object' && 'message' in reason && typeof reason.message==='string'?reason.message:'';
  if(!message || isSignupSessionLockError(reason) || /foreign key|constraint|sqlstate|postgres|row.level security|permission denied for (?:table|relation)|\b(?:table|relation|column)\s+["']|\bjwt\b|refresh.token|supabase|gotrue|auth-js|\bDOMException\b/i.test(message)) return fallback;
  return message;
}

export function sleepDuration(sleep: string, wake: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(sleep) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(wake)) return null;
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  const duration = (minutes(wake) - minutes(sleep) + 1440) % 1440;
  return duration > 0 ? Math.round(duration / 60 * 10) / 10 : null;
}

export interface FirstWellnessDraft {
  sleepTime: string; wakeTime: string;
  sleepQuality: number | null; energy: number | null; fatigue: number | null; stress: number | null;
  painActive: boolean; painLevel: number | null; painNotes: string;
}

export function buildFirstWellness(draft: FirstWellnessDraft, date = new Date()): WellnessLog {
  const duration = sleepDuration(draft.sleepTime, draft.wakeTime);
  if (!duration) throw new Error('Choose different fall-asleep and wake-up times.');
  for (const key of ['sleepQuality', 'energy', 'fatigue', 'stress', ...(draft.painActive ? ['painLevel'] : [])] as const) {
    const value = draft[key as keyof FirstWellnessDraft];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 10) throw new Error('Please choose each wellness rating.');
  }
  return {
    date: format(date, 'yyyy-MM-dd'), sleepTime: draft.sleepTime, wakeTime: draft.wakeTime,
    sleepDuration: duration, sleepQuality: draft.sleepQuality!, energy: draft.energy!, fatigue: draft.fatigue!, stress: draft.stress!,
    painActive: draft.painActive, painLevel: draft.painActive ? draft.painLevel! : 0,
    painNotes: draft.painActive ? draft.painNotes.trim() : undefined,
    isInjury: draft.painActive && isAutomaticInjuryPainLevel(draft.painLevel),
  };
}

export function toHeightCm(value: string, feet: string, inches: string, unit: 'cm' | 'imperial'): number {
  const result = unit === 'cm' ? Number(value) : (Number(feet) * 12 + Number(inches)) * 2.54;
  if ((unit === 'cm' && !value) || (unit === 'imperial' && (!feet || !inches || Number(inches) < 0 || Number(inches) >= 12)) || !Number.isFinite(result) || result <= 0 || result > 260) throw new Error('Enter a valid height. Inches must be between 0 and 11.9.');
  return Math.round(result * 10) / 10;
}

export function toWeightKg(value: string, unit: 'kg' | 'lbs'): number {
  const result = Number(value) / (unit === 'lbs' ? 2.2046226218 : 1);
  if (!value || !Number.isFinite(result) || result <= 0 || result > 250) throw new Error('Enter a valid weight.');
  return Math.round(result * 10) / 10;
}

export function eventTimesOverlap(start: string, end: string, otherStart: string, otherEnd: string): boolean {
  return start < otherEnd && otherStart < end;
}
