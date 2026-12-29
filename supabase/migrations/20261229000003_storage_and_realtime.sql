-- Storage buckets + realtime (Supabase features chosen by the owner: Auth, Storage, Realtime, Edge Functions)

-- Buckets. Files live under <tenant_id>/... so policies can check membership from the path.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('tenant-logos', 'tenant-logos', true, 2097152, array['image/png','image/jpeg','image/webp','image/svg+xml']),
  ('tenant-documents', 'tenant-documents', false, 20971520, array['application/pdf','image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

-- Logos: anyone can view (they show on the public portal); owners/admins of that tenant can upload/replace/delete.
create policy "logos: public read" on storage.objects for select
  using (bucket_id = 'tenant-logos');
create policy "logos: tenant admins write" on storage.objects for insert to authenticated
  with check (bucket_id = 'tenant-logos'
    and public.is_tenant_member(((storage.foldername(name))[1])::uuid, array['tenant_owner','tenant_admin']::member_role[]));
create policy "logos: tenant admins update" on storage.objects for update to authenticated
  using (bucket_id = 'tenant-logos'
    and public.is_tenant_member(((storage.foldername(name))[1])::uuid, array['tenant_owner','tenant_admin']::member_role[]));
create policy "logos: tenant admins delete" on storage.objects for delete to authenticated
  using (bucket_id = 'tenant-logos'
    and public.is_tenant_member(((storage.foldername(name))[1])::uuid, array['tenant_owner','tenant_admin']::member_role[]));

-- Documents: private. Members of the tenant can read; staff and above can upload/delete.
create policy "documents: members read" on storage.objects for select to authenticated
  using (bucket_id = 'tenant-documents'
    and public.is_tenant_member(((storage.foldername(name))[1])::uuid));
create policy "documents: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'tenant-documents'
    and public.is_tenant_member(((storage.foldername(name))[1])::uuid, array['tenant_owner','tenant_admin','staff']::member_role[]));
create policy "documents: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'tenant-documents'
    and public.is_tenant_member(((storage.foldername(name))[1])::uuid, array['tenant_owner','tenant_admin','staff']::member_role[]));

-- Realtime: live notifications and support chat (RLS still decides who receives each row).
alter publication supabase_realtime add table public.notifications, public.support_messages;
