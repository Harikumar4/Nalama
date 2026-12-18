create table public.calls (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  patient_id uuid not null,
  trigger text not null,
  started_by uuid,
  retry_of uuid references public.calls (id),
  scheduled_at timestamptz not null,
  status text not null default 'scheduled',
  end_reason text,
  language text,
  answered_at timestamptz,
  ended_at timestamptz,
  plan_status text not null default 'waiting',
  level text,
  level_reason text,
  summary text,
  created_by uuid,
  changed_by uuid,
  changed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint calls_trigger_check check (trigger in ('schedule', 'call_now', 'retry')),
  constraint calls_status_check check (status in ('scheduled', 'ringing', 'in_progress', 'completed', 'missed', 'declined', 'cancelled', 'failed')),
  constraint calls_end_reason_check check (end_reason is null or end_reason in ('patient_hung_up', 'finished', 'opted_out', 'time_limit')),
  constraint calls_language_check check (language is null or language in ('ta', 'en')),
  constraint calls_plan_status_check check (plan_status in ('waiting', 'ready', 'failed')),
  constraint calls_level_check check (level is null or level in ('green', 'yellow', 'red')),
  constraint calls_changed_pair_check check ((changed_by is null) = (changed_at is null)),
  constraint calls_id_hospital_unique unique (id, hospital_id),
  constraint calls_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade,
  constraint calls_started_by_same_hospital_fk foreign key (started_by, hospital_id) references public.staff (id, hospital_id),
  constraint calls_retry_of_same_hospital_fk foreign key (retry_of, hospital_id) references public.calls (id, hospital_id),
  constraint calls_created_by_same_hospital_fk foreign key (created_by, hospital_id) references public.staff (id, hospital_id),
  constraint calls_changed_by_same_hospital_fk foreign key (changed_by, hospital_id) references public.staff (id, hospital_id)
);

comment on table public.calls is 'Every call, from the moment it is scheduled to the moment it ends. The schedule, the history and the trail all come from this one table.';
comment on column public.calls.created_by is 'The staff member who scheduled this call by hand. Empty when Nalama made it.';
comment on column public.calls.changed_by is 'The staff member who last moved or cancelled this call. Empty when nobody has touched it.';
comment on column public.calls.changed_at is 'When that change was made.';

create index calls_hospital_idx on public.calls (hospital_id);
create index calls_patient_idx on public.calls (patient_id);
create index calls_started_by_idx on public.calls (started_by);
create index calls_retry_of_idx on public.calls (retry_of);
create index calls_created_by_idx on public.calls (created_by);
create index calls_changed_by_idx on public.calls (changed_by);
create index calls_scheduled_idx on public.calls (hospital_id, status, scheduled_at);

create function app.stamp_call_trail()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.created_by := (select auth.uid());
    else
      new.changed_by := (select auth.uid());
      new.changed_at := now();
    end if;
  end if;
  return new;
end
$$;

comment on function app.stamp_call_trail() is 'Records who scheduled, moved or cancelled a call when a signed-in person does it themselves. Work done by Nalama leaves the trail empty.';

create trigger calls_stamp_trail
  before insert or update on public.calls
  for each row execute function app.stamp_call_trail();

alter table public.instructions
  add constraint instructions_used_in_call_same_hospital_fk foreign key (used_in_call_id, hospital_id) references public.calls (id, hospital_id);

create table public.plan_questions (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  call_id uuid not null,
  position int not null,
  question text not null,
  source text not null,
  document_id uuid,
  page int,
  instruction_id uuid,
  is_required boolean not null default false,
  asked_at timestamptz,
  constraint plan_questions_source_check check (source in ('basic', 'document', 'instruction', 'staff')),
  constraint plan_questions_call_position_unique unique (call_id, position),
  constraint plan_questions_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade,
  constraint plan_questions_document_same_hospital_fk foreign key (document_id, hospital_id) references public.documents (id, hospital_id),
  constraint plan_questions_instruction_fk foreign key (instruction_id) references public.instructions (id)
);

comment on table public.plan_questions is 'The questions Asha will ask in one call, each with where it came from. Frozen when the call starts, so you can always see what she had planned.';

create index plan_questions_hospital_idx on public.plan_questions (hospital_id);
create index plan_questions_call_idx on public.plan_questions (call_id);
create index plan_questions_document_idx on public.plan_questions (document_id);
create index plan_questions_instruction_idx on public.plan_questions (instruction_id);

create table public.transcript_turns (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  call_id uuid not null,
  position int not null,
  speaker text not null,
  text text not null,
  said_at timestamptz not null default now(),
  constraint transcript_turns_speaker_check check (speaker in ('asha', 'patient')),
  constraint transcript_turns_call_position_unique unique (call_id, position),
  constraint transcript_turns_id_hospital_unique unique (id, hospital_id),
  constraint transcript_turns_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade
);

comment on table public.transcript_turns is 'The transcript: one row each time Asha or the patient speaks.';

create index transcript_turns_hospital_idx on public.transcript_turns (hospital_id);
create index transcript_turns_call_idx on public.transcript_turns (call_id);

create table public.reply_timings (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  call_id uuid not null,
  turn_id uuid not null,
  end_of_speech_ms int,
  stt_ms int,
  search_ms int,
  llm_first_word_ms int,
  tts_first_sound_ms int,
  total_ms int,
  constraint reply_timings_turn_unique unique (turn_id),
  constraint reply_timings_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade,
  constraint reply_timings_turn_same_hospital_fk foreign key (turn_id, hospital_id) references public.transcript_turns (id, hospital_id) on delete cascade
);

comment on table public.reply_timings is 'How long each step took for one of Asha''s replies. Kept apart from the transcript because only the admin may see it.';

create index reply_timings_hospital_idx on public.reply_timings (hospital_id);
create index reply_timings_call_idx on public.reply_timings (call_id);

create table public.call_symptoms (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  call_id uuid not null,
  turn_id uuid not null,
  symptom text not null,
  level text not null,
  reason text not null,
  document_id uuid,
  constraint call_symptoms_level_check check (level in ('green', 'yellow', 'red')),
  constraint call_symptoms_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade,
  constraint call_symptoms_turn_same_hospital_fk foreign key (turn_id, hospital_id) references public.transcript_turns (id, hospital_id) on delete cascade,
  constraint call_symptoms_document_same_hospital_fk foreign key (document_id, hospital_id) references public.documents (id, hospital_id)
);

comment on table public.call_symptoms is 'What the patient said was wrong, and the level the LLM gave it.';

create index call_symptoms_hospital_idx on public.call_symptoms (hospital_id);
create index call_symptoms_call_idx on public.call_symptoms (call_id);
create index call_symptoms_turn_idx on public.call_symptoms (turn_id);
create index call_symptoms_document_idx on public.call_symptoms (document_id);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  call_id uuid not null,
  level text not null,
  taken_by uuid,
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  constraint alerts_level_check check (level in ('red', 'yellow')),
  constraint alerts_call_unique unique (call_id),
  constraint alerts_taken_check check ((taken_by is null) = (taken_at is null)),
  constraint alerts_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id) on delete cascade,
  constraint alerts_taken_by_same_hospital_fk foreign key (taken_by, hospital_id) references public.staff (id, hospital_id)
);

comment on table public.alerts is 'One row per red or yellow call. Red pops up for the patient''s doctor and nurse, yellow only for the nurse.';

create index alerts_hospital_idx on public.alerts (hospital_id);
create index alerts_taken_by_idx on public.alerts (taken_by);

create table public.blocked_numbers (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  phone text not null,
  reason text not null,
  call_id uuid not null,
  created_at timestamptz not null default now(),
  constraint blocked_numbers_reason_check check (reason in ('wrong_number', 'do_not_call')),
  constraint blocked_numbers_phone_unique unique (hospital_id, phone),
  constraint blocked_numbers_call_same_hospital_fk foreign key (call_id, hospital_id) references public.calls (id, hospital_id)
);

comment on table public.blocked_numbers is 'Numbers that said wrong number or don''t call me. Checked before every call, for this hospital only.';

create index blocked_numbers_call_idx on public.blocked_numbers (call_id);
