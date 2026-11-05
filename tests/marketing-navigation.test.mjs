import assert from 'node:assert/strict';
import test from 'node:test';
import { getMarketingTransitionTarget } from '../lib/marketingNavigation.mjs';

const origin = 'https://lodario.vercel.app';

test('marketing transitions preserve signup mode and the return to the homepage', () => {
  assert.equal(getMarketingTransitionTarget('/login?mode=signup', origin, '/'), '/login?mode=signup');
  assert.equal(getMarketingTransitionTarget('/login', origin, '/'), '/login');
  assert.equal(getMarketingTransitionTarget('/', origin, '/login'), '/');
});

test('marketing transitions leave private routes, external links, anchors and same-page navigation alone', () => {
  for (const [href, source] of [
    ['/app', '/'], ['/coach/dashboard', '/'], ['/guardian', '/'],
    ['/', '/app'], ['https://example.com/login', '/'],
    ['/#your-day', '/'], ['/login#help', '/'], ['/login?mode=signup', '/login'],
    ['/', '/'], ['http://[invalid', '/'],
  ]) assert.equal(getMarketingTransitionTarget(href, origin, source), null, `${source} → ${href}`);
});
