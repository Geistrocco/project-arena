insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tournament-covers', 'tournament-covers', false, 3145728, array['image/jpeg', 'image/png', 'image/webp']);

-- Each object is named with the tournament slug. Tournament RLS also applies
-- to the lookup, including visibility of private and cancelled tournaments.
create policy "Tournament covers follow tournament visibility"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'tournament-covers'
  and (select coalesce((public.get_site_access()->>'allowed')::boolean, false))
  and exists (select 1 from public.tournaments t where t.slug = storage.objects.name)
);

create policy "Organizers can add their tournament cover"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tournament-covers'
  and (select coalesce((public.get_site_access()->>'allowed')::boolean, false))
  and exists (select 1 from public.tournaments t where t.slug = storage.objects.name and t.organizer_id = (select auth.uid()))
);

create policy "Organizers can replace their tournament cover"
on storage.objects for update to authenticated
using (
  bucket_id = 'tournament-covers'
  and (select coalesce((public.get_site_access()->>'allowed')::boolean, false))
  and exists (select 1 from public.tournaments t where t.slug = storage.objects.name and t.organizer_id = (select auth.uid()))
)
with check (
  bucket_id = 'tournament-covers'
  and (select coalesce((public.get_site_access()->>'allowed')::boolean, false))
  and exists (select 1 from public.tournaments t where t.slug = storage.objects.name and t.organizer_id = (select auth.uid()))
);

create policy "Organizers can delete their tournament cover"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tournament-covers'
  and (select coalesce((public.get_site_access()->>'allowed')::boolean, false))
  and exists (select 1 from public.tournaments t where t.slug = storage.objects.name and t.organizer_id = (select auth.uid()))
);
