// Uses only the isolated loopback instance started for this integration task.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Client} from 'pg';

const config={host:'127.0.0.1',port:55439,user:'postgres',connectionTimeoutMillis:3000};
const database='lodario_integration_schema_test';
const admin=new Client({...config,database:'postgres'});
await admin.connect();
if(!(await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',[database])).rowCount)
  await admin.query(`CREATE DATABASE ${database}`);
await admin.end();
const db=new Client({...config,database});
await db.connect();
try {
  const migration=fs.readFileSync('supabase/migrations/20261105120000_unify_training_calendar_links.sql','utf8');
  await db.query('CREATE TABLE IF NOT EXISTS public.training_logs (id int PRIMARY KEY,user_id uuid NOT NULL,calendar_event_id uuid,calendar_occurrence_date date)');
  await db.query('TRUNCATE public.training_logs');
  await db.query("INSERT INTO public.training_logs(id,user_id,calendar_event_id,calendar_occurrence_date) VALUES(1,'00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','2026-10-16')");
  await db.query(migration);
  await db.query(migration);
  const row=(await db.query('SELECT id,calendar_event_id,calendar_event_date::text,calendar_occurrence_date::text FROM public.training_logs')).rows[0];
  assert.equal(row.id,1);
  assert.equal(row.calendar_event_id,'00000000-0000-4000-8000-000000000002');
  assert.equal(row.calendar_event_date,'2026-10-16');
  assert.equal(row.calendar_occurrence_date,'2026-10-16');
  const column=(await db.query("SELECT data_type FROM information_schema.columns WHERE table_schema='public' AND table_name='training_logs' AND column_name='calendar_event_id'")).rows[0];
  assert.equal(column.data_type,'text');
  console.log('PASS legacy UUID/date links migrate without losing historical data; rerunning is safe');
} finally {await db.end();}
