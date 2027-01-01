create table public.next_plans (
  patient_id uuid primary key,
  hospital_id uuid not null references public.hospitals (id),
  status text not null default 'waiting',
  version int not null default 1,
  attempt int not null default 0,
  started_at timestamptz,
  written_at timestamptz,
  day int,
  model text,
  prompt text,
  left_out boolean not null default false,
  guides_searched boolean not null default true,
  constraint next_plans_status_check check (status in ('waiting', 'writing', 'ready', 'failed')),
  constraint next_plans_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade
);

comment on table public.next_plans is 'One row per patient: where writing the questions for the next call stands. A patient with no row has no written plan yet.';
comment on column public.next_plans.status is 'waiting when the questions must be written again, writing while that is happening, ready when they can be used, failed when writing did not work.';
comment on column public.next_plans.version is 'Goes up every time something the questions depend on changes. Questions written from an older version are thrown away.';
comment on column public.next_plans.attempt is 'How many times writing has been started. A save or a failure counts only for the newest try.';
comment on column public.next_plans.started_at is 'When the newest try started. A try running for more than five minutes can be taken over.';
comment on column public.next_plans.day is 'The day at home the questions were written for.';
comment on column public.next_plans.left_out is 'True when the patient''s own files were too long to be read in full.';
comment on column public.next_plans.guides_searched is 'False when the hospital has guides for this patient but searching them did not work.';

create index next_plans_hospital_idx on public.next_plans (hospital_id);

create table public.next_questions (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  patient_id uuid not null,
  position int not null,
  question text not null,
  source text not null,
  topic text,
  note_ids uuid[] not null default '{}',
  document_id uuid,
  page int,
  passage text,
  state text not null default 'written',
  original text,
  edited_by uuid,
  used_in_call_id uuid,
  constraint next_questions_question_check check (length(btrim(question)) > 0 and length(question) <= 200),
  constraint next_questions_source_check check (source in ('basic', 'instruction', 'last_call', 'document', 'staff')),
  constraint next_questions_topic_check check (topic is null or topic in ('wound', 'pain', 'fever', 'medicines')),
  constraint next_questions_state_check check (state in ('written', 'added', 'changed', 'removed')),
  constraint next_questions_safety_kept_check check (topic is null or state in ('written', 'changed')),
  constraint next_questions_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade,
  constraint next_questions_document_same_hospital_fk foreign key (document_id, hospital_id) references public.documents (id, hospital_id) on delete set null (document_id),
  constraint next_questions_edited_by_same_hospital_fk foreign key (edited_by, hospital_id) references public.staff (id, hospital_id),
  constraint next_questions_used_in_call_same_hospital_fk foreign key (used_in_call_id, hospital_id) references public.calls (id, hospital_id) on delete set null (used_in_call_id)
);

comment on table public.next_questions is 'The questions Asha will ask this patient on the next call, in order, each with where it came from and what staff did to it.';
comment on column public.next_questions.source is 'basic for a safety question, instruction for a staff note, last_call for something from the last call, document for a file, staff for a question staff added.';
comment on column public.next_questions.topic is 'Which safety topic this question covers: wound, pain, fever or medicines. Empty for any other question.';
comment on column public.next_questions.note_ids is 'The notes this question was written from.';
comment on column public.next_questions.passage is 'The passage of the hospital guide this question was written from, as the search returned it.';
comment on column public.next_questions.state is 'written by Nalama, or added, changed or removed by staff. Only written rows are replaced when the questions are written again.';
comment on column public.next_questions.original is 'The text before staff changed it.';
comment on column public.next_questions.used_in_call_id is 'The call in which the patient spoke after this question was planned. Empty again when the patient did not answer it.';

create unique index next_questions_patient_topic_unique on public.next_questions (patient_id, topic) where topic is not null;
create index next_questions_hospital_idx on public.next_questions (hospital_id);
create index next_questions_patient_idx on public.next_questions (patient_id, position);
create index next_questions_document_idx on public.next_questions (document_id);
create index next_questions_edited_by_idx on public.next_questions (edited_by);
create index next_questions_used_in_call_idx on public.next_questions (used_in_call_id);

revoke all on public.next_plans, public.next_questions from anon, authenticated;
grant select on public.next_plans, public.next_questions to authenticated;

alter table public.next_plans enable row level security;
alter table public.next_questions enable row level security;

create policy next_plans_select_carer on public.next_plans
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(patient_id));

create policy next_questions_select_carer on public.next_questions
  for select to authenticated
  using (hospital_id = app.staff_hospital() and app.cares_for(patient_id));

alter table public.plan_questions drop constraint plan_questions_document_same_hospital_fk;

alter table public.plan_questions
  add column note_ids uuid[] not null default '{}',
  add column next_question_id uuid,
  add constraint plan_questions_document_same_hospital_fk foreign key (document_id, hospital_id) references public.documents (id, hospital_id) on delete set null (document_id),
  add constraint plan_questions_next_question_fk foreign key (next_question_id) references public.next_questions (id) on delete set null;

comment on column public.plan_questions.note_ids is 'The notes this question was written from.';
comment on column public.plan_questions.next_question_id is 'The next-call question this was copied from when the call started. Empty once that question is written again.';
comment on column public.calls.plan_status is 'ready when the written questions were used in this call, failed when only the basic ones were, waiting before the call starts.';

create index plan_questions_next_question_idx on public.plan_questions (next_question_id);

create function app.safety_question(p_topic text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_topic
    when 'wound' then 'How is the wound?'
    when 'pain' then 'How is the pain?'
    when 'fever' then 'Have you had any fever?'
    when 'medicines' then 'Are you taking your medicines?'
  end
$$;

comment on function app.safety_question(text) is 'The fixed words of one of the four safety questions.';

create function app.call_is_live(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.calls c where c.patient_id = p_patient_id and c.status in ('ringing', 'in_progress'))
$$;

comment on function app.call_is_live(uuid) is 'True while a call to this patient is ringing or going on.';

create function app.bump_plan(p_patient_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.next_plans set version = version + 1, status = 'waiting' where patient_id = p_patient_id
$$;

comment on function app.bump_plan(uuid) is 'Says the questions for this patient must be written again. A patient with no plan yet is left alone, which keeps a large import cheap.';

create function app.order_next_questions(p_patient_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.next_questions q
  set position = k.n
  from (
    select o.id, row_number() over (
      order by (o.state = 'removed' or o.used_in_call_id is not null),
        case o.source when 'instruction' then 1 when 'staff' then 2 when 'last_call' then 3 when 'basic' then 4 else 5 end,
        o.position, o.id
    ) as n
    from public.next_questions o
    where o.patient_id = p_patient_id
  ) k
  where q.id = k.id and q.position is distinct from k.n
$$;

comment on function app.order_next_questions(uuid) is 'Numbers a patient''s questions again in asking order: staff notes, staff''s own questions, the last call, the safety questions, then documents. Removed ones come last.';

create function app.plan_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform app.bump_plan((coalesce(to_jsonb(new), to_jsonb(old)) ->> tg_argv[0])::uuid);
  exception when others then
    null;
  end;
  return null;
end
$$;

comment on function app.plan_after_change() is 'Asks for a patient''s questions to be written again after a change to what they depend on. The trigger names the column that holds the patient. It never stops the change that fired it.';

create trigger instructions_plan
  after insert or delete on public.instructions
  for each row execute function app.plan_after_change('patient_id');

create trigger instructions_plan_update
  after update on public.instructions
  for each row
  when (new.removed_at is distinct from old.removed_at or new.text is distinct from old.text or new.scope is distinct from old.scope)
  execute function app.plan_after_change('patient_id');

comment on trigger instructions_plan_update on public.instructions is 'Removing a note asks for the questions to be written again. Marking a note used does not.';

create trigger patients_plan
  after update on public.patients
  for each row
  when (new.surgery_id is distinct from old.surgery_id or new.discharge_date is distinct from old.discharge_date)
  execute function app.plan_after_change('id');

create trigger patient_conditions_plan
  after insert or delete on public.patient_conditions
  for each row execute function app.plan_after_change('patient_id');

create function app.plan_after_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital uuid;
  v_topic uuid;
begin
  begin
    if tg_op = 'DELETE' then
      if old.patient_id is not null then
        perform app.bump_plan(old.patient_id);
      elsif old.status = 'ready' then
        v_hospital := old.hospital_id;
        v_topic := old.topic_id;
      end if;
    elsif new.patient_id is not null then
      if tg_op = 'INSERT' then
        perform app.bump_plan(new.patient_id);
      end if;
    elsif new.status = 'ready' and (tg_op = 'INSERT' or old.status is distinct from 'ready') then
      v_hospital := new.hospital_id;
      v_topic := new.topic_id;
    end if;
    if v_topic is not null then
      update public.next_plans n
      set version = n.version + 1, status = 'waiting'
      where n.hospital_id = v_hospital
        and exists (
          select 1 from public.patients p
          where p.id = n.patient_id
            and (
              p.surgery_id = v_topic
              or exists (select 1 from public.patient_conditions pc where pc.patient_id = p.id and pc.topic_id = v_topic)
              or exists (select 1 from public.care_topics t where t.id = v_topic and t.kind = 'general')
            )
        );
    end if;
  exception when others then
    null;
  end;
  return null;
end
$$;

comment on function app.plan_after_document() is 'Asks for the questions to be written again when a patient''s own file is added or deleted, and, for every patient it applies to, when a hospital guide becomes ready for search or a ready one is deleted. A General guide applies to every patient of the hospital. It never stops the change that fired it.';

create trigger documents_plan
  after insert or update or delete on public.documents
  for each row execute function app.plan_after_document();

create function app.plan_after_patient_line()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    if exists (select 1 from public.transcript_turns t where t.call_id = new.call_id and t.speaker = 'patient' and t.id <> new.id) then
      return null;
    end if;
    update public.instructions i
    set used_in_call_id = new.call_id
    where i.scope = 'next_call'
      and i.used_in_call_id is null
      and i.removed_at is null
      and exists (select 1 from public.plan_questions q where q.call_id = new.call_id and i.id = any (q.note_ids));
    update public.next_questions n
    set used_in_call_id = new.call_id
    where n.used_in_call_id is null
      and n.topic is null
      and exists (select 1 from public.plan_questions q where q.call_id = new.call_id and q.next_question_id = n.id);
  exception when others then
    null;
  end;
  return null;
end
$$;

comment on function app.plan_after_patient_line() is 'When the patient first speaks in a call, marks the next-call notes and the next-call questions planned for that call as used. Every-call notes and the safety questions never are. Whatever goes wrong here, the line is still saved.';

create trigger transcript_turns_plan
  after insert on public.transcript_turns
  for each row
  when (new.speaker = 'patient')
  execute function app.plan_after_patient_line();

create function app.free_unread_plan(p_patient_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with unread as (
    select c.id from public.calls c
    where c.patient_id = p_patient_id
      and c.status in ('completed', 'failed')
      and c.review_status <> 'ready'
      and (c.review_status = 'failed' or c.ended_at < now() - interval '10 minutes')
  ), notes as (
    update public.instructions i set used_in_call_id = null where i.used_in_call_id in (select u.id from unread u)
  )
  update public.next_questions n set used_in_call_id = null where n.used_in_call_id in (select u.id from unread u)
$$;

comment on function app.free_unread_plan(uuid) is 'Makes the notes and questions of a call unused again when nobody could read which were answered: its reading failed, or it ended more than ten minutes ago and was never read. So nothing staff asked for is lost.';

create function app.finish_plan_use(p_call_id uuid, p_patient_id uuid, p_known boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_known then
    update public.instructions i
    set used_in_call_id = p_call_id
    where i.scope = 'next_call' and i.used_in_call_id is null and i.removed_at is null
      and exists (select 1 from public.plan_questions q where q.call_id = p_call_id and i.id = any (q.note_ids));
    update public.next_questions n
    set used_in_call_id = p_call_id
    where n.topic is null and n.used_in_call_id is null and n.state <> 'removed'
      and exists (select 1 from public.plan_questions q where q.call_id = p_call_id and q.next_question_id = n.id);
  end if;
  update public.instructions i
  set used_in_call_id = null
  where i.used_in_call_id = p_call_id
    and (not p_known or exists (select 1 from public.plan_questions q where q.call_id = p_call_id and i.id = any (q.note_ids) and q.answered is not true));
  update public.next_questions n
  set used_in_call_id = null
  where n.used_in_call_id = p_call_id
    and (not p_known or exists (select 1 from public.plan_questions q where q.call_id = p_call_id and q.next_question_id = n.id and q.answered is not true));
  delete from public.next_questions n where n.used_in_call_id = p_call_id and n.topic is null;
  perform app.order_next_questions(p_patient_id);
  perform app.bump_plan(p_patient_id);
end
$$;

comment on function app.finish_plan_use(uuid, uuid, boolean) is 'After a call has been read: notes and questions that were not answered become unused again, so they are asked next time, the answered ones are finished, and the questions are written again. When the reading did not say which were answered, all of them count as not answered.';

create function public.claim_plan(p_patient_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fresh constant interval := interval '5 minutes';
  v_drift constant int := 2;
  v_patient public.patients;
  v_plan public.next_plans;
  v_last public.calls;
  v_day int;
begin
  select * into v_patient from public.patients where id = p_patient_id;
  if not found or app.call_is_live(p_patient_id) then
    return jsonb_build_object('status', 'refused');
  end if;
  perform app.free_unread_plan(p_patient_id);
  v_day := (greatest(coalesce((select min(c.scheduled_at) from public.calls c where c.patient_id = p_patient_id and c.status = 'scheduled'), now()), now()) at time zone 'Asia/Kolkata')::date - v_patient.discharge_date;

  insert into public.next_plans (patient_id, hospital_id) values (p_patient_id, v_patient.hospital_id) on conflict (patient_id) do nothing;

  update public.next_plans n
  set status = 'writing', attempt = n.attempt + 1, started_at = now()
  where n.patient_id = p_patient_id
    and not (n.status = 'writing' and n.started_at is not null and n.started_at > now() - v_fresh)
    and not (n.status = 'ready' and n.day is not null and abs(n.day - v_day) <= v_drift)
  returning n.* into v_plan;
  if not found then
    return jsonb_build_object('status', 'refused');
  end if;

  select c.* into v_last from public.calls c
  where c.patient_id = p_patient_id and c.review_status = 'ready'
  order by coalesce(c.ended_at, c.scheduled_at) desc, c.id
  limit 1;

  return jsonb_build_object(
    'status', 'claimed',
    'attempt', v_plan.attempt,
    'version', v_plan.version,
    'hospital_id', v_patient.hospital_id,
    'day', v_day,
    'surgery', (select jsonb_build_object('id', t.id, 'name', t.name) from public.care_topics t where t.id = v_patient.surgery_id),
    'conditions', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by lower(t.name), t.id)
      from public.patient_conditions pc join public.care_topics t on t.id = pc.topic_id
      where pc.patient_id = p_patient_id
    ), '[]'::jsonb),
    'general', (select jsonb_build_object('id', t.id) from public.care_topics t where t.hospital_id = v_patient.hospital_id and t.kind = 'general' order by t.id limit 1),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'scope', i.scope, 'text', i.text, 'from_call', i.from_call_id is not null) order by i.created_at, i.id)
      from public.instructions i
      where i.patient_id = p_patient_id and i.removed_at is null and (i.scope = 'every_call' or i.used_in_call_id is null)
    ), '[]'::jsonb),
    'last_call', case when v_last.id is null then null else jsonb_build_object(
      'summary', v_last.summary,
      'problems', coalesce((select jsonb_agg(s.symptom order by s.position nulls last, s.id) from public.call_symptoms s where s.call_id = v_last.id), '[]'::jsonb)
    ) end,
    'files', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'file_name', d.file_name, 'storage_path', d.storage_path, 'created_at', d.created_at) order by d.created_at desc, d.id)
      from public.documents d
      where d.patient_id = p_patient_id
    ), '[]'::jsonb),
    'guides', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'topic_id', d.topic_id, 'file_name', d.file_name, 'created_at', d.created_at) order by d.created_at, d.id)
      from public.documents d
      where d.hospital_id = v_patient.hospital_id and d.patient_id is null and d.status = 'ready'
    ), '[]'::jsonb),
    'kept', coalesce((
      select jsonb_agg(jsonb_build_object('question', q.question, 'topic', q.topic, 'state', q.state, 'note_ids', to_jsonb(q.note_ids), 'document_id', q.document_id, 'passage', q.passage) order by q.position, q.id)
      from public.next_questions q
      where q.patient_id = p_patient_id and q.state <> 'written' and q.used_in_call_id is null
    ), '[]'::jsonb)
  );
end
$$;

comment on function public.claim_plan(uuid) is 'Takes a patient''s questions for writing and returns what the writer needs, with no name, number or link: the day at home, the surgery, the conditions, the active notes, the last call that was read, the patient''s own files newest first, the hospital guides that are ready, and the questions staff added, changed or removed. Refused while a call is ringing or going on, while a try started less than five minutes ago is running, and when the questions are ready and were written for a day at most two days from the next call. Only one of two claims made together wins. Called by the server only.';

create function public.save_plan(p_patient_id uuid, p_attempt integer, p_version integer, p_plan jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.next_plans;
  v_questions jsonb;
begin
  if jsonb_typeof(p_plan) is distinct from 'object' or jsonb_typeof(p_plan -> 'questions') is distinct from 'array' then
    raise exception 'nalama:bad_plan' using errcode = 'P0001';
  end if;
  v_questions := p_plan -> 'questions';
  if exists (
    select 1 from jsonb_array_elements(v_questions) as q(item)
    where jsonb_typeof(q.item) is distinct from 'object'
      or nullif(btrim(q.item ->> 'question'), '') is null
      or q.item ->> 'source' is null
      or q.item ->> 'source' not in ('basic', 'instruction', 'last_call', 'document')
      or (q.item ->> 'topic' is not null and q.item ->> 'topic' not in ('wound', 'pain', 'fever', 'medicines'))
  ) then
    raise exception 'nalama:bad_plan' using errcode = 'P0001';
  end if;

  update public.next_plans n
  set status = 'ready',
      written_at = now(),
      day = case when jsonb_typeof(p_plan -> 'day') = 'number' then (p_plan ->> 'day')::numeric::int end,
      model = p_plan ->> 'model',
      prompt = p_plan ->> 'prompt',
      left_out = coalesce(p_plan -> 'left_out' = 'true'::jsonb, false),
      guides_searched = coalesce(p_plan -> 'guides_searched' is distinct from 'false'::jsonb, true)
  where n.patient_id = p_patient_id and n.status = 'writing' and n.attempt = p_attempt and n.version = p_version
  returning n.* into v_plan;
  if not found then
    return false;
  end if;

  delete from public.next_questions q where q.patient_id = p_patient_id and q.state = 'written';

  insert into public.next_questions (hospital_id, patient_id, position, question, source, topic, note_ids, document_id, page, passage)
  select v_plan.hospital_id, p_patient_id, k.n, left(btrim(k.item ->> 'question'), 200), k.item ->> 'source',
    case when k.free then k.item ->> 'topic' end,
    coalesce((
      select array_agg(i.id)
      from jsonb_array_elements_text(case when jsonb_typeof(k.item -> 'note_ids') = 'array' then k.item -> 'note_ids' else '[]'::jsonb end) as x(v)
      join public.instructions i on i.id::text = x.v and i.patient_id = p_patient_id
    ), '{}'::uuid[]),
    d.id,
    case when d.id is not null and jsonb_typeof(k.item -> 'page') = 'number' then (k.item ->> 'page')::numeric::int end,
    case when d.id is not null then k.item ->> 'passage' end
  from (
    select q.item, q.n,
      q.item ->> 'topic' is not null
        and row_number() over (partition by q.item ->> 'topic' order by q.n) = 1
        and not exists (select 1 from public.next_questions o where o.patient_id = p_patient_id and o.topic = q.item ->> 'topic') as free
    from jsonb_array_elements(v_questions) with ordinality as q(item, n)
  ) k
  left join public.documents d on d.id::text = k.item ->> 'document_id' and d.hospital_id = v_plan.hospital_id and (d.patient_id is null or d.patient_id = p_patient_id)
  where k.free or k.item ->> 'source' <> 'basic';

  insert into public.next_questions (hospital_id, patient_id, position, question, source, topic)
  select v_plan.hospital_id, p_patient_id, 100000 + t.n, app.safety_question(t.topic), 'basic', t.topic
  from unnest(array['wound', 'pain', 'fever', 'medicines']) with ordinality as t(topic, n)
  where not exists (select 1 from public.next_questions o where o.patient_id = p_patient_id and o.topic = t.topic);

  perform app.order_next_questions(p_patient_id);
  return true;
end
$$;

comment on function public.save_plan(uuid, integer, integer, jsonb) is 'Saves the questions written for a patient and marks them ready, all or nothing. Only questions Nalama wrote are replaced: what staff added, changed or removed stays. Each safety topic is kept exactly once: one that staff changed wins, a second question on the same topic loses the topic, and a missing one is added with its fixed words. Notes and files that do not belong to this patient or hospital are not linked. The order is worked out again. Returns false and changes nothing when a newer try has started or something changed since the claim. Called by the server only.';

create function public.fail_plan(p_patient_id uuid, p_attempt integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.next_plans set status = 'failed' where patient_id = p_patient_id and status = 'writing' and attempt = p_attempt;
  return found;
end
$$;

comment on function public.fail_plan(uuid, integer) is 'Marks writing the questions as failed. It counts only for the newest try, and not when something changed meanwhile. Called by the server only.';

create function app.start_staff_edit(p_patient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hospital uuid;
begin
  if p_patient_id is null or not app.cares_for(p_patient_id) then
    return null;
  end if;
  if app.call_is_live(p_patient_id) then
    raise exception 'nalama:call_live' using errcode = 'P0001';
  end if;
  select p.hospital_id into v_hospital from public.patients p where p.id = p_patient_id;
  insert into public.next_plans (patient_id, hospital_id) values (p_patient_id, v_hospital)
  on conflict (patient_id) do update
  set version = public.next_plans.version + 1,
      status = case when public.next_plans.status = 'writing' then 'waiting' else public.next_plans.status end;
  return v_hospital;
end
$$;

comment on function app.start_staff_edit(uuid) is 'Checks that the signed-in person may change this patient''s questions and that no call is ringing or going on, and raises the version so that questions being written at this moment are thrown away. Returns the hospital, or nothing when the person may not.';

create function app.clean_question(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text := btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
begin
  if v_text = '' or length(v_text) > 200 then
    raise exception 'nalama:bad_question' using errcode = 'P0001';
  end if;
  return v_text;
end
$$;

comment on function app.clean_question(text) is 'Tidies the spaces of a question staff typed. An empty one, or one longer than 200 characters, raises nalama:bad_question.';

create function public.add_next_question(p_patient_id uuid, p_text text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text := app.clean_question(p_text);
  v_hospital uuid := app.start_staff_edit(p_patient_id);
  v_id uuid;
begin
  if v_hospital is null then
    return null;
  end if;
  insert into public.next_questions (hospital_id, patient_id, position, question, source, state, edited_by)
  values (v_hospital, p_patient_id, (select coalesce(max(q.position), 0) + 1 from public.next_questions q where q.patient_id = p_patient_id), v_text, 'staff', 'added', (select auth.uid()))
  returning id into v_id;
  perform app.order_next_questions(p_patient_id);
  return v_id;
end
$$;

comment on function public.add_next_question(uuid, text) is 'Adds a question of the staff''s own for the next call and returns its id. Returns nothing for someone who is not the admin or the patient''s own doctor or nurse. Raises nalama:call_live while a call is ringing or going on, and nalama:bad_question for an empty or too long question.';

create function public.change_next_question(p_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text := app.clean_question(p_text);
  v_row public.next_questions;
begin
  select * into v_row from public.next_questions where id = p_id;
  if not found or v_row.state = 'removed' or v_row.used_in_call_id is not null or app.start_staff_edit(v_row.patient_id) is null then
    return false;
  end if;
  update public.next_questions
  set question = v_text,
      original = case when state = 'written' then question else original end,
      state = case when state = 'written' then 'changed' else state end,
      edited_by = (select auth.uid())
  where id = p_id and state <> 'removed';
  return found;
end
$$;

comment on function public.change_next_question(uuid, text) is 'Changes the words of a question for the next call and keeps the words it had. A safety question can be changed. Returns false for a removed or unknown question and for someone who may not. Raises nalama:call_live while a call is ringing or going on, and nalama:bad_question for an empty or too long question.';

create function public.remove_next_question(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.next_questions;
begin
  select * into v_row from public.next_questions where id = p_id;
  if not found or v_row.topic is not null or v_row.state = 'removed' or v_row.used_in_call_id is not null or app.start_staff_edit(v_row.patient_id) is null then
    return false;
  end if;
  if v_row.state = 'added' then
    delete from public.next_questions where id = p_id;
  else
    update public.next_questions set state = 'removed', edited_by = (select auth.uid()) where id = p_id;
  end if;
  perform app.order_next_questions(v_row.patient_id);
  return true;
end
$$;

comment on function public.remove_next_question(uuid) is 'Takes a question out of the next call. A question staff added is deleted. One Nalama wrote is kept as removed, so writing the questions again does not bring it back. A safety question is never removed. Returns false when nothing was removed. Raises nalama:call_live while a call is ringing or going on.';

create function public.undo_next_question(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.next_questions;
begin
  select * into v_row from public.next_questions where id = p_id;
  if not found or v_row.state not in ('changed', 'removed') or app.start_staff_edit(v_row.patient_id) is null then
    return false;
  end if;
  update public.next_questions
  set state = case when v_row.state = 'removed' and v_row.original is not null then 'changed' else 'written' end,
      question = case when v_row.state = 'changed' then v_row.original else question end,
      original = case when v_row.state = 'changed' then null else original end,
      edited_by = (select auth.uid())
  where id = p_id;
  perform app.order_next_questions(v_row.patient_id);
  return true;
end
$$;

comment on function public.undo_next_question(uuid) is 'Takes back what staff did to a question: a removed one is asked again, a changed one gets its earlier words back. Returns false when there is nothing to take back. Raises nalama:call_live while a call is ringing or going on.';

create function app.copy_plan(p_call_id uuid, p_hospital_id uuid, p_patient_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ready boolean;
begin
  perform app.free_unread_plan(p_patient_id);
  select exists (select 1 from public.next_plans n where n.patient_id = p_patient_id and n.status = 'ready') into v_ready;
  if v_ready then
    insert into public.plan_questions (hospital_id, call_id, position, question, source, topic, document_id, page, note_ids, next_question_id, is_required)
    select p_hospital_id, p_call_id, row_number() over (order by q.position, q.id), q.question, q.source, q.topic, q.document_id, q.page, q.note_ids, q.id, q.topic is not null
    from public.next_questions q
    where q.patient_id = p_patient_id and q.state <> 'removed' and q.used_in_call_id is null;
  else
    insert into public.plan_questions (hospital_id, call_id, position, question, source, topic, note_ids, next_question_id, is_required)
    select p_hospital_id, p_call_id, row_number() over (order by b.rank, b.made, b.key), b.question, b.source, b.topic, b.note_ids, b.next_question_id, b.topic is not null
    from (
      select case when i.from_call_id is null then 1 else 3 end as rank, i.created_at as made, i.id::text as key, i.text as question,
        case when i.from_call_id is null then 'instruction' else 'last_call' end as source, null::text as topic, array[i.id] as note_ids, null::uuid as next_question_id
      from public.instructions i
      where i.patient_id = p_patient_id and i.removed_at is null and (i.scope = 'every_call' or i.used_in_call_id is null)
        and not exists (select 1 from public.next_questions o where o.patient_id = p_patient_id and o.state in ('changed', 'removed') and i.id = any (o.note_ids))
      union all
      select 2, null, lpad(q.position::text, 9, '0'), q.question, q.source, null, q.note_ids, q.id
      from public.next_questions q
      where q.patient_id = p_patient_id and q.state in ('added', 'changed') and q.topic is null and q.used_in_call_id is null
      union all
      select 4, null, t.n::text, coalesce(q.question, app.safety_question(t.topic)), 'basic', t.topic, '{}'::uuid[], q.id
      from unnest(array['wound', 'pain', 'fever', 'medicines']) with ordinality as t(topic, n)
      left join public.next_questions q on q.patient_id = p_patient_id and q.topic = t.topic and q.state = 'changed'
    ) b;
  end if;

  insert into public.plan_questions (hospital_id, call_id, position, question, source, topic, is_required)
  select p_hospital_id, p_call_id, (select coalesce(max(q.position), 0) from public.plan_questions q where q.call_id = p_call_id) + t.n, app.safety_question(t.topic), 'basic', t.topic, true
  from unnest(array['wound', 'pain', 'fever', 'medicines']) with ordinality as t(topic, n)
  where not exists (select 1 from public.plan_questions q where q.call_id = p_call_id and q.topic = t.topic);

  update public.calls set plan_status = case when v_ready then 'ready' else 'failed' end where id = p_call_id;
end
$$;

comment on function app.copy_plan(uuid, uuid, uuid) is 'Copies a patient''s questions into a call that is starting, so they never change afterwards. When the written questions are ready, they are copied in order, without the removed ones. When they are not, the basic plan is copied: the active notes as written, the questions staff added or changed, and the four safety questions. Every call gets all four safety questions.';

create or replace function public.agent_load_call(p_call_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_call public.calls;
  v_name text;
  v_hospital text;
begin
  select * into v_call from public.calls where id = p_call_id and status = 'in_progress' for update;
  if not found then
    return jsonb_build_object('found', false);
  end if;
  update public.calls set asha_joined_at = coalesce(asha_joined_at, now()) where id = p_call_id;
  if not exists (select 1 from public.plan_questions q where q.call_id = p_call_id) then
    begin
      perform app.copy_plan(p_call_id, v_call.hospital_id, v_call.patient_id);
    exception when others then
      null;
    end;
  end if;
  select p.full_name, h.name into v_name, v_hospital
  from public.patients p join public.hospitals h on h.id = p.hospital_id
  where p.id = v_call.patient_id;
  return jsonb_build_object(
    'found', true,
    'patient_name', v_name,
    'hospital_name', v_hospital,
    'language', v_call.language,
    'lines', (select count(*) from public.transcript_turns t where t.call_id = p_call_id),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('position', q.position, 'question', q.question, 'source', q.source, 'topic', q.topic) order by q.position)
      from public.plan_questions q
      where q.call_id = p_call_id
    ), '[]'::jsonb),
    'plan', (select case when c.plan_status = 'ready' then 'ready' else 'basic' end from public.calls c where c.id = p_call_id)
  );
end
$$;

comment on function public.agent_load_call(uuid) is 'Gives the agent what it needs to start a call that was answered: the patient''s name, the hospital''s name, the call language, the questions to ask in order, and whether they are the written plan or the basic one. The first time, it copies the questions into the call. Coming back to the same call copies nothing again. If the copy fails, the call still starts, with no questions. Marks that Asha joined. Called by the agent only.';

create or replace function public.claim_review(p_call_id uuid)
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
    ), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('position', q.position, 'question', q.question) order by q.position)
      from public.plan_questions q
      where q.call_id = p_call_id and q.topic is null
    ), '[]'::jsonb)
  );
end
$$;

comment on function public.claim_review(uuid) is 'Takes a finished call for reading and returns what the reader needs, with no name, number or link. Only one of two claims made together wins. A call is taken when it has not been read, when the last try failed, or when a try has been running for more than five minutes, up to five tries. A call where the patient said nothing is marked skipped. It also returns the planned questions that are not safety questions, so the reader can say which were answered. Called by the server only.';

create or replace function public.fail_review(p_call_id uuid, p_attempt integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient uuid;
begin
  update public.calls
  set review_status = 'failed', review_finished_at = now()
  where id = p_call_id and review_status = 'running' and review_attempts = p_attempt
  returning patient_id into v_patient;
  if v_patient is null then
    return false;
  end if;
  perform app.free_unread_plan(v_patient);
  perform app.order_next_questions(v_patient);
  perform app.bump_plan(v_patient);
  return true;
end
$$;

comment on function public.fail_review(uuid, integer) is 'Records that a try at reading a call failed, and makes the notes and questions of that call unused again, so they are asked next time. A report from an older try changes nothing and returns false. Called by the server only.';

create or replace function public.save_review(p_call_id uuid, p_attempt integer, p_result jsonb)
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
  v_asha_worse boolean;
  v_count int;
  v_planned jsonb;
begin
  if jsonb_typeof(p_result) is distinct from 'object' then
    raise exception 'nalama:bad_review' using errcode = 'P0001';
  end if;
  v_problems := case when jsonb_typeof(p_result -> 'problems') = 'array' then p_result -> 'problems' else '[]'::jsonb end;
  v_questions := case when jsonb_typeof(p_result -> 'patient_questions') = 'array' then p_result -> 'patient_questions' else '[]'::jsonb end;
  v_safety := case when jsonb_typeof(p_result -> 'safety') = 'array' then p_result -> 'safety' else '[]'::jsonb end;
  v_count := jsonb_array_length(v_problems);
  v_planned := case when jsonb_typeof(p_result -> 'planned') = 'array' then p_result -> 'planned' end;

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

  update public.calls c
  set review_status = 'ready',
      review_finished_at = now(),
      review_level = v_level,
      level_reason = case
        when c.asha_level is not null and app.worse_level(c.asha_level, v_level) is distinct from v_level
          then coalesce(nullif(btrim(c.level_reason), ''), p_result ->> 'headline')
        else p_result ->> 'headline'
      end,
      summary = p_result ->> 'summary',
      said_goodbye = case when jsonb_typeof(p_result -> 'said_goodbye') = 'boolean' then (p_result -> 'said_goodbye')::boolean end,
      review_model = p_result ->> 'model',
      review_prompt = p_result ->> 'prompt'
  where c.id = p_call_id and c.review_status = 'running' and c.review_attempts = p_attempt
  returning c.* into v_call;
  if not found then
    return false;
  end if;
  v_asha_worse := v_call.asha_level is not null and app.worse_level(v_call.asha_level, v_level) is distinct from v_level;

  if v_asha_worse then
    delete from public.call_symptoms s where s.call_id = p_call_id and s.level is distinct from v_call.asha_level;
    update public.call_symptoms s
    set position = -k.n
    from (
      select o.id, row_number() over (order by o.position nulls last, o.id) as n
      from public.call_symptoms o
      where o.call_id = p_call_id
    ) k
    where s.id = k.id;
  else
    delete from public.call_symptoms s where s.call_id = p_call_id;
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

  update public.call_symptoms s set position = v_count - s.position where s.call_id = p_call_id and s.position < 0;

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

  if v_asha_worse then
    insert into public.instructions (hospital_id, patient_id, scope, text, from_call_id, quote)
    select v_call.hospital_id, v_call.patient_id, 'next_call', 'Ask about: ' || s.symptom, p_call_id, s.quote
    from public.call_symptoms s
    where s.call_id = p_call_id and s.position > v_count
    order by s.position;
  end if;

  if v_level in ('yellow', 'red') then
    insert into public.alerts as a (hospital_id, call_id, level)
    values (v_call.hospital_id, p_call_id, v_level)
    on conflict (call_id) do update
    set level = app.worse_level(a.level, excluded.level),
        seen_by = case when a.level = 'yellow' and excluded.level = 'red' then null else a.seen_by end,
        seen_at = case when a.level = 'yellow' and excluded.level = 'red' then null else a.seen_at end;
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

  if v_planned is not null then
    update public.plan_questions q
    set answered = (x.item -> 'answered')::boolean
    from jsonb_array_elements(v_planned) as x(item)
    where q.call_id = p_call_id
      and q.topic is null
      and jsonb_typeof(x.item -> 'answered') = 'boolean'
      and q.position = case when jsonb_typeof(x.item -> 'position') = 'number' then (x.item -> 'position')::numeric end;
  end if;
  perform app.finish_plan_use(p_call_id, v_call.patient_id, v_planned is not null);

  return true;
end
$$;

comment on function public.save_review(uuid, integer, jsonb) is 'Saves the result of reading a call, all or nothing: the level, the headline, the summary, the problems with the patient''s words, the patient''s questions and the four safety answers. Problems already saved for the call are Asha''s. When the reading''s level is as serious as Asha''s or more, they are replaced by the reading''s. When Asha''s level is more serious, her problems of that level are kept after the reading''s and numbered on from them, her main problem stays the headline, and each gets a next-call item. Creates or raises the alert for yellow and red, and an alert raised from yellow to red counts as not seen again. Adds one next-call item for each yellow or red problem. When the result says which planned questions were answered, that is saved, and notes and questions that were not answered will be asked again. It asks for the next call''s questions to be written again. A line number that is not one of the patient''s lines is saved as words not found. An answer from an older try changes nothing and returns false. Called by the server only.';

revoke all on function app.safety_question(text), app.call_is_live(uuid), app.bump_plan(uuid), app.order_next_questions(uuid), app.plan_after_change(), app.plan_after_document(), app.plan_after_patient_line(), app.free_unread_plan(uuid), app.finish_plan_use(uuid, uuid, boolean), app.start_staff_edit(uuid), app.clean_question(text), app.copy_plan(uuid, uuid, uuid) from public;

revoke all on function public.claim_plan(uuid), public.save_plan(uuid, integer, integer, jsonb), public.fail_plan(uuid, integer) from public, anon, authenticated;
grant execute on function public.claim_plan(uuid), public.save_plan(uuid, integer, integer, jsonb), public.fail_plan(uuid, integer) to service_role;

revoke all on function public.add_next_question(uuid, text), public.change_next_question(uuid, text), public.remove_next_question(uuid), public.undo_next_question(uuid) from public, anon;
grant execute on function public.add_next_question(uuid, text), public.change_next_question(uuid, text), public.remove_next_question(uuid), public.undo_next_question(uuid) to authenticated;
