// Temporary tables on the fixed loopback test server; no public tables are changed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Client } from 'pg';

const db = new Client({ host: '127.0.0.1', port: Number(process.env.LODARIO_TEST_PG_PORT || 55432), user: 'postgres', database: process.env.LODARIO_TEST_DATABASE || 'lodario_country_test', connectionTimeoutMillis: 3000 });
await db.connect();
try {
  await db.query('BEGIN');
  await db.query('CREATE TEMP TABLE training_logs (user_id uuid NOT NULL, date date NOT NULL)');
  const migration = fs.readFileSync(new URL('../supabase/migrations/20261105120000_unify_training_calendar_links.sql', import.meta.url), 'utf8')
    .replace(/\b(?:BEGIN|COMMIT);/g, '').replaceAll('public.', 'pg_temp.');
  await db.query(migration);
  // Reapplying the migration is safe.
  await db.query(migration);
  const user = '00000000-0000-4000-8000-000000000001';
  const otherUser = '00000000-0000-4000-8000-000000000002';
  const event = '00000000-0000-4000-8000-000000000003';
  const insert = 'INSERT INTO pg_temp.training_logs (user_id, date, calendar_event_id, calendar_event_date) VALUES ($1,$2,$3,$4)';
  await db.query(insert, [user, '2026-10-16', event, '2026-10-16']);
  await db.query(insert, [user, '2026-10-17', event, '2026-10-17']);
  await db.query(insert, [otherUser, '2026-10-16', event, '2026-10-16']);
  await db.query(insert, [user, '2026-10-16', null, null]);
  await db.query(insert, [user, '2026-10-16', null, null]);
  await db.query('SAVEPOINT duplicate_occurrence');
  await assert.rejects(db.query(insert, [user, '2026-10-16', event, '2026-10-16']), error => error.code === '23505');
  await db.query('ROLLBACK TO SAVEPOINT duplicate_occurrence');
  console.log('PASS calendar links allow separate users, recurring dates and manual logs while preventing duplicate occurrences');
} finally {
  await db.query('ROLLBACK');
  await db.end();
}
