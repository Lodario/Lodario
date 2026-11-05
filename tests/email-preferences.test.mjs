import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import React from 'react';
const realRequire = createRequire(import.meta.url);
function load(path, mocks = {}) {
  const output = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => mocks[name] ?? realRequire(name), module, module.exports);
  return module.exports;
}
const consent = load('../lib/signup-consent.ts');
function service(auth) { return load('../lib/email-preferences.ts', { './supabase': { supabase: { auth } }, './signup-consent': consent }); }

test('marketing preferences default off, inherit signup, and a later opt-out takes precedence', () => {
  const { marketingEmailsRequested: read } = service({});
  assert.equal(read(), false);
  assert.equal(read({ marketing_signup_preference: { requested: true } }), true);
  assert.equal(read({ marketing_signup_preference: { requested: true }, marketing_email_preference: { requested: false } }), false);
  assert.equal(read({ marketing_email_preference: { requested: 'true' } }), false);
});

test('both choices persist to the authenticated account and survive reloading', async () => {
  const user = { id: 'owner', user_metadata: { marketing_signup_preference: { requested: true }, unrelated: 'keep' } };
  const api = service({
    getSession: async () => ({ data: { session: { user } } }),
    updateUser: async ({ data }) => { user.user_metadata = { ...user.user_metadata, ...data }; return { data: { user } }; },
  });
  for (const requested of [false, true, false]) {
    await api.saveMarketingEmailPreference('owner', requested);
    assert.equal(api.marketingEmailsRequested(JSON.parse(JSON.stringify(user.user_metadata))), requested);
    assert.equal(user.user_metadata.marketing_email_preference.source, 'account_settings');
    assert.equal(user.user_metadata.marketing_email_preference.status, 'pending');
    assert.equal(user.user_metadata.unrelated, 'keep');
  }
});

test('account changes and failed requests cannot acknowledge a saved preference', async () => {
  let writes = 0;
  const api = service({ getSession: async () => ({ data: { session: { user: { id: 'other' } } } }), updateUser: async () => { writes++; } });
  await assert.rejects(api.saveMarketingEmailPreference('owner', true));
  assert.equal(writes, 0);
  const failed = service({ getSession: async () => ({ data: { session: { user: { id: 'owner' } } } }), updateUser: async () => ({ data: { user: null }, error: {} }) });
  await assert.rejects(failed.saveMarketingEmailPreference('owner', false));
});

test('email setting waits for confirmation, retains the previous value on failure, and can retry', async () => {
  const values = [], effects = [];
  let cursor = 0, finish, fail = false;
  const writes = [];
  const hooks = {
    ...React, useId: () => 'emails',
    useState(initial) { const i = cursor++; if (!(i in values)) values[i] = typeof initial === 'function' ? initial() : initial; return [values[i], value => { values[i] = value; }]; },
    useRef(initial) { const i = cursor++; return values[i] ??= { current: initial }; },
    useEffect(effect) { effects.push(effect); },
  };
  const { EmailPreferences } = load('../components/EmailPreferences.tsx', {
    react: hooks,
    '@/lib/AuthContext': { useAuth: () => ({ user: { id: 'owner', user_metadata: {} } }) },
    '@/lib/email-preferences': {
      marketingEmailsRequested: () => false,
      saveMarketingEmailPreference: async (id, value) => { writes.push([id, value]); await new Promise(resolve => { finish = resolve; }); if (fail) throw Error('request failed'); },
    },
  });
  const form = EmailPreferences();
  const render = () => { cursor = 0; return form.type(form.props); };
  const find = (node, type) => {
    if (!node || typeof node !== 'object') return null;
    if (node.type === type) return node;
    return React.Children.toArray(node.props?.children).map(child => find(child, type)).find(Boolean);
  };
  let tree = render(); effects.splice(0).forEach(effect => effect());
  find(tree, 'input').props.onChange({ target: { checked: true } });
  tree = render();
  assert.equal(find(tree, 'input').props.checked, false);
  assert.equal(find(tree, 'input').props.disabled, true);
  finish(); await new Promise(setImmediate);
  tree = render(); assert.equal(find(tree, 'input').props.checked, true);
  fail = true;
  find(tree, 'input').props.onChange({ target: { checked: false } });
  finish(); await new Promise(setImmediate);
  tree = render(); assert.equal(find(tree, 'input').props.checked, true);
  assert.match(JSON.stringify(tree), /could not be saved/);
  fail = false;
  find(tree, 'input').props.onChange({ target: { checked: false } });
  finish(); await new Promise(setImmediate);
  tree = render(); assert.equal(find(tree, 'input').props.checked, false);
  assert.deepEqual(writes, [['owner', true], ['owner', false], ['owner', false]]);
});
