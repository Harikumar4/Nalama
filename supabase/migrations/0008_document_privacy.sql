drop policy documents_select_own_hospital on public.documents;

create policy documents_select_hospital_or_carer on public.documents
  for select to authenticated
  using (hospital_id = app.staff_hospital() and (patient_id is null or app.cares_for(patient_id)));

drop policy document_chunks_select_own_hospital on public.document_chunks;

create policy document_chunks_select_with_document on public.document_chunks
  for select to authenticated
  using (
    hospital_id = app.staff_hospital()
    and exists (select 1 from public.documents d where d.id = document_id)
  );

comment on policy document_chunks_select_with_document on public.document_chunks is 'A piece of a file can be read only by someone who can read the file itself.';

create function app.file_readable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[1] is distinct from app.staff_hospital()::text then false
    when (storage.foldername(p_name))[2] = 'hospital' then true
    when (storage.foldername(p_name))[2] = 'patients'
      and (storage.foldername(p_name))[3] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then app.cares_for(((storage.foldername(p_name))[3])::uuid)
    else false
  end
$$;

comment on function app.file_readable(text) is 'Whether the signed-in staff member may list or open the file at this path: hospital files for all its staff, patient files only for the admin and the patient''s own doctor and nurse.';

revoke all on function app.file_readable(text) from public;
grant execute on function app.file_readable(text) to authenticated, service_role;

drop policy files_select_own_hospital on storage.objects;

create policy files_select_allowed on storage.objects
  for select to authenticated
  using (bucket_id = 'files' and app.file_readable(name));
