import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
function loader(mocks = {}, extraExports = {}) {
  const cache = new Map();
  function load(file) {
    const absolute = path.resolve(root, file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const module = { exports: {} };
    cache.set(absolute, module);
    const source = readFileSync(absolute, 'utf8') + (extraExports[file] ? `\nexport { ${extraExports[file]} };` : '');
    const output = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    new Function('require', 'module', 'exports', output)(name => {
      if (name in mocks) return mocks[name];
      const local = name.startsWith('@/') ? path.join(root, name.slice(2))
        : name.startsWith('.') ? path.resolve(path.dirname(absolute), name) : null;
      if (local) {
        for (const suffix of ['', '.ts', '.tsx']) {
          if (existsSync(local + suffix) && /\.tsx?$/.test(local + suffix)) return load(path.relative(root, local + suffix).replaceAll('\\', '/'));
        }
      }
      return require(name);
    }, module, module.exports);
    return module.exports;
  }
  return load;
}


import { renderToStaticMarkup } from 'react-dom/server';

const date = '2026-10-23';
const player = { id: 'player-a', teamId: 'team-a', name: 'Fixture Player', jerseyNumber: 1, age: 20, positions: [], heightCm: 175, weightKg: 70 };
const load = loader({ '@/lib/supabase': { supabase: {} } }, {
  'components/coach/players/realData.ts': 'buildDatasetForPlayer, isVisibleInCoachPlayerCalendar, buildTodaysCalendarEventsForRecommendation',
});
const { buildDatasetForPlayer, isVisibleInCoachPlayerCalendar } = load('components/coach/players/realData.ts');
const { buildTeamCalendarDataFromPlayers } = load('lib/coach/teamInsights.ts');
const { defaultCoachEventTypes, getCoachEventTypeColors, getCoachCalendarEventColor } = load('lib/coach/calendarAppearance.ts');
const { withCoachCalendarMeta, parseCoachCalendarMeta } = load('lib/calendar/events.ts');

function calendarRow(id, { published = false, scope = 'player', teamId = 'team-a', playerId = 'player-a', type = 'training', group = id } = {}) {
  return { id, user_id: playerId, event_type_id: type, title: id, description: 'Fixture session', start_time: date + 'T11:00:00', end_time: date + 'T12:00:00', recurrence: 'none', recurrence_config: withCoachCalendarMeta({}, { coachManaged: true, coachId: 'coach-a', teamId, assignmentScope: scope, assignedPlayerId: scope === 'player' ? playerId : null, eventGroupId: group, published, kind: 'event' }), recurrence_end_date: null, anticipated_intensity: 'Moderate', overrides: {}, excluded_dates: [] };
}
function dataset(rows, currentPlayer = player) {
  return buildDatasetForPlayer({ player: currentPlayer, wellnessRows: [], trainingRows: [], calendarRows: rows, teamCalendarRows: rows, activityByPlayerAndType: new Map(), activityByCoachAndType: new Map(), injuryRows: [], injuryQueryError: null, attendanceRows: [] });
}

test('coach calendars use the form event-type colours, including custom colours and built-in overrides', () => {
  for (const type of defaultCoachEventTypes) assert.equal(getCoachCalendarEventColor(type.id), type.color);
  assert.equal(getCoachCalendarEventColor('training'), '#22c55e');
  const colors = getCoachEventTypeColors([{ id: 'training', color: '#006644' }, { id: 'custom-speed', color: '#aa33cc' }]);
  assert.equal(getCoachCalendarEventColor('training', 'training', colors), '#006644');
  assert.equal(getCoachCalendarEventColor('other', 'custom-speed', colors), '#aa33cc');
});

test('unpublished coach events remain visible only to their relevant coach calendar, and stay out of attendance/history', () => {
  const draft = calendarRow('individual-draft');
  assert.equal(isVisibleInCoachPlayerCalendar(draft, player, new Map()), true);
  assert.equal(isVisibleInCoachPlayerCalendar(calendarRow('wrong-team', { teamId: 'team-b' }), player, new Map()), false);
  assert.equal(isVisibleInCoachPlayerCalendar(calendarRow('wrong-player', { playerId: 'player-b' }), player, new Map()), false);
  const result = dataset([draft]);
  assert.equal(result.calendarEvents[0].isDraft, true);
  assert.equal(result.calendarEvents[0].visibleInCoachPlayerCalendar, true);
  assert.equal(result.sheet.coachSessionsLast24Hours.length, 0);
  assert.equal(result.sheet.attendanceHistory.length, 0);
});

test('team drafts are retained and grouped across player replicas with edit IDs and original custom type intact', () => {
  const a = calendarRow('replica-a', { scope: 'team', group: 'team-draft', type: 'custom-speed' });
  const b = calendarRow('replica-b', { scope: 'team', group: 'team-draft', type: 'custom-speed', playerId: 'player-b' });
  const first = dataset([a]);
  const second = dataset([b], { ...player, id: 'player-b' });
  const team = buildTeamCalendarDataFromPlayers('team-a', [first, second]);
  assert.equal(team.items.length, 1);
  assert.equal(team.items[0].isDraft, true);
  assert.equal(team.items[0].eventTypeId, 'custom-speed');
  assert.deepEqual(team.items[0].sourceEventIds.sort(), ['replica-a', 'replica-b']);
  assert.equal(first.calendarEvents[0].eventTypeId, 'custom-speed');
});

test('drafts render in Agenda and Week, including when a previous Day preference falls back to Agenda', () => {
  const data = dataset([calendarRow('Draft training', { scope: 'team' })]);
  const item = buildTeamCalendarDataFromPlayers('team-a', [data]).items[0];
  for (const view of ['Day', 'Week', 'Agenda']) {
    const calendars = loader({ '@/lib/usePersistedState': { usePersistedState: (key, initial) => [key.endsWith(':view') ? view : key.endsWith(':date') ? date : initial, () => {}] } });
    for (const [file, name, props] of [
      ['components/coach/players/PlayerCalendar.tsx', 'PlayerCalendar', { events: data.calendarEvents }],
      ['components/coach/calendar/TeamCalendar.tsx', 'TeamCalendar', { items: [item] }],
    ]) {
      const Component = calendars(file)[name];
      for (const theme of ['light', 'dark']) {
        const html = renderToStaticMarkup(React.createElement('div', { className: theme === 'light' ? 'coach-neutral-inversion' : '' }, React.createElement(Component, props)));
        assert.match(html, /Draft training/);
        assert.match(html, / · Draft/);
        if (view !== 'Week') assert.match(html, /Days of the week/);
        assert.match(html, view === 'Week' ? /background-color:#22c55e/ : /border-left-color:#22c55e/);
        assert.match(html, /outline:2px dashed var\(--foreground\)/);
      }
      const publishedProps = name === 'PlayerCalendar' ? { events: data.calendarEvents.map(event => ({ ...event, isDraft: false })) } : { items: [{ ...item, isDraft: false }] };
      assert.doesNotMatch(renderToStaticMarkup(React.createElement(Component, publishedProps)), /outline:2px dashed/);
    }
  }
});

test('a custom type and an occurrence type override retain their colour through reload and edit', () => {
  const row = calendarRow('custom-draft', { type: 'custom-speed' });
  row.overrides = { [date]: { eventTypeId: 'game' } };
  const event = dataset([row]).calendarEvents[0];
  const calendars = loader({}, { 'components/coach/players/PlayerCalendar.tsx': 'parseDayEvents' });
  const occurrence = calendars('components/coach/players/PlayerCalendar.tsx').parseDayEvents([event], date)[0];
  assert.equal(occurrence.renderedEventTypeId, 'game');
  assert.equal(getCoachCalendarEventColor(event.type, occurrence.renderedEventTypeId), '#ff6b6b');
  const creator = loader({ '@/lib/AuthContext': {}, '@/lib/DataContext': {}, '@/lib/supabase': { supabase: {} } }, { 'components/coach/players/IndividualEventCreator.tsx': 'formFromEvent' });
  assert.equal(creator('components/coach/players/IndividualEventCreator.tsx').formFromEvent(event).eventType, 'custom-speed');
});

function hookHarness() {
  const slots = [];
  let cursor = 0;
  let pending = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { value: typeof initial === 'function' ? initial() : initial };
      const slot = slots[index];
      slot.set ??= next => { slot.value = typeof next === 'function' ? next(slot.value) : next; };
      return [slot.value, slot.set];
    },
    useMemo(fn, deps) {
      const index = cursor++;
      if (!same(slots[index]?.deps, deps)) slots[index] = { deps, value: fn() };
      return slots[index].value;
    },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps); },
    useRef(value) { const index = cursor++; return slots[index] ??= { current: value }; },
    useEffect(fn, deps) {
      const index = cursor++;
      if (!same(slots[index]?.deps, deps)) { slots[index] = { deps }; pending.push(fn); }
    },
  };
  return { hooks: { ...React, ...hooks }, render(Component, props) {
    let tree;
    for (let i = 0; i < 5; i++) {
      cursor = 0; tree = Component(props);
      if (!pending.length) return tree;
      const effects = pending; pending = []; effects.forEach(effect => effect());
    }
    throw new Error('Unstable render effects');
  } };
}
function descendants(element) {
  if (!React.isValidElement(element)) return [];
  return [element, ...React.Children.toArray(element.props.children).flatMap(descendants)];
}
function textOf(element) {
  if (typeof element === 'string' || typeof element === 'number') return String(element);
  if (Array.isArray(element)) return element.map(textOf).join('');
  return React.isValidElement(element) ? textOf(element.props.children) : '';
}

test('individual and team draft editors can save, reload, review and publish the saved draft', async () => {
  for (const scope of ['player', 'team']) {
    const harness = hookHarness();
    let rows = [];
    let completed = 0;
    const deletedIds = [];
    const data = { customEventTypes: [], saveCustomEventType() {}, deleteCustomEventType() {} };
    const roster = [dataset([]), dataset([], { ...player, id: 'player-b' })];
    const calendarData = { items: [], averages: [] };
    const mockDb = { from(table) {
      assert.equal(table, 'calendar_events');
      return {
        delete: () => ({ in: async (key, ids) => { deletedIds.push(...ids); rows = rows.filter(row => !ids.includes(row.id)); return { error: null }; } }),
        insert: async newRows => { rows.push(...newRows.map((row, index) => ({ ...row, id: row.id ?? 'row-' + index }))); return { error: null }; },
      };
    } };
    const mocks = {
      react: harness.hooks,
      '@/lib/supabase': { supabase: mockDb },
      '@/lib/AuthContext': { useAuth: () => ({ user: { id: 'coach-a' } }) },
      '@/lib/DataContext': { useData: () => data },
      '@/lib/coach/selectedTeam': { useCoachTeam: () => ({ selectedTeam: { id: 'team-a', name: 'Fixture Team' } }) },
      '@/lib/coach/teamInsights': { useCoachSelectedTeamInsights: () => ({ players: roster, calendarData, reload: () => completed++, isLoading: false, error: null }) },
      '@/lib/usePersistedState': { usePersistedState: (key, initial) => harness.hooks.useState(initial) },
    };
    const file = scope === 'team' ? 'components/coach/calendar/CoachCalendarPage.tsx' : 'components/coach/players/IndividualEventCreator.tsx';
    const Component = loader(mocks)(file)[scope === 'team' ? 'CoachCalendarPage' : 'IndividualEventCreator'];
    let props = scope === 'team' ? {} : { playerId: player.id, playerName: player.name, teamId: player.teamId, onSaved: () => completed++ };
    const render = () => harness.render(Component, props);
    const click = (tree, label) => {
      const button = descendants(tree).find(el => el.type === 'button' && textOf(el) === label);
      assert.ok(button, 'Missing button: ' + label);
      button.props.onClick();
    };
    let tree = render();
    const title = descendants(tree).find(el => el.type === 'input' && el.props.placeholder?.startsWith('e.g.'));
    assert.ok(title); title.props.onChange({ target: { value: 'Saved draft fixture' } });
    tree = render(); click(tree, 'Save as Draft');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(completed, 1);
    assert.equal(rows.length, scope === 'team' ? 2 : 1);
    assert.ok(rows.every(row => parseCoachCalendarMeta(row.recurrence_config).published === false));
    assert.ok(rows.every(row => row.event_type_id === 'training'));
    const drafts = rows.map(row => dataset([row], { ...player, id: row.user_id }));
    assert.ok(drafts.every(d => d.calendarEvents[0].visibleInCoachPlayerCalendar));
    const oldIds = rows.map(row => row.id);
    if (scope === 'team') {
      calendarData.items = buildTeamCalendarDataFromPlayers('team-a', drafts).items;
      tree = render();
      const calendar = descendants(tree).find(el => el.props.onSelectItem && el.props.items);
      assert.ok(calendar); calendar.props.onSelectItem(calendarData.items[0], date);
    } else {
      props = { ...props, editingEvent: drafts[0].calendarEvents[0], editingSourceEventIds: oldIds };
    }
    tree = render(); click(tree, 'Publish Draft');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(completed, 2);
    assert.deepEqual(deletedIds.sort(), oldIds.sort());
    assert.equal(rows.length, scope === 'team' ? 2 : 1);
    assert.ok(rows.every(row => parseCoachCalendarMeta(row.recurrence_config).published === true));
    assert.ok(rows.every(row => row.title === 'Saved draft fixture' && row.event_type_id === 'training'));
    assert.ok(rows.every(row => dataset([row], { ...player, id: row.user_id }).calendarEvents[0].isDraft === false));
  }
});


test('the player app still excludes unpublished coach drafts while retaining published colours', async () => {
  const rows = [calendarRow('hidden-draft'), { ...calendarRow('published', { published: true }), color: '#445566' }];
  const { StorageService } = loader({ './supabase': { supabase: { from: () => ({ select: () => ({ order: async () => ({ data: rows, error: null }) }) }) } } })('lib/storage.ts');
  const visible = await StorageService.getCalendarEvents();
  assert.deepEqual(visible.map(row => row.id), ['published']);
  assert.equal(visible[0].color, '#445566');
});
