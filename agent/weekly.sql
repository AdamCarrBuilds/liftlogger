-- One query, one JSON document: everything the weekly review needs for one lifter.
-- Replace :email with the lifter's address. Weeks run Monday-Sunday in Asia/Makassar (WITA).
with me as (
  select user_id from public.profiles where email = :email
),
bounds as (
  select date_trunc('week', now() at time zone 'Asia/Makassar') - interval '1 week' as wk_start,
         date_trunc('week', now() at time zone 'Asia/Makassar') as wk_end
),
sets as (
  select s.*, (s.started_at at time zone 'Asia/Makassar') as local_start,
         case when s.weight is not null and s.reps > 0 then round(s.weight * (1 + s.reps / 30.0), 1) end as e1rm
  from public.set_log s join me using (user_id)
)
select json_build_object(
  'week', (select json_build_object('start', wk_start::date, 'end', (wk_end - interval '1 day')::date) from bounds),
  'last_week_sessions', (
    select coalesce(json_agg(x order by x.started), '[]') from (
      select w.name, (w.started_at at time zone 'Asia/Makassar') as started,
             round(extract(epoch from (w.ended_at - w.started_at)) / 60) as minutes, w.exercises
      from public.workouts w join me using (user_id), bounds
      where (w.started_at at time zone 'Asia/Makassar') >= wk_start and (w.started_at at time zone 'Asia/Makassar') < wk_end
    ) x),
  'sessions_per_week_12w', (
    select coalesce(json_agg(x order by x.week), '[]') from (
      select date_trunc('week', local_start)::date as week, count(distinct workout_id) as sessions,
             count(*) as sets, round(sum(coalesce(weight, 0) * coalesce(reps, 0))) as volume_kg
      from sets where local_start >= now() - interval '12 weeks' group by 1
    ) x),
  'exercise_trends_12w', (
    select coalesce(json_agg(x order by x.exercise, x.week), '[]') from (
      select lower(trim(exercise)) as exercise, date_trunc('week', local_start)::date as week,
             max(weight) as top_weight, max(e1rm) as best_e1rm, count(*) as sets, sum(reps) as reps
      from sets where local_start >= now() - interval '12 weeks' group by 1, 2
    ) x),
  'all_time_bests', (
    select coalesce(json_agg(x order by x.exercise), '[]') from (
      select lower(trim(exercise)) as exercise, max(e1rm) as best_e1rm, max(weight) as top_weight,
             max(local_start)::date as last_done
      from sets group by 1
    ) x),
  'templates', (
    select coalesce(json_agg(json_build_object('name', t.name, 'exercises', t.exercises) order by t.position), '[]')
    from public.templates t join me using (user_id)),
  'settings', (select data from public.settings join me using (user_id))
) as review;
