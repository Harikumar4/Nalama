create index calls_patient_answered_idx on public.calls (patient_id, answered_at desc)
  where answered_at is not null and status in ('completed', 'failed');

comment on index public.calls_patient_answered_idx is 'Finds a patient''s latest answered, finished call quickly.';

create function public.patient_list(p_search text, p_page integer, p_size integer)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with term as (
    select coalesce(p_search, '') as words, regexp_replace(coalesce(p_search, ''), '[^0-9]', '', 'g') as digits
  ),
  pattern as (
    select
      t.words <> '' as searching,
      '%' || replace(replace(replace(replace(t.words, '\', '\\'), '%', '\%'), '_', '\_'), '*', '%') || '%' as words,
      case when length(t.digits) >= 3 then '%' || t.digits || '%' end as phone
    from term t
  ),
  matched as (
    select p.id, p.created_at
    from public.patients p cross join pattern k
    where not k.searching
      or p.full_name ilike k.words
      or p.hospital_patient_no ilike k.words
      or p.phone ilike k.phone
  ),
  latest as (
    select m.id, m.created_at, c.*
    from matched m
    left join lateral (
      select c.id as call_id, c.status, c.end_reason, c.answered_at, c.ended_at, c.level, c.staff_level, c.staff_level_by,
        c.asha_level, c.review_level, c.review_status, c.review_started_at, c.said_goodbye
      from public.calls c
      where c.patient_id = m.id
        and c.answered_at is not null
        and c.status in ('completed', 'failed')
      order by c.answered_at desc, c.id desc
      limit 1
    ) c on true
  ),
  facts as (
    select l.*,
      (select count(*) from public.plan_questions q where q.call_id = l.call_id and q.topic is not null and q.answered) as safety_answered,
      (select s.full_name from public.staff s where s.id = l.staff_level_by) as staff_name,
      exists (select 1 from public.alerts a where a.call_id = l.call_id and a.seen_at is null) as unseen
    from latest l
  ),
  ranked as (
    select f.*,
      case
        when f.call_id is null then 4
        when f.staff_level = 'red' then 0
        when f.staff_level = 'yellow' then 1
        when f.staff_level = 'green' then 3
        when f.review_status not in ('ready', 'skipped') then case f.level when 'red' then 0 when 'yellow' then 1 when 'green' then 3 else 4 end
        when f.level = 'red' then 0
        when f.level = 'yellow' then 1
        when f.review_status = 'skipped' then 2
        when f.safety_answered >= 4 and (coalesce(f.end_reason, '') in ('finished', 'time_limit') or f.said_goodbye is true) then case when f.level = 'green' then 3 else 4 end
        else 2
      end as rank
    from facts f
  ),
  ordered as (
    select r.*,
      row_number() over (
        order by
          r.rank,
          case when r.rank < 2 and r.unseen then 0 else 1 end,
          case when r.rank < 2 and r.unseen then coalesce(r.ended_at, r.answered_at) end asc nulls last,
          case when r.rank < 4 and not (r.rank < 2 and r.unseen) then coalesce(r.ended_at, r.answered_at) end desc nulls last,
          r.created_at desc,
          r.id
      ) as place
    from ranked r
  ),
  page as (
    select greatest(coalesce(p_page, 1), 1) as number, least(greatest(coalesce(p_size, 50), 1), 200) as size
  )
  select jsonb_build_object(
    'total', (select count(*) from matched),
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'patient_id', o.id,
          'rank', o.rank,
          'call', case when o.call_id is null then null else jsonb_build_object(
            'id', o.call_id,
            'status', o.status,
            'end_reason', o.end_reason,
            'answered_at', o.answered_at,
            'ended_at', o.ended_at,
            'level', o.level,
            'staff_level', o.staff_level,
            'staff_name', o.staff_name,
            'asha_level', o.asha_level,
            'review_level', o.review_level,
            'review_status', o.review_status,
            'review_started_at', o.review_started_at,
            'said_goodbye', o.said_goodbye,
            'safety_answered', o.safety_answered,
            'unseen', o.unseen
          ) end
        )
        order by o.place
      )
      from ordered o cross join page g
      where o.place > (g.number - 1) * g.size and o.place <= g.number * g.size
    ), '[]'::jsonb)
  )
$$;

comment on function public.patient_list(text, integer, integer) is 'One page of the patient list: the patients'' ids in order, the total, and the facts of each patient''s latest answered, finished call. Most serious first: red, yellow, not complete, green, then everyone else newest first. Inside red and yellow, results nobody has opened come first, oldest first. Runs with the caller''s own rights, so staff who do not care for a patient get no facts for that patient and see that patient in the plain order.';

revoke all on function public.patient_list(text, integer, integer) from public, anon;
grant execute on function public.patient_list(text, integer, integer) to authenticated;
