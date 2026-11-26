import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { isBuiltInActivityEventType, parseCoachCalendarMeta, resolveCalendarOccurrence } from './events';
import { mapCalendarEventToSessionType } from '../calendarLogSession';
import { matchesLoggedOccurrence } from '../logging-context';
import type { CalendarEvent, CustomEventType, TrainingLog } from '../types';

export function getPlayerOccurrences(events: CalendarEvent[], types: CustomEventType[], date: string) {
  return events.flatMap(event => {
    const meta = parseCoachCalendarMeta(event.recurrenceConfig);
    const occurrence = resolveCalendarOccurrence({
      date: event.start.split('T')[0],
      startDate: event.start.split('T')[0], endDate: event.end.split('T')[0],
      startTime: event.start.split('T')[1] || '00:00',
      endTime: event.end.split('T')[1] || '01:00',
      kind: meta?.kind || 'event',
      title: event.title || '', description: event.description,
      eventTypeId: event.eventTypeId, recurrence: event.recurrence,
      recurrenceConfig: event.recurrenceConfig, recurrenceEndDate: event.recurrenceEndDate,
      excludedDates: event.excludedDates, overrides: event.overrides,
      anticipatedIntensity: event.anticipatedIntensity,
    }, date);
    if (!occurrence || meta?.published === false) return [];
    const type = types.find(type => type.id === occurrence.eventTypeId);
    const calendarTitle = occurrence.title.trim() || null;
    const title = calendarTitle || type?.name || 'Event';
    const start = parseISO(`${date}T${occurrence.startTime}`);
    let end = parseISO(`${date}T${occurrence.endTime}`);
    // Keep overnight sessions attached to their starting occurrence.
    const override = event.overrides?.[date];
    const sourceStart = parseISO(override?.start || event.start);
    const sourceEnd = parseISO(override?.end || event.end);
    const days = Math.max(0, differenceInCalendarDays(sourceEnd, sourceStart));
    if (days > 0) end = addDays(end, days);
    else if (end <= start) end = addDays(end, 1);
    return [{ ...occurrence, event, date, key: `${event.id}:${date}`, title, calendarTitle, start, end,
      duration: Math.round((end.getTime() - start.getTime()) / 60000),
      sessionType: mapCalendarEventToSessionType(occurrence.eventTypeId, types, title),
      isActivity: meta?.kind !== 'task' && Boolean(type?.isActivity || isBuiltInActivityEventType(occurrence.eventTypeId)),
    }];
  }).sort((a, b) => a.start.getTime() - b.start.getTime());
}

export type PlayerOccurrence = ReturnType<typeof getPlayerOccurrences>[number];

export function getLinkedTrainingOccurrence(
  events: CalendarEvent[],
  types: CustomEventType[],
  training: Pick<TrainingLog, 'calendarEventId' | 'calendarEventDate'> | undefined,
  logDate: string,
): PlayerOccurrence | undefined {
  if (!training?.calendarEventId) return undefined;
  const event = events.find(candidate => candidate.id === training.calendarEventId);
  return event ? getPlayerOccurrences([event], types, training.calendarEventDate || logDate)[0] : undefined;
}

export function hasOccurrenceLog(occurrence: PlayerOccurrence, logs: TrainingLog[]) {
  return logs.some(log => matchesLoggedOccurrence(log, { eventId: occurrence.event.id, dateKey: occurrence.date, sessionType: occurrence.sessionType }));
}

export function getLoggableOccurrences(events: CalendarEvent[], types: CustomEventType[], logs: TrainingLog[], now = new Date()) {
  const earliestEnd = now.getTime() - 24 * 60 * 60 * 1000;
  const latestStart = now.getTime() + 60 * 60 * 1000;
  // Include yesterday's overnight sessions and tomorrow's sessions near midnight.
  const dateKeys = [-2, -1, 0, 1].map(offset => format(addDays(now, offset), 'yyyy-MM-dd'));
  const legacyLogs = logs.filter(log => !log.calendarEventId);
  return dateKeys.flatMap(date => getPlayerOccurrences(events, types, date))
    .filter(item => item.isActivity && (
      (item.end.getTime() >= earliestEnd && item.end <= now) ||
      (item.start >= now && item.start.getTime() <= latestStart) ||
      (item.start <= now && item.end > now)
    )).filter(item => {
      const identity = { eventId: item.event.id, dateKey: item.date, sessionType: item.sessionType };
      if (logs.some(log => log.calendarEventId && matchesLoggedOccurrence(log, identity))) return false;
      const legacyIndex = legacyLogs.findIndex(log => matchesLoggedOccurrence(log, identity));
      if (legacyIndex < 0) return true;
      legacyLogs.splice(legacyIndex, 1);
      return false;
    });
}

export function occurrenceLogHref(item: PlayerOccurrence) {
  return '/log/training?' + new URLSearchParams({
    date: item.date, eventId: item.event.id, eventDate: item.date,
    duration: String(item.duration), sessionType: item.sessionType,
    time: item.startTime, title: item.title,
  }).toString();
}
