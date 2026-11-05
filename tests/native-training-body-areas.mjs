// Temporary tables on the fixed loopback test server; no public tables are changed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Client } from 'pg';

const db = new Client({ host: '127.0.0.1', port: Number(process.env.LODARIO_TEST_PG_PORT || 55432), user: 'postgres', database: process.env.LODARIO_TEST_DATABASE || 'lodario_country_test', connectionTimeoutMillis: 3000 });
await db.connect();
try {
  await db.query('BEGIN');
  await db.query("CREATE TEMP TABLE training_logs (id integer PRIMARY KEY, session_type text NOT NULL); INSERT INTO pg_temp.training_logs VALUES (1,'Other')");
  const migration = fs.readFileSync(new URL('../supabase/migrations/20261016150000_training_body_areas.sql', import.meta.url), 'utf8')
    .replace(/\b(?:BEGIN|COMMIT);/g, '').replaceAll('public.', 'pg_temp.');
  await db.query(migration);
  await db.query(migration);
  assert.deepEqual((await db.query('SELECT body_areas FROM pg_temp.training_logs WHERE id=1')).rows[0].body_areas, []);
  const insert = 'INSERT INTO pg_temp.training_logs (id, session_type, body_areas) VALUES ($1,$2,$3)';
  for (const [index, type] of ['Cardio', 'Gym', 'HIIT', 'InjuryPrevention'].entries()) {
    await db.query(insert, [index + 2, type, ['upper-body', 'core', 'lower-body']]);
  }
  await db.query("UPDATE pg_temp.training_logs SET body_areas=ARRAY['core','lower-body'] WHERE id=3");
  assert.deepEqual((await db.query('SELECT body_areas FROM pg_temp.training_logs WHERE id=3')).rows[0].body_areas, ['core', 'lower-body']);
  for (const [type, areas] of [['Gym', ['head']], ['HIIT', ['core', null]], ['Gym', null], ['Gym', ['core', 'core', 'core', 'core']], ['Match', ['lower-body']], ['Other', ['core']]]) {
    await db.query('SAVEPOINT invalid_body_areas');
    await assert.rejects(db.query(insert, [100, type, areas]), error => ['23514', '23502'].includes(error.code));
    await db.query('ROLLBACK TO SAVEPOINT invalid_body_areas');
  }
  await db.query("UPDATE pg_temp.training_logs SET session_type='Team', body_areas='{}' WHERE id=3");
  console.log('PASS body-area migration preserves old logs, saves multiple choices and rejects invalid or hidden tags');
} finally {
  await db.query('ROLLBACK');
  await db.end();
}
