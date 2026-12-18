insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'files',
  'files',
  false,
  20971520,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'text/plain'
  ]
)
on conflict (id) do nothing;

create function app.file_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (storage.foldername(p_name))[1] = app.staff_hospital()::text
    and (
      ((storage.foldername(p_name))[2] = 'hospital' and app.is_admin())
      or (
        (storage.foldername(p_name))[2] = 'patients'
        and (storage.foldername(p_name))[3] ~ '^[0-9a-f-]{36}$'
        and app.cares_for(((storage.foldername(p_name))[3])::uuid)
      )
    )
$$;

comment on function app.file_allowed(text) is 'Whether the signed-in staff member may add or remove the file at this path: hospital files for the admin, patient files for the patient''s carers, always inside their own hospital''s folder.';

revoke all on function app.file_allowed(text) from public;
grant execute on function app.file_allowed(text) to authenticated, service_role;

create policy files_select_own_hospital on storage.objects
  for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = app.staff_hospital()::text);

create policy files_insert_allowed on storage.objects
  for insert to authenticated
  with check (bucket_id = 'files' and app.file_allowed(name));

create policy files_update_allowed on storage.objects
  for update to authenticated
  using (bucket_id = 'files' and app.file_allowed(name))
  with check (bucket_id = 'files' and app.file_allowed(name));

create policy files_delete_allowed on storage.objects
  for delete to authenticated
  using (bucket_id = 'files' and app.file_allowed(name));
