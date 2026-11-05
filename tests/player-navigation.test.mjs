import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(path, require = () => { throw Error('Unexpected import'); }) {
  const output = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(require, module, module.exports);
  return module.exports;
}
const navigation = load('../lib/player-navigation.ts');
const { swipeDestination, createPageWheelGesture } = navigation;
const { eventSegmentRadius } = load('../lib/calendar/eventCorners.ts');

test('swipes follow tab order in both directions and stop at the ends', () => {
  assert.equal(swipeDestination('/app', -100, 5, 200), '/log');
  assert.equal(swipeDestination('/log', -100, 5, 200), '/calendar');
  assert.equal(swipeDestination('/calendar', 100, 5, 200), '/log');
  assert.equal(swipeDestination('/analytics', 100, 5, 200), '/calendar');
  assert.equal(swipeDestination('/app', 100, 0, 200), null);
  assert.equal(swipeDestination('/analytics', -100, 0, 200), null);
});

test('vertical scrolling, small movements, long presses, and form routes never navigate', () => {
  for (const args of [['/app', -40, 0, 200], ['/app', -100, 90, 200], ['/app', -100, 0, 900]]) {
    assert.equal(swipeDestination(...args), null);
  }
  for (const path of ['/', '/profile', '/log/training', '/log/wellness', '/login', '/sign-in', '/player-signup', '/coach', '/guardian']) {
    assert.equal(swipeDestination(path, -100, 0, 200), null);
  }
});

test('horizontal wheel momentum moves only one tab until a new gesture', () => {
  const wheel = createPageWheelGesture();
  assert.equal(wheel('/app', 50, 2, 0), null);
  assert.equal(wheel('/app', 50, 2, 20), '/log');
  assert.equal(wheel('/log', 120, 0, 40), null);
  assert.equal(wheel('/log', 120, 0, 200), null);
  assert.equal(wheel('/log', 120, 0, 500), '/calendar');
  assert.equal(wheel('/calendar', -120, 0, 800), '/log');
  assert.equal(wheel('/log', 20, 100, 1100), null);
});

test('calendar blocks round only their outer edges across partial and full hours', () => {
  assert.equal(eventSegmentRadius(9, 9, 15, 11, 30), '8px 8px 0px 0px');
  assert.equal(eventSegmentRadius(10, 9, 15, 11, 30), '0px 0px 0px 0px');
  assert.equal(eventSegmentRadius(11, 9, 15, 11, 30), '0px 0px 8px 8px');
  assert.equal(eventSegmentRadius(9, 9, 0, 10, 0), '8px 8px 8px 8px');
  assert.equal(eventSegmentRadius(9, 9, 15, 9, 45), '8px 8px 8px 8px');
  assert.equal(eventSegmentRadius(23, 22, 0, 24, 0), '0px 0px 8px 8px');
});

test('mounted swipe handlers block open content, controls, forms, and cancelled gestures', t => {
  const originals = new Map(['Element', 'document', 'window', 'getComputedStyle'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => { for (const [key, value] of originals) value ? Object.defineProperty(globalThis, key, value) : delete globalThis[key]; });
  class Element {
    constructor(own = false) { this.own = own; this.scrollWidth = this.clientWidth = 390; }
    closest() { return this.own ? this : null; }
    getClientRects() { return this.hidden ? [] : [{}]; }
  }
  let open = [], path = '/app', ref, cleanup;
  const handlers = {}, pushed = [];
  const shell = new Element();
  shell.contains = () => true;
  shell.addEventListener = (name, handler) => { handlers[name] = handler; };
  shell.removeEventListener = name => { delete handlers[name]; };
  globalThis.Element = Element;
  globalThis.document = { querySelector: () => shell, querySelectorAll: () => open };
  globalThis.window = { location: { search: '' }, innerWidth: 390 };
  globalThis.getComputedStyle = element => ({ visibility: 'visible', overflowX: element.scrollWidth > 390 ? 'auto' : 'visible' });
  const router = { push: value => pushed.push(value) };
  const { PlayerSwipeNavigation } = load('../components/PlayerSwipeNavigation.tsx', name => {
    if (name === 'react') return { useRef: value => ref ??= { current: value }, useEffect: effect => { if (!cleanup) cleanup = effect(); } };
    if (name === 'next/navigation') return { usePathname: () => path, useRouter: () => router };
    return navigation;
  });
  PlayerSwipeNavigation();
  const target = new Element(); target.parentElement = shell;
  const event = (extra = {}) => ({ target, cancelable: true, preventDefault() { this.prevented = true; }, ...extra });
  const swipe = (extra = {}) => {
    handlers.touchstart(event({ touches: [{ clientX: 250, clientY: 200 }], ...extra }));
    const move = event({ touches: [{ clientX: 130, clientY: 205 }] });
    handlers.touchmove(move);
    handlers.touchend(event({ changedTouches: [{ clientX: 130, clientY: 205 }] }));
    return move;
  };
  assert.equal(swipe().prevented, true);
  assert.deepEqual(pushed.splice(0), ['/log']);
  open = [new Element()];
  assert.equal(swipe().prevented, undefined);
  handlers.wheel(event({ deltaX: 150, deltaY: 0, deltaMode: 0 }));
  assert.deepEqual(pushed, []);
  open[0].hidden = true;
  swipe(); assert.deepEqual(pushed.splice(0), ['/log']);
  open = [];
  swipe({ target: new Element(true) });
  target.scrollWidth = 800; swipe(); target.scrollWidth = 390;
  swipe({ touches: [{ clientX: 10, clientY: 200 }] });
  for (path of ['/profile', '/log/training', '/log/wellness']) { PlayerSwipeNavigation(); swipe(); }
  path = '/calendar'; PlayerSwipeNavigation();
  window.location.search = '?open=training'; swipe(); window.location.search = '';
  assert.deepEqual(pushed, []);
  handlers.touchstart(event({ touches: [{ clientX: 250, clientY: 200 }] }));
  open = [new Element()];
  handlers.touchend(event({ changedTouches: [{ clientX: 130, clientY: 200 }] }));
  assert.deepEqual(pushed, []);
  open = [];
  handlers.touchstart(event({ touches: [{ clientX: 250, clientY: 200 }] }));
  handlers.touchmove(event({ touches: [{ clientX: 240, clientY: 240 }] }));
  handlers.touchend(event({ changedTouches: [{ clientX: 130, clientY: 240 }] }));
  assert.deepEqual(pushed, []);
  handlers.wheel(event({ deltaX: 150, deltaY: 0, deltaMode: 0 }));
  assert.deepEqual(pushed.splice(0), ['/analytics']);
  path = '/analytics'; PlayerSwipeNavigation();
  handlers.wheel(event({ deltaX: 150, deltaY: 0, deltaMode: 0 }));
  assert.deepEqual(pushed, []);
  cleanup();
  assert.deepEqual(handlers, {});
});
