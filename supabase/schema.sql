-- LiftLogger schema. Every row belongs to a Supabase auth user; RLS limits access to the owner.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.templates (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  exercises jsonb not null default '[]',
  position int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.workouts (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null,
  template_id text,
  started_at timestamptz not null,
  ended_at timestamptz,
  exercises jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists workouts_user_started on public.workouts (user_id, started_at desc);

create table if not exists public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.templates enable row level security;
alter table public.workouts enable row level security;
alter table public.settings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['profiles','templates','workouts','settings'] loop
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Flattened view for analysis: one row per logged set (read by the weekly agent, not exposed to the API).
create or replace view public.set_log with (security_invoker = true) as
select w.user_id, p.email, w.id as workout_id, w.name as workout_name,
       w.started_at, w.ended_at, (ex.ord - 1) as exercise_index, ex.value->>'name' as exercise,
       (st.ord) as set_number,
       nullif(st.value->>'weight','')::numeric as weight,
       nullif(st.value->>'reps','')::int as reps
from public.workouts w
left join public.profiles p on p.user_id = w.user_id
cross join lateral jsonb_array_elements(w.exercises) with ordinality ex(value, ord)
cross join lateral jsonb_array_elements(ex.value->'sets') with ordinality st(value, ord);
revoke all on public.set_log from anon, authenticated;
