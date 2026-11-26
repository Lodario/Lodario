'use client';

import { formatDisplayNumber } from '@/lib/format-display-number';
import { useEffect, useId, useState } from 'react';
import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import { ChevronDown, Clock3, Dumbbell, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { useData } from '@/lib/DataContext';
import { getPlayerRsvpTargetFromCalendarEvent } from '@/lib/calendar/attendance';
import { resolveCalendarEventColor } from '@/lib/calendar/colorOverrides';
import { getPlayerOccurrences, hasOccurrenceLog, occurrenceLogHref, type PlayerOccurrence } from '@/lib/calendar/playerOccurrences';
import { isCoachManagedCalendarConfig } from '@/lib/calendar/events';
import type { CalendarEvent } from '@/lib/types';
import { PlayerRsvpControl } from './PlayerRsvpControl';

interface Props {
  currentDate: Date;
  onSelectDate: (date: string) => void;
  onAddEvent: (date: string) => void;
  onEditEvent: (event: CalendarEvent, recurring: boolean, date: string) => void;
}

export function CalendarAgenda({ currentDate, onSelectDate, onAddEvent, onEditEvent }: Props) {
  const { calendarEvents, customEventTypes } = useData();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const date = format(currentDate, 'yyyy-MM-dd');
  const days = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), index));
  const events = getPlayerOccurrences(calendarEvents, customEventTypes, date);
  return (
    <div className="calendar-agenda animate-fade-in">
      <div className="agenda-days" role="group" aria-label="Days of the week">
        {days.map(day => {
          const key = format(day, 'yyyy-MM-dd');
          return <button key={key} type="button" aria-pressed={key === date} aria-current={isSameDay(day, now) ? 'date' : undefined} aria-label={format(day, 'EEEE, MMMM d')} onClick={() => onSelectDate(key)}>
            <span>{format(day, 'EEEEE')}</span><strong>{format(day, 'd')}</strong>
          </button>;
        })}
      </div>
      <div className="agenda-heading"><h2>{isSameDay(currentDate, now) ? "Today's events" : format(currentDate, 'EEEE, MMM d')}</h2><span>{events.length} {events.length === 1 ? 'event' : 'events'}</span></div>
      <div className="agenda-events">
        {events.map(item => <AgendaEvent key={item.key} item={item} now={now} onEditEvent={onEditEvent} />)}
        {!events.length && <div className="agenda-empty"><p>{isSameDay(currentDate, now) ? 'No events scheduled today.' : 'No events scheduled for this day.'}</p><button type="button" onClick={() => onAddEvent(date)}><Plus size={16} />Add event</button></div>}
      </div>
    </div>
  );
}

function AgendaEvent({ item, now, onEditEvent }: { item: PlayerOccurrence; now: Date; onEditEvent: Props['onEditEvent'] }) {
  const { user } = useAuth();
  const { customEventTypes, calendarEventColorOverrides, trainingLogs } = useData();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const id = useId();
  const target = getPlayerRsvpTargetFromCalendarEvent(item.event, item.date, user?.id);
  const color = resolveCalendarEventColor(item.event, item.eventTypeId, calendarEventColorOverrides, customEventTypes, item.date);
  const logged = hasOccurrenceLog(item, trainingLogs);
  const canLog = item.isActivity && !logged && item.start.getTime() <= now.getTime() + 3600000 && item.end.getTime() >= now.getTime() - 86400000;
  return (
    <article className="agenda-event" style={{ borderLeftColor: color }}>
      <div className="agenda-event-row">
        <button type="button" className="agenda-event-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
          <span className="agenda-event-copy"><strong>{item.title}</strong><span><Clock3 size={12} />{item.startTime}–{item.endTime}{item.start <= now && item.end > now ? ' · Now' : ''}</span></span>
          <ChevronDown size={17} className={open ? 'is-open' : ''} />
        </button>
        {target && <PlayerRsvpControl target={target} compact collapseAnswered />}
      </div>
      <div id={id} hidden={!open} className="agenda-event-details">
        <p className="agenda-event-meta">{customEventTypes.find(type => type.id === item.eventTypeId)?.name || item.sessionType} · {formatDisplayNumber(item.duration)} min{item.anticipatedIntensity ? ` · ${item.anticipatedIntensity} intensity` : ''}</p>
        {item.description && <p className="agenda-event-description">{item.description}</p>}
        <div className="agenda-event-actions">
          <button type="button" onClick={() => onEditEvent(item.event, item.isRecurringInstance, item.date)}><Pencil size={14} />{isCoachManagedCalendarConfig(item.event.recurrenceConfig) ? 'Event details' : 'Edit event'}</button>
          {canLog && <button type="button" onClick={() => router.push(occurrenceLogHref(item))}><Dumbbell size={14} />Log session</button>}
          {item.isActivity && logged && <span>Session logged</span>}
        </div>
      </div>
    </article>
  );
}
