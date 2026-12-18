create table public.care_topics (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  kind text not null,
  name text not null,
  constraint care_topics_kind_check check (kind in ('surgery', 'condition', 'general')),
  constraint care_topics_id_hospital_unique unique (id, hospital_id),
  constraint care_topics_id_hospital_kind_unique unique (id, hospital_id, kind)
);

comment on table public.care_topics is 'The hospital''s list of surgeries and conditions, such as Knee replacement or Diabetes. A patient and a file that share a topic belong together.';

create unique index care_topics_kind_name_lower_unique on public.care_topics (hospital_id, kind, lower(name));
create index care_topics_hospital_idx on public.care_topics (hospital_id);

create table public.topic_aliases (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  topic_id uuid not null,
  kind text not null,
  alias text not null,
  constraint topic_aliases_kind_check check (kind in ('surgery', 'condition')),
  constraint topic_aliases_topic_same_hospital_fk foreign key (topic_id, hospital_id, kind) references public.care_topics (id, hospital_id, kind) on delete cascade
);

comment on table public.topic_aliases is 'Other names for the same surgery. Staff match TKR to Knee replacement once, and the next import remembers it.';
comment on column public.topic_aliases.kind is 'Whether the alias is for a surgery or a condition, so the same word can be matched to one of each.';

create unique index topic_aliases_kind_alias_lower_unique on public.topic_aliases (hospital_id, kind, lower(alias));
create index topic_aliases_topic_idx on public.topic_aliases (topic_id);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  full_name text not null,
  phone text not null,
  surgery_id uuid not null,
  discharge_date date not null,
  surgery_date date,
  language text,
  doctor_id uuid,
  nurse_id uuid,
  age int,
  gender text,
  medicines text,
  hospital_patient_no text,
  link_token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  surgery_kind text generated always as ('surgery'::text) stored,
  doctor_role text generated always as ('doctor'::text) stored,
  nurse_role text generated always as ('nurse'::text) stored,
  constraint patients_language_check check (language is null or language in ('ta', 'en')),
  constraint patients_age_check check (age is null or (age >= 0 and age <= 130)),
  constraint patients_link_token_unique unique (link_token),
  constraint patients_id_hospital_unique unique (id, hospital_id),
  constraint patients_surgery_same_hospital_fk foreign key (surgery_id, hospital_id, surgery_kind) references public.care_topics (id, hospital_id, kind),
  constraint patients_doctor_same_hospital_fk foreign key (doctor_id, hospital_id, doctor_role) references public.staff (id, hospital_id, role),
  constraint patients_nurse_same_hospital_fk foreign key (nurse_id, hospital_id, nurse_role) references public.staff (id, hospital_id, role)
);

comment on table public.patients is 'One row per patient. Imported from Excel or added by hand. Phone and name together are unique in a hospital.';
comment on column public.patients.updated_at is 'When the patient was last changed. An edit made from an older copy is refused, so nobody overwrites someone else''s change.';
comment on column public.patients.surgery_kind is 'Always surgery. It lets the link to care_topics insist on a surgery.';
comment on column public.patients.doctor_role is 'Always doctor. It lets the link to staff insist on a doctor.';
comment on column public.patients.nurse_role is 'Always nurse. It lets the link to staff insist on a nurse.';

create unique index patients_phone_name_unique on public.patients (hospital_id, phone, lower(full_name));
create index patients_hospital_idx on public.patients (hospital_id);
create index patients_surgery_idx on public.patients (surgery_id);
create index patients_doctor_idx on public.patients (doctor_id);
create index patients_nurse_idx on public.patients (nurse_id);

create function app.touch_patient()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;

comment on function app.touch_patient() is 'Stamps the time of every change to a patient.';

create trigger patients_touch
  before update on public.patients
  for each row execute function app.touch_patient();

create table public.patient_conditions (
  patient_id uuid not null,
  topic_id uuid not null,
  hospital_id uuid not null references public.hospitals (id),
  topic_kind text generated always as ('condition'::text) stored,
  constraint patient_conditions_pkey primary key (patient_id, topic_id),
  constraint patient_conditions_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade,
  constraint patient_conditions_topic_same_hospital_fk foreign key (topic_id, hospital_id, topic_kind) references public.care_topics (id, hospital_id, kind)
);

comment on table public.patient_conditions is 'Which conditions a patient has. A separate table because one patient can have many.';
comment on column public.patient_conditions.topic_kind is 'Always condition. It lets the link to care_topics insist on a condition.';

create index patient_conditions_hospital_idx on public.patient_conditions (hospital_id);
create index patient_conditions_topic_idx on public.patient_conditions (topic_id);

create table public.instructions (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  patient_id uuid not null,
  scope text not null,
  text text not null,
  written_by uuid not null,
  used_in_call_id uuid,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint instructions_scope_check check (scope in ('next_call', 'every_call')),
  constraint instructions_text_check check (length(btrim(text)) > 0),
  constraint instructions_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade,
  constraint instructions_written_by_same_hospital_fk foreign key (written_by, hospital_id) references public.staff (id, hospital_id)
);

comment on table public.instructions is 'The two boxes on the patient''s page: ask at the next call, and ask at every call. Notes from the Excel also land here.';

create index instructions_hospital_idx on public.instructions (hospital_id);
create index instructions_patient_idx on public.instructions (patient_id);
create index instructions_written_by_idx on public.instructions (written_by);
create index instructions_used_in_call_idx on public.instructions (used_in_call_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  topic_id uuid,
  patient_id uuid,
  file_name text not null,
  storage_path text not null,
  status text not null default 'processing',
  error text,
  uploaded_by uuid not null,
  created_at timestamptz not null default now(),
  constraint documents_status_check check (status in ('processing', 'ready', 'failed')),
  constraint documents_one_owner_check check ((topic_id is null) <> (patient_id is null)),
  constraint documents_storage_path_unique unique (storage_path),
  constraint documents_id_hospital_unique unique (id, hospital_id),
  constraint documents_topic_same_hospital_fk foreign key (topic_id, hospital_id) references public.care_topics (id, hospital_id),
  constraint documents_patient_same_hospital_fk foreign key (patient_id, hospital_id) references public.patients (id, hospital_id) on delete cascade,
  constraint documents_uploaded_by_same_hospital_fk foreign key (uploaded_by, hospital_id) references public.staff (id, hospital_id)
);

comment on table public.documents is 'Every uploaded file. It is either a hospital file (has topic_id) or one patient''s file (has patient_id), never both.';

create index documents_hospital_idx on public.documents (hospital_id);
create index documents_topic_idx on public.documents (topic_id);
create index documents_patient_idx on public.documents (patient_id);
create index documents_uploaded_by_idx on public.documents (uploaded_by);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  document_id uuid not null,
  page int,
  content text not null,
  embedding extensions.vector(384) not null,
  constraint document_chunks_document_same_hospital_fk foreign key (document_id, hospital_id) references public.documents (id, hospital_id) on delete cascade
);

comment on table public.document_chunks is 'Small pieces of each file, so Asha can search for the right paragraph. This is the vector part.';

create index document_chunks_hospital_idx on public.document_chunks (hospital_id);
create index document_chunks_document_idx on public.document_chunks (document_id);
