import { format, parseISO, subDays } from 'date-fns';
import { getCalendarOccurrencesInWindow } from './calendar/occurrences';
import { isBuiltInActivityEventType, parseCoachCalendarMeta } from './calendar/events';
import { mapCalendarEventToSessionType } from './calendarLogSession';
import { shouldTreatPainAsInjury } from './injury-status';
import type { CalendarEvent, CustomEventType, TrainingLog, WellnessLog } from './types';

export function matchesLoggedOccurrence(
  log: TrainingLog,
  occurrence: { eventId: string; dateKey: string; sessionType: TrainingLog['sessionType'] }
): boolean {
  if (log.calendarEventId) {
    return log.calendarEventId === occurrence.eventId &&
      (log.calendarEventDate || log.date) === occurrence.dateKey;
  }
  return log.date === occurrence.dateKey && log.sessionType === occurrence.sessionType;
}

export function getRecentUnloggedEvents(
  events: CalendarEvent[], customTypes: CustomEventType[], logs: TrainingLog[], now = new Date()
) {
  const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const to = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const titledEvents = events.map(event => ({
    ...event, title: event.title || customTypes.find(type => type.id === event.eventTypeId)?.name || 'Session',
  }));
  const occurrences = getCalendarOccurrencesInWindow(titledEvents, from, new Date(to.getTime() + 1))
    .filter(occurrence => {
      const meta = parseCoachCalendarMeta(occurrence.event.recurrenceConfig);
      return meta?.kind !== 'task' && meta?.published !== false &&
        occurrence.start >= from && occurrence.start <= to &&
        (isBuiltInActivityEventType(occurrence.eventTypeId) ||
          customTypes.some(type => type.id === occurrence.eventTypeId && type.isActivity) ||
          occurrence.event.anticipatedIntensity != null);
    })
    .map(occurrence => ({
      ...occurrence,
      sessionType: mapCalendarEventToSessionType(occurrence.eventTypeId, customTypes, occurrence.title),
      durationMinutes: Math.round((occurrence.end.getTime() - occurrence.start.getTime()) / 60000),
    }));

  // Old logs have no event link. Match each to at most one occurrence, rather
  // than hiding every session of the same type on that date.
  const unmatchedLegacyLogs = logs.filter(log => !log.calendarEventId);
  return occurrences.filter(occurrence => {
    const identity = { eventId: occurrence.event.id, dateKey: occurrence.instanceDate, sessionType: occurrence.sessionType };
    if (logs.some(log => log.calendarEventId && matchesLoggedOccurrence(log, identity))) return false;
    const legacyIndex = unmatchedLegacyLogs.findIndex(log => matchesLoggedOccurrence(log, identity));
    if (legacyIndex < 0) return true;
    unmatchedLegacyLogs.splice(legacyIndex, 1);
    return false;
  });
}

export interface RecentPainReport {
  key: string;
  level: number;
  notes: string;
  injury: boolean;
}

export function getRecentPainReport(
  wellnessLogs: Record<string, WellnessLog>, trainingLogs: TrainingLog[],
  date: string, kind: 'wellness' | 'training', excludeLogId?: string
): RecentPainReport | null {
  const yesterday = format(subDays(parseISO(date), 1), 'yyyy-MM-dd');
  const dayBefore = format(subDays(parseISO(date), 2), 'yyyy-MM-dd');
  const signals = [
    ...Object.values(wellnessLogs)
      .filter(log => log.date >= dayBefore && (log.date < date || (kind === 'training' && log.date === date)))
      .map(log => ({ ...log, key: `wellness:${log.date}`, order: `${log.date}:0` })),
    ...trainingLogs
      .filter(log => log.id !== excludeLogId && log.date >= yesterday &&
        (log.date < date || (kind === 'training' && log.date === date)))
      .map((log, index) => ({ ...log, key: `training:${log.id}`, order: `${log.date}:1:${log.createdAt || String(index).padStart(12, '0')}` })),
  ].sort((a, b) => b.order.localeCompare(a.order));
  const latest = signals[0];
  // A newer pain-free check-in/session clears an older report.
  if (!latest || (!latest.painActive && !latest.isInjury)) return null;
  return {
    key: latest.key,
    level: latest.painLevel && latest.painLevel > 0 ? latest.painLevel : 1,
    notes: latest.painNotes || '',
    injury: shouldTreatPainAsInjury(latest),
  };
}
