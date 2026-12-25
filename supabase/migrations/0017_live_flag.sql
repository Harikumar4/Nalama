create function public.agent_save_problems(p_call_id uuid, p_position integer, p_problems jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_late constant interval := interval '5 minutes';
  v_call public.calls;
  v_turn public.transcript_turns;
  v_worst text;
  v_symptom text;
  v_last int;
begin
  if jsonb_typeof(p_problems) is distinct from 'array' then
    raise exception 'nalama:bad_problems' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_problems) as p(item)
    where jsonb_typeof(p.item) is distinct from 'object'
      or p.item ->> 'level' is null
      or p.item ->> 'level' not in ('green', 'yellow', 'red')
      or nullif(btrim(p.item ->> 'symptom'), '') is null
  ) then
    raise exception 'nalama:bad_problems' using errcode = 'P0001';
  end if;

  select * into v_call from public.calls where id = p_call_id for update;
  if not found or v_call.review_status = 'ready' then
    return false;
  end if;
  if not coalesce(
    v_call.status = 'in_progress'
    or (v_call.status in ('completed', 'failed') and v_call.ended_at > now() - v_late),
    false
  ) then
    return false;
  end if;

  select * into v_turn from public.transcript_turns where call_id = p_call_id and position = p_position;
  if not found then
    raise exception 'nalama:line_not_saved' using errcode = 'P0001';
  end if;
  if v_turn.speaker <> 'patient' then
    raise exception 'nalama:not_patient_line' using errcode = 'P0001';
  end if;

  if jsonb_array_length(p_problems) = 0
    or exists (select 1 from public.call_symptoms s where s.call_id = p_call_id and s.turn_id = v_turn.id) then
    return true;
  end if;

  select coalesce(max(s.position), 0) into v_last from public.call_symptoms s where s.call_id = p_call_id;

  insert into public.call_symptoms (hospital_id, call_id, turn_id, symptom, level, reason, position, quote, quote_english, quote_found)
  select v_call.hospital_id, p_call_id, v_turn.id, btrim(p.item ->> 'symptom'), p.item ->> 'level', coalesce(p.item ->> 'reason', ''), v_last + p.n, v_turn.text, nullif(btrim(p.item ->> 'quote_english'), ''), true
  from jsonb_array_elements(p_problems) with ordinality as p(item, n);

  select p.item ->> 'level', btrim(p.item ->> 'symptom') into v_worst, v_symptom
  from jsonb_array_elements(p_problems) with ordinality as p(item, n)
  order by case p.item ->> 'level' when 'red' then 0 when 'yellow' then 1 else 2 end, p.n
  limit 1;

  update public.calls c
  set asha_level = app.worse_level(c.asha_level, v_worst),
      level_reason = case when app.worse_level(c.asha_level, v_worst) is distinct from c.asha_level then v_symptom else c.level_reason end
  where c.id = p_call_id;

  if v_worst in ('yellow', 'red') then
    insert into public.alerts as a (hospital_id, call_id, level)
    values (v_call.hospital_id, p_call_id, v_worst)
    on conflict (call_id) do update
    set level = app.worse_level(a.level, excluded.level),
        seen_by = case when a.level = 'yellow' and excluded.level = 'red' then null else a.seen_by end,
        seen_at = case when a.level = 'yellow' and excluded.level = 'red' then null else a.seen_at end;
  end if;

  return true;
end
$$;

comment on function public.agent_save_problems(uuid, integer, jsonb) is 'Saves the problems Asha found in one line the patient said, while the call is going on or up to five minutes after it ended, which covers a last save that arrives late. The quote is the patient''s saved line, so it cannot be invented. Raises Asha''s level and never lowers it, sets the main problem to the symptom that gave the worst level, and creates or raises the alert for yellow and red. An alert raised from yellow to red counts as not seen again. Returns true when the problems of that line are saved, also when the same line is sent again, which changes nothing. Returns false and changes nothing when the call is unknown, ended more than five minutes ago, or has been read. A line that is not saved yet raises nalama:line_not_saved, which can be tried again. A line Asha said raises nalama:not_patient_line, and an unknown level or an empty symptom raises nalama:bad_problems. Saves for one call wait for each other and for the save of the reading. Called by the agent only.';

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
begin
  if jsonb_typeof(p_result) is distinct from 'object' then
    raise exception 'nalama:bad_review' using errcode = 'P0001';
  end if;
  v_problems := case when jsonb_typeof(p_result -> 'problems') = 'array' then p_result -> 'problems' else '[]'::jsonb end;
  v_questions := case when jsonb_typeof(p_result -> 'patient_questions') = 'array' then p_result -> 'patient_questions' else '[]'::jsonb end;
  v_safety := case when jsonb_typeof(p_result -> 'safety') = 'array' then p_result -> 'safety' else '[]'::jsonb end;
  v_count := jsonb_array_length(v_problems);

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

  return true;
end
$$;

comment on function public.save_review(uuid, integer, jsonb) is 'Saves the result of reading a call, all or nothing: the level, the headline, the summary, the problems with the patient''s words, the patient''s questions and the four safety answers. Problems already saved for the call are Asha''s. When the reading''s level is as serious as Asha''s or more, they are replaced by the reading''s. When Asha''s level is more serious, her problems of that level are kept after the reading''s and numbered on from them, her main problem stays the headline, and each gets a next-call item. Creates or raises the alert for yellow and red, and an alert raised from yellow to red counts as not seen again. Adds one next-call item for each yellow or red problem. A line number that is not one of the patient''s lines is saved as words not found. An answer from an older try changes nothing and returns false. Called by the server only.';

revoke all on function public.agent_save_problems(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.agent_save_problems(uuid, integer, jsonb) to service_role;
