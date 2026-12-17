-- Restore format settings lost when the location RPC was replaced by incident rules.
create or replace function public.create_tournament_with_location(
  p_name text, p_sport text, p_category text, p_event_date date, p_place text,
  p_capacity integer, p_playing_fields integer, p_match_duration integer, p_fee numeric,
  p_tournament_type text, p_team_visibility text, p_club_ids text[], p_custom_teams text[],
  p_start_time time, p_turnover_minutes integer, p_schedule_slot_minutes integer,
  p_has_lunch_break boolean, p_lunch_break_start time, p_lunch_break_duration integer,
  p_game_system text, p_qualifiers_per_group integer, p_third_place_match boolean,
  p_plan jsonb, p_country text, p_region text, p_surface text
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  created_slug text;
begin
  if uid is null then raise exception 'Not authenticated'; end if;
  if p_country not in ('Slovensko', 'Česko') or p_region is null or p_surface is null then
    raise exception 'Invalid tournament location';
  end if;
  if coalesce(p_plan->>'ranking_rule','head_to_head') not in ('head_to_head','overall','legacy') then raise exception 'Invalid ranking rule';end if;
  if coalesce(p_plan->>'withdrawal_rule','keep') not in ('keep','annul') or coalesce((p_plan->>'forfeit_score')::integer,3) not between 1 and 999 then raise exception 'INVALID_INCIDENT_RULES';end if;
  created_slug := public.create_tournament_with_plan(
    p_name, p_sport, p_category, p_event_date, p_place, p_capacity,
    p_playing_fields, p_match_duration, p_fee, p_tournament_type,
    p_team_visibility, p_club_ids, p_custom_teams, p_start_time,
    p_turnover_minutes, p_schedule_slot_minutes, p_has_lunch_break,
    p_lunch_break_start, p_lunch_break_duration, p_game_system,
    p_qualifiers_per_group, p_third_place_match, p_plan
  );
  update public.tournaments
  set country = p_country, region = p_region, surface = p_surface,format_settings = coalesce(p_plan->'format_settings','{}'::jsonb),ranking_rule=coalesce(p_plan->>'ranking_rule','head_to_head'),withdrawal_rule=coalesce(p_plan->>'withdrawal_rule','keep'),forfeit_score=coalesce((p_plan->>'forfeit_score')::integer,3)
  where slug = created_slug and organizer_id = uid;
  if not found then raise exception 'Tournament location could not be saved'; end if;
  return created_slug;
end; $$;


-- The generic editor always writes the sport column, then can regenerate a
-- round-robin plan. Darts needs its own editor; never let that generic path
-- overwrite a knockout or convert an existing tournament into darts.
create or replace function private.guard_darts_generic_edit()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if old.sport='Šípky' or new.sport='Šípky' then
    raise exception 'DARTS_EDITOR_NOT_SUPPORTED';
  end if;
  return new;
end $$;
revoke all on function private.guard_darts_generic_edit() from public,anon,authenticated;
drop trigger if exists darts_generic_edit_guard on public.tournaments;
create trigger darts_generic_edit_guard before update of sport on public.tournaments
for each row execute function private.guard_darts_generic_edit();
