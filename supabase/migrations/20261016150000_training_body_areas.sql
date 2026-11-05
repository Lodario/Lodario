BEGIN;

ALTER TABLE public.training_logs
  ADD COLUMN IF NOT EXISTS body_areas text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.training_logs
  DROP CONSTRAINT IF EXISTS training_logs_body_areas_valid,
  ADD CONSTRAINT training_logs_body_areas_valid CHECK (
    body_areas <@ ARRAY['upper-body', 'core', 'lower-body']::text[]
    AND array_position(body_areas, NULL) IS NULL
    AND cardinality(body_areas) <= 3
    AND (session_type IN ('Cardio', 'Gym', 'HIIT', 'InjuryPrevention') OR cardinality(body_areas) = 0)
  );

COMMENT ON COLUMN public.training_logs.body_areas IS
  'Optional conditioning body-area tags. These do not change the whole-body load calculation.';

COMMIT;
