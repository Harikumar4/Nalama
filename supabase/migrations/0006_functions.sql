create function app.clean_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')), '')
$$;

comment on function app.clean_text(text) is 'Trims a text and collapses runs of spaces. Empty becomes null.';

create function app.topic_id_for(p_hospital uuid, p_kind text, p_name text)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select t.id
      from public.care_topics t
      where t.hospital_id = p_hospital and t.kind = p_kind and lower(t.name) = lower(app.clean_text(p_name))
    ),
    (
      select a.topic_id
      from public.topic_aliases a
      where a.hospital_id = p_hospital and a.kind = p_kind and lower(a.alias) = lower(app.clean_text(p_name))
    )
  )
$$;

comment on function app.topic_id_for(uuid, text, text) is 'The surgery or condition a name refers to: the topic''s own name or a remembered alias, ignoring case. Empty when there is none.';

create function app.ensure_topic(p_hospital uuid, p_kind text, p_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := app.topic_id_for(p_hospital, p_kind, p_name);
begin
  if v_id is null then
    insert into public.care_topics (hospital_id, kind, name)
    values (p_hospital, p_kind, app.clean_text(p_name))
    returning id into v_id;
  end if;
  return v_id;
end
$$;

comment on function app.ensure_topic(uuid, text, text) is 'Finds a surgery or condition by name, and adds it when the hospital does not have it yet.';

create function app.replan_calls(p_hospital uuid, p_patient uuid, p_plan timestamptz[], p_replace boolean)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_replace then
    update public.calls
    set status = 'cancelled'
    where patient_id = p_patient
      and status = 'scheduled'
      and trigger = 'schedule'
      and created_by is null
      and changed_by is null
      and scheduled_at >= now();
  end if;
  insert into public.calls (hospital_id, patient_id, trigger, scheduled_at)
  select p_hospital, p_patient, 'schedule', instant
  from unnest(coalesce(p_plan, '{}'::timestamptz[])) as instant;
end
$$;

comment on function app.replan_calls(uuid, uuid, timestamptz[], boolean) is 'Schedules a patient''s planned calls. When replacing, only upcoming calls that no person created, moved or cancelled are cancelled first.';

create function public.create_hospital_with_admin(
  p_admin_id uuid,
  p_admin_name text,
  p_username text,
  p_recovery_email text,
  p_hospital_name text,
  p_city text,
  p_phone text,
  p_emergency_phone text,
  p_default_language text,
  p_calling_start time,
  p_calling_end time
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital_id uuid;
begin
  insert into public.hospitals (name, city, phone, emergency_phone, default_language, calling_start, calling_end)
  values (p_hospital_name, p_city, p_phone, coalesce(nullif(btrim(p_emergency_phone), ''), '108'), p_default_language, p_calling_start, p_calling_end)
  returning id into v_hospital_id;

  insert into public.staff (id, hospital_id, role, full_name, username, recovery_email)
  values (p_admin_id, v_hospital_id, 'admin', p_admin_name, p_username, p_recovery_email);

  insert into public.care_topics (hospital_id, kind, name)
  values (v_hospital_id, 'general', 'General');

  return v_hospital_id;
end;
$$;

comment on function public.create_hospital_with_admin(uuid, text, text, text, text, text, text, text, text, time, time) is 'Creates the hospital, its admin and its General topic in one transaction, so a failed sign-up leaves nothing half-made. Called by the server only.';

create function public.consume_invite(p_token_hash text)
returns public.invites
language sql
security definer
set search_path = ''
as $$
  update public.invites
  set used_at = now()
  where token_hash = p_token_hash
    and used_at is null
    and expires_at > now()
  returning *
$$;

comment on function public.consume_invite(text) is 'Marks an unused, unexpired invite as used and returns it. A single statement, so two people opening one link at once get exactly one winner. Called by the server only.';

create function public.save_patient(
  p_patient_id uuid,
  p_expected_updated_at text,
  p_full_name text,
  p_phone text,
  p_surgery_name text,
  p_discharge_date date,
  p_surgery_date date,
  p_language text,
  p_doctor_id uuid,
  p_nurse_id uuid,
  p_age int,
  p_gender text,
  p_medicines text,
  p_hospital_patient_no text,
  p_condition_ids uuid[],
  p_condition_names text[],
  p_notes text,
  p_plan timestamptz[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital uuid := app.staff_hospital();
  v_user uuid := (select auth.uid());
  v_admin boolean := app.is_admin();
  v_name text := app.clean_text(p_full_name);
  v_surgery uuid;
  v_id uuid := p_patient_id;
  v_old public.patients;
  v_wanted uuid[] := coalesce(p_condition_ids, '{}'::uuid[]);
  v_cname text;
  v_doctor uuid := p_doctor_id;
  v_nurse uuid := p_nurse_id;
begin
  if v_hospital is null or v_name is null then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_hospital::text, 0));

  if v_id is null then
    if not v_admin then
      raise exception 'nalama:not_allowed' using errcode = '42501';
    end if;
    if exists (
      select 1 from public.patients p
      where p.hospital_id = v_hospital and p.phone = p_phone and lower(app.clean_text(p.full_name)) = lower(v_name)
    ) then
      raise exception 'nalama:duplicate_patient' using errcode = 'P0001';
    end if;
  else
    select * into v_old from public.patients where id = v_id and hospital_id = v_hospital for update;
    if not found or not app.cares_for(v_id) then
      raise exception 'nalama:not_found' using errcode = 'P0001';
    end if;
    if p_expected_updated_at is null or v_old.updated_at <> p_expected_updated_at::timestamptz then
      raise exception 'nalama:stale' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.patients p
      where p.hospital_id = v_hospital and p.id <> v_id and p.phone = p_phone and lower(app.clean_text(p.full_name)) = lower(v_name)
    ) then
      raise exception 'nalama:duplicate_patient' using errcode = 'P0001';
    end if;
    if not v_admin then
      v_doctor := v_old.doctor_id;
      v_nurse := v_old.nurse_id;
    end if;
  end if;

  v_surgery := app.ensure_topic(v_hospital, 'surgery', p_surgery_name);
  foreach v_cname in array coalesce(p_condition_names, '{}'::text[]) loop
    if app.clean_text(v_cname) is not null then
      v_wanted := v_wanted || app.ensure_topic(v_hospital, 'condition', v_cname);
    end if;
  end loop;

  if v_id is null then
    insert into public.patients (hospital_id, full_name, phone, surgery_id, discharge_date, surgery_date, language, doctor_id, nurse_id, age, gender, medicines, hospital_patient_no)
    values (v_hospital, v_name, p_phone, v_surgery, p_discharge_date, p_surgery_date, p_language, v_doctor, v_nurse, p_age, p_gender, app.clean_text(p_medicines), app.clean_text(p_hospital_patient_no))
    returning id into v_id;
    if app.clean_text(p_notes) is not null then
      insert into public.instructions (hospital_id, patient_id, scope, text, written_by)
      values (v_hospital, v_id, 'every_call', app.clean_text(p_notes), v_user);
    end if;
    perform app.replan_calls(v_hospital, v_id, p_plan, false);
  else
    update public.patients
    set full_name = v_name,
        phone = p_phone,
        surgery_id = v_surgery,
        discharge_date = p_discharge_date,
        surgery_date = p_surgery_date,
        language = p_language,
        doctor_id = v_doctor,
        nurse_id = v_nurse,
        age = p_age,
        gender = p_gender,
        medicines = app.clean_text(p_medicines),
        hospital_patient_no = app.clean_text(p_hospital_patient_no)
    where id = v_id;
    delete from public.patient_conditions where patient_id = v_id and not (topic_id = any (v_wanted));
    if v_old.discharge_date <> p_discharge_date then
      perform app.replan_calls(v_hospital, v_id, p_plan, true);
    end if;
  end if;

  insert into public.patient_conditions (hospital_id, patient_id, topic_id)
  select distinct v_hospital, v_id, t from unnest(v_wanted) as t
  on conflict do nothing;

  return jsonb_build_object('id', v_id, 'outcome', case when p_patient_id is null then 'added' else 'updated' end);
end
$$;

comment on function public.save_patient(uuid, text, text, text, text, date, date, text, uuid, uuid, int, text, text, text, uuid[], text[], text, timestamptz[]) is 'Adds a patient (admin) or saves an edit (admin, or the patient''s own doctor or nurse) in one transaction. An edit made from an older copy than the saved one is refused.';

create function public.import_patients(p_rows jsonb, p_choices jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital uuid := app.staff_hospital();
  v_user uuid := (select auth.uid());
  v_choice jsonb;
  v_kind text;
  v_name text;
  v_target text;
  v_added int;
  v_updated int;
begin
  if v_hospital is null or not app.is_admin() then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 2000 then
    raise exception 'nalama:too_many_rows' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_hospital::text, 0));

  for v_choice in select * from jsonb_array_elements(coalesce(p_choices, '[]'::jsonb)) loop
    v_kind := v_choice ->> 'kind';
    v_name := app.clean_text(v_choice ->> 'name');
    v_target := v_choice ->> 'topic_id';
    if v_kind not in ('surgery', 'condition') or v_name is null or v_target is null then
      raise exception 'nalama:bad_choice' using errcode = 'P0001';
    end if;
    if app.topic_id_for(v_hospital, v_kind, v_name) is not null then
      continue;
    end if;
    if v_target = 'new' then
      insert into public.care_topics (hospital_id, kind, name) values (v_hospital, v_kind, v_name);
    else
      insert into public.topic_aliases (hospital_id, topic_id, kind, alias) values (v_hospital, v_target::uuid, v_kind, v_name);
    end if;
  end loop;

  create temp table import_rows on commit drop as
  select distinct on (r.phone, lower(app.clean_text(r.full_name)))
    r.row_no,
    app.clean_text(r.full_name) as full_name,
    r.phone,
    app.clean_text(r.surgery_name) as surgery_name,
    r.discharge_date,
    r.surgery_date,
    r.language,
    r.doctor_id,
    r.nurse_id,
    r.age,
    r.gender,
    r.medicines,
    r.hospital_patient_no,
    r.condition_names,
    r.notes,
    r.plan,
    null::uuid as surgery_id,
    null::uuid as patient_id,
    null::date as old_discharge,
    false as is_new
  from jsonb_to_recordset(p_rows) as r(
    row_no int, full_name text, phone text, surgery_name text, discharge_date date, surgery_date date,
    language text, doctor_id uuid, nurse_id uuid, age int, gender text, medicines text,
    hospital_patient_no text, condition_names text[], notes text, plan timestamptz[]
  )
  order by r.phone, lower(app.clean_text(r.full_name)), r.row_no;

  update pg_temp.import_rows r set surgery_id = app.topic_id_for(v_hospital, 'surgery', r.surgery_name) where true;
  if exists (select 1 from pg_temp.import_rows where surgery_id is null) then
    raise exception 'nalama:unknown_topic' using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from pg_temp.import_rows r, unnest(coalesce(r.condition_names, '{}'::text[])) as c
    where app.topic_id_for(v_hospital, 'condition', c) is null
  ) then
    raise exception 'nalama:unknown_topic' using errcode = 'P0001';
  end if;

  update pg_temp.import_rows r
  set patient_id = p.id, old_discharge = p.discharge_date
  from public.patients p
  where p.hospital_id = v_hospital
    and p.phone = r.phone
    and lower(app.clean_text(p.full_name)) = lower(r.full_name);
  update pg_temp.import_rows set is_new = (patient_id is null) where true;

  update public.patients p
  set full_name = r.full_name,
      surgery_id = r.surgery_id,
      discharge_date = r.discharge_date,
      surgery_date = coalesce(r.surgery_date, p.surgery_date),
      language = coalesce(r.language, p.language),
      doctor_id = coalesce(r.doctor_id, p.doctor_id),
      nurse_id = coalesce(r.nurse_id, p.nurse_id),
      age = coalesce(r.age, p.age),
      gender = coalesce(r.gender, p.gender),
      medicines = coalesce(r.medicines, p.medicines),
      hospital_patient_no = coalesce(r.hospital_patient_no, p.hospital_patient_no)
  from pg_temp.import_rows r
  where r.patient_id = p.id
    and (p.full_name, p.surgery_id, p.discharge_date, p.surgery_date, p.language, p.doctor_id, p.nurse_id, p.age, p.gender, p.medicines, p.hospital_patient_no)
      is distinct from
      (r.full_name, r.surgery_id, r.discharge_date, coalesce(r.surgery_date, p.surgery_date), coalesce(r.language, p.language),
       coalesce(r.doctor_id, p.doctor_id), coalesce(r.nurse_id, p.nurse_id), coalesce(r.age, p.age), coalesce(r.gender, p.gender),
       coalesce(r.medicines, p.medicines), coalesce(r.hospital_patient_no, p.hospital_patient_no));

  insert into public.patients (hospital_id, full_name, phone, surgery_id, discharge_date, surgery_date, language, doctor_id, nurse_id, age, gender, medicines, hospital_patient_no)
  select v_hospital, r.full_name, r.phone, r.surgery_id, r.discharge_date, r.surgery_date, r.language, r.doctor_id, r.nurse_id, r.age, r.gender, r.medicines, r.hospital_patient_no
  from pg_temp.import_rows r
  where r.is_new;

  update pg_temp.import_rows r
  set patient_id = p.id
  from public.patients p
  where r.is_new
    and p.hospital_id = v_hospital
    and p.phone = r.phone
    and lower(app.clean_text(p.full_name)) = lower(r.full_name);

  insert into public.patient_conditions (hospital_id, patient_id, topic_id)
  select distinct v_hospital, r.patient_id, app.topic_id_for(v_hospital, 'condition', c)
  from pg_temp.import_rows r, unnest(coalesce(r.condition_names, '{}'::text[])) as c
  on conflict do nothing;

  insert into public.instructions (hospital_id, patient_id, scope, text, written_by)
  select v_hospital, r.patient_id, 'every_call', r.notes, v_user
  from pg_temp.import_rows r
  where app.clean_text(r.notes) is not null
    and not exists (
      select 1 from public.instructions i
      where i.patient_id = r.patient_id and i.scope = 'every_call' and i.text = r.notes and i.removed_at is null
    );

  perform app.replan_calls(v_hospital, r.patient_id, r.plan, not r.is_new)
  from pg_temp.import_rows r
  where r.is_new or r.old_discharge is distinct from r.discharge_date;

  select count(*) filter (where is_new), count(*) filter (where not is_new)
  into v_added, v_updated
  from pg_temp.import_rows;

  return jsonb_build_object('added', v_added, 'updated', v_updated);
end
$$;

comment on function public.import_patients(jsonb, jsonb) is 'Saves a whole patient import in one transaction, for the signed-in admin''s own hospital. Either every row is saved or none. A patient with the same phone and name is updated, and an empty value never wipes a saved one.';

revoke all on function app.clean_text(text) from public;
revoke all on function app.topic_id_for(uuid, text, text) from public;
revoke all on function app.ensure_topic(uuid, text, text) from public;
revoke all on function app.replan_calls(uuid, uuid, timestamptz[], boolean) from public;
grant execute on function app.clean_text(text) to authenticated, service_role;
grant execute on function app.topic_id_for(uuid, text, text) to authenticated, service_role;

revoke all on function public.create_hospital_with_admin(uuid, text, text, text, text, text, text, text, text, time, time) from public, anon, authenticated;
revoke all on function public.consume_invite(text) from public, anon, authenticated;
grant execute on function public.create_hospital_with_admin(uuid, text, text, text, text, text, text, text, text, time, time) to service_role;
grant execute on function public.consume_invite(text) to service_role;

revoke all on function public.import_patients(jsonb, jsonb) from public, anon;
revoke all on function public.save_patient(uuid, text, text, text, text, date, date, text, uuid, uuid, int, text, text, text, uuid[], text[], text, timestamptz[]) from public, anon;
grant execute on function public.import_patients(jsonb, jsonb) to authenticated;
grant execute on function public.save_patient(uuid, text, text, text, text, date, date, text, uuid, uuid, int, text, text, text, uuid[], text[], text, timestamptz[]) to authenticated;
