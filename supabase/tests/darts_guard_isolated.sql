\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create schema private;
create table public.tournaments(id uuid primary key, sport text, format_settings jsonb);
create table public.tournament_matches(id uuid primary key default gen_random_uuid(), tournament_id uuid references public.tournaments, phase text default 'playoff', round_number integer, match_number integer, status text default 'scheduled', home_score integer, away_score integer, home_team_name text, away_team_name text, home_source text, away_source text, outcome text default 'played');
\ir ../migrations/20261213090000_darts_score_guard.sql
do $$
declare tid uuid:=gen_random_uuid(); football uuid:=gen_random_uuid(); i integer;
begin
insert into public.tournaments values(tid,'Šípky','{"darts":{"legsToWin":3,"semifinalLegsToWin":4,"finalLegsToWin":5}}'),(football,'Futbal','{}');
for i in 1..4 loop
 insert into public.tournament_matches(tournament_id,round_number,match_number,home_team_name,away_team_name) values(tid,1,i,'A'||i,'B'||i);
end loop;
insert into public.tournament_matches(tournament_id,round_number,match_number,home_source,away_source) values(tid,2,5,'Víťaz zápasu 1','Víťaz zápasu 2'),(tid,2,6,'Víťaz zápasu 3','Víťaz zápasu 4'),(tid,3,7,'Víťaz zápasu 5','Víťaz zápasu 6');
begin
 update public.tournament_matches set home_score=4,away_score=1,status='finished' where tournament_id=tid and match_number=5;
 raise exception 'TEST_EARLY_SCORE_ACCEPTED';
exception when others then if sqlerrm<>'WAITING_FOR_PLAYERS' then raise; end if; end;
begin
 update public.tournament_matches set home_score=3,away_score=3,status='finished' where tournament_id=tid and match_number=1;
 raise exception 'TEST_DRAW_ACCEPTED';
exception when others then if sqlerrm<>'INVALID_DARTS_LEGS' then raise; end if; end;
update public.tournament_matches set home_score=3,away_score=1,status='finished' where tournament_id=tid and round_number=1;
update public.tournament_matches set home_score=4,away_score=2,status='finished' where tournament_id=tid and round_number=2;
update public.tournament_matches set home_score=5,away_score=3,status='finished' where tournament_id=tid and round_number=3;
begin
 update public.tournament_matches set home_score=1,away_score=3 where tournament_id=tid and match_number=1;
 raise exception 'TEST_DEPENDENT_CHANGE_ACCEPTED';
exception when others then if sqlerrm<>'DEPENDENT_RESULTS_EXIST' then raise; end if; end;
insert into public.tournament_matches(tournament_id,round_number,match_number,home_score,away_score,status) values(football,1,1,2,2,'finished');
if (select count(*) from public.tournament_matches where tournament_id=tid and status='finished')<>7 then raise exception 'TEST_INCOMPLETE'; end if;
end $$;
rollback;
select 'PASS: isolated darts guard; not full application integration' as result;
