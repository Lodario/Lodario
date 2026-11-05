import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import React from 'react';
import { createRequire } from 'node:module';
const realRequire = createRequire(import.meta.url);

function load(relativePath, require = () => { throw Error('Unexpected import'); }) {
  const output = ts.transpileModule(readFileSync(new URL(relativePath, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(require, module, module.exports);
  return module.exports;
}
const { createProfileAutosave } = load('../lib/profile-autosave.ts');

test('training saves remain compatible with the old schema without silently discarding selected body areas', async () => {
  const sessionTypes = load('../lib/session-types.ts', name => name === './types' ? load('../lib/types.ts') : realRequire(name));
  const makeStorage = ({missing = true, duplicate = false, enabled = true} = {}) => {
    const writes = [];
    const chain = {select() {return this;},eq() {return this;},neq() {return this;},
      async limit() {return {data: duplicate ? [{id:'already-logged'}] : [],error:null};},
      async upsert(row) {writes.push(row); return {error:missing && 'body_areas' in row ? {code:'PGRST204',message:'body_areas is missing from the schema cache'} : null};}};
    const {StorageService} = load('../lib/storage.ts', name => {
      if(name === './supabase') return {supabase:{auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from:()=>chain}};
      if(name === './session-types') return {...sessionTypes, TRAINING_BODY_AREAS_ENABLED: enabled};
      if(name === './player-names' || name === './injury-status') return {};
      throw Error('Unexpected import: '+name);
    });
    return {StorageService,writes};
  };
  const log={id:'session',date:'2026-11-05',sessionType:'Gym',duration:60,intensity:5,sprinting:'no',painActive:false};
  const disabled=makeStorage({enabled:false});
  await disabled.StorageService.saveTrainingLog({...log,bodyAreas:['core']});
  assert.equal(disabled.writes.length,1);
  assert.equal('body_areas' in disabled.writes[0],false);
  const legacy=makeStorage();
  await legacy.StorageService.saveTrainingLog(log);
  assert.equal(legacy.writes.length,2);
  assert.equal('body_areas' in legacy.writes[1],false);
  const selected=makeStorage();
  await assert.rejects(selected.StorageService.saveTrainingLog({...log,bodyAreas:['core']}), error => error.code === 'BODY_AREAS_UNAVAILABLE');
  assert.equal(selected.writes.length,1);
  const current=makeStorage({missing:false});
  await current.StorageService.saveTrainingLog({...log,bodyAreas:['core']});
  assert.deepEqual(current.writes[0].body_areas,['core']);
  const duplicate=makeStorage({duplicate:true});
  await assert.rejects(duplicate.StorageService.saveTrainingLog({...log,calendarEventId:'event',calendarEventDate:log.date}), error => error.code === 'SESSION_ALREADY_LOGGED');
  assert.equal(duplicate.writes.length,0);
});

test('rapid edits debounce into one write of the latest profile', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [], statuses = [];
  const writer = createProfileAutosave({ save: async value => { writes.push(value); }, onStatus: value => statuses.push(value) });
  writer.update({ name: 'Al' });
  t.mock.timers.tick(200);
  writer.update({ name: 'Alex' });
  t.mock.timers.tick(449);
  assert.equal(writes.length, 0);
  assert.equal(statuses.at(-1), 'saving');
  t.mock.timers.tick(1);
  await Promise.resolve();
  assert.deepEqual(writes, [{ name: 'Alex' }]);
  await writer.flush();
  assert.equal(statuses.at(-1), 'saved');
});

test('slow writes are serialized and cannot overwrite newer fields or report saved early', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [], statuses = [];
  let finishFirst;
  const writer = createProfileAutosave({
    save: value => { writes.push(value); return writes.length === 1 ? new Promise(resolve => { finishFirst = resolve; }) : Promise.resolve(); },
    onStatus: value => statuses.push(value),
  });
  writer.update({ name: 'Alex', positions: ['CM'] });
  const first = writer.flush();
  await Promise.resolve();
  writer.update({ name: 'Alex Morgan', positions: ['CM', 'W'] });
  const latest = writer.flush();
  await Promise.resolve();
  assert.equal(writes.length, 1);
  assert.equal(statuses.includes('saved'), false);
  finishFirst();
  await Promise.all([first, latest]);
  assert.deepEqual(writes.at(-1), { name: 'Alex Morgan', positions: ['CM', 'W'] });
  assert.equal(writes.length, 2);
  assert.equal(statuses.filter(value => value === 'saved').length, 1);
});

test('leaving the page flushes the pending edit without waiting for the debounce', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [];
  const writer = createProfileAutosave({ save: async value => { writes.push(value); }, onStatus: () => {} });
  writer.update({ availability: { 7: [18] } });
  await writer.flush();
  assert.deepEqual(writes, [{ availability: { 7: [18] } }]);
  t.mock.timers.tick(1000);
  assert.equal(writes.length, 1);
});

test('failed saves stay unsaved and retry the complete failed profile', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [], statuses = [];
  const writer = createProfileAutosave({
    save: async value => { writes.push(value); if (writes.length === 1) throw Error('Offline'); },
    onStatus: value => statuses.push(value),
  });
  writer.update({ resources: ['gym'], name: 'Alex' });
  await writer.flush();
  assert.equal(statuses.at(-1), 'error');
  assert.equal(statuses.includes('saved'), false);
  await writer.retry();
  assert.deepEqual(writes[0], writes[1]);
  assert.equal(statuses.at(-1), 'saved');
});

test('a failed older write does not discard newer queued changes', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let failFirst;
  const writes = [], statuses = [];
  const writer = createProfileAutosave({
    save: value => { writes.push(value); return writes.length === 1 ? new Promise((_, reject) => { failFirst = reject; }) : Promise.resolve(); },
    onStatus: value => statuses.push(value),
  });
  writer.update({ name: 'First' });
  const first = writer.flush();
  await Promise.resolve();
  writer.update({ name: 'Final' });
  const latest = writer.flush();
  failFirst(Error('Transient failure'));
  await Promise.all([first, latest]);
  assert.deepEqual(writes, [{ name: 'First' }, { name: 'Final' }]);
  assert.equal(statuses.includes('error'), false);
  assert.equal(statuses.at(-1), 'saved');
});

test('confirmed profile saves reject database failures and account changes', async t => {
  const writes = [];
  let owner = 'owner';
  const { StorageService } = load('../lib/storage.ts', name => {
    if (name === './supabase') return { supabase: {
      auth: { getUser: async () => ({ data: { user: owner ? { id: owner } : null } }) },
      from: () => ({ upsert: async value => { writes.push(value); return { error: { message: 'Mock failure' } }; } }),
    } };
    if (name === './player-names') return { normalizePlayerDisplayName: value => value?.trim() || null };
    if (name === './injury-status') return {};
    if (name === './session-types') return load('../lib/session-types.ts', specifier => specifier === './types' ? load('../lib/types.ts') : realRequire(specifier));
    throw Error('Unexpected import: ' + name);
  });
  t.mock.method(console, 'error', () => {});
  const profile = { age: 26, displayName: 'Alex', positions: ['CM'], priorities: [] };
  await assert.rejects(StorageService.saveProfile(profile, { throwOnError: true, expectedUserId: 'owner' }), /could not be saved/);
  owner = 'another-user';
  await assert.rejects(StorageService.saveProfile(profile, { throwOnError: true, expectedUserId: 'owner' }), /sign in again/);
  owner = null;
  await assert.rejects(StorageService.saveProfile(profile, { throwOnError: true, expectedUserId: 'owner' }), /sign in again/);
  assert.equal(writes.length, 1);
});


test('the provider retains draft edits and serializes saves across profile form remounts', async () => {
  const values = [];
  let cursor = 0;
  const writes = [];
  const completions = [];
  const react = {
    ...React,
    useRef(initial) { const index = cursor++; if (!(index in values)) values[index] = { current: initial }; return values[index]; },
    useState(initial) { const index = cursor++; if (!(index in values)) values[index] = initial; return [values[index], next => { values[index] = typeof next === 'function' ? next(values[index]) : next; }]; },
    useEffect() {},
    useCallback(callback) { return callback; },
  };
  const { DataProvider } = load('../lib/DataContext.tsx', name => {
    if (name === 'react') return react;
    if (name === 'react/jsx-runtime') return realRequire(name);
    if (name === './AuthContext') return { useAuth: () => ({ user: { id: 'owner' } }) };
    if (name === './storage') return { StorageService: { saveProfile: (profile, options) => {
      writes.push({ profile, options }); return new Promise(resolve => completions.push(resolve));
    } } };
    if (name === './supabase') return {};
    if (name === './betaScope.mjs') return { PUBLIC_BETA_FEATURES: {} };
    throw Error('Unexpected import: ' + name);
  });
  const state = () => { cursor = 0; return DataProvider({ children: null }).props.value; };
  const firstProfile = { displayName: 'Alex', positions: ['CM'] };
  const latestProfile = { displayName: 'Alex Morgan', positions: ['CM', 'W'] };
  const first = state().saveProfileAsync(firstProfile);
  assert.equal(state().profile, firstProfile);
  const latest = state().saveProfileAsync(latestProfile);
  assert.equal(state().profile, latestProfile);
  await Promise.resolve(); await Promise.resolve();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].options.expectedUserId, 'owner');
  completions[0]();
  await first;
  await Promise.resolve(); await Promise.resolve();
  assert.equal(writes.length, 2);
  assert.equal(state().profile, latestProfile);
  completions[1]();
  await latest;
  assert.deepEqual(writes.map(write => write.profile), [firstProfile, latestProfile]);
});
