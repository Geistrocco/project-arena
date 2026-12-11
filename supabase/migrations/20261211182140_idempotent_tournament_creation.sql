alter table public.tournaments add column creation_request_id uuid;
create unique index tournaments_creation_request_idx on public.tournaments (organizer_id, creation_request_id)
  where creation_request_id is not null;

create function public.create_tournament_once(
  p_request_id uuid,
  p_name text, p_sport text, p_category text, p_event_date date, p_place text,
  p_capacity integer, p_playing_fields integer, p_match_duration integer, p_fee numeric,
  p_tournament_type text, p_team_visibility text, p_club_ids text[], p_custom_teams text[],
  p_start_time time, p_turnover_minutes integer, p_schedule_slot_minutes integer,
  p_has_lunch_break boolean, p_lunch_break_start time, p_lunch_break_duration integer,
  p_game_system text, p_qualifiers_per_group integer, p_third_place_match boolean,
  p_plan jsonb, p_country text, p_region text, p_surface text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  tournament_slug text;
begin
  if uid is null or p_request_id is null then raise exception 'Missing tournament request'; end if;

  -- Serialize retries of the same form before the existing creation routine writes its plan.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text || ':' || p_request_id::text, 0));
  select t.slug into tournament_slug from public.tournaments t
    where t.organizer_id = uid and t.creation_request_id = p_request_id;
  if found then return tournament_slug; end if;

  tournament_slug := public.create_tournament_with_location(
    p_name, p_sport, p_category, p_event_date, p_place, p_capacity, p_playing_fields, p_match_duration,
    p_fee, p_tournament_type, p_team_visibility, p_club_ids, p_custom_teams, p_start_time, p_turnover_minutes, p_schedule_slot_minutes,
    p_has_lunch_break, p_lunch_break_start, p_lunch_break_duration, p_game_system, p_qualifiers_per_group, p_third_place_match, p_plan, p_country, p_region, p_surface
  );
  update public.tournaments t set creation_request_id = p_request_id
    where t.slug = tournament_slug and t.organizer_id = uid;
  if not found then raise exception 'Tournament request could not be saved'; end if;
  return tournament_slug;
end;
$$;

revoke all on function public.create_tournament_once(uuid, text, text, text, date, text, integer, integer, integer, numeric, text, text, text[], text[], time, integer, integer, boolean, time, integer, text, integer, boolean, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.create_tournament_once(uuid, text, text, text, date, text, integer, integer, integer, numeric, text, text, text[], text[], time, integer, integer, boolean, time, integer, text, integer, boolean, jsonb, text, text, text) to authenticated;
