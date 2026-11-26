import { CALENDAR_HOURS as hours, getCoachWeekInitialHour } from '@/lib/calendar/schedule';
import { useCalendarViewport } from '@/hooks/useCalendarViewport';
import { getCoachCalendarEventColor, getCoachPlayerEventAppearance } from '@/lib/coach/calendarAppearance';
import { addDays, addWeeks, format, isSameDay, startOfWeek, subWeeks } from 'date-fns';
import { ChevronLeft, ChevronRight, ClipboardCheck, Pencil, UserRound, X } from 'lucide-react';
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { PlayerCalendarEvent } from '@/components/coach/players/types';
import { resolveCalendarOccurrence } from '@/lib/calendar/events';
import { CoachCalendarAgenda } from '@/components/coach/calendar/CoachCalendarAgenda';
import { usePersistedState } from '@/lib/usePersistedState';

interface PlayerCalendarProps {
  events: PlayerCalendarEvent[];
  eventTypeColors?: Record<string, string>;
  className?: string;
  onEditEvent?: (occurrence: SelectedOccurrence) => void;
  attendanceAction?: {
    isAvailable: (occurrence: SelectedOccurrence) => boolean;
    onOpen: (occurrence: SelectedOccurrence) => void;
  };
}

interface ParsedEvent extends PlayerCalendarEvent {
  layoutId: string;
  instanceDate: string;
  renderedTitle: string;
  renderedDescription?: string;
  renderedEventTypeId: string;
  renderedStartTime: string;
  renderedEndTime: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

interface EventLayout {
  column: number;
  totalColumns: number;
}

export interface SelectedOccurrence {
  event: PlayerCalendarEvent;
  instanceDate: string;
  title: string;
  description?: string;
  eventTypeId: string;
  startTime: string;
  endTime: string;
}


function parseTime(timeStr: string): { hour: number; minute: number } {
  const [hourValue = '0', minuteValue = '0'] = timeStr.split(':');
  return {
    hour: Number.parseInt(hourValue, 10),
    minute: Number.parseInt(minuteValue, 10),
  };
}

function formatHourLabel(hour: number) {
  if (hour === 0) return '12a';
  if (hour < 12) return `${hour}a`;
  if (hour === 12) return '12p';
  return `${hour - 12}p`;
}

function getHourCellCoverage(
  cellHour: number,
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number
): { top: number; height: number } | null {
  const cellStart = cellHour * 60;
  const cellEnd = (cellHour + 1) * 60;
  const eventStart = startHour * 60 + startMinute;
  const eventEnd = endHour * 60 + endMinute;

  if (eventEnd <= cellStart || eventStart >= cellEnd) return null;

  const overlapStart = Math.max(eventStart, cellStart);
  const overlapEnd = Math.min(eventEnd, cellEnd);
  const top = (overlapStart - cellStart) / 60;
  const height = (overlapEnd - overlapStart) / 60;

  return { top, height };
}

function computeOverlapGroups(events: ParsedEvent[], maxCols: number): Map<string, EventLayout> {
  const result = new Map<string, EventLayout>();
  if (!events.length) return result;

  const intervals = events
    .map((event) => ({
      id: event.layoutId,
      start: event.startHour * 60 + event.startMinute,
      end: event.endHour * 60 + event.endMinute,
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const clusters: typeof intervals[] = [];
  let currentCluster = [intervals[0]];
  let clusterEnd = intervals[0].end;

  for (let index = 1; index < intervals.length; index += 1) {
    const interval = intervals[index];
    if (interval.start < clusterEnd) {
      currentCluster.push(interval);
      clusterEnd = Math.max(clusterEnd, interval.end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [interval];
      clusterEnd = interval.end;
    }
  }
  clusters.push(currentCluster);

  clusters.forEach((cluster) => {
    const totalColumns = Math.min(cluster.length, maxCols);
    cluster.forEach((interval, index) => {
      const column = Math.min(index, maxCols - 1);
      result.set(interval.id, { column, totalColumns });
    });
  });

  return result;
}

function parseDayEvents(events: PlayerCalendarEvent[], dateString: string): ParsedEvent[] {
  const parsedEvents: ParsedEvent[] = [];

  events.forEach((event) => {
    if (!event.visibleInCoachPlayerCalendar) return;
    if (event.isDraft && !event.coachManaged) return;

    const occurrence = resolveCalendarOccurrence(
      {
        date: event.date,
        startTime: event.startTime,
        endTime: event.endTime,
        startDate: event.startDate,
        endDate: event.endDate,
        kind: event.kind ?? 'event',
        title: event.title,
        description: event.description,
        eventTypeId: event.eventTypeId ?? event.type,
        recurrence: event.recurrence,
        recurrenceConfig: event.recurrenceConfig,
        recurrenceEndDate: event.recurrenceEndDate,
        excludedDates: event.excludedDates,
        overrides: event.overrides,
        anticipatedIntensity: event.anticipatedIntensity,
      },
      dateString
    );

    if (!occurrence) return;

    const parsedStart = parseTime(occurrence.startTime);
    const parsedEnd = parseTime(occurrence.endTime);
    const startTotal = parsedStart.hour * 60 + parsedStart.minute;
    let endTotal = parsedEnd.hour * 60 + parsedEnd.minute;
    if (endTotal <= startTotal) {
      endTotal = startTotal + 60;
    }

    parsedEvents.push({
      ...event,
      layoutId: `${event.id}::${dateString}`,
      instanceDate: dateString,
      renderedTitle: occurrence.title,
      renderedDescription: occurrence.description,
      renderedEventTypeId: occurrence.eventTypeId,
      renderedStartTime: occurrence.startTime,
      renderedEndTime: occurrence.endTime,
      startHour: Math.floor(startTotal / 60),
      startMinute: startTotal % 60,
      endHour: Math.floor(endTotal / 60),
      endMinute: endTotal % 60,
    });
  });

  return parsedEvents;
}

function getRecurrenceLabel(event: PlayerCalendarEvent): string {
  const recurrence = event.recurrence ?? 'none';
  if (recurrence === 'none') return 'Once';
  if (recurrence === 'daily') return 'Daily';
  if (recurrence === 'weekly') return `Weekly (${(event.recurrenceConfig?.days ?? []).join(', ') || 'Custom'})`;
  return `Monthly (${(event.recurrenceConfig?.monthDays ?? []).join(', ') || 'Custom'})`;
}

export function PlayerEventDetailsModal({
  occurrence,
  onClose,
  onEdit,
  onViewAttendance,
}: {
  occurrence: SelectedOccurrence;
  onClose: () => void;
  onEdit?: (occurrence: SelectedOccurrence) => void;
  onViewAttendance?: () => void;
}) {
  const event = occurrence.event;
  const canEdit = event.coachManaged === true && Boolean(onEdit);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]">
      <div className="w-full max-w-md rounded-2xl border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[var(--background)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] px-4 py-3">
          <h3 className="text-sm font-semibold text-white">{event.isDraft ? 'Draft Event Details' : 'Event Details'}</h3>
          <div className="flex items-center gap-2">
            {onViewAttendance && (
              <button type="button" onClick={onViewAttendance}
                className="inline-flex items-center gap-1 rounded-full border border-[rgba(var(--accent-primary-rgb),0.38)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                <ClipboardCheck size={14} />Attendance
              </button>
            )}
            {canEdit ? (
              <button
                type="button"
                onClick={() => onEdit?.(occurrence)}
                className="inline-flex items-center rounded-full bg-[rgba(var(--design-neutral-rgb,255,255,255),0.05)] p-1.5 text-gray-300 transition-colors hover:text-white"
                aria-label={event.isDraft ? 'Review draft' : 'Edit event'}
              >
                <Pencil size={16} />
                {event.isDraft ? <span className="ml-1 text-xs font-semibold">Review draft</span> : null}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[rgba(var(--design-neutral-rgb,255,255,255),0.05)] p-1.5 text-gray-300 transition-colors hover:text-white"
              aria-label="Close event details"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="space-y-3 px-4 py-4 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-gray-400">Title</p>
            <p className="mt-1 font-semibold text-white">{occurrence.title}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-400">Type</p>
              <p className="mt-1 capitalize text-white">{event.type}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-400">Assignment</p>
              <p className="mt-1 capitalize text-white">{event.assignmentScope === 'team' ? 'Team' : 'Individual'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-400">Date</p>
              <p className="mt-1 text-white">{occurrence.instanceDate}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-400">Time</p>
              <p className="mt-1 text-white">
                {occurrence.startTime} - {occurrence.endTime}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-400">Recurrence</p>
              <p className="mt-1 text-white">{getRecurrenceLabel(event)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-400">Intensity</p>
              <p className="mt-1 text-white">{event.anticipatedIntensity ?? '--'}</p>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wide text-gray-400">Description</p>
            <p className="mt-1 whitespace-pre-wrap text-gray-200">{occurrence.description || 'No description provided.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function WeekSchedule({
  currentDate,
  events,
  defaultOpeningHour,
  onSelectOccurrence,
  eventTypeColors,
}: {
  currentDate: Date;
  events: PlayerCalendarEvent[];
  defaultOpeningHour: 9 | 14;
  onSelectOccurrence: (occurrence: SelectedOccurrence, click: { x: number; y: number }) => void;
  eventTypeColors: Record<string, string>;
}) {
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = useMemo(() => Array.from({ length: 7 }).map((_, index) => addDays(weekStart, index)), [weekStart]);

  const parsedByDay = useMemo(() => {
    return weekDays.map((day) => parseDayEvents(events, format(day, 'yyyy-MM-dd')));
  }, [events, weekDays]);

  const initialHour = getCoachWeekInitialHour(parsedByDay.flat(), defaultOpeningHour);
  const scheduleRef = useCalendarViewport(format(weekStart, 'yyyy-MM-dd'), initialHour, true);

  const layoutsByDay = useMemo(() => parsedByDay.map((dayEvents) => computeOverlapGroups(dayEvents, 2)), [parsedByDay]);

  return (
    <div className="h-full min-h-0 overflow-x-auto">
      <div className="relative flex h-full min-h-0 min-w-[560px] flex-col overflow-hidden rounded-xl md:min-w-0 border border-[rgba(var(--design-neutral-rgb,255,255,255),0.08)]">
        <div className="flex border-b border-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.03)]">
          <div className="w-10 shrink-0" />
          <div className="grid flex-1 grid-cols-7">
            {weekDays.map((day) => {
              const today = isSameDay(day, new Date());
              return (
                <div key={day.toISOString()} className="border-l border-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] py-2 text-center">
                  <p className="text-[10px] uppercase text-gray-400">
                    {format(day, 'EEE')}
                  </p>
                  <p className={`text-sm font-semibold ${today ? 'coach-calendar-current-number text-[var(--accent-primary)]' : 'text-white'}`}>
                    {format(day, 'd')}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {parsedByDay.every((dayEvents) => dayEvents.length === 0) ? (
          <p className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--surface-shell-rgb),0.92)] px-3 py-2 text-center text-xs text-gray-300 shadow-lg">
            No activities scheduled for this week.
          </p>
        ) : null}

        <div ref={scheduleRef} className="coach-week-hours min-h-0 flex-1 quiet-scroll overflow-y-auto"
          style={{ '--visible-calendar-hours': 24 - initialHour } as CSSProperties}>
          {hours.map((hour) => (
            <div key={hour} data-hour={hour} className="flex min-h-[40px] border-b border-[rgba(var(--design-neutral-rgb,255,255,255),0.05)]">
              <div className="w-10 shrink-0 pr-1 pt-1 text-right text-[10px] font-medium text-gray-500">
                {formatHourLabel(hour)}
              </div>
              <div className="grid flex-1 grid-cols-7">
                {weekDays.map((day, dayIndex) => {
                  const dayEvents = parsedByDay[dayIndex];
                  const layout = layoutsByDay[dayIndex];
                  const eventsHere = dayEvents.filter((event) =>
                    getHourCellCoverage(hour, event.startHour, event.startMinute, event.endHour, event.endMinute)
                  );
                  const startsHere = dayEvents.filter((event) => event.startHour === hour);

                  return (
                    <div key={`${day.toISOString()}-${hour}`} className="relative border-l border-[rgba(var(--design-neutral-rgb,255,255,255),0.06)]">
                      {eventsHere.map((event) => {
                        const coverage = getHourCellCoverage(hour, event.startHour, event.startMinute, event.endHour, event.endMinute);
                        if (!coverage) return null;
                        const eventLayout = layout.get(event.layoutId);
                        const column = eventLayout?.column ?? 0;
                        const totalColumns = eventLayout?.totalColumns ?? 1;
                        const slotWidth = 100 / totalColumns;

                        return (
                          <div
                            key={`${event.layoutId}-${hour}`}
                            className={`absolute cursor-pointer ${event.isDraft ? 'opacity-75' : 'opacity-100'}`}
                            style={{
                              ...getCoachPlayerEventAppearance(event, hour, getCoachCalendarEventColor(event.type, event.renderedEventTypeId, eventTypeColors)),
                              top: `${coverage.top * 100}%`,
                              height: `${coverage.height * 100}%`,
                              left: totalColumns > 1 ? `${column * slotWidth}%` : '0',
                              width: totalColumns > 1 ? `${slotWidth}%` : '100%',
                            }}
                            onClick={(clickEvent) =>
                              onSelectOccurrence({
                                event,
                                instanceDate: event.instanceDate,
                                title: event.renderedTitle,
                                description: event.renderedDescription,
                                eventTypeId: event.renderedEventTypeId,
                                startTime: `${String(event.startHour).padStart(2, '0')}:${String(event.startMinute).padStart(2, '0')}`,
                                endTime: `${String(event.endHour).padStart(2, '0')}:${String(event.endMinute).padStart(2, '0')}`,
                              }, { x: clickEvent.clientX, y: clickEvent.clientY })
                            }
                          />
                        );
                      })}

                      {startsHere.map((event, index) => {
                        const coverage = getHourCellCoverage(hour, event.startHour, event.startMinute, event.endHour, event.endMinute);
                        if (!coverage) return null;
                        const eventLayout = layout.get(event.layoutId);
                        const column = eventLayout?.column ?? 0;
                        const totalColumns = eventLayout?.totalColumns ?? 1;
                        const slotWidth = 100 / totalColumns;
                        const stackedTop = `calc(${coverage.top * 100}% + ${index * 9}px)`;

                        return (
                          <button
                            key={`${event.layoutId}-title`}
                            type="button"
                            className="absolute z-10 flex items-center gap-1 px-1 text-left text-[8px] font-semibold text-white"
                            style={{
                              top: stackedTop,
                              left: totalColumns > 1 ? `${column * slotWidth}%` : '0',
                              width: totalColumns > 1 ? `${slotWidth}%` : '100%',
                            }}
                            onClick={(clickEvent) =>
                              onSelectOccurrence({
                                event,
                                instanceDate: event.instanceDate,
                                title: event.renderedTitle,
                                description: event.renderedDescription,
                                eventTypeId: event.renderedEventTypeId,
                                startTime: `${String(event.startHour).padStart(2, '0')}:${String(event.startMinute).padStart(2, '0')}`,
                                endTime: `${String(event.endHour).padStart(2, '0')}:${String(event.endMinute).padStart(2, '0')}`,
                              }, { x: clickEvent.clientX, y: clickEvent.clientY })
                            }
                          >
                            <span className="min-w-0 truncate">{event.renderedTitle}{event.isDraft ? ' · Draft' : ''}</span>
                      {event.coachManaged !== true ? (
                        <span title="Player-created session" className="ml-auto shrink-0 text-[var(--foreground)]">
                          <UserRound size={10} aria-hidden="true" />
                        </span>
                      ) : null}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PlayerCalendar({ events, eventTypeColors = {}, className, onEditEvent, attendanceAction }: PlayerCalendarProps) {
  const [storedView, setView] = usePersistedState<'Day' | 'Week' | 'Agenda'>('lodario:coach-player-calendar:view', 'Week');
  const view = storedView === 'Week' ? 'Week' : 'Agenda';
  const [currentDateKey, setCurrentDateKey] = usePersistedState('lodario:coach-player-calendar:date', format(new Date(), 'yyyy-MM-dd'));
  const currentDate = useMemo(() => new Date(`${currentDateKey}T00:00:00`), [currentDateKey]);
  const [selectedOccurrenceRef, setSelectedOccurrenceRef] = usePersistedState<{ eventId: string; instanceDate: string } | null>('lodario:coach-player-calendar:open-event', null);
  const selectedOccurrence = useMemo<SelectedOccurrence | null>(() => {
    if (!selectedOccurrenceRef) return null;
    const event = events.find((candidate) => candidate.id === selectedOccurrenceRef.eventId);
    if (!event) return null;
    const occurrence = resolveCalendarOccurrence(
      {
        date: event.date,
        startTime: event.startTime,
        endTime: event.endTime,
        startDate: event.startDate,
        endDate: event.endDate,
        kind: event.kind ?? 'event',
        title: event.title,
        description: event.description,
        eventTypeId: event.eventTypeId ?? event.type,
        recurrence: event.recurrence,
        recurrenceConfig: event.recurrenceConfig,
        recurrenceEndDate: event.recurrenceEndDate,
        excludedDates: event.excludedDates,
        overrides: event.overrides,
        anticipatedIntensity: event.anticipatedIntensity,
      },
      selectedOccurrenceRef.instanceDate
    );
    if (!occurrence) return null;
    return {
      event,
      instanceDate: selectedOccurrenceRef.instanceDate,
      title: occurrence.title,
      description: occurrence.description,
      eventTypeId: occurrence.eventTypeId,
      startTime: occurrence.startTime,
      endTime: occurrence.endTime,
    };
  }, [events, selectedOccurrenceRef]);

  const viewLabel = view === 'Week' ? `Week of ${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')}` : format(currentDate, 'MMM d, yyyy');
  const handleSelectOccurrence = (occurrence: SelectedOccurrence) => {
    setSelectedOccurrenceRef({ eventId: occurrence.event.id, instanceDate: occurrence.instanceDate });
  };

  return (
    <section className={`glass-card flex min-h-[620px] min-w-0 flex-col p-4 sm:p-5 ${view === 'Week' ? 'coach-week-panel' : ''} ${className ?? ''}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[rgba(var(--design-neutral-rgb,255,255,255),0.12)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.05)] p-1">
          {(['Agenda', 'Week'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={view === mode}
              onClick={() => setView(mode)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                view === mode ? 'bg-[var(--card-bg)] text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] bg-[rgba(var(--design-neutral-rgb,255,255,255),0.04)] px-2 py-1">
          <button
            type="button"
            onClick={() => setCurrentDateKey(format(subWeeks(currentDate, 1), 'yyyy-MM-dd'))}
            className="rounded-full p-1.5 text-gray-300 transition-colors hover:bg-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] hover:text-white"
            aria-label="Previous week"
          >
            <ChevronLeft size={16} />
          </button>
          <p className="min-w-[148px] text-center text-xs font-semibold text-white">{viewLabel}</p>
          <button
            type="button"
            onClick={() => setCurrentDateKey(format(addWeeks(currentDate, 1), 'yyyy-MM-dd'))}
            className="rounded-full p-1.5 text-gray-300 transition-colors hover:bg-[rgba(var(--design-neutral-rgb,255,255,255),0.08)] hover:text-white"
            aria-label="Next week"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="min-h-0 min-w-0 flex-1">
        {view === 'Agenda' ? (
          <CoachCalendarAgenda
            date={currentDate}
            entries={parseDayEvents(events, currentDateKey).map(event => {
              const occurrence: SelectedOccurrence = {
                event,
                instanceDate: event.instanceDate,
                title: event.renderedTitle,
                description: event.renderedDescription,
                eventTypeId: event.renderedEventTypeId,
                startTime: event.renderedStartTime,
                endTime: event.renderedEndTime,
              };
              return {
                id: event.layoutId,
                ...occurrence,
                color: getCoachCalendarEventColor(event.type, event.renderedEventTypeId, eventTypeColors),
                isDraft: event.isDraft,
                playerCreated: event.coachManaged !== true,
                onOpen: () => handleSelectOccurrence(occurrence),
                onViewAttendance: attendanceAction?.isAvailable(occurrence)
                  ? () => attendanceAction.onOpen(occurrence)
                  : undefined,
              };
            })}
            onSelectDate={setCurrentDateKey}
          />
        ) : (
          <WeekSchedule
            currentDate={currentDate}
            events={events}
            defaultOpeningHour={onEditEvent ? 9 : 14}
            onSelectOccurrence={handleSelectOccurrence}
            eventTypeColors={eventTypeColors}
          />
        )}
      </div>

      {selectedOccurrence ? (
        <PlayerEventDetailsModal
          occurrence={selectedOccurrence}
          onClose={() => setSelectedOccurrenceRef(null)}
          onViewAttendance={attendanceAction?.isAvailable(selectedOccurrence) ? () => {
            setSelectedOccurrenceRef(null);
            attendanceAction.onOpen(selectedOccurrence);
          } : undefined}
          onEdit={(occurrence) => {
            setSelectedOccurrenceRef(null);
            onEditEvent?.(occurrence);
          }}
        />
      ) : null}
    </section>
  );
}
