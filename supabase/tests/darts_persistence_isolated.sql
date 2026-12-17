\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create schema private;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create table public.tournaments(slug text primary key, organizer_id uuid, sport text, country text, region text, surface text, format_settings jsonb default '{}', ranking_rule text, withdrawal_rule text, forfeit_score integer);
-- Stub only the lower-level creation RPC; exercise the real location migration.
create function public.create_tournament_with_plan(text,text,text,date,text,integer,integer,integer,numeric,text,text,text[],text[],time,integer,integer,boolean,time,integer,text,integer,boolean,jsonb) returns text language plpgsql as $$
begin
 insert into public.tournaments(slug,organizer_id,sport) values($1,auth.uid(),$2);
 return $1;
end $$;
\ir ../migrations/20261213123000_restore_tournament_format_persistence.sql
do $$
declare cfg jsonb:='{"darts":{"legsToWin":3,"semifinalLegsToWin":4,"finalLegsToWin":5}}'; actual jsonb;
begin
insert into public.tournaments(slug,organizer_id,format_settings) values('existing',auth.uid(),'{"keep":true}');
perform public.create_tournament_with_location('darts','Šípky','Open',current_date,'Test',8,4,10,0,'public','public',array[]::text[],array[]::text[],'09:00',0,10,false,null,0,'round_robin',0,false,jsonb_build_object('format_settings',cfg),'Slovensko','Test','Hala');
select format_settings into actual from public.tournaments where slug='darts';
if actual is distinct from cfg then raise exception 'DARTS_SETTINGS_NOT_PERSISTED'; end if;
if (select format_settings from public.tournaments where slug='existing') is distinct from '{"keep":true}'::jsonb then raise exception 'EXISTING_TOURNAMENT_CHANGED'; end if;
end $$;
rollback;
select 'PASS: location RPC persists settings; lower-level creation stubbed' as result;
