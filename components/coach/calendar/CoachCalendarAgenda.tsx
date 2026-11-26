import { useId, useState } from 'react';
import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import { ChevronDown, Clock3, Plus, UserRound } from 'lucide-react';
import { getCoachDraftOutline } from '@/lib/coach/calendarAppearance';

interface AgendaEntry {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  color: string;
  isDraft?: boolean;
  playerCreated?: boolean;
  selected?: boolean;
  onOpen?: () => void;
  onViewAttendance?: () => void;
}

interface Props {
  date: Date;
  entries: AgendaEntry[];
  onSelectDate: (date: string) => void;
  onAdd?: () => void;
}

export function CoachCalendarAgenda({ date, entries, onSelectDate, onAdd }: Props) {
  const today = new Date();
  const monday = startOfWeek(date, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const ordered = [...entries].sort((a, b) => a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title));

  return (
    <div className="coach-calendar-agenda flex h-full min-h-0 flex-col">
      <div className="agenda-days" role="group" aria-label="Days of the week">
        {days.map(day => {
          const key = format(day, 'yyyy-MM-dd');
          return (
            <button key={key} type="button" aria-label={format(day, 'EEEE, MMMM d')}
              aria-pressed={isSameDay(day, date)} aria-current={isSameDay(day, today) ? 'date' : undefined}
              onClick={() => onSelectDate(key)}>
              <span>{format(day, 'EEE')}</span><strong>{format(day, 'd')}</strong>
            </button>
          );
        })}
      </div>
      <div className="agenda-heading">
        <h2>{isSameDay(date, today) ? "Today's schedule" : format(date, 'EEEE, MMM d')}</h2>
        <span>{entries.length} {entries.length === 1 ? 'item' : 'items'}</span>
      </div>
      <div className="agenda-events quiet-scroll min-h-0 overflow-y-auto">
        {ordered.map(entry => <CoachAgendaCard key={entry.id} entry={entry} />)}
        {!entries.length && (
          <div className="agenda-empty">
            <p>No events scheduled for this day.</p>
            {onAdd && <button type="button" onClick={onAdd}><Plus size={16} />Add event</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function CoachAgendaCard({ entry }: { entry: AgendaEntry }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const canExpand = Boolean(entry.description || entry.onOpen || entry.onViewAttendance);
  const heading = (
    <span className="agenda-event-copy">
      <strong>{entry.title}{entry.isDraft ? ' · Draft' : ''}</strong>
      <span><Clock3 size={12} />{entry.startTime}–{entry.endTime}</span>
    </span>
  );
  const playerMarker = entry.playerCreated && <span title="Player-created session"><UserRound size={14} aria-label="Player-created session" /></span>;

  return (
    <article className="agenda-event" data-selected={entry.selected} style={{
      borderLeftColor: entry.color,
      ...(entry.playerCreated ? {
        border: `2px solid ${entry.color}`,
        background: `color-mix(in srgb, ${entry.color} 45%, var(--card-bg))`,
      } : {}),
      ...getCoachDraftOutline(entry.isDraft),
    }}>
      <div className="agenda-event-row">
        {canExpand ? (
          <button type="button" className="agenda-event-toggle" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
            {heading}{playerMarker}<ChevronDown size={17} className={open ? 'is-open' : ''} />
          </button>
        ) : (
          <div className="agenda-event-toggle">{heading}{playerMarker}</div>
        )}
      </div>
      {canExpand && (
        <div id={detailsId} hidden={!open} className="agenda-event-details">
          {entry.description && <p className="agenda-event-description">{entry.description}</p>}
          {(entry.onOpen || entry.onViewAttendance) && (
            <div className="agenda-event-actions">
              {entry.onOpen && <button type="button" onClick={entry.onOpen}>{entry.isDraft ? 'Review draft' : 'Event details'}</button>}
              {entry.onViewAttendance && <button type="button" onClick={entry.onViewAttendance}>View attendance</button>}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
