create or replace function app.touch_patient()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_skip text[] := array['link_token', 'updated_at', 'surgery_kind', 'doctor_role', 'nurse_role'];
begin
  if (to_jsonb(new) - v_skip) is distinct from (to_jsonb(old) - v_skip) then
    new.updated_at := clock_timestamp();
  end if;
  return new;
end
$$;

comment on function app.touch_patient() is 'Stamps the time of every change to a patient, except a new private link, which changes nothing a person could be editing. The computed columns are left out because they are still empty when this runs.';
