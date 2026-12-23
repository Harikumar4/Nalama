alter table public.calls add column asha_joined_at timestamptz;

comment on column public.calls.asha_joined_at is 'When Asha joined the room after the patient answered. A call answered but never joined is closed as failed.';

alter table public.patients add column ring_channel text not null default replace(gen_random_uuid()::text, '-', '');

alter table public.patients add constraint patients_ring_channel_unique unique (ring_channel);

comment on column public.patients.ring_channel is 'The name of the private wake-up channel for this patient''s phone page. It carries no patient detail and is never shown to staff.';

create unique index calls_one_live_per_patient on public.calls (patient_id) where status in ('ringing', 'in_progress');

comment on index public.calls_one_live_per_patient is 'A patient can have only one call ringing or going on at a time, so two people pressing Call now together make one call.';

create or replace function app.touch_patient()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (to_jsonb(new) - 'link_token' - 'updated_at') is distinct from (to_jsonb(old) - 'link_token' - 'updated_at') then
    new.updated_at := clock_timestamp();
  end if;
  return new;
end
$$;

comment on function app.touch_patient() is 'Stamps the time of every change to a patient, except a new private link, which changes nothing a person could be editing.';

create table public.patient_pages (
  patient_id uuid primary key,
  hospital_id uuid not null references public.hospitals (id),
  open_until timestamptz not null,
  constraint patient_pages_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade
);

comment on table public.patient_pages is 'Whether a patient''s phone page is open: it counts as open until the time stored here, which each visit from the page pushes forward.';

create index patient_pages_hospital_idx on public.patient_pages (hospital_id);

revoke all on public.patient_pages from anon, authenticated;
grant select on public.patient_pages to authenticated;

alter table public.patient_pages enable row level security;

create policy patient_pages_select_carer on public.patient_pages
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(patient_id));

create function app.call_limit(p_name text)
returns int
language sql
immutable
set search_path = ''
as $$
  select case p_name
    when 'hospital_per_day' then 20
    when 'all_per_day' then 40
    when 'ring_seconds' then 30
    when 'join_seconds' then 30
    when 'max_call_minutes' then 12
    when 'page_open_seconds' then 150
    when 'recent_minutes' then 10
  end
$$;

comment on function app.call_limit(text) is 'The one place for the numbers that shape Call now: how many a hospital and all hospitals may make in an India day, how long a call rings, how long Asha has to join, the longest a call may last, how long a page counts as open and how long a finished call stays on show.';

create function app.india_day_start()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
$$;

comment on function app.india_day_start() is 'The moment the current India day began.';

create function public.close_stale_calls()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_missed int;
  v_unjoined int;
  v_long int;
begin
  update public.calls
  set status = 'missed', ended_at = now()
  where status = 'ringing'
    and created_at < now() - make_interval(secs => app.call_limit('ring_seconds'));
  get diagnostics v_missed = row_count;

  update public.calls
  set status = 'failed', ended_at = now()
  where status = 'in_progress'
    and asha_joined_at is null
    and answered_at < now() - make_interval(secs => app.call_limit('join_seconds'));
  get diagnostics v_unjoined = row_count;

  update public.calls
  set status = 'failed', end_reason = 'time_limit', ended_at = now()
  where status = 'in_progress'
    and answered_at < now() - make_interval(mins => app.call_limit('max_call_minutes'));
  get diagnostics v_long = row_count;

  return v_missed + v_unjoined + v_long;
end
$$;

comment on function public.close_stale_calls() is 'Closes calls that nobody finished: ringing too long becomes missed, answered but Asha never joined becomes failed, and going on for too long becomes failed. Nothing stays on a call for ever. Safe for anyone to run.';

create function public.call_now(p_patient_id uuid, p_confirm_hours boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital uuid := app.staff_hospital();
  v_user uuid := (select auth.uid());
  v_patient public.patients;
  v_hospital_row public.hospitals;
  v_clock time := (now() at time zone 'Asia/Kolkata')::time;
  v_day timestamptz := app.india_day_start();
  v_id uuid;
begin
  if v_hospital is null then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  select * into v_patient from public.patients where id = p_patient_id and hospital_id = v_hospital;
  if not found or not app.cares_for(p_patient_id) then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  select * into v_hospital_row from public.hospitals where id = v_hospital;

  perform pg_advisory_xact_lock(hashtextextended('nalama:call_now', 0));
  perform public.close_stale_calls();

  if v_patient.doctor_id is null or v_patient.nurse_id is null then
    raise exception 'nalama:no_care_team' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.blocked_numbers b where b.hospital_id = v_hospital and b.phone = v_patient.phone) then
    raise exception 'nalama:blocked_number' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.calls c where c.patient_id = p_patient_id and c.status in ('ringing', 'in_progress')) then
    raise exception 'nalama:call_in_progress' using errcode = 'P0001';
  end if;
  if (select count(*) from public.calls c where c.hospital_id = v_hospital and c.trigger = 'call_now' and c.created_at >= v_day) >= app.call_limit('hospital_per_day') then
    raise exception 'nalama:hospital_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.calls c where c.trigger = 'call_now' and c.created_at >= v_day) >= app.call_limit('all_per_day') then
    raise exception 'nalama:daily_limit' using errcode = 'P0001';
  end if;
  if (v_clock < v_hospital_row.calling_start or v_clock > v_hospital_row.calling_end) and not coalesce(p_confirm_hours, false) then
    raise exception 'nalama:outside_hours_confirm' using errcode = 'P0001';
  end if;

  begin
    insert into public.calls (hospital_id, patient_id, trigger, started_by, scheduled_at, status, language)
    values (v_hospital, p_patient_id, 'call_now', v_user, now(), 'ringing', coalesce(v_patient.language, v_hospital_row.default_language))
    returning id into v_id;
  exception
    when unique_violation then
      raise exception 'nalama:call_in_progress' using errcode = 'P0001';
  end;
  return v_id;
end
$$;

comment on function public.call_now(uuid, boolean) is 'Starts a Call now for a patient the signed-in person cares for. Refuses without a doctor and a nurse, for a blocked number, while another call is ringing or going on, past the daily limits, and outside calling hours unless the person has confirmed. Ringing starts at once.';

create function public.cancel_call(p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient uuid;
  v_done uuid;
begin
  select c.patient_id into v_patient from public.calls c where c.id = p_call_id and c.hospital_id = app.staff_hospital();
  if v_patient is null or not app.cares_for(v_patient) then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  perform public.close_stale_calls();
  update public.calls set status = 'cancelled', ended_at = now()
  where id = p_call_id and status = 'ringing'
  returning id into v_done;
  return v_done is not null;
end
$$;

comment on function public.cancel_call(uuid) is 'Cancels a call that is still ringing, for the patient''s carers. Returns false when the call had already been answered or had ended.';

create function public.live_call(p_patient_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_call public.calls;
  v_open boolean;
begin
  if app.staff_hospital() is null or not app.cares_for(p_patient_id) then
    return null;
  end if;
  perform public.close_stale_calls();
  select exists (select 1 from public.patient_pages g where g.patient_id = p_patient_id and g.open_until > now()) into v_open;
  select * into v_call
  from public.calls c
  where c.patient_id = p_patient_id
    and c.trigger = 'call_now'
    and (c.status in ('ringing', 'in_progress') or c.created_at > now() - make_interval(mins => app.call_limit('recent_minutes')))
  order by c.created_at desc
  limit 1;
  if not found then
    return jsonb_build_object('page_open', v_open, 'call', null);
  end if;
  return jsonb_build_object(
    'page_open', v_open,
    'call', jsonb_build_object(
      'id', v_call.id,
      'status', v_call.status,
      'started_at', v_call.created_at,
      'answered_at', v_call.answered_at,
      'ended_at', v_call.ended_at,
      'end_reason', v_call.end_reason,
      'server_now', now()
    )
  );
end
$$;

comment on function public.live_call(uuid) is 'What the staff page shows beside Call now: whether the patient''s page is open and the latest Call now call. Empty for anyone who does not care for the patient.';

create function public.replace_link(p_patient_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app.staff_hospital() is null or not app.cares_for(p_patient_id) then
    raise exception 'nalama:not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('nalama:call_now', 0));
  perform public.close_stale_calls();
  if exists (select 1 from public.calls c where c.patient_id = p_patient_id and c.status in ('ringing', 'in_progress')) then
    raise exception 'nalama:call_in_progress' using errcode = 'P0001';
  end if;
  update public.patients
  set link_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
  where id = p_patient_id;
  delete from public.patient_pages where patient_id = p_patient_id;
end
$$;

comment on function public.replace_link(uuid) is 'Gives a patient a new private link, so the old one stops working. Refused while a call is ringing or going on.';

create function public.patient_check(p_token text, p_mode text default 'open')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient public.patients;
  v_hospital text;
  v_call public.calls;
begin
  select * into v_patient from public.patients where link_token = p_token;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  if p_mode not in ('open', 'closing', 'peek') then
    raise exception 'nalama:bad_mode' using errcode = 'P0001';
  end if;
  perform public.close_stale_calls();
  if p_mode <> 'peek' then
    insert into public.patient_pages (patient_id, hospital_id, open_until)
    values (v_patient.id, v_patient.hospital_id, case when p_mode = 'closing' then now() else now() + make_interval(secs => app.call_limit('page_open_seconds')) end)
    on conflict (patient_id) do update set open_until = excluded.open_until;
  end if;
  select h.name into v_hospital from public.hospitals h where h.id = v_patient.hospital_id;
  select * into v_call from public.calls c where c.patient_id = v_patient.id and c.status in ('ringing', 'in_progress') order by c.created_at desc limit 1;
  return jsonb_build_object(
    'found', true,
    'hospital', v_hospital,
    'channel', v_patient.ring_channel,
    'call', case when v_call.id is null then null else jsonb_build_object(
      'id', v_call.id,
      'status', v_call.status,
      'joined', v_call.asha_joined_at is not null,
      'seconds_left', greatest(0, ceil(app.call_limit('ring_seconds') - extract(epoch from (now() - v_call.created_at))))
    ) end
  );
end
$$;

comment on function public.patient_check(text, text) is 'What a patient''s phone page learns when it opens or asks again: the hospital''s name, its wake-up channel and any call ringing or going on, and whether Asha has joined it. Mode open records that the page is open, closing records that it is closed, peek records nothing. Unknown links get only found false. Called by the server only.';

create function public.answer_call(p_token text, p_call_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_language text;
  v_status text;
begin
  perform public.close_stale_calls();
  update public.calls c
  set status = 'in_progress', answered_at = now()
  from public.patients p
  where c.id = p_call_id
    and c.patient_id = p.id
    and p.link_token = p_token
    and c.status = 'ringing'
    and c.created_at > now() - make_interval(secs => app.call_limit('ring_seconds'))
  returning c.id, c.language into v_id, v_language;
  if v_id is not null then
    return jsonb_build_object('answered', true, 'call_id', v_id, 'language', v_language);
  end if;
  select c.status into v_status
  from public.calls c join public.patients p on p.id = c.patient_id
  where c.id = p_call_id and p.link_token = p_token;
  return jsonb_build_object('answered', false, 'reason', case when v_status = 'in_progress' then 'answered_elsewhere' else 'ended' end);
end
$$;

comment on function public.answer_call(text, uuid) is 'Answers a ringing call for the page that owns the link. One update decides it, by the database''s clock, so only one page can win and an answer after the ring time is refused. Called by the server only.';

create function public.decline_call(p_token text, p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.close_stale_calls();
  update public.calls c
  set status = 'declined', ended_at = now()
  from public.patients p
  where c.id = p_call_id and c.patient_id = p.id and p.link_token = p_token and c.status = 'ringing'
  returning c.id into v_id;
  return v_id is not null;
end
$$;

comment on function public.decline_call(text, uuid) is 'The patient declines a ringing call. Returns false when it was no longer ringing. Called by the server only.';

create function public.hang_up_call(p_token text, p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.calls c
  set status = 'completed', end_reason = 'patient_hung_up', ended_at = now()
  from public.patients p
  where c.id = p_call_id and c.patient_id = p.id and p.link_token = p_token and c.status = 'in_progress'
  returning c.id into v_id;
  return v_id is not null;
end
$$;

comment on function public.hang_up_call(text, uuid) is 'The patient presses End call on a call that is going on. Returns false when it had already ended. Called by the server only.';

revoke all on function public.close_stale_calls() from public, anon;
revoke all on function public.call_now(uuid, boolean) from public, anon;
revoke all on function public.cancel_call(uuid) from public, anon;
revoke all on function public.live_call(uuid) from public, anon;
revoke all on function public.replace_link(uuid) from public, anon;
revoke all on function public.patient_check(text, text) from public, anon, authenticated;
revoke all on function public.answer_call(text, uuid) from public, anon, authenticated;
revoke all on function public.decline_call(text, uuid) from public, anon, authenticated;
revoke all on function public.hang_up_call(text, uuid) from public, anon, authenticated;
revoke all on function app.call_limit(text) from public;
revoke all on function app.india_day_start() from public;

grant execute on function public.close_stale_calls() to authenticated, service_role;
grant execute on function public.call_now(uuid, boolean) to authenticated;
grant execute on function public.cancel_call(uuid) to authenticated;
grant execute on function public.live_call(uuid) to authenticated;
grant execute on function public.replace_link(uuid) to authenticated;
grant execute on function public.patient_check(text, text) to service_role;
grant execute on function public.answer_call(text, uuid) to service_role;
grant execute on function public.decline_call(text, uuid) to service_role;
grant execute on function public.hang_up_call(text, uuid) to service_role;
grant execute on function app.call_limit(text) to authenticated, service_role;
grant execute on function app.india_day_start() to authenticated, service_role;
