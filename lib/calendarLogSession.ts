import { CustomEventType, SessionType } from './types';

function containsAny(value: string, candidates: string[]): boolean {
  return candidates.some(candidate => value.includes(candidate));
}

export function mapCalendarEventToSessionType(
  eventTypeId: string,
  customEventTypes: CustomEventType[],
  fallbackText?: string
): SessionType {
  // An explicit calendar category takes precedence over incidental title words.
  const builtInTypes: Record<string, SessionType> = {
    'team-training': 'Team', training: 'Team', match: 'Match', game: 'Match',
    'personal-training': 'Solo', solo: 'Solo', cardio: 'Cardio', gym: 'Gym',
    hiit: 'HIIT', 'injury-prevention': 'InjuryPrevention',
  };
  const builtInType = builtInTypes[eventTypeId.trim().toLowerCase()];
  if (typeof builtInType === 'string') return builtInType;
  const eventTypeName = customEventTypes.find(type => type.id === eventTypeId)?.name || '';
  const haystack = `${eventTypeId} ${eventTypeName} ${fallbackText || ''}`.toLowerCase();

  if (containsAny(haystack, ['match', 'game', 'fixture'])) return 'Match';
  if (containsAny(haystack, ['injury-prevention', 'injury prevention', 'prehab', 'balance', 'stability', 'control'])) return 'InjuryPrevention';
  if (containsAny(haystack, ['hiit', 'plyo', 'explosive', 'interval', 'conditioning', 'shuttle', 'hill sprint', 'sprint block'])) return 'HIIT';
  if (containsAny(haystack, ['cardio', 'endurance', 'run', 'running', 'cycle', 'cycling', 'bike', 'recovery run', 'long run'])) return 'Cardio';
  if (containsAny(haystack, ['gym', 'strength', 'weights'])) return 'Gym';
  if (containsAny(haystack, ['team', 'squad'])) return 'Team';
  if (containsAny(haystack, ['partner', 'duo'])) return 'Partner';
  if (containsAny(haystack, ['solo', 'individual', 'personal', '1v1', 'one-to-one'])) return 'Solo';
  return 'Other';
}

export function computeDurationMinutes(
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number
): number {
  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;
  const raw = end - start;
  if (raw > 0) return raw;
  return raw === 0 ? 60 : raw + 24 * 60;
}
