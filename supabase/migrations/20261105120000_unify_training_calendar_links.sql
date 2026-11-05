-- Compatibility with either preview schema. Existing historical logs are retained.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE public.training_logs
  ADD COLUMN IF NOT EXISTS calendar_event_id text,
  ADD COLUMN IF NOT EXISTS calendar_event_date date;
ALTER TABLE public.training_logs
  ALTER COLUMN calendar_event_id TYPE text USING calendar_event_id::text;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
    AND table_name = 'training_logs' AND column_name = 'calendar_occurrence_date') THEN
    EXECUTE 'UPDATE public.training_logs SET calendar_event_date = calendar_occurrence_date
      WHERE calendar_event_date IS NULL AND calendar_occurrence_date IS NOT NULL';
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS training_logs_calendar_occurrence_idx
  ON public.training_logs (user_id, calendar_event_id, calendar_event_date)
  WHERE calendar_event_id IS NOT NULL;
-- Conflicting historical links stop the migration for review; no logs are deleted.
CREATE UNIQUE INDEX IF NOT EXISTS training_logs_event_date_unique
  ON public.training_logs (user_id, calendar_event_id, calendar_event_date)
  WHERE calendar_event_id IS NOT NULL AND calendar_event_date IS NOT NULL;
NOTIFY pgrst, 'reload schema';
COMMIT;
