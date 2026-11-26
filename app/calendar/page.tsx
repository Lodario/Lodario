'use client';

import { CalendarAgenda } from '@/components/calendar/CalendarAgenda';
import { PlayerAccountButton } from '@/components/PlayerAccountButton';
import React, { useEffect, useMemo, useState } from 'react';
import { CalendarWeek } from '@/components/CalendarWeek';
import { EventModal } from '@/components/EventModal';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { format, subWeeks, addWeeks, parseISO, startOfWeek } from 'date-fns';
import { useData } from '@/lib/DataContext';
import { CalendarEvent, SessionType } from '@/lib/types';
import { useRouter } from 'next/navigation';
import { isCoachManagedCalendarConfig } from '@/lib/calendar/events';
import { getCalendarOccurrencesInWindow } from '@/lib/calendar/occurrences';
import { usePersistedState } from '@/lib/usePersistedState';

export default function CalendarPage() {
  const router = useRouter();
  const { calendarEvents } = useData();
  const [storedView, setView] = usePersistedState<'Day' | 'Agenda' | 'Week'>('lodario:player-calendar:view', 'Week');
  const view = storedView === 'Week' ? 'Week' : 'Agenda';
  const [currentDateKey, setCurrentDateKey] = usePersistedState('lodario:player-calendar:date', format(new Date(), 'yyyy-MM-dd'));
  const currentDate = useMemo(() => parseISO(currentDateKey), [currentDateKey]);
  const nextWeekStarts = useMemo(() => {
    const thisWeek = startOfWeek(new Date(), { weekStartsOn: 1 });
    if (startOfWeek(currentDate, { weekStartsOn: 1 }).getTime() !== thisWeek.getTime()) return [];
    const nextWeek = addWeeks(thisWeek, 1);
    const nextWeekKey = format(nextWeek, 'yyyy-MM-dd');
    const newSeries = calendarEvents.filter(event =>
      event.recurrence === 'weekly' &&
      (event.eventTypeId === 'team-training' || event.eventTypeId === 'match') &&
      !isCoachManagedCalendarConfig(event.recurrenceConfig) &&
      event.start.slice(0, 10) >= nextWeekKey
    );
    return getCalendarOccurrencesInWindow(newSeries, nextWeek, addWeeks(nextWeek, 1));
  }, [calendarEvents, currentDate]);
  const [showEventModal, setShowEventModal] = useState(false);
  const [selectedDateForEvent, setSelectedDateForEvent] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | undefined>(undefined);
  const [editingIsRecurring, setEditingIsRecurring] = useState(false);
  const [editingInstanceDate, setEditingInstanceDate] = useState<string | undefined>(undefined);
  const [editingReadOnly, setEditingReadOnly] = useState(false);
  const [defaultStartHour, setDefaultStartHour] = useState<number | undefined>(undefined);
  const [persistedOpenEvent, setPersistedOpenEvent] = usePersistedState<{
    eventId: string;
    instanceDate: string;
    isRecurringInstance: boolean;
    readOnly: boolean;
  } | null>('lodario:player-calendar:open-event', null);
  const [logSessionPrompt, setLogSessionPrompt] = useState<{
    x: number;
    y: number;
    date: string;
    duration: number;
    sessionType: SessionType;
    time: string;
    title?: string;
    eventId?: string;
  } | null>(null);

  const handlePrev = () => {
    const nextDate = subWeeks(currentDate, 1);
    setCurrentDateKey(format(nextDate, 'yyyy-MM-dd'));
  };

  const handleNext = () => {
    const nextDate = addWeeks(currentDate, 1);
    setCurrentDateKey(format(nextDate, 'yyyy-MM-dd'));
  };

  const handleAddEvent = (dateStr?: string, hour?: number) => {
    setEditingEvent(undefined);
    setEditingIsRecurring(false);
    setEditingInstanceDate(undefined);
    setEditingReadOnly(false);
    setSelectedDateForEvent(dateStr || format(currentDate, 'yyyy-MM-dd'));
    setDefaultStartHour(hour);
    setPersistedOpenEvent(null);
    setShowEventModal(true);
  };

  const handleEditEvent = (event: CalendarEvent, isRecurringInstance: boolean, instanceDate: string) => {
    setEditingEvent(event);
    setEditingIsRecurring(isRecurringInstance);
    setEditingInstanceDate(instanceDate);
    const readOnly = isCoachManagedCalendarConfig(event.recurrenceConfig);
    setEditingReadOnly(readOnly);
    setSelectedDateForEvent(instanceDate);
    setDefaultStartHour(undefined);
    setPersistedOpenEvent({
      eventId: event.id,
      instanceDate,
      isRecurringInstance,
      readOnly,
    });
    setShowEventModal(true);
  };

  const handleCloseModal = () => {
    setShowEventModal(false);
    setEditingEvent(undefined);
    setEditingIsRecurring(false);
    setEditingInstanceDate(undefined);
    setEditingReadOnly(false);
    setDefaultStartHour(undefined);
    setPersistedOpenEvent(null);
  };

  useEffect(() => {
    if (!persistedOpenEvent || showEventModal || editingEvent) return;
    const event = calendarEvents.find((candidate) => candidate.id === persistedOpenEvent.eventId);
    if (!event) return;

    setEditingEvent(event);
    setEditingIsRecurring(persistedOpenEvent.isRecurringInstance);
    setEditingInstanceDate(persistedOpenEvent.instanceDate);
    setEditingReadOnly(persistedOpenEvent.readOnly);
    setSelectedDateForEvent(persistedOpenEvent.instanceDate);
    setShowEventModal(true);
  }, [calendarEvents, editingEvent, persistedOpenEvent, showEventModal]);

  const handleEventLongPress = (payload: { x: number; y: number; date: string; duration: number; sessionType: SessionType; time: string; title?: string; eventId?: string }) => {
    setLogSessionPrompt({
      x: payload.x,
      y: payload.y,
      date: payload.date,
      duration: payload.duration,
      sessionType: payload.sessionType,
      time: payload.time,
      title: payload.title,
      eventId: payload.eventId,
    });
  };

  const handleLogSession = () => {
    if (!logSessionPrompt) return;
    const params = new URLSearchParams({
      date: logSessionPrompt.date,
      duration: String(logSessionPrompt.duration),
      sessionType: logSessionPrompt.sessionType,
      time: logSessionPrompt.time,
    });
    if (logSessionPrompt.title) params.set('title', logSessionPrompt.title);
    if (logSessionPrompt.eventId) {
      params.set('eventId', logSessionPrompt.eventId);
      params.set('eventDate', logSessionPrompt.date);
    }
    router.push(`/log/training?${params.toString()}`);
  };

  const getViewLabel = () => {
    if (view === 'Week') return `Week of ${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')}`;
    return format(currentDate, 'MMMM yyyy');
  };

  return (
    <div className="px-4 pt-8 pb-6 max-w-md mx-auto h-full flex flex-col relative" onClick={() => setLogSessionPrompt(null)}>
      <header className="player-page-header player-calendar-header mb-6 pl-1">
        <h1 className="text-2xl min-[375px]:text-3xl font-bold text-white tracking-tight">Schedule</h1>
        <div className="calendar-header-actions">
          <div className="calendar-view-toggle bg-[rgba(255,255,255,0.05)] rounded-full p-1 flex" role="group" aria-label="Calendar view">
            {(['Agenda', 'Week'] as const).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                  view === v ? 'bg-[var(--card-bg)] text-white shadow' : 'text-gray-500'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            onClick={() => handleAddEvent()}
            aria-label="Add event"
            className="app-circle-action calendar-add-button"
          >
            <span className="app-circle-face"><Plus size={20} /></span>
          </button>
          <PlayerAccountButton />
        </div>
      </header>

      <div className="flex justify-between items-center mb-4 glass-card p-2 rounded-full">
        <button onClick={handlePrev} aria-label="Previous week" className="p-2 text-gray-400 hover:text-white touch-target">
          <ChevronLeft size={20} />
        </button>
        <span className="font-bold text-white text-sm">
          {getViewLabel()}
        </span>
        <button onClick={handleNext} aria-label="Next week" className="p-2 text-gray-400 hover:text-white touch-target">
          <ChevronRight size={20} />
        </button>
      </div>

      {nextWeekStarts.length > 0 && (
        <div className="mb-4 glass-card flex flex-wrap items-center justify-between gap-2 p-3 text-sm text-gray-300">
          <p>{nextWeekStarts.length === 1 ? 'A recurring session starts next week.' : 'Some recurring sessions start next week.'}</p>
          <button type="button" onClick={handleNext} className="min-h-11 font-semibold text-white underline underline-offset-4">
            View next week
          </button>
        </div>
      )}

      {calendarEvents.length === 0 ? (
        <div className="mb-4 glass-card border-dashed border-[rgba(255,255,255,0.18)] p-4 text-sm text-gray-300">
          <p className="font-medium text-white">Your calendar is empty.</p>

        </div>
      ) : null}

      {/* Main View Area */}
      <div className="flex-1 min-h-[400px]">
        {view === 'Week' && (
          <CalendarWeek 
            currentDate={currentDate} 
            onAddEvent={handleAddEvent} 
            onEditEvent={handleEditEvent} 
            onEventLongPress={handleEventLongPress}
          />
        )}
        {view === 'Agenda' && (
          <CalendarAgenda currentDate={currentDate} onSelectDate={setCurrentDateKey} onEditEvent={handleEditEvent} onAddEvent={handleAddEvent} />
        )}
      </div>

      {logSessionPrompt && (
        <button
          type="button"
          className="fixed z-[95] bg-[var(--accent-primary)] text-black font-bold text-xs px-3 py-2 rounded-full shadow-xl border border-black/20"
          style={{ left: `${logSessionPrompt.x}px`, top: `${logSessionPrompt.y}px`, transform: 'translate(-50%, -130%)' }}
          onClick={(e) => {
            e.stopPropagation();
            handleLogSession();
          }}
        >
          Log session
        </button>
      )}

      {showEventModal && (
        <EventModal 
          onClose={handleCloseModal} 
          selectedDate={selectedDateForEvent} 
          existingEvent={editingEvent}
          isRecurringInstance={editingIsRecurring}
          instanceDate={editingInstanceDate}
          defaultStartHour={defaultStartHour}
          readOnly={editingReadOnly}
        />
      )}
    </div>
  );
}
