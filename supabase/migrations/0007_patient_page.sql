revoke insert, update on public.instructions from authenticated;
grant insert (hospital_id, patient_id, scope, text, written_by) on public.instructions to authenticated;
grant update (removed_at) on public.instructions to authenticated;

drop policy instructions_update_carer on public.instructions;

create policy instructions_remove_carer on public.instructions
  for update to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(patient_id) and removed_at is null)
  with check (hospital_id = app.staff_hospital() and app.cares_for(patient_id) and removed_at is not null);

create unique index calls_patient_scheduled_at_unique on public.calls (patient_id, scheduled_at) where status = 'scheduled';

comment on index public.calls_patient_scheduled_at_unique is 'A patient cannot have two scheduled calls at the same moment.';

create function app.check_call_time()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_start time;
  v_end time;
  v_clock time;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.scheduled_at is not distinct from old.scheduled_at then
    return new;
  end if;
  if new.scheduled_at <= now() then
    raise exception 'nalama:call_in_past' using errcode = 'P0001';
  end if;
  select h.calling_start, h.calling_end into v_start, v_end from public.hospitals h where h.id = new.hospital_id;
  v_clock := (new.scheduled_at at time zone 'Asia/Kolkata')::time;
  if v_start is not null and (v_clock < v_start or v_clock > v_end) then
    raise exception 'nalama:outside_hours' using errcode = 'P0001';
  end if;
  return new;
end
$$;

comment on function app.check_call_time() is 'When a signed-in person schedules or moves a call, refuses a time in the past or outside the hospital''s calling hours in India time. Work done by Nalama itself is not checked.';

create trigger calls_check_time
  before insert or update on public.calls
  for each row execute function app.check_call_time();

create or replace function app.replan_calls(p_hospital uuid, p_patient uuid, p_plan timestamptz[], p_replace boolean)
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
  from unnest(coalesce(p_plan, '{}'::timestamptz[])) as instant
  on conflict (patient_id, scheduled_at) where status = 'scheduled' do nothing;
end
$$;
