'use client';

import { ChevronLeft } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addDays, format, isValid, parseISO } from 'date-fns';
import { TrainingForm } from '@/components/TrainingForm';
import { WellnessForm } from '@/components/WellnessForm';
import { SESSION_TYPES, type TrainingLog } from '@/lib/types';
import { useData } from '@/lib/DataContext';
import { useMemo, useState } from 'react';

export function LoggingScreen({ kind }: { kind: 'wellness' | 'training' }) {
  const router = useRouter();
  const params = useSearchParams();
  const { trainingLogs, calendarEvents, isLoading } = useData();
  const dateParam = params.get('date');
  const today = format(new Date(), 'yyyy-MM-dd');
  const latestDate = kind === 'training' && (params.get('eventId') || params.get('edit')) ? format(addDays(new Date(), 1), 'yyyy-MM-dd') : today;
  const selectedDate = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && isValid(parseISO(dateParam)) && dateParam <= latestDate ? dateParam : today;
  const sessionType = params.get('sessionType');
  const requestedSessionType = SESSION_TYPES.find(type => type === sessionType) ?? (sessionType === 'Other' ? 'Other' : undefined);
  const duration = Number(params.get('duration'));
  const eventDate = params.get('eventDate');
  const editId = params.get('edit');
  const existingLog = trainingLogs.find(log => log.id === editId);
  const calendarEventId = params.get('eventId');
  const linkedEventId = calendarEvents.some(event => event.id === calendarEventId) ? calendarEventId || undefined : undefined;
  const [displayDate, setDisplayDate] = useState(selectedDate);
  const initialValues = useMemo<Partial<TrainingLog>>(() => existingLog || {
    sessionType: requestedSessionType,
    duration: Number.isFinite(duration) && duration > 0 ? duration : undefined,
    calendarEventId: linkedEventId,
    calendarEventDate: linkedEventId ? (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate) && isValid(parseISO(eventDate)) ? eventDate : selectedDate) : undefined,
  }, [existingLog, requestedSessionType, duration, linkedEventId, selectedDate, eventDate]);
  const timeParam = params.get('time');
  const time = timeParam && /^([01]\d|2[0-3]):[0-5]\d$/.test(timeParam) ? timeParam : null;
  const calendarTitle = params.get('title')?.slice(0, 120) || undefined;
  const activeDate = kind === 'training' ? displayDate : selectedDate;
  const returnHref = `/log?date=${activeDate}`;
  const onSaved = (date = selectedDate) => router.replace(`/log?date=${date}&saved=${kind}`);
  return (
    <div className="logging-screen">
      <header className="logging-header">
        <button type="button" aria-label="Back to activity log" onClick={() => router.push(returnHref)}><ChevronLeft size={28} /></button>
        <div>
          <h1>{kind === 'wellness' ? 'Morning check-in' : editId ? 'Edit training' : 'Log training'}</h1>
          <p>{activeDate === today ? 'Today' : format(parseISO(activeDate), 'EEE, MMM d')}</p>
        </div>
      </header>
      {isLoading ? <p className="log-loading" role="status">Loading your log…</p>
        : editId && !existingLog ? <p className="log-error" role="alert">This session could not be found. Go back to select a session.</p>
        : kind === 'wellness'
          ? <WellnessForm selectedDate={selectedDate} onSaved={onSaved} />
          : <TrainingForm selectedDate={selectedDate} initialValues={initialValues} calendarTitle={editId ? undefined : calendarTitle} calendarTime={editId ? undefined : time || undefined} onDateChange={setDisplayDate} onSaved={onSaved} />}
    </div>
  );
}
