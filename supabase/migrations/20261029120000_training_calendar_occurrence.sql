-- Preserve the exact event/recurrence a session logs. Keep the reference when an
-- event is deleted so historical training logs are not lost.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE public.training_logs
  ADD COLUMN IF NOT EXISTS calendar_event_id text,
  ADD COLUMN IF NOT EXISTS calendar_event_date date;
CREATE INDEX IF NOT EXISTS training_logs_calendar_occurrence_idx
  ON public.training_logs (user_id, calendar_event_id, calendar_event_date)
  WHERE calendar_event_id IS NOT NULL;
NOTIFY pgrst, 'reload schema';
COMMIT;
