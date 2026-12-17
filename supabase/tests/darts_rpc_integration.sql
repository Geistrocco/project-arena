\set ON_ERROR_STOP on
-- Run ONLY against the disposable PostgreSQL service in darts-database.yml.
-- Minimal identity/directory prerequisites; every tournament table, RPC and
-- scoring trigger below comes from the actual checked-out migration files.
begin;
create role anon;
create role authenticated;
create schema auth;
create schema private;
create schema extensions;
create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create table public.profiles(id uuid primary key references auth.users, full_name text);
create function private.is_platform_admin(uuid) returns boolean language sql stable as $$ select false $$;
\ir ../migrations/20260905121745_add_club_directory.sql
create table public.club_teams(id uuid primary key, club_id text references public.clubs, name text, category text, status text);
create table public.team_memberships(team_id uuid references public.club_teams, user_id uuid references auth.users, role text);
\ir ../migrations/20260910080206_persist_tournaments.sql
\ir ../migrations/20260910101901_add_tournament_schedule_settings.sql
\ir ../migrations/20260910124926_add_tournament_game_system.sql
\ir ../migrations/20260911072334_tournament_matches_and_standings.sql
\ir ../migrations/20260911093357_edit_tournament_and_regenerate_plan.sql
\ir ../migrations/20260920120000_tournament_region_and_surface.sql
\ir ../migrations/20260920160000_recommended_tournament_formats.sql
\ir ../migrations/20260922113000_support_multistage_group_membership.sql
\ir ../migrations/20260922214500_add_final_group_match_phase.sql
\ir ../migrations/20260923123000_tournament_scorekeepers.sql
\ir ../migrations/20261026161559_tournament_result_lock.sql
\ir ../migrations/20261114053300_tournament_applications.sql
\ir ../migrations/20261114060313_accepted_teams_draw.sql
\ir ../migrations/20261114065403_tournament_tie_breaks.sql
\ir ../migrations/20261114091346_tournament_incidents.sql
\ir ../migrations/20261114102350_tennis_completion.sql
\ir ../migrations/20261211182140_idempotent_tournament_creation.sql
insert into auth.users values ('00000000-0000-4000-8000-000000000001','owner@example.invalid'),('00000000-0000-4000-8000-000000000002','outsider@example.invalid');
insert into public.profiles values ('00000000-0000-4000-8000-000000000001','Test organizer');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('test.darts_plan', :'darts_plan', true);

-- Existing football tournament before installing the darts migrations.
select public.create_tournament_once('00000000-0000-4000-8000-000000000010','Football existing','Futbal','U12',current_date,'Test',2,1,20,0,'public','all',array[]::text[],array['FC A','FC B'],'09:00',3,25,false,null,null,'round_robin',null,false,
 '{"groups":[{"code":"A","name":"Group A","sort_order":1}],"teams":[{"group_code":"A","slot_number":1,"team_name":"FC A"},{"group_code":"A","slot_number":2,"team_name":"FC B"}],"matches":[{"group_code":"A","phase":"group","round_number":1,"match_number":1,"starts_at":"09:00","field_number":1,"home_team_name":"FC A","away_team_name":"FC B"}],"ranking_rule":"legacy","preferred_end":"09:25"}'::jsonb,
 'Slovensko','Trnavský kraj','Hala') as football_slug \gset
select set_config('test.football_slug', :'football_slug',true);
select public.update_tournament_match_score(id,2,2) from public.tournament_matches where tournament_id=(select id from public.tournaments where slug=:'football_slug');
create temp table football_before as select to_jsonb(t) as state from public.tournaments t where slug=:'football_slug';
create temp table football_matches_before as select to_jsonb(m) as state from public.tournament_matches m where tournament_id=(select id from public.tournaments where slug=:'football_slug');
\ir ../migrations/20261213090000_darts_score_guard.sql
\ir ../migrations/20261213123000_restore_tournament_format_persistence.sql

-- Use the identical creation RPC and JSON plan produced by the real TS generator.
do $$
declare
 plan jsonb:=current_setting('test.darts_plan')::jsonb;
 names text[]:=array['Player 1','Player 2','Player 3','Player 4','Player 5','Player 6','Player 7','Player 8'];
 slug1 text; slug2 text; tid uuid; mid uuid; m public.tournament_matches; i integer;
 football_id uuid; rejected boolean; expected text; bad integer[][]:=array[[2,1],[3,3],[4,2],[-1,3]];
begin
 slug1:=public.create_tournament_once('00000000-0000-4000-8000-000000000020','Darts integration','Šípky','OPEN',current_date,'Test',8,4,1,0,'invitation','all',array[]::text[],names,'09:00',3,5,false,null,null,'round_robin',null,false,plan,'Slovensko','Trnavský kraj','Iný povrch');
 slug2:=public.create_tournament_once('00000000-0000-4000-8000-000000000020','Darts integration','Šípky','OPEN',current_date,'Test',8,4,1,0,'invitation','all',array[]::text[],names,'09:00',3,5,false,null,null,'round_robin',null,false,plan,'Slovensko','Trnavský kraj','Iný povrch');
 if slug1 is distinct from slug2 or (select count(*) from public.tournaments where sport='Šípky')<>1 then raise exception 'Duplicate creation';end if;
 select id into strict tid from public.tournaments where slug=slug1 and format_settings=plan->'format_settings';
 if (select count(*) from public.tournament_group_teams where tournament_id=tid)<>8 or (select count(*) from public.tournament_matches where tournament_id=tid)<>7 or (select count(*) from public.tournament_invited_teams where tournament_id=tid)<>8 then raise exception 'Incomplete persisted bracket';end if;
 if exists(select 1 from public.tournament_matches where tournament_id=tid and phase<>'playoff') then raise exception 'Wrong match phase';end if;
 -- A generic editor cannot rewrite a darts bracket or convert a football tournament.
 rejected:=false;begin
 perform public.update_tournament_with_location(slug1,'Edited darts','Šípky','OPEN',current_date,'Test',8,4,10,0,'invitation','all',array[]::text[],names,'09:00',3,15,false,null,null,'round_robin',null,false,plan,true,'Slovensko','Trnavský kraj','Hala');
 exception when others then if sqlerrm<>'DARTS_EDITOR_NOT_SUPPORTED' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Generic darts editor accepted';end if;
 rejected:=false;begin
 perform public.update_tournament_with_location(current_setting('test.football_slug'),'Converted football','Šípky','OPEN',current_date,'Test',8,4,10,0,'invitation','all',array[]::text[],names,'09:00',3,15,false,null,null,'round_robin',null,false,plan||'{"ranking_rule":"legacy"}'::jsonb,true,'Slovensko','Trnavský kraj','Hala');
 exception when others then if sqlerrm<>'DARTS_EDITOR_NOT_SUPPORTED' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Existing football converted to darts';end if;
 select id into strict mid from public.tournament_matches where tournament_id=tid and match_number=5;
 rejected:=false;begin perform public.update_tournament_match_score(mid,4,1);exception when others then if sqlerrm not in ('WAITING_FOR_PLAYERS','UNRESOLVED_QUALIFIER') then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Premature semifinal accepted';end if;
 select id into strict mid from public.tournament_matches where tournament_id=tid and match_number=1;
 for i in 1..array_length(bad,1) loop
 rejected:=false;begin perform public.update_tournament_match_score(mid,bad[i][1],bad[i][2]);exception when others then if sqlerrm not in ('INVALID_DARTS_LEGS','Invalid score','Playoff matches need a winner') then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Invalid legs accepted';end if;
 end loop;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
 rejected:=false;begin perform public.update_tournament_match_score(mid,3,1);exception when others then if sqlerrm<>'Not allowed' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Unauthorized score accepted';end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
 for m in select * from public.tournament_matches where tournament_id=tid and round_number=1 order by match_number loop
 perform public.update_tournament_match_score(m.id,3,1);
 if private.resolve_ranked_source(tid,'Víťaz zápasu '||m.match_number) is distinct from m.home_team_name then raise exception 'Quarterfinal winner not resolved';end if;
 end loop;
 for m in select * from public.tournament_matches where tournament_id=tid and round_number=2 order by match_number loop
 rejected:=false;begin perform public.update_tournament_match_score(m.id,3,1);exception when others then if sqlerrm<>'INVALID_DARTS_LEGS' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Wrong semifinal target accepted';end if;
 expected:=private.resolve_ranked_source(tid,m.away_source);
 if expected is null then raise exception 'Semifinal participant missing';end if;
 perform public.update_tournament_match_score(m.id,2,4);
 if private.resolve_ranked_source(tid,'Víťaz zápasu '||m.match_number) is distinct from expected then raise exception 'Semifinal winner not resolved';end if;
 end loop;
 select * into strict m from public.tournament_matches where tournament_id=tid and match_number=7;
 expected:=private.resolve_ranked_source(tid,m.home_source);
 if expected is null or private.resolve_ranked_source(tid,m.away_source) is null then raise exception 'Final participants missing';end if;
 rejected:=false;begin perform public.update_tournament_match_score(m.id,4,1);exception when others then if sqlerrm<>'INVALID_DARTS_LEGS' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Wrong final target accepted';end if;
 perform public.update_tournament_match_score(m.id,5,4);
 if private.resolve_ranked_source(tid,'Víťaz zápasu 7') is distinct from expected then raise exception 'Champion not resolved';end if;
 select id into strict mid from public.tournament_matches where tournament_id=tid and match_number=1;
 rejected:=false;begin perform public.update_tournament_match_score(mid,0,3);exception when others then if sqlerrm<>'DEPENDENT_RESULTS_EXIST' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Dependent result overwritten';end if;
 perform public.set_tournament_result_lock(slug1,true,null);
 rejected:=false;begin perform public.update_tournament_match_score(m.id,5,3);exception when others then if sqlerrm<>'RESULTS_LOCKED' then raise;end if;rejected:=true;end;
 if not rejected then raise exception 'Locked score overwritten';end if;
 select id into strict football_id from public.tournaments where slug=current_setting('test.football_slug');
 if (select to_jsonb(t) from public.tournaments t where t.id=football_id) is distinct from (select state from football_before) or (select to_jsonb(x) from public.tournament_matches x where x.tournament_id=football_id) is distinct from (select state from football_matches_before) then raise exception 'Existing football changed';end if;
 select id into strict mid from public.tournament_matches where tournament_id=football_id;
 perform public.update_tournament_match_score(mid,2,2);
 if not exists(select 1 from public.tournament_matches where id=mid and home_score=2 and away_score=2) then raise exception 'Football scoring broken';end if;
 raise notice 'PASS: persisted real bracket, idempotency, invalid scores, round targets, winner resolution, permissions, dependent results, result lock, generic editor guard, football protection';
end $$;
rollback;
