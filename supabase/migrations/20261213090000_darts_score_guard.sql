-- Darts-only guard; existing sports retain their current scoring rules.
create or replace function private.guard_darts_match_score()
returns trigger language plpgsql security definer set search_path='' as $$
declare t public.tournaments%rowtype; cfg jsonb; last_round integer; target integer; src text; prior public.tournament_matches%rowtype;
begin
 if tg_op='UPDATE' then
   if (new.home_score,new.away_score,new.status) is not distinct from (old.home_score,old.away_score,old.status) then return new; end if;
 end if;
 select * into t from public.tournaments where id=new.tournament_id for update;
 if t.sport is distinct from 'Šípky' or t.format_settings->'darts' is null then return new; end if;
 if new.home_score is null and new.away_score is null and new.status<>'finished' then
   if tg_op='UPDATE' then if old.status='finished' then raise exception 'DARTS_RESULT_RESET_NOT_SUPPORTED'; end if; end if;
   return new;
 end if;
 cfg:=t.format_settings->'darts';
 select max(round_number) into last_round from public.tournament_matches where tournament_id=t.id;
 target:=case when new.round_number=last_round then (cfg->>'finalLegsToWin')::integer when new.round_number=last_round-1 then (cfg->>'semifinalLegsToWin')::integer else (cfg->>'legsToWin')::integer end;
 if target is null or target not between 1 and 15 or new.phase<>'playoff' or new.status<>'finished' or new.home_score is null or new.away_score is null or least(new.home_score,new.away_score)<0 or greatest(new.home_score,new.away_score)<>target or least(new.home_score,new.away_score)>=target then raise exception 'INVALID_DARTS_LEGS'; end if;
 if (new.home_team_name is null and new.home_source is null) or (new.away_team_name is null and new.away_source is null) then raise exception 'WAITING_FOR_PLAYERS'; end if;
 foreach src in array array[new.home_source,new.away_source] loop
   if src is null then continue; end if;
   if src !~ '^Víťaz zápasu [0-9]+$' then raise exception 'INVALID_DARTS_SOURCE'; end if;
   select * into prior from public.tournament_matches where tournament_id=t.id and match_number=substring(src from '[0-9]+$')::integer;
   if prior.id is null or prior.round_number<>new.round_number-1 or prior.status<>'finished' or prior.home_score is null or prior.away_score is null or prior.home_score=prior.away_score or prior.outcome is distinct from 'played' then raise exception 'WAITING_FOR_PLAYERS'; end if;
 end loop;
 if tg_op='UPDATE' then
   if old.status='finished' and (old.home_score>old.away_score) is distinct from (new.home_score>new.away_score) and exists(select 1 from public.tournament_matches m where m.tournament_id=t.id and ('Víťaz zápasu '||old.match_number) in (m.home_source,m.away_source) and (m.status='finished' or m.home_score is not null or m.away_score is not null)) then raise exception 'DEPENDENT_RESULTS_EXIST'; end if;
 end if;
 return new;
end $$;
revoke all on function private.guard_darts_match_score() from public,anon,authenticated;
drop trigger if exists darts_score_guard on public.tournament_matches;
create trigger darts_score_guard before insert or update on public.tournament_matches for each row execute function private.guard_darts_match_score();
