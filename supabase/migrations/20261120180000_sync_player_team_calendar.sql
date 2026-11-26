BEGIN;

-- Team calendar replicas are written by coaches. Keep personal events writable
-- by their owners, and prevent players from passing off personal rows as team events.
CREATE OR REPLACE FUNCTION public.can_write_managed_calendar_event(p_player_id uuid, p_config jsonb)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path = ''
AS $$
  SELECT coalesce(p_config->'meta'->>'coachManaged', 'false') <> 'true'
    OR EXISTS (
      SELECT 1
      FROM public.team_memberships recipient
      WHERE recipient.user_id = p_player_id
        AND recipient.team_id::text = p_config->'meta'->>'teamId'
        AND recipient.role = 'player' AND recipient.status = 'active'
        AND public.can_manage_team(recipient.team_id, auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION public.can_write_managed_calendar_event(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_write_managed_calendar_event(uuid, jsonb) TO authenticated;

CREATE POLICY "Only team coaches can insert managed calendar events"
  ON public.calendar_events AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_write_managed_calendar_event(user_id, recurrence_config));

CREATE POLICY "Only team coaches can update managed calendar events"
  ON public.calendar_events AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.can_write_managed_calendar_event(user_id, recurrence_config))
  WITH CHECK (public.can_write_managed_calendar_event(user_id, recurrence_config));

CREATE POLICY "Only team coaches can delete managed calendar events"
  ON public.calendar_events AS RESTRICTIVE FOR DELETE TO authenticated
  USING (public.can_write_managed_calendar_event(user_id, recurrence_config));

-- The app already stores a row per player for attendance and occurrence-linked
-- logs. Fill in missing rows for the caller without granting access to teammate calendars.
CREATE OR REPLACE FUNCTION public.sync_my_team_calendar()
RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();
  inserted integer;
BEGIN
  IF actor IS NULL OR NOT public.public_beta_current_user_can_access()
    OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = actor AND p.role = 'player') THEN
    RETURN 0;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('lodario-team-calendar:' || actor::text, 0));

  WITH sources AS (
    SELECT DISTINCT ON (membership.team_id, meta->>'eventGroupId')
      event.*, membership.team_id, meta
    FROM public.team_memberships membership
    JOIN public.teams team ON team.id = membership.team_id
    JOIN public.team_memberships teammate ON teammate.team_id = membership.team_id
      AND teammate.role = 'player' AND teammate.status = 'active' AND teammate.user_id <> actor
    JOIN public.calendar_events event ON event.user_id = teammate.user_id
    CROSS JOIN LATERAL (SELECT event.recurrence_config->'meta' AS meta) AS config
    WHERE membership.user_id = actor AND membership.role = 'player' AND membership.status = 'active'
      AND meta->'coachManaged' = 'true'::jsonb
      AND meta->>'teamId' = membership.team_id::text
      AND meta->>'assignmentScope' = 'team'
      AND nullif(meta->>'assignedPlayerId', '') IS NULL
      AND coalesce(meta->'published', 'true'::jsonb) = 'true'::jsonb
      AND nullif(btrim(meta->>'eventGroupId'), '') IS NOT NULL
      AND (team.created_by::text = meta->>'coachId' OR EXISTS (
        SELECT 1 FROM public.team_memberships coach
        WHERE coach.team_id = membership.team_id AND coach.role = 'coach' AND coach.status = 'active'
          AND coach.user_id::text = meta->>'coachId'
      ))
      AND public.public_beta_user_age_eligible(teammate.user_id)
      AND public.public_beta_has_required_consents(teammate.user_id)
      AND (
        (event.recurrence = 'none' AND left(event.end_time, 10) >= current_date::text)
        OR (event.recurrence <> 'none' AND (event.recurrence_end_date IS NULL OR event.recurrence_end_date >= current_date))
      )
    ORDER BY membership.team_id, meta->>'eventGroupId', event.updated_at DESC, event.id
  )
  INSERT INTO public.calendar_events (
    user_id, event_type_id, title, description, start_time, end_time, color,
    recurrence, recurrence_config, recurrence_end_date, excluded_dates, overrides, anticipated_intensity
  )
  SELECT actor, source.event_type_id, source.title, source.description, source.start_time, source.end_time, source.color,
    source.recurrence, jsonb_strip_nulls(jsonb_build_object(
      'days', source.recurrence_config->'days',
      'monthDays', source.recurrence_config->'monthDays',
      'meta', jsonb_build_object(
        'coachManaged', true, 'coachId', source.meta->>'coachId', 'teamId', source.team_id,
        'kind', CASE WHEN source.meta->>'kind' = 'task' THEN 'task' ELSE 'event' END,
        'assignmentScope', 'team', 'published', true, 'eventGroupId', source.meta->>'eventGroupId'
      )
    )), source.recurrence_end_date, source.excluded_dates, source.overrides, source.anticipated_intensity
  FROM sources source
  WHERE NOT EXISTS (
    SELECT 1 FROM public.calendar_events own
    WHERE own.user_id = actor
      AND own.recurrence_config->'meta'->'coachManaged' = 'true'::jsonb
      AND own.recurrence_config->'meta'->>'teamId' = source.team_id::text
      AND own.recurrence_config->'meta'->>'eventGroupId' = source.meta->>'eventGroupId'
  );

  GET DIAGNOSTICS inserted = ROW_COUNT;
  RETURN inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_my_team_calendar() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_my_team_calendar() TO authenticated;

COMMIT;
