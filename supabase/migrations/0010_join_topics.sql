create function public.join_topics(p_keep uuid, p_drop uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital uuid := app.staff_hospital();
  v_keep public.care_topics;
  v_drop public.care_topics;
  v_patients int := 0;
  v_files int := 0;
begin
  if v_hospital is null or not app.is_admin() then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_hospital::text, 0));

  select * into v_keep from public.care_topics where id = p_keep and hospital_id = v_hospital for update;
  if not found then
    raise exception 'nalama:not_found' using errcode = 'P0001';
  end if;
  select * into v_drop from public.care_topics where id = p_drop and hospital_id = v_hospital for update;
  if not found then
    raise exception 'nalama:not_found' using errcode = 'P0001';
  end if;
  if v_keep.id = v_drop.id then
    raise exception 'nalama:same_topic' using errcode = 'P0001';
  end if;
  if v_keep.kind = 'general' or v_drop.kind = 'general' then
    raise exception 'nalama:general' using errcode = 'P0001';
  end if;
  if v_keep.kind <> v_drop.kind then
    raise exception 'nalama:different_kind' using errcode = 'P0001';
  end if;

  if v_drop.kind = 'surgery' then
    update public.patients set surgery_id = v_keep.id where hospital_id = v_hospital and surgery_id = v_drop.id;
    get diagnostics v_patients = row_count;
  else
    select count(*) into v_patients from public.patient_conditions where hospital_id = v_hospital and topic_id = v_drop.id;
    delete from public.patient_conditions d
    where d.hospital_id = v_hospital and d.topic_id = v_drop.id
      and exists (select 1 from public.patient_conditions k where k.patient_id = d.patient_id and k.topic_id = v_keep.id);
    update public.patient_conditions set topic_id = v_keep.id where hospital_id = v_hospital and topic_id = v_drop.id;
  end if;

  update public.documents set topic_id = v_keep.id where hospital_id = v_hospital and topic_id = v_drop.id;
  get diagnostics v_files = row_count;

  update public.topic_aliases set topic_id = v_keep.id where hospital_id = v_hospital and topic_id = v_drop.id;
  insert into public.topic_aliases (hospital_id, topic_id, kind, alias)
  values (v_hospital, v_keep.id, v_keep.kind, v_drop.name)
  on conflict (hospital_id, kind, lower(alias)) do update set topic_id = excluded.topic_id;

  delete from public.care_topics where id = v_drop.id and hospital_id = v_hospital;

  return jsonb_build_object('patients', v_patients, 'files', v_files);
end
$$;

comment on function public.join_topics(uuid, uuid) is 'Admin only. Makes one surgery or condition the same as another of the same kind: moves its patients and files, remembers its name as an alias, and removes it. All or nothing.';

revoke all on function public.join_topics(uuid, uuid) from public, anon;
grant execute on function public.join_topics(uuid, uuid) to authenticated;
