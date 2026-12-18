create function app.staff_hospital()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.hospital_id
  from public.staff s
  where s.id = (select auth.uid()) and s.is_active
$$;

comment on function app.staff_hospital() is 'The hospital of the signed-in, active staff member. Empty for anyone else, so every policy fails closed.';

create function app.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = (select auth.uid()) and s.is_active and s.role = 'admin'
  )
$$;

comment on function app.is_admin() is 'True when the signed-in staff member is an active admin.';

create function app.cares_for(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.patients p
    join public.staff s on s.id = (select auth.uid()) and s.is_active and s.hospital_id = p.hospital_id
    where p.id = p_patient_id
      and (s.role = 'admin' or p.doctor_id = s.id or p.nurse_id = s.id)
  )
$$;

comment on function app.cares_for(uuid) is 'True when the signed-in staff member is the hospital admin, or the patient''s own doctor or nurse.';

create function app.cares_for_call(p_call_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.calls c
    where c.id = p_call_id and app.cares_for(c.patient_id)
  )
$$;

comment on function app.cares_for_call(uuid) is 'True when the signed-in staff member may read what was said on this call.';

revoke all on function app.staff_hospital() from public;
revoke all on function app.is_admin() from public;
revoke all on function app.cares_for(uuid) from public;
revoke all on function app.cares_for_call(uuid) from public;
grant execute on function app.staff_hospital() to authenticated, service_role;
grant execute on function app.is_admin() to authenticated, service_role;
grant execute on function app.cares_for(uuid) to authenticated, service_role;
grant execute on function app.cares_for_call(uuid) to authenticated, service_role;

revoke all on all tables in schema public from anon;

alter table public.hospitals enable row level security;

create policy hospitals_select_own on public.hospitals
  for select to authenticated
  using (id = app.staff_hospital());

create policy hospitals_update_admin on public.hospitals
  for update to authenticated
  using (id = app.staff_hospital() and app.is_admin())
  with check (id = app.staff_hospital() and app.is_admin());

alter table public.staff enable row level security;

revoke select on public.staff from authenticated;
grant select (id, hospital_id, role, full_name, username, is_active) on public.staff to authenticated;

create policy staff_select_own_hospital on public.staff
  for select to authenticated
  using (hospital_id = app.staff_hospital());

alter table public.invites enable row level security;

revoke select on public.invites from authenticated;
grant select (id, hospital_id, purpose, role, full_name, staff_id, created_by, expires_at, used_at) on public.invites to authenticated;

create policy invites_select_admin on public.invites
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.is_admin());

create policy invites_insert_admin on public.invites
  for insert to authenticated
  with check (hospital_id = app.staff_hospital() and app.is_admin() and created_by = (select auth.uid()));

alter table public.care_topics enable row level security;

create policy care_topics_select_own_hospital on public.care_topics
  for select to authenticated
  using (hospital_id = app.staff_hospital());

create policy care_topics_insert_staff on public.care_topics
  for insert to authenticated
  with check (hospital_id = app.staff_hospital());

create policy care_topics_update_admin on public.care_topics
  for update to authenticated
  using (hospital_id = app.staff_hospital() and app.is_admin())
  with check (hospital_id = app.staff_hospital() and app.is_admin());

create policy care_topics_delete_admin on public.care_topics
  for delete to authenticated
  using (hospital_id = app.staff_hospital() and app.is_admin());

alter table public.topic_aliases enable row level security;

create policy topic_aliases_select_own_hospital on public.topic_aliases
  for select to authenticated
  using (hospital_id = app.staff_hospital());

create policy topic_aliases_insert_staff on public.topic_aliases
  for insert to authenticated
  with check (hospital_id = app.staff_hospital());

create policy topic_aliases_delete_admin on public.topic_aliases
  for delete to authenticated
  using (hospital_id = app.staff_hospital() and app.is_admin());

alter table public.patients enable row level security;

revoke select, insert, update on public.patients from authenticated;
grant select (id, hospital_id, full_name, phone, surgery_id, discharge_date, surgery_date, language, doctor_id, nurse_id, age, gender, medicines, hospital_patient_no, created_at, updated_at, surgery_kind, doctor_role, nurse_role)
  on public.patients to authenticated;
grant insert (hospital_id, full_name, phone, surgery_id, discharge_date, surgery_date, language, doctor_id, nurse_id, age, gender, medicines, hospital_patient_no)
  on public.patients to authenticated;
grant update (full_name, phone, surgery_id, discharge_date, surgery_date, language, doctor_id, nurse_id, age, gender, medicines, hospital_patient_no)
  on public.patients to authenticated;

create policy patients_select_own_hospital on public.patients
  for select to authenticated
  using (hospital_id = app.staff_hospital());

create policy patients_insert_admin on public.patients
  for insert to authenticated
  with check (hospital_id = app.staff_hospital() and app.is_admin());

create policy patients_update_carer on public.patients
  for update to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(id))
  with check (hospital_id = app.staff_hospital());

create policy patients_delete_admin on public.patients
  for delete to authenticated
  using (hospital_id = app.staff_hospital() and app.is_admin());

alter table public.patient_conditions enable row level security;

create policy patient_conditions_select_own_hospital on public.patient_conditions
  for select to authenticated
  using (hospital_id = app.staff_hospital());

create policy patient_conditions_insert_carer on public.patient_conditions
  for insert to authenticated
  with check (hospital_id = app.staff_hospital() and app.cares_for(patient_id));

create policy patient_conditions_delete_carer on public.patient_conditions
  for delete to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(patient_id));

alter table public.instructions enable row level security;

create policy instructions_select_own_hospital on public.instructions
  for select to authenticated
  using (hospital_id = app.staff_hospital());

create policy instructions_insert_carer on public.instructions
  for insert to authenticated
  with check (hospital_id = app.staff_hospital() and app.cares_for(patient_id) and written_by = (select auth.uid()));

create policy instructions_update_carer on public.instructions
  for update to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(patient_id))
  with check (hospital_id = app.staff_hospital() and app.cares_for(patient_id));

alter table public.documents enable row level security;

create policy documents_select_own_hospital on public.documents
  for select to authenticated
  using (hospital_id = app.staff_hospital());

create policy documents_insert_owner on public.documents
  for insert to authenticated
  with check (
    hospital_id = app.staff_hospital()
    and uploaded_by = (select auth.uid())
    and ((patient_id is null and app.is_admin()) or (patient_id is not null and app.cares_for(patient_id)))
  );

create policy documents_update_owner on public.documents
  for update to authenticated
  using (
    hospital_id = app.staff_hospital()
    and ((patient_id is null and app.is_admin()) or (patient_id is not null and app.cares_for(patient_id)))
  )
  with check (
    hospital_id = app.staff_hospital()
    and ((patient_id is null and app.is_admin()) or (patient_id is not null and app.cares_for(patient_id)))
  );

create policy documents_delete_owner on public.documents
  for delete to authenticated
  using (
    hospital_id = app.staff_hospital()
    and ((patient_id is null and app.is_admin()) or (patient_id is not null and app.cares_for(patient_id)))
  );

alter table public.document_chunks enable row level security;

create policy document_chunks_select_own_hospital on public.document_chunks
  for select to authenticated
  using (hospital_id = app.staff_hospital());

alter table public.calls enable row level security;

revoke insert, update on public.calls from authenticated;
grant insert (hospital_id, patient_id, trigger, scheduled_at) on public.calls to authenticated;
grant update (scheduled_at, status) on public.calls to authenticated;

create policy calls_select_visible on public.calls
  for select to authenticated
  using (
    hospital_id = app.staff_hospital()
    and (status in ('scheduled', 'cancelled') or app.cares_for(patient_id))
  );

create policy calls_insert_scheduled_by_carer on public.calls
  for insert to authenticated
  with check (
    hospital_id = app.staff_hospital()
    and app.cares_for(patient_id)
    and trigger = 'schedule'
    and status = 'scheduled'
  );

create policy calls_update_scheduled_by_carer on public.calls
  for update to authenticated
  using (
    hospital_id = app.staff_hospital()
    and app.cares_for(patient_id)
    and status = 'scheduled'
  )
  with check (
    hospital_id = app.staff_hospital()
    and app.cares_for(patient_id)
    and status in ('scheduled', 'cancelled')
  );

alter table public.plan_questions enable row level security;

create policy plan_questions_select_own_hospital on public.plan_questions
  for select to authenticated
  using (hospital_id = app.staff_hospital());

alter table public.transcript_turns enable row level security;

create policy transcript_turns_select_carer on public.transcript_turns
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for_call(call_id));

alter table public.reply_timings enable row level security;

create policy reply_timings_select_admin on public.reply_timings
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.is_admin());

alter table public.call_symptoms enable row level security;

create policy call_symptoms_select_carer on public.call_symptoms
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for_call(call_id));

alter table public.alerts enable row level security;

create policy alerts_select_carer on public.alerts
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for_call(call_id));

alter table public.blocked_numbers enable row level security;

create policy blocked_numbers_select_own_hospital on public.blocked_numbers
  for select to authenticated
  using (hospital_id = app.staff_hospital());
