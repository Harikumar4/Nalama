alter table public.calls
  add column asha_level text,
  add column review_level text,
  add column staff_level text,
  add column staff_level_by uuid,
  add column staff_level_at timestamptz,
  add column said_goodbye boolean,
  add column review_status text not null default 'none',
  add column review_started_at timestamptz,
  add column review_finished_at timestamptz,
  add column review_attempts int not null default 0,
  add column review_model text,
  add column review_prompt text,
  add constraint calls_asha_level_check check (asha_level is null or asha_level in ('green', 'yellow', 'red')),
  add constraint calls_review_level_check check (review_level is null or review_level in ('green', 'yellow', 'red')),
  add constraint calls_staff_level_check check (staff_level is null or staff_level in ('green', 'yellow', 'red')),
  add constraint calls_staff_level_trail_check check ((staff_level is null) = (staff_level_by is null) and (staff_level_by is null) = (staff_level_at is null)),
  add constraint calls_review_status_check check (review_status in ('none', 'running', 'ready', 'failed', 'skipped')),
  add constraint calls_review_attempts_check check (review_attempts >= 0),
  add constraint calls_staff_level_by_same_hospital_fk foreign key (staff_level_by, hospital_id) references public.staff (id, hospital_id);

comment on column public.calls.level is 'The level the page shows. Worked out by the database: the staff level when there is one, otherwise the more serious of Asha''s level and the review''s level.';
comment on column public.calls.level_reason is 'The main problem in a few words.';
comment on column public.calls.asha_level is 'The level Asha gave during the call. Empty when she gave none.';
comment on column public.calls.review_level is 'The level given when the finished call was read. It can raise the level shown and never lower it.';
comment on column public.calls.staff_level is 'The level a staff member chose. When set, it is the level shown.';
comment on column public.calls.staff_level_by is 'The staff member who chose the staff level.';
comment on column public.calls.staff_level_at is 'When the staff level was chosen.';
comment on column public.calls.said_goodbye is 'Whether a goodbye was said before the call ended. Empty until the call has been read.';
comment on column public.calls.review_status is 'Where reading the finished call stands: none, running, ready, failed, or skipped when the patient said nothing.';
comment on column public.calls.review_started_at is 'When the latest attempt to read the call began.';
comment on column public.calls.review_finished_at is 'When reading the call ended, whatever the result.';
comment on column public.calls.review_attempts is 'How many times reading the call has been tried.';
comment on column public.calls.review_model is 'The model that read the call.';
comment on column public.calls.review_prompt is 'The version of the instructions the model was given.';

create index calls_staff_level_by_idx on public.calls (staff_level_by);

update public.calls set asha_level = level where level is not null;

create function app.worse_level(p_one text, p_two text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when 'red' in (p_one, p_two) then 'red'
    when 'yellow' in (p_one, p_two) then 'yellow'
    when 'green' in (p_one, p_two) then 'green'
  end
$$;

comment on function app.worse_level(text, text) is 'The more serious of two levels. Empty when both are empty.';

create function app.work_out_call_level()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.level := coalesce(new.staff_level, app.worse_level(new.asha_level, new.review_level));
  return new;
end
$$;

comment on function app.work_out_call_level() is 'Sets the level a call shows: the staff level when there is one, otherwise the more serious of Asha''s level and the review''s level.';

create trigger calls_work_out_level
  before insert or update on public.calls
  for each row execute function app.work_out_call_level();

alter table public.call_symptoms
  alter column turn_id drop not null,
  add column position int,
  add column quote text,
  add column quote_english text,
  add column quote_found boolean not null default true,
  add constraint call_symptoms_call_position_unique unique (call_id, position),
  add constraint call_symptoms_quote_found_check check (quote_found = (turn_id is not null));

comment on column public.call_symptoms.turn_id is 'The line of the transcript where the patient said it. Empty when the words were not found in the transcript.';
comment on column public.call_symptoms.position is 'The order of this problem among the problems of the call, starting at 1.';
comment on column public.call_symptoms.quote is 'The patient''s exact words, in the language they were spoken.';
comment on column public.call_symptoms.quote_english is 'What the words mean in English. Empty when they are already English.';
comment on column public.call_symptoms.quote_found is 'Whether the words were found in the transcript.';

create table public.patient_questions (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  call_id uuid not null,
  position int not null,
  question text not null,
  quote text,
  turn_id uuid,
  constraint patient_questions_question_check check (length(btrim(question)) > 0),
  constraint patient_questions_call_position_unique unique (call_id, position),
  constraint patient_questions_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade,
  constraint patient_questions_turn_same_hospital_fk foreign key (turn_id, hospital_id) references public.transcript_turns (id, hospital_id) on delete cascade
);

comment on table public.patient_questions is 'What the patient asked during a call, in English, each with the patient''s own words and the line they came from.';
comment on column public.patient_questions.turn_id is 'The line of the transcript where the patient asked it. Empty when the words were not found.';

create index patient_questions_hospital_idx on public.patient_questions (hospital_id);
create index patient_questions_call_idx on public.patient_questions (call_id);
create index patient_questions_turn_idx on public.patient_questions (turn_id);

revoke all on public.patient_questions from anon, authenticated;
grant select on public.patient_questions to authenticated;

alter table public.patient_questions enable row level security;

create policy patient_questions_select_carer on public.patient_questions
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for_call(call_id));

alter table public.plan_questions drop constraint plan_questions_source_check;

alter table public.plan_questions
  add column topic text,
  add column answered boolean,
  add constraint plan_questions_source_check check (source in ('basic', 'document', 'instruction', 'staff', 'last_call')),
  add constraint plan_questions_topic_check check (topic is null or topic in ('wound', 'pain', 'fever', 'medicines'));

comment on column public.plan_questions.topic is 'Which of the four safety questions this is: wound, pain, fever or medicines. Empty for any other question.';
comment on column public.plan_questions.answered is 'Whether the patient really answered it. Empty until the call has been read.';

create unique index plan_questions_call_topic_unique on public.plan_questions (call_id, topic) where topic is not null;

comment on index public.plan_questions_call_topic_unique is 'A call has each safety question at most once.';

drop policy plan_questions_select_own_hospital on public.plan_questions;

create policy plan_questions_select_carer on public.plan_questions
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for_call(call_id));

alter table public.instructions
  alter column written_by drop not null,
  add column from_call_id uuid,
  add column quote text,
  add constraint instructions_writer_or_call_check check (written_by is not null or from_call_id is not null),
  add constraint instructions_from_call_same_hospital_fk foreign key (from_call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade;

comment on column public.instructions.written_by is 'The staff member who wrote it. Empty only when it came from a call.';
comment on column public.instructions.from_call_id is 'The call this item came from, when reading that call added it. Empty for a note staff wrote.';
comment on column public.instructions.quote is 'The patient''s own words that led to this item. Empty for a note staff wrote.';

create index instructions_from_call_idx on public.instructions (from_call_id);

drop policy instructions_select_own_hospital on public.instructions;

create policy instructions_select_visible on public.instructions
  for select to authenticated
  using (hospital_id = app.staff_hospital() and (from_call_id is null or app.cares_for(patient_id)));

alter table public.alerts
  add column seen_by uuid,
  add column seen_at timestamptz,
  add constraint alerts_seen_check check ((seen_by is null) = (seen_at is null)),
  add constraint alerts_seen_by_same_hospital_fk foreign key (seen_by, hospital_id) references public.staff (id, hospital_id);

comment on column public.alerts.seen_by is 'The patient''s own doctor or nurse who first opened the result.';
comment on column public.alerts.seen_at is 'When they opened it.';

create index alerts_seen_by_idx on public.alerts (seen_by);

create function public.claim_review(p_call_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max_attempts constant int := 5;
  v_stale constant interval := interval '5 minutes';
  v_call public.calls;
  v_spoke boolean;
begin
  update public.calls
  set review_status = 'failed', review_finished_at = now()
  where id = p_call_id
    and review_status = 'running'
    and review_attempts >= v_max_attempts
    and review_started_at < now() - v_stale;

  select exists (
    select 1 from public.transcript_turns t
    where t.call_id = p_call_id and t.speaker = 'patient' and length(btrim(t.text)) > 0
  ) into v_spoke;

  update public.calls c
  set review_status = case when v_spoke then 'running' else 'skipped' end,
      review_attempts = c.review_attempts + case when v_spoke then 1 else 0 end,
      review_started_at = now(),
      review_finished_at = case when v_spoke then null else now() end
  where c.id = p_call_id
    and c.status in ('completed', 'failed')
    and (c.review_status in ('none', 'failed') or (c.review_status = 'running' and c.review_started_at < now() - v_stale))
    and c.review_attempts < v_max_attempts
  returning c.* into v_call;
  if not found then
    return jsonb_build_object('status', 'refused');
  end if;
  if v_call.review_status = 'skipped' then
    return jsonb_build_object('status', 'skipped');
  end if;

  return jsonb_build_object(
    'status', 'claimed',
    'attempt', v_call.review_attempts,
    'call', (
      select jsonb_build_object(
        'language', v_call.language,
        'end_reason', v_call.end_reason,
        'days_since_discharge', (coalesce(v_call.answered_at, v_call.scheduled_at) at time zone 'Asia/Kolkata')::date - p.discharge_date,
        'surgery', s.name,
        'conditions', coalesce((
          select jsonb_agg(t.name order by lower(t.name))
          from public.patient_conditions pc join public.care_topics t on t.id = pc.topic_id
          where pc.patient_id = p.id
        ), '[]'::jsonb)
      )
      from public.patients p join public.care_topics s on s.id = p.surgery_id
      where p.id = v_call.patient_id
    ),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object('position', t.position, 'speaker', t.speaker, 'text', t.text) order by t.position)
      from public.transcript_turns t
      where t.call_id = p_call_id
    ), '[]'::jsonb)
  );
end
$$;

comment on function public.claim_review(uuid) is 'Takes a finished call for reading and returns what the reader needs, with no name, number or link. Only one of two claims made together wins. A call is taken when it has not been read, when the last try failed, or when a try has been running for more than five minutes, up to five tries. A call where the patient said nothing is marked skipped. Called by the server only.';

create function public.save_review(p_call_id uuid, p_attempt integer, p_result jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_call public.calls;
  v_level text;
  v_problems jsonb;
  v_questions jsonb;
  v_safety jsonb;
  v_topic text;
  v_answered boolean;
begin
  if jsonb_typeof(p_result) is distinct from 'object' then
    raise exception 'nalama:bad_review' using errcode = 'P0001';
  end if;
  v_problems := case when jsonb_typeof(p_result -> 'problems') = 'array' then p_result -> 'problems' else '[]'::jsonb end;
  v_questions := case when jsonb_typeof(p_result -> 'patient_questions') = 'array' then p_result -> 'patient_questions' else '[]'::jsonb end;
  v_safety := case when jsonb_typeof(p_result -> 'safety') = 'array' then p_result -> 'safety' else '[]'::jsonb end;

  v_level := p_result ->> 'level';
  if v_level is null or v_level not in ('green', 'yellow', 'red')
    or exists (select 1 from jsonb_array_elements(v_problems) as p(item) where p.item ->> 'level' is null or p.item ->> 'level' not in ('green', 'yellow', 'red')) then
    raise exception 'nalama:bad_review' using errcode = 'P0001';
  end if;
  v_level := app.worse_level(v_level, (
    select case
      when bool_or(p.item ->> 'level' = 'red') then 'red'
      when bool_or(p.item ->> 'level' = 'yellow') then 'yellow'
    end
    from jsonb_array_elements(v_problems) as p(item)
  ));

  update public.calls
  set review_status = 'ready',
      review_finished_at = now(),
      review_level = v_level,
      level_reason = p_result ->> 'headline',
      summary = p_result ->> 'summary',
      said_goodbye = case when jsonb_typeof(p_result -> 'said_goodbye') = 'boolean' then (p_result -> 'said_goodbye')::boolean end,
      review_model = p_result ->> 'model',
      review_prompt = p_result ->> 'prompt'
  where id = p_call_id and review_status = 'running' and review_attempts = p_attempt
  returning * into v_call;
  if not found then
    return false;
  end if;

  insert into public.call_symptoms (hospital_id, call_id, turn_id, symptom, level, reason, position, quote, quote_english, quote_found)
  select v_call.hospital_id, p_call_id, said.id, p.item ->> 'symptom', p.item ->> 'level', p.item ->> 'reason', p.n, p.item ->> 'quote', p.item ->> 'quote_english', said.id is not null
  from jsonb_array_elements(v_problems) with ordinality as p(item, n)
  left join lateral (
    select t.id from public.transcript_turns t
    where t.call_id = p_call_id
      and t.speaker = 'patient'
      and (p.item -> 'quote_found') is distinct from 'false'::jsonb
      and t.position = case when jsonb_typeof(p.item -> 'line') = 'number' then (p.item -> 'line')::numeric end
  ) said on true;

  insert into public.patient_questions (hospital_id, call_id, position, question, quote, turn_id)
  select v_call.hospital_id, p_call_id, q.n, q.item ->> 'question', q.item ->> 'quote', said.id
  from jsonb_array_elements(v_questions) with ordinality as q(item, n)
  left join lateral (
    select t.id from public.transcript_turns t
    where t.call_id = p_call_id
      and t.speaker = 'patient'
      and t.position = case when jsonb_typeof(q.item -> 'line') = 'number' then (q.item -> 'line')::numeric end
  ) said on true;

  insert into public.instructions (hospital_id, patient_id, scope, text, from_call_id, quote)
  select v_call.hospital_id, v_call.patient_id, 'next_call', coalesce(nullif(btrim(p.item ->> 'ask_next'), ''), 'Ask about: ' || (p.item ->> 'symptom')), p_call_id, p.item ->> 'quote'
  from jsonb_array_elements(v_problems) with ordinality as p(item, n)
  where p.item ->> 'level' in ('yellow', 'red')
  order by p.n;

  if v_level in ('yellow', 'red') then
    insert into public.alerts as a (hospital_id, call_id, level)
    values (v_call.hospital_id, p_call_id, v_level)
    on conflict (call_id) do update set level = app.worse_level(a.level, excluded.level);
  end if;

  foreach v_topic in array array['wound', 'pain', 'fever', 'medicines'] loop
    v_answered := (
      select case when jsonb_typeof(s.item -> 'answered') = 'boolean' then (s.item -> 'answered')::boolean end
      from jsonb_array_elements(v_safety) as s(item)
      where s.item ->> 'topic' = v_topic
      limit 1
    );
    update public.plan_questions set answered = v_answered where call_id = p_call_id and topic = v_topic;
    if not found then
      insert into public.plan_questions (hospital_id, call_id, position, question, source, topic, answered)
      values (
        v_call.hospital_id,
        p_call_id,
        (select coalesce(max(q.position), 0) + 1 from public.plan_questions q where q.call_id = p_call_id),
        case v_topic
          when 'wound' then 'How is the wound?'
          when 'pain' then 'How is the pain?'
          when 'fever' then 'Have you had any fever?'
          else 'Are you taking your medicines?'
        end,
        'basic',
        v_topic,
        v_answered
      );
    end if;
  end loop;

  return true;
end
$$;

comment on function public.save_review(uuid, integer, jsonb) is 'Saves the result of reading a call, all or nothing: the level, the headline, the summary, the problems with the patient''s words, the patient''s questions and the four safety answers. Creates or raises the alert for yellow and red, and adds one next-call item for each yellow or red problem. A line number that is not one of the patient''s lines is saved as words not found. An answer from an older try changes nothing and returns false. Called by the server only.';

create function public.fail_review(p_call_id uuid, p_attempt integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.calls
  set review_status = 'failed', review_finished_at = now()
  where id = p_call_id and review_status = 'running' and review_attempts = p_attempt
  returning id into v_id;
  return v_id is not null;
end
$$;

comment on function public.fail_review(uuid, integer) is 'Records that a try at reading a call failed. A report from an older try changes nothing and returns false. Called by the server only.';

create function public.set_call_level(p_call_id uuid, p_level text)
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
  if p_level is null or p_level not in ('green', 'yellow', 'red') then
    raise exception 'nalama:bad_level' using errcode = 'P0001';
  end if;
  update public.calls
  set staff_level = p_level, staff_level_by = (select auth.uid()), staff_level_at = now()
  where id = p_call_id and status in ('completed', 'failed')
  returning id into v_done;
  return v_done is not null;
end
$$;

comment on function public.set_call_level(uuid, text) is 'Lets the admin or the patient''s own doctor or nurse choose the level of a finished call, and records who and when. Asha''s level and the review''s level are left as they were. Returns false when the call has not finished.';

create function public.mark_call_seen(p_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_done uuid;
begin
  update public.alerts a
  set seen_by = (select auth.uid()), seen_at = now()
  from public.calls c
  join public.patients p on p.id = c.patient_id
  where a.call_id = p_call_id
    and c.id = a.call_id
    and c.hospital_id = app.staff_hospital()
    and (select auth.uid()) in (p.doctor_id, p.nurse_id)
    and a.seen_by is null
  returning a.id into v_done;
  return v_done is not null;
end
$$;

comment on function public.mark_call_seen(uuid) is 'Records that the patient''s own doctor or nurse opened the result of a yellow or red call. The first one stays. The admin and other staff change nothing. Returns true only when this call marked it.';

revoke all on function app.worse_level(text, text) from public;
revoke all on function app.work_out_call_level() from public;
grant execute on function app.worse_level(text, text) to authenticated, service_role;

revoke all on function public.claim_review(uuid) from public, anon, authenticated;
revoke all on function public.save_review(uuid, integer, jsonb) from public, anon, authenticated;
revoke all on function public.fail_review(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_review(uuid) to service_role;
grant execute on function public.save_review(uuid, integer, jsonb) to service_role;
grant execute on function public.fail_review(uuid, integer) to service_role;

revoke all on function public.set_call_level(uuid, text) from public, anon;
revoke all on function public.mark_call_seen(uuid) from public, anon;
grant execute on function public.set_call_level(uuid, text) to authenticated;
grant execute on function public.mark_call_seen(uuid) to authenticated;
