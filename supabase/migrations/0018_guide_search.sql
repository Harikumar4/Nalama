alter table public.documents
  add column index_attempt integer not null default 0,
  add column index_started_at timestamptz;

comment on column public.documents.status is 'For a hospital file: processing while its passages are being prepared for search, ready when every passage is saved, failed when that did not work. A patient''s own file is ready at once, because it is never cut into passages.';
comment on column public.documents.index_attempt is 'How many times preparing this hospital file for search has been started. A save or a failure counts only for the newest try.';
comment on column public.documents.index_started_at is 'When the newest try to prepare this file for search started. A try that has been running for more than ten minutes can be taken over.';

update public.documents set status = 'processing' where patient_id is null and status = 'ready';

drop policy document_chunks_select_with_document on public.document_chunks;

revoke all on public.document_chunks from anon, authenticated;

comment on table public.document_chunks is 'Passages of hospital files, each with its search vector. Only the server reads and writes them. A patient''s own file never has passages.';

create function public.claim_guide_index(p_document_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stale constant interval := interval '10 minutes';
  v_doc public.documents;
begin
  update public.documents d
  set status = 'processing', error = null, index_attempt = d.index_attempt + 1, index_started_at = now()
  where d.id = p_document_id
    and d.patient_id is null
    and (d.status <> 'processing' or d.index_started_at is null or d.index_started_at < now() - v_stale)
  returning d.* into v_doc;
  if not found then
    return jsonb_build_object('status', 'refused');
  end if;
  return jsonb_build_object(
    'status', 'claimed',
    'attempt', v_doc.index_attempt,
    'hospital_id', v_doc.hospital_id,
    'file_name', v_doc.file_name,
    'storage_path', v_doc.storage_path
  );
end;
$$;

comment on function public.claim_guide_index(uuid) is 'Takes a hospital file to prepare it for search and returns what the server needs to read it. Only one of two claims made together wins. A file is taken when it is not being prepared, or when a try never started or has been running for more than ten minutes. A patient''s own file is always refused. Called by the server only.';

create function public.save_guide_passages(p_document_id uuid, p_attempt integer, p_passages jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.documents;
begin
  if jsonb_typeof(p_passages) is distinct from 'array' then
    raise exception 'nalama:bad_passages' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_passages) = 0 or exists (
    select 1 from jsonb_array_elements(p_passages) as p(item)
    where jsonb_typeof(p.item) is distinct from 'object'
      or nullif(btrim(p.item ->> 'content'), '') is null
      or case when jsonb_typeof(p.item -> 'embedding') = 'array' then jsonb_array_length(p.item -> 'embedding') else 0 end <> 384
      or jsonb_typeof(coalesce(p.item -> 'page', 'null'::jsonb)) not in ('number', 'null')
  ) then
    raise exception 'nalama:bad_passages' using errcode = 'P0001';
  end if;

  select * into v_doc from public.documents where id = p_document_id for update;
  if not found or v_doc.patient_id is not null or v_doc.index_attempt <> p_attempt then
    return false;
  end if;

  delete from public.document_chunks where document_id = p_document_id;

  insert into public.document_chunks (hospital_id, document_id, page, content, embedding)
  select v_doc.hospital_id, p_document_id, (p.item ->> 'page')::int, p.item ->> 'content', (p.item -> 'embedding')::text::extensions.vector
  from jsonb_array_elements(p_passages) with ordinality as p(item, n)
  order by p.n;

  update public.documents set status = 'ready', error = null where id = p_document_id;
  return true;
end;
$$;

comment on function public.save_guide_passages(uuid, integer, jsonb) is 'Saves every passage of a hospital file and marks the file ready, in one step: all of it happens or none of it. Passages saved by an earlier try are replaced, so saving twice is safe. Returns false and changes nothing when the file was removed, is a patient''s own file, or a newer try has started. Called by the server only.';

create function public.fail_guide_index(p_document_id uuid, p_attempt integer, p_error text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.documents
  set status = 'failed', error = left(p_error, 200)
  where id = p_document_id and patient_id is null and status = 'processing' and index_attempt = p_attempt;
  return found;
end;
$$;

comment on function public.fail_guide_index(uuid, integer, text) is 'Marks a hospital file as failed when preparing it for search did not work, with a short reason for the server log. It counts only for the newest try. Called by the server only.';

create function public.search_guide_passages(p_hospital_id uuid, p_topic_ids uuid[], p_embedding extensions.vector, p_count integer)
returns table (chunk_id uuid, document_id uuid, topic_id uuid, file_name text, page integer, content text, distance double precision)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, d.id, d.topic_id, d.file_name, c.page, c.content, (c.embedding operator(extensions.<=>) p_embedding)::double precision
  from public.document_chunks c
  join public.documents d on d.id = c.document_id and d.hospital_id = c.hospital_id
  where c.hospital_id = p_hospital_id
    and d.hospital_id = p_hospital_id
    and d.patient_id is null
    and d.status = 'ready'
    and d.topic_id = any (p_topic_ids)
  order by c.embedding operator(extensions.<=>) p_embedding, c.id
  limit least(greatest(coalesce(p_count, 0), 0), 20)
$$;

comment on function public.search_guide_passages(uuid, uuid[], extensions.vector, integer) is 'The passages closest in meaning to a search vector, nearest first, at most twenty. It always keeps to one hospital and to the given topics, and only to hospital files that are ready. It compares every passage exactly, because there are too few to need an index. Called by the server only.';

revoke all on function public.claim_guide_index(uuid) from public, anon, authenticated;
revoke all on function public.save_guide_passages(uuid, integer, jsonb) from public, anon, authenticated;
revoke all on function public.fail_guide_index(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.search_guide_passages(uuid, uuid[], extensions.vector, integer) from public, anon, authenticated;
grant execute on function public.claim_guide_index(uuid) to service_role;
grant execute on function public.save_guide_passages(uuid, integer, jsonb) to service_role;
grant execute on function public.fail_guide_index(uuid, integer, text) to service_role;
grant execute on function public.search_guide_passages(uuid, uuid[], extensions.vector, integer) to service_role;
