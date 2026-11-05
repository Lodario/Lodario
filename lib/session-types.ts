import { TRAINING_BODY_AREAS, type SessionType, type TrainingBodyArea } from './types';

// Saved for later use; body-specific controls and database writes are disabled.
export const TRAINING_BODY_AREAS_ENABLED = false;

export const CONDITIONING_SESSION_TYPES = ['Cardio', 'Gym', 'HIIT', 'InjuryPrevention'] as const;

export function isConditioningSessionType(type: SessionType): boolean {
  return CONDITIONING_SESSION_TYPES.some(candidate => candidate === type);
}

export function getTrainingBodyAreas(type: SessionType, value: unknown): TrainingBodyArea[] {
  if (!isConditioningSessionType(type) || !Array.isArray(value)) return [];
  return TRAINING_BODY_AREAS.filter(area => value.includes(area));
}

export const SESSION_LABELS: Record<SessionType, string> = {
  Solo: 'Solo training',
  Partner: 'Partner training',
  Team: 'Team training',
  Match: 'Match',
  Cardio: 'Cardio',
  Gym: 'Gym',
  HIIT: 'HIIT/Plyos',
  InjuryPrevention: 'Injury-prevention',
  Other: 'Unclassified activity',
};

export const SESSION_CONTEXT: Partial<Record<SessionType, string>> = {
  Cardio: 'endurance',
  Gym: 'strength',
  HIIT: 'explosive',
  InjuryPrevention: 'control',
};

export function getSessionLabel(type: string): string {
  const label = SESSION_LABELS[type as SessionType];
  return typeof label === 'string' ? label : 'Unclassified activity';
}
