drop policy documents_update_owner on public.documents;

revoke update on public.documents from authenticated;

drop policy files_update_allowed on storage.objects;
