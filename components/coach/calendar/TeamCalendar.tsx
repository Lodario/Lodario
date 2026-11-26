import { CALENDAR_HOURS as hours, getCoachWeekInitialHour } from '@/lib/calendar/schedule';
import { useCalendarViewport } from '@/hooks/useCalendarViewport';
import { getCoachCalendarEventColor, getCoachDraftOutline } from '@/lib/coach/calendarAppearance';
import { addDays, addWeeks, format, isSameDay, startOfWeek, subWeeks } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useMemo } from 'react';
import type { TeamCalendarItem } from '@/components/coach/calendar/types';
import { resolveCalendarOccurrence } from '@/lib/calendar/events';
import { CoachCalendarAgenda } from '@/components/coach/calendar/CoachCalendarAgenda';
import { usePersistedState } from '@/lib/usePersistedState';

interface TeamCalendarProps {
  items: TeamCalendarItem[];
  eventTypeColors?: Record<string, string>;
  className?: string;
  style?: CSSProperties;
  defaultOpeningHour?: 9 | 14;
  attendanceAction?: {
    isAvailable: (item: TeamCalendarItem, date: string) => boolean;
    onOpen: (item: TeamCalendarItem, date: string) => void;
  };
  selectedItemId?: string | null;
  onSelectItem?: (item: TeamCalendarItem, instanceDate: string) => void;
  onSelectEmptySlot?: (date: string, hour: number) => void;
}

interface ParsedCalendarItem extends TeamCalendarItem {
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

function computeOverlapGroups(events: ParsedCalendarItem[], maxCols: number): Map<string, EventLayout> {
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

function parseDayItems(items: TeamCalendarItem[], dateString: string): ParsedCalendarItem[] {
  const parsedItems: ParsedCalendarItem[] = [];

  items.forEach((item) => {
    const occurrence = resolveCalendarOccurrence(
      {
        date: item.date,
        startTime: item.startTime,
        endTime: item.endTime,
        startDate: item.startDate,
        endDate: item.endDate,
        kind: item.kind,
        title: item.title,
        description: item.description,
        eventTypeId: item.eventTypeId ?? item.type,
        recurrence: item.recurrence,
        recurrenceConfig: item.recurrenceConfig,
        recurrenceEndDate: item.recurrenceEndDate,
        excludedDates: item.excludedDates,
        overrides: item.overrides,
        anticipatedIntensity: item.anticipatedIntensity,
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

    parsedItems.push({
      ...item,
      layoutId: `${item.id}::${dateString}`,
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

  return parsedItems;
}

function WeekSchedule({
  currentDate,
  items,
  defaultOpeningHour,
  selectedItemId,
  onSelectItem,
  onSelectEmptySlot,
  eventTypeColors,
}: {
  currentDate: Date;
  items: TeamCalendarItem[];
  defaultOpeningHour: 9 | 14;
  selectedItemId?: string | null;
  onSelectItem?: TeamCalendarProps['onSelectItem'];
  onSelectEmptySlot?: (date: string, hour: number) => void;
  eventTypeColors: Record<string, string>;
}) {
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = useMemo(() => Array.from({ length: 7 }).map((_, index) => addDays(weekStart, index)), [weekStart]);

  const parsedByDay = useMemo(() => {
    return weekDays.map((day) => parseDayItems(items, format(day, 'yyyy-MM-dd')));
  }, [items, weekDays]);

  const initialHour = getCoachWeekInitialHour(parsedByDay.flat(), defaultOpeningHour);
  const scheduleRef = useCalendarViewport(format(weekStart, 'yyyy-MM-dd'), initialHour, true);

  const layoutsByDay = useMemo(() => parsedByDay.map((dayItems) => computeOverlapGroups(dayItems, 2)), [parsedByDay]);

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

        {parsedByDay.every((dayItems) => dayItems.length === 0) ? (
          <p className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-lg border border-[rgba(var(--design-neutral-rgb,255,255,255),0.1)] bg-[rgba(var(--surface-shell-rgb),0.92)] px-3 py-2 text-center text-xs text-gray-300 shadow-lg">
            No activities scheduled for this week.
          </p>
        ) : null}

        <div
          ref={scheduleRef}
          className="coach-week-hours min-h-0 flex-1 quiet-scroll overflow-y-auto"
          style={{ '--visible-calendar-hours': 24 - initialHour } as CSSProperties}
        >
          {hours.map((hour) => (
            <div key={hour} data-hour={hour} className="flex min-h-[40px] border-b border-[rgba(var(--design-neutral-rgb,255,255,255),0.05)]">
              <div className="w-10 shrink-0 pr-1 pt-1 text-right text-[10px] font-medium text-gray-500">
                {formatHourLabel(hour)}
              </div>
              <div className="grid flex-1 grid-cols-7">
                {weekDays.map((day, dayIndex) => {
                  const dayItems = parsedByDay[dayIndex];
                  const dateKey = format(day, 'yyyy-MM-dd');
                  const layout = layoutsByDay[dayIndex];
                  const itemsHere = dayItems.filter((item) =>
                    getHourCellCoverage(hour, item.startHour, item.startMinute, item.endHour, item.endMinute)
                  );
                  const startsHere = dayItems.filter((item) => item.startHour === hour);
                  const isCellEmpty = itemsHere.length === 0;

                  return (
                    <div
                      key={`${day.toISOString()}-${hour}`}
                      className="relative border-l border-[rgba(var(--design-neutral-rgb,255,255,255),0.06)]"
                      role={isCellEmpty && onSelectEmptySlot ? 'button' : undefined}
                      onClick={isCellEmpty && onSelectEmptySlot ? () => onSelectEmptySlot(dateKey, hour) : undefined}
                    >
                      {itemsHere.map((item) => {
                        const coverage = getHourCellCoverage(hour, item.startHour, item.startMinute, item.endHour, item.endMinute);
                        if (!coverage) return null;
                        const itemLayout = layout.get(item.layoutId);
                        const column = itemLayout?.column ?? 0;
                        const totalColumns = itemLayout?.totalColumns ?? 1;
                        const slotWidth = 100 / totalColumns;
                        const isSelected = selectedItemId === item.id;

                        return (
                          <div
                            key={`${item.layoutId}-${hour}`}
                            className={`absolute cursor-pointer ${
                              item.kind === 'task' ? 'border border-dashed border-white/30' : ''
                            } ${item.status === 'completed' ? 'opacity-45' : 'opacity-75'} ${isSelected ? 'ring-2 ring-[var(--accent-secondary)]' : ''}`}
                            style={{
                              backgroundColor: getCoachCalendarEventColor(item.type, item.renderedEventTypeId, eventTypeColors),

                              ...getCoachDraftOutline(item.isDraft),
                              top: `${coverage.top * 100}%`,
                              height: `${coverage.height * 100}%`,
                              left: totalColumns > 1 ? `${column * slotWidth}%` : '0',
                              width: totalColumns > 1 ? `${slotWidth}%` : '100%',
                            }}
                            onClick={(event) => {
                              event.stopPropagation();
                              onSelectItem?.(item, item.instanceDate);
                            }}
                          />
                        );
                      })}

                      {startsHere.map((item, index) => {
                        const coverage = getHourCellCoverage(hour, item.startHour, item.startMinute, item.endHour, item.endMinute);
                        if (!coverage) return null;
                        const itemLayout = layout.get(item.layoutId);
                        const column = itemLayout?.column ?? 0;
                        const totalColumns = itemLayout?.totalColumns ?? 1;
                        const slotWidth = 100 / totalColumns;
                        const stackedTop = `calc(${coverage.top * 100}% + ${index * 9}px)`;

                        return (
                          <button
                            key={`${item.layoutId}-title`}
                            type="button"
                            className="absolute z-10 truncate px-1 text-left text-[8px] font-semibold text-white"
                            style={{
                              top: stackedTop,
                              left: totalColumns > 1 ? `${column * slotWidth}%` : '0',
                              width: totalColumns > 1 ? `${slotWidth}%` : '100%',
                            }}
                            onClick={(event) => {
                              event.stopPropagation();
                              onSelectItem?.(item, item.instanceDate);
                            }}
                          >
                            {item.kind === 'task' ? `Task: ${item.renderedTitle}` : item.renderedTitle}{item.isDraft ? ' · Draft' : ''}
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

export function TeamCalendar({
  items,
  className,
  style,
  defaultOpeningHour = 14,
  attendanceAction,
  selectedItemId,
  onSelectItem,
  onSelectEmptySlot,
  eventTypeColors = {},
}: TeamCalendarProps) {
  const [storedView, setView] = usePersistedState<'Day' | 'Week' | 'Agenda'>('lodario:coach-team-calendar:view', 'Week');
  const view = storedView === 'Week' ? 'Week' : 'Agenda';
  const [currentDateKey, setCurrentDateKey] = usePersistedState('lodario:coach-team-calendar:date', format(new Date(), 'yyyy-MM-dd'));
  const currentDate = useMemo(() => new Date(`${currentDateKey}T00:00:00`), [currentDateKey]);

  const viewLabel =
    view === 'Week'
      ? `Week of ${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')}`
      : format(currentDate, 'MMM d, yyyy');

  return (
    <section className={`glass-card flex min-h-[620px] min-w-0 flex-col p-4 sm:p-5 xl:min-h-0 ${view === 'Week' ? 'coach-week-panel' : ''} ${className ?? ''}`} style={style}>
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
            entries={parseDayItems(items, currentDateKey).map(item => {
              return {
                id: item.layoutId,
                title: item.kind === 'task' ? `Task: ${item.renderedTitle}` : item.renderedTitle,
                description: item.renderedDescription,
                startTime: item.renderedStartTime,
                endTime: item.renderedEndTime,
                color: getCoachCalendarEventColor(item.type, item.renderedEventTypeId, eventTypeColors),
                isDraft: item.isDraft,
                selected: selectedItemId === item.id,
                onOpen: onSelectItem ? () => onSelectItem(item, item.instanceDate) : undefined,
                onViewAttendance: attendanceAction?.isAvailable(item, item.instanceDate)
                  ? () => attendanceAction.onOpen(item, item.instanceDate)
                  : undefined,
              };
            })}
            onSelectDate={setCurrentDateKey}
            onAdd={onSelectEmptySlot ? () => onSelectEmptySlot(currentDateKey, 9) : undefined}
          />
        ) : (
          <WeekSchedule
            currentDate={currentDate}
            items={items}
            defaultOpeningHour={defaultOpeningHour}
            selectedItemId={selectedItemId}
            onSelectItem={onSelectItem ?? attendanceAction?.onOpen}
            onSelectEmptySlot={onSelectEmptySlot}
            eventTypeColors={eventTypeColors}
          />
        )}
      </div>
    </section>
  );
}
