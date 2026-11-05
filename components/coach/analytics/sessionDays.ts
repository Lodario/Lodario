import { resolveCalendarOccurrence } from '@/lib/calendar/events';
import type { PlayerAnalyticsData, PlayerCalendarEvent } from '@/components/coach/players/types';

export function getSessionDateKeys(analytics: PlayerAnalyticsData, events: PlayerCalendarEvent[], teamId: string) {
  const candidateDates = Array.from(new Set([
    ...analytics.readinessTrend,
    ...analytics.energyFatigueLoad,
    ...analytics.sleepQualityAndTiming,
    ...analytics.stressVsSleepScore,
    ...analytics.multiFactorReadiness,
  ].map((point) => point.date)));
  const sessionDates = new Set<string>();
  events.forEach((event) => {
    if (!event.coachManaged || event.teamId !== teamId || event.assignmentScope !== 'team' || !event.isActivity || event.kind === 'task' || event.isDraft) return;
    candidateDates.forEach((date) => {
      if (sessionDates.has(date)) return;
      const occurrence = resolveCalendarOccurrence({
        ...event,
        kind: event.kind ?? 'event',
        eventTypeId: event.type,
      }, date);
      if (occurrence) sessionDates.add(date);
    });
  });
  return sessionDates;
}
