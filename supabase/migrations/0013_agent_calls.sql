alter table public.calls drop constraint calls_end_reason_check;
alter table public.calls add constraint calls_end_reason_check check (end_reason is null or end_reason in ('patient_hung_up', 'finished', 'opted_out', 'time_limit', 'dropped', 'silent', 'error'));

create function public.agent_load_call(p_call_id uuid)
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
  select * into v_call from public.calls where id = p_call_id and status = 'in_progress';
  if not found then
    return jsonb_build_object('found', false);
  end if;
  update public.calls set asha_joined_at = coalesce(asha_joined_at, now()) where id = p_call_id;
  select p.full_name, h.name into v_name, v_hospital
  from public.patients p join public.hospitals h on h.id = p.hospital_id
  where p.id = v_call.patient_id;
  return jsonb_build_object(
    'found', true,
    'patient_name', v_name,
    'hospital_name', v_hospital,
    'language', v_call.language,
    'lines', (select count(*) from public.transcript_turns t where t.call_id = p_call_id)
  );
end
$$;

comment on function public.agent_load_call(uuid) is 'Gives the agent what it needs to start a call that was answered: the patient''s name, the hospital''s name and the call language. Marks that Asha joined. Called by the agent only.';

create function public.agent_save_line(p_call_id uuid, p_position integer, p_speaker text, p_text text, p_said_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.transcript_turns (hospital_id, call_id, position, speaker, text, said_at)
  select c.hospital_id, c.id, p_position, p_speaker, p_text, coalesce(p_said_at, now())
  from public.calls c
  where c.id = p_call_id
  on conflict (call_id, position) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.transcript_turns where call_id = p_call_id and position = p_position;
  end if;
  return v_id;
end
$$;

comment on function public.agent_save_line(uuid, integer, text, text, timestamptz) is 'Saves one line of the transcript. Saving the same position again changes nothing, so a retry never duplicates a line. Called by the agent only.';

create function public.agent_save_timing(p_call_id uuid, p_position integer, p_end_of_speech_ms integer, p_stt_ms integer, p_llm_first_word_ms integer, p_tts_first_sound_ms integer, p_total_ms integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_turn public.transcript_turns;
begin
  select * into v_turn from public.transcript_turns where call_id = p_call_id and position = p_position;
  if not found then
    return false;
  end if;
  insert into public.reply_timings (hospital_id, call_id, turn_id, end_of_speech_ms, stt_ms, llm_first_word_ms, tts_first_sound_ms, total_ms)
  values (v_turn.hospital_id, p_call_id, v_turn.id, p_end_of_speech_ms, p_stt_ms, p_llm_first_word_ms, p_tts_first_sound_ms, p_total_ms)
  on conflict (turn_id) do nothing;
  return true;
end
$$;

comment on function public.agent_save_timing(uuid, integer, integer, integer, integer, integer, integer) is 'Saves how long one of Asha''s replies took, against the line it belongs to. The search step stays empty. Called by the agent only.';

create function public.agent_end_call(p_call_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_reason not in ('patient_hung_up', 'finished', 'time_limit', 'dropped', 'silent', 'error') then
    raise exception 'nalama:bad_end_reason' using errcode = 'P0001';
  end if;
  update public.calls
  set status = case when p_reason = 'error' then 'failed' else 'completed' end, end_reason = p_reason, ended_at = now()
  where id = p_call_id and status = 'in_progress'
  returning id into v_id;
  return v_id is not null;
end
$$;

comment on function public.agent_end_call(uuid, text) is 'Records how a call ended. Only a call that is still going on changes, so the first reason written, such as the patient pressing End call, stays. An error ending marks the call failed. Called by the agent only.';

revoke all on function public.agent_load_call(uuid) from public, anon, authenticated;
revoke all on function public.agent_save_line(uuid, integer, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.agent_save_timing(uuid, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.agent_end_call(uuid, text) from public, anon, authenticated;

grant execute on function public.agent_load_call(uuid) to service_role;
grant execute on function public.agent_save_line(uuid, integer, text, text, timestamptz) to service_role;
grant execute on function public.agent_save_timing(uuid, integer, integer, integer, integer, integer, integer) to service_role;
grant execute on function public.agent_end_call(uuid, text) to service_role;

create function public.rejoin_call(p_token text, p_call_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_call public.calls;
begin
  select c.* into v_call
  from public.calls c
  join public.patients p on p.id = c.patient_id
  where c.id = p_call_id and p.link_token = p_token and c.status = 'in_progress' and c.asha_joined_at is not null;
  if not found then
    return jsonb_build_object('rejoin', false);
  end if;
  return jsonb_build_object('rejoin', true, 'call_id', v_call.id);
end
$$;

comment on function public.rejoin_call(text, uuid) is 'Tells the server a patient may return to a call that is still going on after the connection dropped. Called by the server only, which then gives a new room pass.';

revoke all on function public.rejoin_call(text, uuid) from public, anon, authenticated;
grant execute on function public.rejoin_call(text, uuid) to service_role;

create function public.agent_call_state(p_call_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.calls where id = p_call_id and status = 'in_progress');
$$;

comment on function public.agent_call_state(uuid) is 'True while the call is still going on. The agent asks it when the patient leaves, to tell a patient who pressed End call from one who lost the connection. Called by the agent only.';

revoke all on function public.agent_call_state(uuid) from public, anon, authenticated;
grant execute on function public.agent_call_state(uuid) to service_role;
