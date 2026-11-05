import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import { format, subDays } from 'date-fns';
import ts from 'typescript';

test('body-area controls stay hidden and no selections are submitted for conditioning types', async () => {
  for (const sessionType of ['Cardio', 'Gym', 'HIIT', 'InjuryPrevention']) {
    let saved;
    const h = harness({ ...defaultData, wellnessLogs: {}, saveTrainingLog: async log => { saved = log; } });
    const { TrainingForm } = h.load('components/TrainingForm.tsx');
    const tree = h.render(TrainingForm, { selectedDate: '2026-11-05', initialValues: { sessionType, duration: 60, bodyAreas: ['core'] }, onSaved() {} });
    assert.equal(elements(tree, node => node.type?.name === 'BodyAreaSelector').length, 0);
    await tree.props.onSubmit({ preventDefault() {} });
    assert.equal(saved.sessionType, sessionType);
    assert.equal(saved.bodyAreas, undefined);
  }
});

test('saved body-area feature can be explicitly enabled with event selection and clears hidden areas for football sessions', async t => {
  const originalWindow = globalThis.window;
  globalThis.window = { setInterval: () => 0, clearInterval() {} };
  t.after(() => { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow; });
  const now = new Date();
  const start = new Date(now.getTime() - 7200000);
  const end = new Date(now.getTime() - 3600000);
  const occurrenceDate = format(start, 'yyyy-MM-dd');
  let saved;
  const h = harness({ ...defaultData, wellnessLogs: {}, trainingLogs: [], calendarEvents: [
    { ...event, id: 'integrated-gym', eventTypeId: 'gym', title: 'Integrated strength',
      start: format(start, "yyyy-MM-dd'T'HH:mm"), end: format(end, "yyyy-MM-dd'T'HH:mm") },
  ], saveTrainingLog: async log => { saved = log; } });
  h.load('lib/session-types.ts').TRAINING_BODY_AREAS_ENABLED = true;
  const { TrainingForm } = h.load('components/TrainingForm.tsx');
  const props = { selectedDate: format(now, 'yyyy-MM-dd'), onSaved() {} };
  const render = () => h.render(TrainingForm, props);
  let tree = render(); h.flush(); tree = render();
  elements(tree, node => node.props?.['aria-label'] === 'Select calendar event')[0].props.onClick();
  tree = render();
  elements(tree, node => node.type === 'button' && text(node).includes('Integrated strength'))[0].props.onClick();
  tree = render();
  const bodyAreaControl = elements(tree, node => node.type?.name === 'BodyAreaSelector')[0];
  assert.ok(bodyAreaControl);
  bodyAreaControl.props.onChange(['core', 'lower-body']);
  tree = render();
  await tree.props.onSubmit({ preventDefault() {} });
  assert.equal(saved.calendarEventId, 'integrated-gym');
  assert.equal(saved.calendarEventDate, occurrenceDate);
  assert.equal(saved.date, occurrenceDate);
  assert.equal(saved.sessionType, 'Gym');
  assert.deepEqual(saved.bodyAreas, ['core', 'lower-body']);
  elements(tree, node => node.props?.['aria-label'] === 'Select session type')[0].props.onClick();
  tree = render();
  elements(tree, node => node.type === 'button' && text(node) === 'Team training')[0].props.onClick();
  tree = render();
  assert.equal(elements(tree, node => node.type?.name === 'BodyAreaSelector').length, 0);
  await tree.props.onSubmit({ preventDefault() {} });
  assert.equal(saved.sessionType, 'Team');
  assert.deepEqual(saved.bodyAreas, []);
});

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);

// Run component handlers and effects with persistent hook state, without a database or browser.
function harness(data = {}, overrides = {}) {
  let cursor = 0;
  let slots = [];
  const componentSlots = new Map();
  let effects = [];
  const changed = (before, after) => !before || !after || after.some((value, i) => !Object.is(value, before[i]));
  const hooks = {
    ...React,
    useState(initial) {
      const index = cursor++;
      const stateSlots = slots;
      if (!(index in stateSlots)) stateSlots[index] = typeof initial === 'function' ? initial() : initial;
      return [stateSlots[index], value => { stateSlots[index] = typeof value === 'function' ? value(stateSlots[index]) : value; }];
    },
    useId() { return hooks.useState(() => 'id-' + cursor)[0]; },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps); },
    useRef(initial) {
      const index = cursor++;
      return slots[index] ??= { current: initial };
    },
    useMemo(compute, deps) {
      const index = cursor++;
      if (changed(slots[index]?.deps, deps)) slots[index] = { value: compute(), deps };
      return slots[index].value;
    },
    useEffect(effect, deps) {
      const index = cursor++;
      if (changed(slots[index], deps)) { slots[index] = deps; effects.push(effect); }
    },
  };
  const mocks = {
    react: hooks,
    '@/lib/DataContext': { useData: () => data },
    '@/lib/AuthContext': { useAuth: () => ({ user: { id: 'player' } }) },
    '@/lib/calendar/attendance': { getPlayerRsvpTargetFromCalendarEvent: () => null },
    '@/components/calendar/PlayerRsvpControl': { PlayerRsvpControl: () => null },
    '@/lib/usePersistedState': { usePersistedState: (_key, initial) => hooks.useState(initial) },
    'next/navigation': { useRouter: () => ({ push() {}, replace() {} }), useSearchParams: () => new URLSearchParams() },
    uuid: { v4: () => 'new-id' },
    ...overrides,
  };
  const modules = new Map();
  function load(filename) {
    const absolute = path.resolve(root, filename);
    if (modules.has(absolute)) return modules.get(absolute).exports;
    const loaded = new Module(absolute);
    loaded.filename = absolute;
    loaded.paths = Module._nodeModulePaths(path.dirname(absolute));
    modules.set(absolute, loaded);
    loaded.require = name => {
      if (name in mocks) return mocks[name];
      const local = name.startsWith('@/') ? path.join(root, name.slice(2))
        : name.startsWith('.') ? path.resolve(path.dirname(absolute), name) : null;
      if (local) {
        const alias = '@/' + path.relative(root, local).replaceAll('\\', '/');
        if (alias in mocks) return mocks[alias];
        const target = [local, `${local}.ts`, `${local}.tsx`].find(file => fs.existsSync(file) && fs.statSync(file).isFile());
        if (target) return load(target);
      }
      return require(name);
    };
    loaded._compile(ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText, absolute);
    return loaded.exports;
  }
  return {
    load,
    render(Component, props = {}) {
      if (!componentSlots.has(Component)) componentSlots.set(Component, []);
      slots = componentSlots.get(Component);
      cursor = 0;
      return Component(props);
    },
    flush() { const pending = effects; effects = []; pending.forEach(effect => effect()); },
  };
}

function elements(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(child => elements(child, predicate));
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...elements(tree.props?.children, predicate)];
}
function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join('');
  return typeof tree === 'object' && tree ? text(tree.props?.children) : String(tree ?? '');
}

function scrollContainer(rowHeight = 40) {
  return {
    scrollTop: 0,
    querySelector(selector) {
      const hour = Number(selector.match(/data-hour="(\d+)"/)[1]);
      return { offsetTop: 60 + hour * rowHeight };
    },
  };
}

function assertFullDay(tree) {
  assert.deepEqual(elements(tree, node => node.props?.['data-hour'] !== undefined).map(node => node.props['data-hour']),
    Array.from({ length: 24 }, (_, hour) => hour));
}

const event = {
  id: 'practice', eventTypeId: 'training', title: 'Team practice',
  start: '2026-10-28T15:00:00', end: '2026-10-28T16:30:00', recurrence: 'none',
  recurrenceConfig: { meta: { coachManaged: true, coachId: 'coach' } },
};
const defaultData = { calendarEvents: [event], calendarEventColorOverrides: [], customEventTypes: [], trainingLogs: [] };

test('initial reference is one hour before the earliest event, capped at 2pm, with all 24 hours retained', () => {
  const { CALENDAR_HOURS, getCalendarInitialHour } = harness().load('lib/calendar/schedule.ts');
  assert.deepEqual(CALENDAR_HOURS, Array.from({ length: 24 }, (_, hour) => hour));
  assert.equal(getCalendarInitialHour([{ startHour: 15 }, { startHour: 21 }]), 14);
  assert.equal(getCalendarInitialHour([{ startHour: 22 }]), 14);
  assert.equal(getCalendarInitialHour([{ startHour: 5 }, { startHour: 21 }]), 4);
  assert.equal(getCalendarInitialHour([{ startHour: 0 }]), 0);
  assert.equal(getCalendarInitialHour([]), 6);
  assert.equal(getCalendarInitialHour([{ startHour: NaN }]), 6);
});

test('long press preserves weekly scroll position across recreated dates and opening/closing actions', () => {
  const h = harness(defaultData);
  const { CalendarWeek } = h.load('components/CalendarWeek.tsx');
  let prompt;
  const props = () => ({ currentDate: new Date('2026-10-28T00:00:00'), onEventLongPress: value => { prompt = value; } });
  let tree = h.render(CalendarWeek, props());
  const scroller = elements(tree, node => node.props?.className?.includes('overflow-y-auto'))[0];
  const container = scrollContainer();
  scroller.ref.current = container;
  h.flush();
  assert.equal(container.scrollTop, 14 * 40);
  container.scrollTop = 160;
  const previousWindow = globalThis.window;
  let timer;
  globalThis.window = { setTimeout: callback => { timer = callback; return 1; }, clearTimeout() {} };
  try {
    elements(tree, node => !!node.props?.onPointerDown)[0].props.onPointerDown({ clientX: 100, clientY: 300 });
    timer();
    assert.equal(prompt.time, '15:00');
    tree = h.render(CalendarWeek, props());
    h.flush();
    assert.equal(container.scrollTop, 160);
    h.render(CalendarWeek, props());
    h.flush();
    assert.equal(container.scrollTop, 160);
    assertFullDay(tree);
    h.render(CalendarWeek, { ...props(), currentDate: new Date('2026-11-04T00:00:00') });
    h.flush();
    assert.equal(container.scrollTop, 6 * 40);
  } finally { if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow; }
});

test('weekly scroll reference uses recurrence overrides and excludes skipped occurrences', () => {
  const recurring = { ...event, recurrence: 'weekly', recurrenceConfig: { days: [3] },
    overrides: { '2026-10-28': { start: '2026-10-28T21:00', end: '2026-10-28T22:00' } } };
  const data = { ...defaultData, calendarEvents: [recurring] };
  const h = harness(data);
  const { CalendarWeek } = h.load('components/CalendarWeek.tsx');
  const render = () => h.render(CalendarWeek, { currentDate: new Date('2026-10-28T00:00:00') });
  const tree = render();
  assertFullDay(tree);
  const container = scrollContainer();
  elements(tree, node => node.props?.className?.includes('overflow-y-auto'))[0].ref.current = container;
  h.flush();
  assert.equal(container.scrollTop, 14 * 40);
  data.calendarEvents = [{ ...recurring, overrides: { '2026-10-28': { start: '2026-10-28T05:00', end: '2026-10-28T06:00' } } }];
  assertFullDay(render());
  h.flush();
  assert.equal(container.scrollTop, 4 * 40);
  data.calendarEvents = [{ ...recurring, excludedDates: ['2026-10-28'] }];
  assertFullDay(render());
  h.flush();
  assert.equal(container.scrollTop, 6 * 40);
});

test('player Agenda replaces Day with seven selectable dates and expandable occurrence details', () => {
  const h = harness(defaultData);
  const Page = h.load('app/calendar/page.tsx').default;
  let page = h.render(Page);
  assert.equal(elements(page, node => node.type === 'button' && text(node) === 'Day').length, 0);
  elements(page, node => node.type === 'button' && text(node) === 'Agenda')[0].props.onClick();
  page = h.render(Page);
  const agenda = elements(page, node => node.type?.name === 'CalendarAgenda')[0];
  const tree = h.render(agenda.type, { ...agenda.props, currentDate: new Date('2026-10-28T12:00:00') });
  const days = elements(tree, node => node.props?.['aria-label'] === 'Days of the week')[0];
  assert.equal(elements(days, node => node.type === 'button').length, 7);
  elements(days, node => node.type === 'button')[0].props.onClick();
  assert.equal(elements(h.render(Page), node => node.type?.name === 'CalendarAgenda')[0].props.currentDate.getDate(), 26);
  const event = elements(tree, node => node.type?.name === 'AgendaEvent')[0];
  let card = h.render(event.type, event.props);
  const toggle = elements(card, node => node.props?.['aria-expanded'] === false)[0];
  toggle.props.onClick();
  card = h.render(event.type, event.props);
  assert.equal(elements(card, node => node.props?.['aria-expanded'] === true).length, 1);
  assert.equal(elements(card, node => node.props?.className === 'agenda-event-details')[0].props.hidden, false);
});
for (const [filename, exportName, collection] of [
  ['components/coach/calendar/TeamCalendar.tsx', 'TeamCalendar', 'items'],
  ['components/coach/players/PlayerCalendar.tsx', 'PlayerCalendar', 'events'],
]) {
  test(`${exportName} day and week use occurrence hours and preserve event type colours`, () => {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const h = harness();
    const Component = h.load(filename)[exportName];
    const props = { [collection]: [{ id: 'custom', title: 'Practice', type: 'training', eventTypeId: 'custom-practice', date,
      startTime: '15:00', endTime: '16:00', kind: 'event', visibleInCoachPlayerCalendar: true }], eventTypeColors: { 'custom-practice': '#845ef7' } };
    const parent = h.render(Component, props);
    const schedules = elements(parent, node => ['DaySchedule', 'WeekSchedule'].includes(node.type?.name));
    assert.equal(schedules.length, 2);
    for (const schedule of schedules) {
      const tree = h.render(schedule.type, schedule.props);
      assertFullDay(tree);
      assert.ok(elements(tree, node => node.props?.style?.backgroundColor?.includes('#845ef7')).length);
      const container = scrollContainer();
      elements(tree, node => node.props?.className?.includes('overflow-y-auto'))[0].ref.current = container;
      h.flush();
      assert.equal(container.scrollTop, 14 * 40);
      container.scrollTop = 80;
      h.render(schedule.type, { ...schedule.props, ...(schedule.props.currentDate ? { currentDate: new Date(today) } : { date: new Date(today) }) });
      h.flush();
      assert.equal(container.scrollTop, 80);
    }
  });
}

test('details picker and calendar agree on saved colour, precedence, and unknown coach types', () => {
  const data = { ...defaultData, calendarEventColorOverrides: [{ scope: 'event', eventId: event.id, color: '#845ef7' }] };
  const h = harness(data);
  const { resolveCalendarEventColor } = h.load('lib/calendar/colorOverrides.ts');
  const { CalendarWeek } = h.load('components/CalendarWeek.tsx');
  const calendar = h.render(CalendarWeek, { currentDate: new Date('2026-10-28T00:00:00') });
  assert.ok(elements(calendar, node => !!node.props?.onPointerDown).every(node => node.props.style.backgroundColor === '#845ef7'));
  const modalHarness = harness(data);
  const modal = modalHarness.render(modalHarness.load('components/EventModal.tsx').EventModal, { existingEvent: event, instanceDate: '2026-10-28', readOnly: true });
  assert.equal(elements(modal, node => node.type === 'input' && node.props.type === 'color')[0].props.value, '#845ef7');
  const overrides = [
    { scope: 'coach', coachId: 'coach', color: '#111111' },
    { scope: 'event_type', coachId: 'coach', eventTypeId: 'training', color: '#222222' },
    { scope: 'event', eventId: event.id, color: '#333333' },
  ];
  assert.equal(resolveCalendarEventColor(event, 'training', overrides, []), '#333333');
  assert.equal(resolveCalendarEventColor(event, 'training', overrides.slice(0, 2), []), '#222222');
  assert.equal(resolveCalendarEventColor(event, 'training', overrides.slice(0, 1), []), '#111111');
  assert.equal(resolveCalendarEventColor(event, 'training', [], []), '#845ef7');
  assert.equal(resolveCalendarEventColor({ ...event, color: '#abcdef' }, 'training', [], []), '#abcdef');
});

test('delete closes the options menu and offers equal-width delete/cancel actions without deleting early', () => {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const deleted = [];
  const h = harness({ wellnessLogs: {}, trainingLogs: [{ id: 'log', date, sessionType: 'Gym', duration: 90, intensity: 5 }], deleteTrainingLog: id => deleted.push(id) });
  const Page = h.load('app/log/page.tsx').default;
  const render = () => h.render(Page);
  let tree = render();
  elements(tree, node => node.props?.['aria-label'] === 'Training log options')[0].props.onClick();
  tree = render();
  elements(tree, node => node.type === 'button' && text(node).trim() === 'Delete')[0].props.onClick();
  tree = render();
  assert.equal(elements(tree, node => node.type === 'button' && text(node).trim() === 'Delete').length, 0);
  const actions = elements(tree, node => node.props?.className === 'grid grid-cols-2 gap-2' && text(node).includes('Delete Log'))[0];
  assert.ok(actions);
  assert.deepEqual(deleted, []);
  const buttons = elements(actions, node => node.type === 'button');
  assert.equal(text(buttons[0]).trim(), 'Delete Log');
  assert.equal(text(buttons[1]).trim(), 'Cancel');
  assert.match(buttons[1].props.className, /bg-gray-700/);
  buttons[1].props.onClick();
  assert.equal(elements(render(), node => node.type === 'button' && text(node).trim() === 'Delete Log').length, 0);
  assert.deepEqual(deleted, []);
  elements(render(), node => node.props?.['aria-label'] === 'Training log options')[0].props.onClick();
  elements(render(), node => node.type === 'button' && text(node).trim() === 'Delete')[0].props.onClick();
  elements(render(), node => node.type === 'button' && text(node).trim() === 'Delete Log')[0].props.onClick();
  assert.deepEqual(deleted, ['log']);
  assert.equal(elements(render(), node => node.type === 'button' && text(node).trim() === 'Delete Log').length, 0);
});

test('loggable event window includes boundaries, ongoing and overnight activities, and excludes logged, cancelled and non-activity occurrences', () => {
  const { getLoggableOccurrences } = harness().load('lib/calendar/playerOccurrences.ts');
  const now = new Date('2026-10-29T12:00:00');
  const make = (id, start, end, extra = {}) => ({ id, eventTypeId: 'training', title: id, recurrence: 'none', start, end, ...extra });
  const events = [
    make('boundary-past', '2026-10-28T11:00', '2026-10-28T12:00'),
    make('too-old', '2026-10-28T10:00', '2026-10-28T11:59'),
    make('boundary-future', '2026-10-29T13:00', '2026-10-29T14:00'),
    make('too-future', '2026-10-29T13:01', '2026-10-29T14:00'),
    make('ongoing', '2026-10-29T11:00', '2026-10-29T12:30'),
    make('overnight', '2026-10-28T23:00', '2026-10-29T01:00'),
    make('logged', '2026-10-29T09:00', '2026-10-29T10:00'),
    make('meeting', '2026-10-29T09:00', '2026-10-29T10:00', { eventTypeId: 'meeting' }),
    make('cancelled', '2026-10-29T09:00', '2026-10-29T10:00', { excludedDates: ['2026-10-29'] }),
    make('recurring', '2026-10-01T08:00', '2026-10-01T09:00', { recurrence: 'weekly', recurrenceConfig: { days: [4] }, overrides: { '2026-10-29': { start: '2026-10-29T12:30', end: '2026-10-29T14:00', eventTypeId: 'gym', title: 'Strength' } } }),
  ];
  const logs = [{ calendarEventId: 'logged', calendarEventDate: '2026-10-29', date: '2026-10-29', sessionType: 'Team' }];
  const results = getLoggableOccurrences(events, [], logs, now);
  assert.deepEqual(new Set(results.map(item => item.event.id)), new Set(['boundary-past', 'boundary-future', 'ongoing', 'overnight', 'recurring']));
  assert.equal(results.find(item => item.event.id === 'overnight').duration, 120);
  assert.equal(results.find(item => item.event.id === 'recurring').sessionType, 'Gym');
  assert.equal(results.find(item => item.event.id === 'recurring').duration, 90);
  assert.equal(getLoggableOccurrences([make('midnight', '2026-10-30T00:15', '2026-10-30T01:00')], [], [], new Date('2026-10-29T23:30')).length, 1);
});

test('previous pain comes from yesterday wellness or training, with today included for new sessions', () => {
  const { getPreviousPain } = harness().load('lib/previousPain.ts');
  const wellness = { '2026-10-28': { date: '2026-10-28', painActive: true, painLevel: 3, isInjury: true, painNotes: 'Ankle' } };
  assert.deepEqual(getPreviousPain('2026-10-29', wellness, []), { level: 3, injury: true, notes: 'Ankle' });
  assert.equal(getPreviousPain('2026-10-30', wellness, []), undefined);
  const training = [{ id: 'last', date: '2026-10-29', painActive: true, painLevel: 2 }];
  assert.equal(getPreviousPain('2026-10-29', wellness, training, { includeToday: true }).level, 2);
  assert.equal(getPreviousPain('2026-10-29', {}, training, { includeToday: true, excludeId: 'last' }), undefined);
});

test('prior-pain switch defaults off, copies pain without opening the panel, and preserves edits when toggled', () => {
  const h = harness();
  const { PainPanel } = h.load('components/logging/PainPanel.tsx');
  let level = 0, notes = '', injury = false;
  const props = () => ({ level, notes, injury, previousPain: { level: 3, notes: 'Left ankle', injury: true }, onLevelChange: value => { level = value; }, onNotesChange: value => { notes = value; }, onInjuryChange: value => { injury = value; } });
  const render = () => h.render(PainPanel, props());
  let tree = render(); h.flush();
  assert.match(text(tree), /Are you still feeling pain\?/);
  assert.equal(elements(tree, node => node.props?.role === 'switch')[0].props['aria-checked'], false);
  elements(tree, node => node.props?.role === 'switch')[0].props.onClick();
  tree = render(); h.flush();
  assert.equal(level, 3); assert.equal(notes, 'Left ankle'); assert.equal(injury, true);
  assert.equal(elements(tree, node => node.props?.['aria-expanded'] === false).length, 1);
  elements(tree, node => node.props?.className === 'log-pain-toggle')[0].props.onClick();
  tree = render();
  assert.equal(elements(tree, node => node.props?.['aria-expanded'] === true).length, 1);
  level = 2; tree = render(); h.flush();
  elements(tree, node => node.props?.role === 'switch')[0].props.onClick();
  tree = render(); h.flush(); assert.equal(level, 0);
  elements(tree, node => node.props?.role === 'switch')[0].props.onClick();
  assert.equal(level, 2);
});

test('selecting a calendar event fills type and duration and saves its occurrence date and identity', async () => {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const start = new Date(today.getTime() - 2 * 3600000);
  const end = new Date(today.getTime() - 3600000);
  const stamp = value => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}T${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
  let saved;
  const h = harness({ ...defaultData, wellnessLogs: {}, calendarEvents: [{ ...event, id: 'gym', eventTypeId: 'gym', title: 'Strength session', start: stamp(start), end: stamp(end) }], saveTrainingLog: async log => { saved = log; } }, { '@/lib/betaScope.mjs': { PUBLIC_BETA_FEATURES: { trainingEventSelection: true } } });
  const { TrainingForm } = h.load('components/TrainingForm.tsx');
  const render = () => h.render(TrainingForm, { selectedDate: date, onSaved() {} });
  let tree = render();
  elements(tree, node => node.type === 'button' && text(node).includes('Strength session'))[0].props.onClick();
  tree = render();
  assert.equal(elements(tree, node => node.props?.id === 'training-duration')[0].props.value, '60');
  await tree.props.onSubmit({ preventDefault() {} });
  assert.equal(saved.sessionType, 'Gym'); assert.equal(saved.duration, 60);
  assert.equal(saved.calendarEventId, 'gym'); assert.equal(saved.calendarEventDate, stamp(start).split('T')[0]);
  assert.equal(saved.date, stamp(start).split('T')[0]); assert.equal(saved.painActive, false);
});

test('paused event selection hides its controls for new and edited logs while preserving saved links', async () => {
  const date = '2026-10-29';
  for (const initialValues of [undefined, { id: 'existing', date, sessionType: 'Team', duration: 60, calendarEventId: 'practice', calendarEventDate: date }]) {
    let saved;
    const h = harness({ ...defaultData, wellnessLogs: {}, saveTrainingLog: async log => { saved = log; } }, { '@/lib/betaScope.mjs': { PUBLIC_BETA_FEATURES: { trainingEventSelection: false } } });
    const { TrainingForm } = h.load('components/TrainingForm.tsx');
    const tree = h.render(TrainingForm, { selectedDate: date, initialValues, onSaved() {} });
    assert.equal(elements(tree, node => node.props?.['aria-label'] === 'Select calendar event').length, 0);
    assert.equal(elements(tree, node => node.props?.className === 'log-calendar-event-menu').length, 0);
    assert.equal(elements(tree, node => node.props?.['aria-label'] === 'Select session type').length, 1);
    if (initialValues) {
      await tree.props.onSubmit({ preventDefault() {} });
      assert.equal(saved.id, 'existing');
      assert.equal(saved.calendarEventId, 'practice');
      assert.equal(saved.calendarEventDate, date);
    }
  }
});

for (const previouslyLinked of [false, true]) {
  test(`enabled event selection can relink an edited ${previouslyLinked ? 'event-linked' : 'unscheduled'} session`, async () => {
    const now = new Date();
    const date = format(now, 'yyyy-MM-dd');
    const oldDate = format(subDays(now, 2), 'yyyy-MM-dd');
    const start = new Date(now.getTime() - 7200000);
    const end = new Date(now.getTime() - 3600000);
    const occurrenceDate = format(start, 'yyyy-MM-dd');
    const initialValues = { id: 'editing', date: oldDate, duration: 30, sessionType: 'Gym',
      ...(previouslyLinked ? { calendarEventId: 'old', calendarEventDate: oldDate } : {}) };
    const data = { ...defaultData, wellnessLogs: {}, trainingLogs: [{ ...initialValues, date: occurrenceDate }], calendarEvents: [
      { ...event, id: 'gym', eventTypeId: 'gym', title: 'Recent strength', start: format(start, "yyyy-MM-dd'T'HH:mm"), end: format(end, "yyyy-MM-dd'T'HH:mm") },
      { ...event, id: 'old', title: 'Original practice', start: `${oldDate}T09:00`, end: `${oldDate}T10:00` },
    ] };
    let saved;
    data.saveTrainingLog = async log => { saved = log; };
    const h = harness(data, { '@/lib/betaScope.mjs': { PUBLIC_BETA_FEATURES: { trainingEventSelection: true } } });
    const { TrainingForm } = h.load('components/TrainingForm.tsx');
    const render = () => h.render(TrainingForm, { selectedDate: date, initialValues, onSaved() {} });
    let tree = render();
    assert.equal(elements(tree, node => node.props?.['aria-label'] === 'Select calendar event').length, 1);
    if (previouslyLinked) assert.equal(elements(tree, node => node.type === 'button' && text(node).includes('Original practice')).length, 1);
    elements(tree, node => node.type === 'button' && text(node).includes('Recent strength'))[0].props.onClick();
    tree = render();
    await tree.props.onSubmit({ preventDefault() {} });
    assert.equal(saved.id, 'editing');
    assert.equal(saved.calendarEventId, 'gym');
    assert.equal(saved.date, occurrenceDate);
    assert.equal(saved.calendarEventDate, occurrenceDate);
    assert.equal(saved.duration, 60);
  });
}

test('Agenda RSVP collapses to a changeable thin mark after saving and recovers from a rejected answer', async () => {
  let status = null, reject = false;
  const h = harness({}, { '@/lib/calendar/attendance': {
    loadPlayerEventAttendance: async () => ({ attendance: { rsvpStatus: status }, error: null }),
    setPlayerEventRsvpStatus: async ({ rsvpStatus }) => reject
      ? { error: 'Could not save RSVP' }
      : { attendance: { rsvpStatus: status = rsvpStatus }, error: null },
  } });
  const { PlayerRsvpControl } = h.load('components/calendar/PlayerRsvpControl.tsx');
  const props = { target: { teamId: 'team', eventGroupId: 'practice', occurrenceDate: '2026-10-29' }, compact: true, collapseAnswered: true };
  const render = () => h.render(PlayerRsvpControl, props);
  render(); h.flush(); await Promise.resolve();
  let tree = render();
  assert.match(text(tree), /Are you going\?/);
  elements(tree, node => node.props?.['aria-label'] === 'RSVP going')[0].props.onClick();
  await Promise.resolve(); tree = render();
  assert.doesNotMatch(text(tree), /Are you going\?/);
  assert.equal(tree.props['aria-label'], 'Going. Change RSVP');
  tree.props.onClick(); tree = render(); reject = true;
  elements(tree, node => node.props?.['aria-label'] === 'RSVP not going')[0].props.onClick();
  await Promise.resolve(); tree = render();
  assert.match(text(tree), /Could not save RSVP/); assert.equal(status, 'going');
  reject = false;
  elements(tree, node => node.props?.['aria-label'] === 'RSVP not going')[0].props.onClick();
  await Promise.resolve(); tree = render();
  assert.equal(tree.props['aria-label'], 'Not going. Change RSVP');
});

test('an RSVP changed in event details immediately replaces the Agenda mark for the matching occurrence', async () => {
  let publish;
  let status = 'not_going';
  const target = { teamId: 'team', eventGroupId: 'practice', occurrenceDate: '2026-10-30' };
  const h = harness({}, { '@/lib/calendar/attendance': {
    loadPlayerEventAttendance: async () => ({ attendance: { rsvpStatus: status }, error: null }),
    setPlayerEventRsvpStatus: async ({ target, rsvpStatus }) => {
      const attendance = { rsvpStatus: status = rsvpStatus };
      publish(target, attendance);
      return { attendance, error: null };
    },
  } });
  publish = h.load('lib/calendar/playerAttendanceUpdates.ts').publishPlayerAttendance;
  const { PlayerRsvpControl } = h.load('components/calendar/PlayerRsvpControl.tsx');
  const Agenda = () => PlayerRsvpControl({ target, compact: true, collapseAnswered: true });
  const Details = () => PlayerRsvpControl({ target });
  const OtherDate = () => PlayerRsvpControl({ target: { ...target, occurrenceDate: '2026-10-31' }, compact: true, collapseAnswered: true });
  h.render(Agenda); h.render(Details); h.render(OtherDate); h.flush(); await Promise.resolve();
  assert.equal(h.render(Agenda).props['aria-label'], 'Not going. Change RSVP');
  const details = h.render(Details);
  elements(details, node => node.type === 'button' && text(node).trim() === 'Going')[0].props.onClick();
  await Promise.resolve();
  assert.equal(h.render(Agenda).props['aria-label'], 'Going. Change RSVP');
  assert.equal(h.render(OtherDate).props['aria-label'], 'Not going. Change RSVP');
  elements(h.render(Details), node => node.type === 'button' && text(node).trim() === 'Not going')[0].props.onClick();
  await Promise.resolve();
  assert.equal(h.render(Agenda).props['aria-label'], 'Not going. Change RSVP');
});

test('RSVP subscribers ignore a stale initial load after receiving the latest saved answer', async () => {
  let finishLoad;
  const target = { teamId: 'team', eventGroupId: 'practice', occurrenceDate: '2026-10-30' };
  const h = harness({}, { '@/lib/calendar/attendance': {
    loadPlayerEventAttendance: () => new Promise(resolve => { finishLoad = resolve; }),
  } });
  const { PlayerRsvpControl } = h.load('components/calendar/PlayerRsvpControl.tsx');
  const { publishPlayerAttendance } = h.load('lib/calendar/playerAttendanceUpdates.ts');
  const props = { target, compact: true, collapseAnswered: true };
  h.render(PlayerRsvpControl, props); h.flush();
  publishPlayerAttendance(target, { rsvpStatus: 'going' });
  finishLoad({ attendance: { rsvpStatus: 'not_going' }, error: null });
  await Promise.resolve();
  assert.equal(h.render(PlayerRsvpControl, props).props['aria-label'], 'Going. Change RSVP');
});

test('RSVP API publishes the latest saved answer and never broadcasts rejected changes', async () => {
  let response = { data: [{ rsvp_status: 'going' }], error: null };
  const h = harness({}, { '@/lib/supabase': { supabase: { rpc: async () => response } } });
  const { setPlayerEventRsvpStatus } = h.load('lib/calendar/attendance.ts');
  const { subscribeToPlayerAttendance } = h.load('lib/calendar/playerAttendanceUpdates.ts');
  const target = { teamId: 'team', eventGroupId: 'practice', occurrenceDate: '2026-10-30' };
  const updates = [];
  const unsubscribe = subscribeToPlayerAttendance(target, value => updates.push(value.rsvpStatus));
  await setPlayerEventRsvpStatus({ target, rsvpStatus: 'going' });
  assert.deepEqual(updates, ['going']);
  response = { data: null, error: { message: 'Save failed' } };
  const rejected = await setPlayerEventRsvpStatus({ target, rsvpStatus: 'not_going' });
  assert.equal(rejected.error, 'Save failed');
  assert.deepEqual(updates, ['going']);
  response = { data: [], error: null };
  await setPlayerEventRsvpStatus({ target, rsvpStatus: 'not_going' });
  assert.deepEqual(updates, ['going', 'not_going']);
  unsubscribe();
  await setPlayerEventRsvpStatus({ target, rsvpStatus: null });
  assert.deepEqual(updates, ['going', 'not_going']);
});
