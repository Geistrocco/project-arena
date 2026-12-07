alter table public.team_chat_messages
  add column requires_acknowledgement boolean not null default false;

create index team_chat_pinned_announcements_idx on public.team_chat_messages
  (team_id, created_at desc, id desc)
  where is_announcement and is_pinned and nomination_id is null and deleted_at is null;

create table public.team_announcement_acknowledgements (
  message_id uuid not null references public.team_chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  revision_at timestamptz not null,
  primary key (message_id, user_id)
);

alter table public.team_announcement_acknowledgements enable row level security;
revoke all on public.team_announcement_acknowledgements from public, anon, authenticated;

create function public.publish_pinned_team_announcement(
  p_team_id uuid, p_body text, p_require_acknowledgement boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare message_id uuid;
begin
  -- The existing chat writer checks membership and staff permission.
  message_id := public.send_team_chat_message(p_team_id, p_body, null, true);
  update public.team_chat_messages m
    set is_pinned = true, requires_acknowledgement = coalesce(p_require_acknowledgement, false)
    where m.id = message_id;
  return message_id;
end;
$$;

create function public.get_pinned_team_announcement(p_team_id uuid)
returns table (
  id uuid, body text, author_name text, created_at timestamptz, revision_at timestamptz,
  requires_acknowledgement boolean, can_acknowledge boolean, acknowledged boolean,
  recipients jsonb
) language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  is_manager boolean;
  announcement public.team_chat_messages%rowtype;
begin
  if not coalesce(private.can_read_team_chat(p_team_id, uid), false) then
    raise exception 'Not authorized';
  end if;
  select m.* into announcement
    from public.team_chat_messages m
    where m.team_id = p_team_id and m.nomination_id is null
      and m.is_announcement and m.is_pinned and m.deleted_at is null
    order by m.created_at desc, m.id desc limit 1;
  if not found then return; end if;
  is_manager := private.can_manage_team_chat(p_team_id, uid);

  return query
    select m.id, m.body, coalesce(nullif(author.full_name, ''), 'Člen tímu'), m.created_at,
      coalesce(m.edited_at, m.created_at), m.requires_acknowledgement,
      m.requires_acknowledgement and uid <> m.author_id,
      coalesce(mine.revision_at = coalesce(m.edited_at, m.created_at), false),
      case when is_manager and m.requires_acknowledgement then coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', coalesce(nullif(profile.full_name, ''), 'Člen tímu'),
          'acknowledged', coalesce(receipt.revision_at = coalesce(m.edited_at, m.created_at), false)
        ) order by profile.full_name nulls last, member.user_id)
        from (
          select staff.user_id from public.team_memberships staff where staff.team_id = p_team_id
          union
          select pg.guardian_user_id from public.team_players tp
            join public.player_guardians pg on pg.player_id = tp.player_id
            where tp.team_id = p_team_id and tp.status = 'active'
        ) member
        left join public.profiles profile on profile.id = member.user_id
        left join public.team_announcement_acknowledgements receipt
          on receipt.message_id = m.id and receipt.user_id = member.user_id
        where member.user_id <> m.author_id and private.can_read_team_chat(p_team_id, member.user_id)
      ), '[]'::jsonb) else '[]'::jsonb end
    from public.team_chat_messages m
    left join public.profiles author on author.id = m.author_id
    left join public.team_announcement_acknowledgements mine on mine.message_id = m.id and mine.user_id = uid
    where m.id = announcement.id;
end;
$$;

create function public.acknowledge_team_announcement(p_team_id uuid, p_message_id uuid, p_revision_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if not coalesce(private.can_read_team_chat(p_team_id, uid), false) then
    raise exception 'Not authorized';
  end if;
  perform 1 from public.team_chat_messages m
    where m.id = p_message_id and m.team_id = p_team_id and m.nomination_id is null
      and m.is_announcement and m.is_pinned and m.deleted_at is null
      and m.requires_acknowledgement and m.author_id <> uid
      and coalesce(m.edited_at, m.created_at) = p_revision_at
    for update;
  if not found then raise exception 'Announcement unavailable'; end if;

  insert into public.team_announcement_acknowledgements as receipt (message_id, user_id, revision_at)
    values (p_message_id, uid, p_revision_at)
    on conflict (message_id, user_id) do update set revision_at = excluded.revision_at
    where receipt.revision_at is distinct from excluded.revision_at;
end;
$$;

revoke all on function public.publish_pinned_team_announcement(uuid, text, boolean),
  public.get_pinned_team_announcement(uuid), public.acknowledge_team_announcement(uuid, uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.publish_pinned_team_announcement(uuid, text, boolean),
  public.get_pinned_team_announcement(uuid), public.acknowledge_team_announcement(uuid, uuid, timestamptz)
  to authenticated;
