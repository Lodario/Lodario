import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const modules = new Map();
function loadTypeScript(filename) {
  const absolute = path.resolve(root, filename);
  if (modules.has(absolute)) return modules.get(absolute).exports;
  const loaded = new Module(absolute);
  loaded.filename = absolute;
  loaded.paths = Module._nodeModulePaths(path.dirname(absolute));
  modules.set(absolute, loaded);
  const originalRequire = loaded.require.bind(loaded);
  loaded.require = specifier => {
    const local = specifier.startsWith('@/') ? path.join(root, specifier.slice(2))
      : specifier.startsWith('.') ? path.resolve(path.dirname(absolute), specifier) : null;
    if (local && fs.existsSync(`${local}.ts`)) return loadTypeScript(`${local}.ts`);
    return originalRequire(specifier);
  };
  loaded._compile(ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText, absolute);
  return loaded.exports;
}

const { calculateReadiness } = loadTypeScript('lib/readiness.ts');
const { buildPlayerReminders } = loadTypeScript('lib/player-reminders.ts');
const { getRecentUnloggedEvents, getRecentPainReport } = loadTypeScript('lib/logging-context.ts');
const { calculateSessionLoad, analyzeTrainingLoad } = loadTypeScript('lib/training-load.ts');
const { mapCalendarEventToSessionType } = loadTypeScript('lib/calendarLogSession.ts');
const { SESSION_TYPES } = loadTypeScript('lib/types.ts');
const { getTrainingBodyAreas } = loadTypeScript('lib/session-types.ts');
const log = { date: '2026-10-13', sleepTime: '23:00', wakeTime: '07:00', sleepDuration: 8, sleepQuality: 0, energy: 0, fatigue: 0, stress: 0, painActive: false, painLevel: 0 };

test('zero wellness values produce bounded readiness and represent no fatigue or stress', () => {
  const result = calculateReadiness(log, [log], 100, false, false, new Date('2026-10-13T12:00:00'));
  assert.equal(result.breakdown.energy, 0);
  assert.equal(result.breakdown.fatigue, 100);
  assert.equal(result.breakdown.stress, 100);
  for (const value of Object.values(result.breakdown)) assert.ok(value >= 0 && value <= 100);
  assert.ok(result.score >= 0 && result.score <= 100);
});

test('wellness reminders open the correct date directly in the full-screen form', () => {
  const reminders = buildPlayerReminders({ now: new Date('2026-10-13T12:00:00') });
  assert.equal(reminders.find(reminder => reminder.type === 'daily-wellness').action.href, '/log/wellness?date=2026-10-13');
  assert.equal(reminders.find(reminder => reminder.type === 'missed-wellness').action.href, '/log/wellness?date=2026-10-12');
});

test('session reminders preserve occurrence time, title, type and planned duration', () => {
  const reminders = buildPlayerReminders({
    now: new Date('2026-10-13T20:30:00'), wellnessLogs: { '2026-10-13': log, '2026-10-12': log },
    calendarEvents: [{ id: 'synthetic-session', eventTypeId: 'team-training', title: 'Team training', start: '2026-10-13T19:00:00', end: '2026-10-13T20:15:00', recurrence: 'none' }],
    customEventTypes: [{ id: 'team-training', name: 'Team training', color: '#ffd43b', isActivity: true }],
  });
  const session = reminders.find(reminder => reminder.action?.label === 'Log session');
  assert.ok(session);
  const query = new URL(session.action.href, 'https://lodario.example').searchParams;
  assert.equal(query.get('date'), '2026-10-13');
  assert.equal(query.get('time'), '19:00');
  assert.equal(query.get('title'), 'Team training');
  assert.equal(query.get('sessionType'), 'Team');
  assert.equal(query.get('duration'), '75');
  assert.equal(query.get('eventId'), 'synthetic-session');
});

const activity = (id, start, extra = {}) => ({
  id, eventTypeId: 'team-training', title: id, start,
  end: start.slice(0, 11) + '23:59:00', recurrence: 'none', ...extra,
});
const session = (id, date, extra = {}) => ({
  id, date, sessionType: 'Team', duration: 60, intensity: 7, sprinting: 'no',
  painActive: false, ...extra,
});

test('recent events use inclusive start-time boundaries and chronological ordering', () => {
  const events = [
    activity('too-late', '2026-10-16T14:01:00'),
    activity('future-boundary', '2026-10-16T14:00:00'),
    activity('now', '2026-10-16T12:00:00'),
    activity('past-boundary', '2026-10-15T12:00:00'),
    activity('too-old', '2026-10-15T11:59:00'),
    activity('school', '2026-10-16T10:00:00', { eventTypeId: 'school' }),
    activity('task', '2026-10-16T10:00:00', { recurrenceConfig: { meta: { kind: 'task' } } }),
    activity('draft', '2026-10-16T10:00:00', { recurrenceConfig: { meta: { published: false } } }),
    activity('custom-activity', '2026-10-16T11:00:00', { eventTypeId: 'custom' }),
  ];
  const result = getRecentUnloggedEvents(events, [{ id: 'custom', name: 'Mobility', isActivity: true }], [], new Date('2026-10-16T12:00:00'));
  assert.deepEqual(result.map(item => item.event.id), ['past-boundary', 'custom-activity', 'now', 'future-boundary']);
  assert.deepEqual(getRecentUnloggedEvents([], [], [], new Date('2026-10-16T12:00:00')), []);
});

test('calendar links distinguish two same-type sessions and recurring instances', () => {
  const events = [activity('first', '2026-10-16T09:00:00'), activity('second', '2026-10-16T11:00:00')];
  const linked = session('log', '2026-10-16', { calendarEventId: 'second', calendarEventDate: '2026-10-16' });
  assert.deepEqual(getRecentUnloggedEvents(events, [], [linked], new Date('2026-10-16T12:00:00')).map(item => item.event.id), ['first']);
  const recurring = activity('daily', '2026-10-14T13:00:00', { recurrence: 'daily', end: '2026-10-14T14:00:00' });
  const logs = [session('yesterday', '2026-10-15', { calendarEventId: 'daily', calendarEventDate: '2026-10-15' })];
  assert.deepEqual(getRecentUnloggedEvents([recurring], [], logs, new Date('2026-10-16T12:00:00')).map(item => item.instanceDate), ['2026-10-16']);
});

test('a legacy log consumes only one session of its type', () => {
  const events = [activity('first', '2026-10-16T09:00:00'), activity('second', '2026-10-16T11:00:00')];
  const result = getRecentUnloggedEvents(events, [], [session('legacy', '2026-10-16')], new Date('2026-10-16T12:00:00'));
  assert.deepEqual(result.map(item => item.event.id), ['second']);
});

test('event selection respects recurrence exclusions, end dates and overridden times/types', () => {
  const recurring = activity('daily', '2026-10-14T13:00:00', { recurrence: 'daily', end: '2026-10-14T14:00:00' });
  const now = new Date('2026-10-16T12:00:00');
  assert.deepEqual(getRecentUnloggedEvents([{ ...recurring, excludedDates: ['2026-10-15', '2026-10-16'] }], [], [], now), []);
  assert.deepEqual(getRecentUnloggedEvents([{ ...recurring, recurrenceEndDate: '2026-10-14' }], [], [], now), []);
  const result = getRecentUnloggedEvents([{ ...recurring, excludedDates: ['2026-10-15'], overrides: {
    '2026-10-16': { title: 'Strength session', eventTypeId: 'gym', start: '2026-10-16T11:30:00', end: '2026-10-16T12:15:00' },
  } }], [], [], now);
  assert.equal(result.length, 1);
  assert.equal(result[0].sessionType, 'Gym');
  assert.equal(result[0].title, 'Strength session');
  assert.equal(result[0].durationMinutes, 45);
});

test('recent event window crosses midnight and overnight sessions retain their start date', () => {
  const result = getRecentUnloggedEvents([
    activity('overnight', '2026-10-16T23:00:00', { end: '2026-10-17T00:30:00' }),
    activity('tomorrow', '2026-10-17T01:00:00', { end: '2026-10-17T02:00:00' }),
  ], [], [], new Date('2026-10-16T23:30:00'));
  assert.deepEqual(result.map(item => item.instanceDate), ['2026-10-16', '2026-10-17']);
  assert.equal(result[0].durationMinutes, 90);
});

test('pain follow-up offers yesterday or day-before wellness details and injury classification', () => {
  const wellness = { ...log, date: '2026-10-14', painActive: true, painLevel: 3, painNotes: 'Left ankle' };
  assert.deepEqual(getRecentPainReport({ [wellness.date]: wellness }, [], '2026-10-16', 'wellness'), {
    key: 'wellness:2026-10-14', level: 3, notes: 'Left ankle', injury: false,
  });
  for (const extra of [{ isInjury: true }, { painLevel: 6 }]) {
    assert.equal(getRecentPainReport({ [wellness.date]: { ...wellness, ...extra } }, [], '2026-10-16', 'training').injury, true);
  }
  assert.equal(getRecentPainReport({ [wellness.date]: wellness }, [], '2026-10-17', 'wellness'), null);
});

test('pain follow-up uses the latest session and never resurfaces a cleared report', () => {
  const wellness = { ...log, date: '2026-10-15', painActive: true, painLevel: 3, painNotes: 'Ankle' };
  const morning = { ...wellness, date: '2026-10-16' };
  const sessions = [
    session('first', '2026-10-15', { painActive: true, painLevel: 5, painNotes: 'Knee', createdAt: '2026-10-15T14:00:00Z' }),
    session('last', '2026-10-15', { painActive: true, painLevel: 2, painNotes: 'Calf', createdAt: '2026-10-15T18:00:00Z' }),
  ];
  assert.equal(getRecentPainReport({ [wellness.date]: wellness }, sessions, '2026-10-16', 'wellness').notes, 'Calf');
  assert.equal(getRecentPainReport({ [morning.date]: morning }, sessions, '2026-10-16', 'training').notes, 'Ankle');
  const cleared = session('cleared', '2026-10-16', { createdAt: '2026-10-16T10:00:00Z' });
  assert.equal(getRecentPainReport({ [morning.date]: morning }, [...sessions, cleared], '2026-10-16', 'training'), null);
  assert.equal(getRecentPainReport({}, [session('old', '2026-10-14', { painActive: true, painLevel: 2 })], '2026-10-16', 'wellness'), null);
  assert.equal(getRecentPainReport({ '2026-10-15': { ...wellness, painActive: false } }, [], '2026-10-16', 'wellness'), null);
});

test('conditioning estimates preserve duration and effort scaling in one whole-body load', () => {
  const conditioning = ['Cardio', 'Gym', 'HIIT', 'InjuryPrevention'];
  const expectedLoads = { Cardio: 225, Gym: 247.5, HIIT: 270, InjuryPrevention: 191.25 };
  const logs = conditioning.map(sessionType => session(sessionType, '2026-10-16', { sessionType, intensity: 5, duration: 45 }));
  for (const log of logs) {
    const expected = expectedLoads[log.sessionType];
    assert.ok(Math.abs(calculateSessionLoad(log) - expected) < 1e-9);
    assert.ok(Math.abs(calculateSessionLoad({ ...log, duration: 90 }) - expected * 2) < 1e-9);
    assert.ok(Math.abs(calculateSessionLoad({ ...log, intensity: 2 }) - expected * 0.4) < 1e-9);
  }
  assert.equal(analyzeTrainingLoad(logs, [], new Date('2026-10-16T12:00:00')).sevenDayLoad, 933.75);
  // A former Other session is readable, without pretending it was prevention work.
  assert.equal(calculateSessionLoad(session('legacy', '2026-10-16', { sessionType: 'Other', duration: 45, intensity: 5 })), 225);
  assert.ok(!SESSION_TYPES.includes('Other'));
  assert.deepEqual(SESSION_TYPES.slice(-4), conditioning);
});

test('conditioning and sprint adjustments compose once and remain modest', () => {
  const explosive = session('explosive', '2026-10-16', { sessionType: 'HIIT', duration: 100, intensity: 5 });
  assert.equal(calculateSessionLoad(explosive), 600);
  assert.ok(Math.abs(calculateSessionLoad({ ...explosive, sprinting: 'yes-90-95' }) - 672) < 1e-9);
  assert.equal(calculateSessionLoad({ ...explosive, sprinting: 'yes-100' }), 750);
  for (const sessionType of ['Cardio', 'Gym', 'HIIT', 'InjuryPrevention']) {
    const log = { ...explosive, sessionType };
    const factor = calculateSessionLoad(log) / 500;
    assert.ok(factor >= 0.85 && factor <= 1.2);
    assert.ok(calculateSessionLoad({ ...log, sprinting: 'yes-100' }) / 500 <= 1.5);
  }
});

test('body-area tags accept multiple choices only for the four conditioning categories and do not change load', () => {
  for (const sessionType of ['Cardio', 'Gym', 'HIIT', 'InjuryPrevention']) {
    assert.deepEqual(getTrainingBodyAreas(sessionType, ['lower-body', 'upper-body', 'core', 'core', 'unknown']), ['upper-body', 'core', 'lower-body']);
    assert.deepEqual(getTrainingBodyAreas(sessionType, ['core']), ['core']);
    const log = session(sessionType, '2026-10-16', { sessionType });
    assert.equal(calculateSessionLoad({ ...log, bodyAreas: ['upper-body', 'core', 'lower-body'] }), calculateSessionLoad(log));
  }
  for (const sessionType of ['Solo', 'Partner', 'Team', 'Match', 'Other']) {
    assert.deepEqual(getTrainingBodyAreas(sessionType, ['upper-body', 'core']), []);
  }
  for (const value of [undefined, null, 'core', {}, []]) {
    assert.deepEqual(getTrainingBodyAreas('Gym', value), []);
  }
});

test('calendar categories recognise control and explosive work without overwriting explicit types from title words', () => {
  assert.equal(mapCalendarEventToSessionType('injury-prevention', [], 'Balance and bands'), 'InjuryPrevention');
  assert.equal(mapCalendarEventToSessionType('custom', [{ id: 'custom', name: 'Injury prevention', isActivity: true }]), 'InjuryPrevention');
  assert.equal(mapCalendarEventToSessionType('custom', [], 'Plyometric jumps'), 'HIIT');
  assert.equal(mapCalendarEventToSessionType('custom', [], 'Endurance session'), 'Cardio');
  assert.equal(mapCalendarEventToSessionType('team-training', [], 'Team prehab and strength'), 'Team');
  assert.equal(mapCalendarEventToSessionType('gym', [], 'Gym with partner'), 'Gym');
  const available = getRecentUnloggedEvents([activity('control', '2026-10-16T11:00:00', { eventTypeId: 'injury-prevention' })], [], [], new Date('2026-10-16T12:00:00'));
  assert.equal(available.length, 1);
  assert.equal(available[0].sessionType, 'InjuryPrevention');
});
