create table private.team_private_threads (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.club_teams(id) on delete cascade,
  player_id uuid not null references public.player_profiles(id) on delete cascade,
  guardian_id uuid not null references auth.users(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  unique (team_id, player_id, guardian_id, coach_id),
  check (guardian_id <> coach_id)
);

create index team_private_threads_coach_idx on private.team_private_threads (team_id, coach_id);
create index team_private_threads_guardian_idx on private.team_private_threads (team_id, guardian_id);

create table private.team_private_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references private.team_private_threads(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default clock_timestamp()
);

create index team_private_messages_thread_idx on private.team_private_messages (thread_id, created_at desc, id desc);

alter table private.team_private_threads enable row level security;
alter table private.team_private_messages enable row level security;
revoke all on private.team_private_threads, private.team_private_messages from public, anon, authenticated;

create function private.active_team_guardian(p_team uuid, p_player uuid, p_guardian uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.team_players tp
    join public.club_teams t on t.id = tp.team_id and t.status = 'active'
    join public.player_profiles p on p.id = tp.player_id and p.status = 'active'
    join public.player_guardians g on g.player_id = tp.player_id
    where tp.team_id = p_team and tp.player_id = p_player and tp.status = 'active'
      and g.guardian_user_id = p_guardian
  );
$$;

create function private.active_team_message_coach(p_team uuid, p_coach uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.team_memberships m
    join public.club_teams t on t.id = m.team_id and t.status = 'active'
    where m.team_id = p_team and m.user_id = p_coach and m.role = 'coach'
  );
$$;

create function private.can_access_team_private_thread(t private.team_private_threads, p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(p_user in (t.guardian_id, t.coach_id), false)
    and private.active_team_guardian(t.team_id, t.player_id, t.guardian_id)
    and private.active_team_message_coach(t.team_id, t.coach_id);
$$;

revoke all on function private.active_team_guardian(uuid, uuid, uuid),
  private.active_team_message_coach(uuid, uuid),
  private.can_access_team_private_thread(private.team_private_threads, uuid)
  from public, anon, authenticated;

create function public.get_team_private_inbox(p_team_id uuid, p_thread_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); result jsonb;
begin
  if not coalesce(private.can_read_team_chat(p_team_id, uid), false) then
    raise exception 'Not authorized';
  end if;

  with children as (
    select p.id, p.full_name as name
    from public.team_players tp
    join public.player_profiles p on p.id = tp.player_id
    where tp.team_id = p_team_id and tp.status = 'active'
      and private.active_team_guardian(p_team_id, tp.player_id, uid)
  ), threads as (
    select t.id, p.full_name as player_name,
      coalesce(nullif(profile.full_name, ''), case when uid = t.guardian_id then 'Tréner' else 'Rodič' end) as contact_name,
      recent.created_at as last_message_at
    from private.team_private_threads t
    join public.player_profiles p on p.id = t.player_id
    left join public.profiles profile on profile.id = case when uid = t.guardian_id then t.coach_id else t.guardian_id end
    join lateral (
      select m.created_at from private.team_private_messages m where m.thread_id = t.id
      order by m.created_at desc, m.id desc limit 1
    ) recent on true
    where t.team_id = p_team_id and (uid = t.guardian_id or uid = t.coach_id)
      and private.can_access_team_private_thread(t, uid)
  )
  select jsonb_build_object(
    'children', coalesce((select jsonb_agg(to_jsonb(c) order by c.name, c.id) from children c), '[]'::jsonb),
    'coaches', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(p.full_name, ''), 'Tréner'))
        order by p.full_name, m.user_id)
      from public.team_memberships m left join public.profiles p on p.id = m.user_id
      where m.team_id = p_team_id and m.role = 'coach' and m.user_id <> uid
        and exists (select 1 from children)
    ), '[]'::jsonb),
    'threads', coalesce((select jsonb_agg(to_jsonb(t) order by t.last_message_at desc, t.id) from threads t), '[]'::jsonb),
    'selected', (select to_jsonb(t) from threads t where t.id = p_thread_id),
    'messages', coalesce((
      select jsonb_agg(to_jsonb(message) order by message.created_at, message.id)
      from (
        select m.id, m.body, m.created_at, m.author_id = uid as mine
        from private.team_private_messages m join threads t on t.id = m.thread_id
        where m.thread_id = p_thread_id
        order by m.created_at desc, m.id desc limit 100
      ) message
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create function public.send_team_private_message(
  p_team_id uuid, p_body text, p_thread_id uuid default null,
  p_player_id uuid default null, p_coach_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); target private.team_private_threads%rowtype;
begin
  if uid is null or p_body is null or char_length(btrim(p_body)) not between 1 and 2000 then
    raise exception 'Invalid message';
  end if;

  if p_thread_id is not null then
    select t.* into target from private.team_private_threads t
    where t.id = p_thread_id and t.team_id = p_team_id
      and (uid = t.guardian_id or uid = t.coach_id);
  else
    if p_coach_id is null or p_coach_id = uid
      or not private.active_team_message_coach(p_team_id, p_coach_id)
      or not private.active_team_guardian(p_team_id, p_player_id, uid) then
      raise exception 'Not authorized';
    end if;
    insert into private.team_private_threads (team_id, player_id, guardian_id, coach_id)
      values (p_team_id, p_player_id, uid, p_coach_id)
      on conflict (team_id, player_id, guardian_id, coach_id) do nothing;
    select t.* into target from private.team_private_threads t
      where t.team_id = p_team_id and t.player_id = p_player_id and t.guardian_id = uid and t.coach_id = p_coach_id;
  end if;

  if target.id is null or not private.can_access_team_private_thread(target, uid) then
    raise exception 'Not authorized';
  end if;
  insert into private.team_private_messages (thread_id, author_id, body)
    values (target.id, uid, btrim(p_body));
  return target.id;
end;
$$;

revoke all on function public.get_team_private_inbox(uuid, uuid),
  public.send_team_private_message(uuid, text, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_team_private_inbox(uuid, uuid),
  public.send_team_private_message(uuid, text, uuid, uuid, uuid) to authenticated;
