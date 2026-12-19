create function app.check_patient_phone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'nalama:bad_phone' using errcode = 'P0001';
  end if;
  return new;
end
$$;

comment on function app.check_patient_phone() is 'Refuses a patient phone number that is not an Indian mobile: 10 digits starting with 6 to 9. Runs on a new patient and when the number changes, so a number saved earlier does not block other edits.';

create trigger patients_phone_check_insert
before insert on public.patients
for each row execute function app.check_patient_phone();

create trigger patients_phone_check_update
before update of phone on public.patients
for each row
when (new.phone is distinct from old.phone)
execute function app.check_patient_phone();

revoke all on function app.check_patient_phone() from public;
