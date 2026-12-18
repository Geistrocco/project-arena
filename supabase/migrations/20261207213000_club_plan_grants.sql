create table private.club_plan_grants (
  club_id text primary key references public.clubs(id) on delete cascade,
  plan text not null check (plan in ('gold', 'platinum')),
  valid_until date,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table private.club_plan_grants enable row level security;
revoke all on private.club_plan_grants from public, anon, authenticated;

create function public.admin_list_club_plan_grants(p_query text default '')
returns table (
  club_id text, club_name text, city text, sport text, country text,
  plan text, valid_until date, is_active boolean
) language plpgsql stable security definer set search_path = '' as $$
declare q text := private.normalize_club_search(left(p_query, 100));
begin
  if not coalesce(private.is_platform_admin((select auth.uid())), false) then
    raise exception 'Not authorized';
  end if;

  return query
    select c.id, c.name, c.city, c.sport, c.country, g.plan, g.valid_until,
      coalesce(c.status = 'active' and g.plan is not null
        and (g.valid_until is null or g.valid_until >= (now() at time zone 'Europe/Bratislava')::date), false)
    from public.clubs c
    left join private.club_plan_grants g on g.club_id = c.id
    where (q = '' and g.club_id is not null)
      or (q <> '' and (c.status = 'active' or g.club_id is not null)
        and not exists (
          select 1 from unnest(string_to_array(q, ' ')) fragment(value)
          where position(fragment.value in private.normalize_club_search(concat_ws(' ', c.name, c.short_name, c.city))) = 0
        ))
    order by c.name, c.city, c.id
    limit 40;
end;
$$;

create function public.admin_set_club_plan_grant(p_club_id text, p_plan text, p_valid_until date default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if not coalesce(private.is_platform_admin(uid), false) then
    raise exception 'Not authorized';
  end if;
  if p_plan is null then
    delete from private.club_plan_grants g where g.club_id = p_club_id;
    return;
  end if;
  if p_plan not in ('gold', 'platinum')
    or (p_valid_until is not null and (not isfinite(p_valid_until) or p_valid_until < (now() at time zone 'Europe/Bratislava')::date))
    or not exists (select 1 from public.clubs c where c.id = p_club_id and c.status = 'active') then
    raise exception 'Invalid club plan grant';
  end if;

  insert into private.club_plan_grants (club_id, plan, valid_until, updated_by)
    values (p_club_id, p_plan, p_valid_until, uid)
    on conflict (club_id) do update
      set plan = excluded.plan, valid_until = excluded.valid_until, updated_by = excluded.updated_by, updated_at = now();
end;
$$;

revoke all on function public.admin_list_club_plan_grants(text),
  public.admin_set_club_plan_grant(text, text, date) from public, anon, authenticated;
grant execute on function public.admin_list_club_plan_grants(text),
  public.admin_set_club_plan_grant(text, text, date) to authenticated;
