'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown, Dumbbell, Pencil } from 'lucide-react';
import { useData } from '../lib/DataContext';
import { Rating } from './logging/Rating';
import { BodyAreaSelector } from './logging/BodyAreaSelector';
import { SESSION_LABELS as sessionLabels, SESSION_CONTEXT, getTrainingBodyAreas, isConditioningSessionType, TRAINING_BODY_AREAS_ENABLED } from '../lib/session-types';
import { PainPanel } from './logging/PainPanel';
import { TrainingLog, SESSION_TYPES, SessionType, SprintingOption, TrainingBodyArea } from '../lib/types';
import { isAutomaticInjuryPainLevel } from '../lib/injury-status';
import { v4 as uuidv4 } from 'uuid';
import { getLoggableOccurrences, getPlayerOccurrences, type PlayerOccurrence } from '../lib/calendar/playerOccurrences';
import { getPreviousPain } from '../lib/previousPain';
import { format } from 'date-fns';
import { PUBLIC_BETA_FEATURES } from '../lib/betaScope.mjs';

interface TrainingFormProps {
  onSaved: (date?: string) => void;
  onDateChange?: (date: string) => void;
  selectedDate: string;
  initialValues?: Partial<TrainingLog>;
  calendarTitle?: string;
  calendarTime?: string;
}

const defaultPerformanceEnabled = (type: SessionType) => type === 'Team' || type === 'Match';
const eventSelectionEnabled = PUBLIC_BETA_FEATURES.trainingEventSelection;

export function TrainingForm({ onSaved, onDateChange, selectedDate, initialValues, calendarTitle, calendarTime }: TrainingFormProps) {
  const { saveTrainingLog, calendarEvents, customEventTypes, trainingLogs, wellnessLogs } = useData();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!eventSelectionEnabled) return;
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const [eventMenuOpen, setEventMenuOpen] = useState(false);
  const eventMenuId = useId();
  const [eventKey, setEventKey] = useState(initialValues?.calendarEventId ? `${initialValues.calendarEventId}:${initialValues.calendarEventDate || selectedDate}` : '');
  const [pickedEvent, setPickedEvent] = useState<PlayerOccurrence | undefined>();
  const initialOccurrence = useMemo(() => initialValues?.calendarEventId
    ? getPlayerOccurrences(calendarEvents, customEventTypes, initialValues.calendarEventDate || selectedDate).find(item => item.event.id === initialValues.calendarEventId)
    : undefined, [calendarEvents, customEventTypes, initialValues?.calendarEventId, initialValues?.calendarEventDate, selectedDate]);
  const eventOptions = useMemo(() => {
    if (!eventSelectionEnabled) return [];
    const options = getLoggableOccurrences(calendarEvents, customEventTypes, trainingLogs.filter(log => log.id !== initialValues?.id), now);
    // Keep the log's current occurrence selectable even after its logging window.
    if (initialOccurrence && !options.some(item => item.key === initialOccurrence.key)) options.push(initialOccurrence);
    return options.sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [calendarEvents, customEventTypes, trainingLogs, initialValues?.id, initialOccurrence, now]);
  const selectedEvent = eventOptions.find(item => item.key === eventKey) || (pickedEvent?.key === eventKey ? pickedEvent : undefined) || (initialOccurrence?.key === eventKey ? initialOccurrence : undefined);
  const previousPain = getPreviousPain(selectedEvent?.date || selectedDate, wellnessLogs, trainingLogs, { includeToday: true, excludeId: initialValues?.id });
  const [sessionType, setSessionType] = useState<SessionType>(initialValues?.sessionType || 'Team');
  const [duration, setDuration] = useState(initialValues?.duration ? String(initialValues.duration) : '');
  const [bodyAreas, setBodyAreas] = useState<TrainingBodyArea[]>([]);
  const logDate = selectedEvent?.date || initialValues?.date || selectedDate;
  useEffect(() => { onDateChange?.(logDate); }, [logDate, onDateChange]);
  const changeSessionType = (type: SessionType) => { setSessionType(type); setPerformanceEnabled(defaultPerformanceEnabled(type)); if (!isConditioningSessionType(type)) setBodyAreas([]); };
  const [distance, setDistance] = useState('');
  const [intensity, setIntensity] = useState(7);
  const [sprinting, setSprinting] = useState<SprintingOption>('no');
  const [performance, setPerformance] = useState(5);
  const [performanceEnabled, setPerformanceEnabled] = useState(defaultPerformanceEnabled(sessionType));
  const [painLevel, setPainLevel] = useState(0);
  const [painNotes, setPainNotes] = useState('');
  const [manualInjury, setManualInjury] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const typeMenuId = useId();
  const isEditing = !!initialValues?.id;
  const painActive = painLevel > 0;
  const isInjury = painActive && (manualInjury || isAutomaticInjuryPainLevel(painLevel));
  const hasCalendarContext = !!(calendarTitle || calendarTime) && sessionType === initialValues?.sessionType && (!initialValues?.calendarEventId || !!eventKey);

  useEffect(() => {
    const nextType = initialValues?.sessionType || 'Team';
    setSessionType(nextType);
    setBodyAreas(getTrainingBodyAreas(nextType, initialValues?.bodyAreas));
    setDuration(initialValues?.duration && initialValues.duration > 0 ? String(initialValues.duration) : '');
    setDistance(initialValues?.distance != null ? String(initialValues.distance) : '');
    setIntensity(initialValues?.intensity ?? 7);
    setSprinting(initialValues?.sprinting || 'no');
    setPerformance(initialValues?.performance ?? 5);
    setPerformanceEnabled(initialValues?.id ? initialValues.performance != null : defaultPerformanceEnabled(nextType));
    setPainLevel(initialValues?.painActive ? initialValues.painLevel ?? 0 : 0);
    setPainNotes(initialValues?.painNotes || '');
    setManualInjury(initialValues?.isInjury ?? false);
    setNotes(initialValues?.notes || '');
    setEventKey(initialValues?.calendarEventId ? `${initialValues.calendarEventId}:${initialValues.calendarEventDate || selectedDate}` : '');
    setPickedEvent(undefined);
  }, [initialValues, selectedDate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    const durationNum = Number(duration);
    if (!Number.isFinite(durationNum) || durationNum <= 0) {
      setError('Enter an actual duration greater than zero.');
      return;
    }
    const distanceNum = distance === '' ? undefined : Number(distance);
    if (distanceNum != null && (!Number.isFinite(distanceNum) || distanceNum < 0)) {
      setError('Enter a valid distance of zero or more.');
      return;
    }
    const log: TrainingLog = {
      id: initialValues?.id || uuidv4(), date: selectedEvent?.date || initialValues?.date || selectedDate,
      calendarEventId: eventKey ? selectedEvent?.event.id || initialValues?.calendarEventId : undefined,
      calendarEventDate: eventKey ? selectedEvent?.date || initialValues?.calendarEventDate : undefined,
      createdAt: initialValues?.createdAt || new Date().toISOString(),
      bodyAreas: TRAINING_BODY_AREAS_ENABLED ? getTrainingBodyAreas(sessionType, bodyAreas) : undefined,
      sessionType, duration: durationNum, distance: distanceNum, intensity, sprinting,
      performance: performanceEnabled ? performance : undefined,
      painActive, painLevel, painNotes: painActive ? painNotes : undefined, isInjury, notes,
    };
    setSaving(true);
    try {
      await saveTrainingLog(log);
      onSaved(log.date);
    } catch (error) {
      if (error instanceof Error && 'code' in error && ['BODY_AREAS_UNAVAILABLE', 'SESSION_ALREADY_LOGGED'].includes(String(error.code))) setError(error.message);
      else setError('Your session could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="log-form">
      <fieldset disabled={saving} className="log-form-fields">
        <section className="log-card log-session-card">
          <div className="log-session-heading">
            <Dumbbell size={30} />
            <div className="log-session-title"><strong>{selectedEvent?.title || (hasCalendarContext && calendarTitle ? calendarTitle : sessionLabels[sessionType])}</strong>{selectedEvent ? <small>{format(selectedEvent.start, 'EEE, MMM d')} · {selectedEvent.startTime}</small> : hasCalendarContext && <small>From your calendar</small>}</div>
            <div className="log-session-selectors">
              {eventSelectionEnabled && <button type="button" className="log-event-select" aria-expanded={eventMenuOpen} aria-controls={eventMenuId} aria-label="Select calendar event" onClick={() => { setEventMenuOpen(value => !value); setTypeMenuOpen(false); }}><span>Select event</span><ChevronDown size={18} className={eventMenuOpen ? 'is-open' : ''} /></button>}
              <button type="button" className="log-type-select" aria-expanded={typeMenuOpen} aria-controls={typeMenuId} aria-label="Select session type" title={`Current type: ${sessionLabels[sessionType]}`} onClick={() => { setTypeMenuOpen(value => !value); setEventMenuOpen(false); }}><span>Event type</span><ChevronDown size={18} className={typeMenuOpen ? 'is-open' : ''} /></button>
            </div>
          </div>
          {eventSelectionEnabled && <div id={eventMenuId} hidden={!eventMenuOpen} className="log-calendar-event-menu" role="group" aria-label="Recent and upcoming events">
            <button type="button" aria-pressed={!eventKey} onClick={() => { setEventKey(''); setEventMenuOpen(false); }}>Unscheduled session</button>
            {eventOptions.map(item => <button key={item.key} type="button" aria-pressed={item.key === eventKey} onClick={() => {
              setEventKey(item.key); setPickedEvent(item); changeSessionType(item.sessionType); setDuration(String(item.duration)); setPerformanceEnabled(defaultPerformanceEnabled(item.sessionType)); setEventMenuOpen(false);
            }}><strong>{item.title}</strong><small>{format(item.start, 'EEE, MMM d')} · {item.startTime} · {item.duration} min</small></button>)}
            {!eventOptions.length && <p>No unlogged activities in the past 24 hours or starting in the next hour.</p>}
          </div>}
          <div id={typeMenuId} hidden={!typeMenuOpen} className="log-session-menu" role="group" aria-label="Session type">
            {SESSION_TYPES.map(type => <button key={type} type="button" aria-pressed={sessionType === type} onClick={() => {
              changeSessionType(type); setTypeMenuOpen(false);
            }}><span>{sessionLabels[type]}</span>{SESSION_CONTEXT[type] && <small className="log-session-context">{SESSION_CONTEXT[type]}</small>}</button>)}
          </div>
          <label htmlFor="training-duration" className="log-duration-label">Actual duration</label>
          <div className="log-duration-options">
            {[30, 45, 60, 75, 90].map(minutes => <button key={minutes} type="button" aria-label={minutes + ' minutes'} aria-pressed={Number(duration) === minutes} onClick={() => setDuration(String(minutes))}>{minutes}</button>)}
            <span className="log-duration-custom"><input id="training-duration" type="number" min="0" step="any" inputMode="decimal" value={duration} placeholder="0" aria-label="Actual duration in minutes" onChange={event => setDuration(event.target.value)} /><span>min</span><Pencil size={13} aria-hidden="true" /></span>
          </div>
        </section>
        <section className="log-card log-effort-card">
          <Rating label="How hard did it feel?" value={intensity} onChange={setIntensity} numbered lowLabel="Easy" highLabel="Max effort" />
        </section>
        <section className="log-card log-performance-card">
          <div className="log-performance-control">
            <button type="button" role="switch" aria-checked={performanceEnabled} aria-label="Record personal performance" onClick={() => setPerformanceEnabled(value => !value)}>{performanceEnabled ? 'On' : 'Off'}</button>
          </div>
          {performanceEnabled ? <Rating label="How was your performance?" value={performance} onChange={setPerformance} color="#ff4d78" numbered lowLabel="Poor" highLabel="Excellent" />
            : <div className="log-performance-off"><h2>How was your performance?</h2><p>No performance rating recorded</p></div>}
        </section>
        {TRAINING_BODY_AREAS_ENABLED && isConditioningSessionType(sessionType) && <section className="log-card log-body-area-card" aria-label="Trained body areas"><BodyAreaSelector value={bodyAreas} onChange={setBodyAreas} /></section>}
        <section className="log-card log-sprinting-card">
          <h2>Sprinting</h2>
          <div className="log-sprinting-options" role="group" aria-label="Sprinting">
            {([{ value: 'no', label: 'None' }, { value: 'yes-90-95', label: '90–95%' }, { value: 'yes-100', label: '100%' }] as const).map(option => (
              <button key={option.value} type="button" aria-pressed={sprinting === option.value} onClick={() => setSprinting(option.value)}>{option.label}</button>
            ))}
          </div>
        </section>
        <PainPanel key={initialValues?.id || selectedEvent?.date || selectedDate} previousPain={isEditing ? undefined : previousPain} level={painLevel} onLevelChange={setPainLevel} notes={painNotes} onNotesChange={setPainNotes} injury={manualInjury} onInjuryChange={setManualInjury} />
        {error && <p className="log-error" role="alert">{error}</p>}
        <button type="submit" className="log-save-button">{saving ? 'Saving…' : isEditing ? 'Update session' : 'Save session'}</button>
        <details className="log-extra-details" open={notes || distance ? true : undefined}>
          <summary>Notes & distance <span>Optional</span></summary>
          <label htmlFor="training-distance" className="log-field-label">Distance (km)</label>
          <input id="training-distance" type="number" min="0" step="any" value={distance} onChange={event => setDistance(event.target.value)} className="log-input" />
          <label htmlFor="training-notes" className="log-field-label">Session notes</label>
          <textarea id="training-notes" value={notes} onChange={event => setNotes(event.target.value)} rows={2} className="log-input" />
        </details>
      </fieldset>
    </form>
  );
}
