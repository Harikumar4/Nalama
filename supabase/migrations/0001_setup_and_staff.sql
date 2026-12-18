create extension if not exists vector with schema extensions;

create schema if not exists app;

comment on schema app is 'Helper functions used by row level security policies. Not exposed through the API.';

grant usage on schema app to authenticated, service_role;

create table public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  phone text not null,
  emergency_phone text not null default '108',
  default_language text not null default 'ta',
  calling_start time not null default '09:00',
  calling_end time not null default '19:00',
  call_days int[] not null default '{2,7,14}',
  call_time time not null default '10:00',
  created_at timestamptz not null default now(),
  constraint hospitals_default_language_check check (default_language in ('ta', 'en')),
  constraint hospitals_calling_hours_check check (calling_start < calling_end),
  constraint hospitals_call_days_check check (cardinality(call_days) > 0)
);

comment on table public.hospitals is 'One row per hospital, filled from the sign-up form. Nearly every other table points here, which keeps hospitals apart.';

create table public.staff (
  id uuid primary key references auth.users (id) on delete cascade,
  hospital_id uuid not null references public.hospitals (id),
  role text not null,
  full_name text not null,
  username text not null,
  recovery_email text,
  is_active boolean not null default true,
  constraint staff_role_check check (role in ('admin', 'doctor', 'nurse')),
  constraint staff_id_hospital_unique unique (id, hospital_id),
  constraint staff_id_hospital_role_unique unique (id, hospital_id, role)
);

comment on table public.staff is 'Admins, doctors and nurses. The password itself is never here: Supabase keeps it.';

create unique index staff_username_lower_unique on public.staff (lower(username));
create unique index staff_one_admin_per_hospital on public.staff (hospital_id) where role = 'admin';
create index staff_hospital_idx on public.staff (hospital_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals (id),
  purpose text not null,
  role text not null,
  full_name text not null,
  staff_id uuid,
  token_hash text not null,
  created_by uuid not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint invites_purpose_check check (purpose in ('join', 'reset')),
  constraint invites_role_check check (role in ('doctor', 'nurse')),
  constraint invites_reset_has_staff_check check ((purpose = 'reset') = (staff_id is not null)),
  constraint invites_token_hash_unique unique (token_hash),
  constraint invites_staff_same_hospital_fk foreign key (staff_id, hospital_id) references public.staff (id, hospital_id),
  constraint invites_created_by_same_hospital_fk foreign key (created_by, hospital_id) references public.staff (id, hospital_id)
);

comment on table public.invites is 'One-time links for joining, and for resetting a password. Only the hash of the token is kept.';

create index invites_hospital_idx on public.invites (hospital_id);
create index invites_staff_idx on public.invites (staff_id);
create index invites_created_by_idx on public.invites (created_by);
