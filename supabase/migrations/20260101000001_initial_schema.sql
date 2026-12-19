-- ============================================================================
-- Migration 0001: Core Schema, Integrity Constraints, LWW Triggers & Views
-- Covers: AC-04, AC-05, AC-06, AC-11, AC-13
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Exercises catalog & custom user exercises
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  muscle_group text not null,
  weight_unit text not null default 'kg',
  is_custom boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint exercises_name_length_chk check (char_length(btrim(name)) between 2 and 60),
  constraint exercises_muscle_group_chk check (
    muscle_group in ('chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'full_body')
  ),
  constraint exercises_weight_unit_chk check (weight_unit in ('kg', 'lbs')),
  constraint exercises_ownership_chk check (
    (is_custom = false and owner_id is null) or
    (is_custom = true and owner_id is not null)
  )
);

create index exercises_owner_updated_idx on public.exercises (owner_id, updated_at);

-- 2. Workout templates
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint templates_name_length_chk check (char_length(btrim(name)) between 2 and 60)
);

create index templates_user_updated_idx on public.templates (user_id, updated_at);

-- 3. Template exercises (ordered list with target sets)
create table public.template_exercises (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position integer not null,
  target_sets integer not null default 3,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint template_exercises_position_chk check (position >= 1),
  constraint template_exercises_target_sets_chk check (target_sets between 1 and 20)
);

create unique index template_exercises_unique_pos_idx
  on public.template_exercises (template_id, position)
  where deleted_at is null;

-- 4. Workouts
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id uuid references public.templates(id) on delete set null,
  title text not null default 'Тренування',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint workouts_title_length_chk check (char_length(btrim(title)) between 1 and 80),
  constraint workouts_time_order_chk check (finished_at is null or finished_at >= started_at)
);

create index workouts_user_updated_idx on public.workouts (user_id, updated_at);
create index workouts_user_started_idx on public.workouts (user_id, started_at desc);

-- 5. Workout sets
create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position integer not null,
  weight numeric(6, 2) not null,
  reps integer not null,
  kind text not null default 'working',
  note text,
  is_completed boolean not null default true,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint workout_sets_position_chk check (position >= 1),
  constraint workout_sets_weight_range_chk check (
    weight >= 0 and weight <= 1000 and mod((weight * 100)::numeric, 25) = 0
  ),
  constraint workout_sets_reps_range_chk check (reps between 1 and 100),
  constraint workout_sets_kind_chk check (kind in ('working', 'warmup')),
  constraint workout_sets_note_len_chk check (note is null or char_length(note) <= 250)
);

-- AC-04: Unique set position per exercise within a workout (active rows)
create unique index workout_sets_unique_pos_idx
  on public.workout_sets (workout_id, exercise_id, position)
  where deleted_at is null;

create index workout_sets_workout_updated_idx on public.workout_sets (workout_id, updated_at);
create index workout_sets_exercise_idx on public.workout_sets (exercise_id);

-- 6. Last-Write-Wins (LWW) conflict protection trigger (AC-02 & AC-13)
-- Prevents an out-of-order delayed sync packet with an older updated_at from overwriting newer server state.
create or replace function public.enforce_last_write_wins()
returns trigger
language plpgsql
as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end;
$$;

create trigger trg_exercises_lww
  before update on public.exercises
  for each row execute function public.enforce_last_write_wins();

create trigger trg_templates_lww
  before update on public.templates
  for each row execute function public.enforce_last_write_wins();

create trigger trg_template_exercises_lww
  before update on public.template_exercises
  for each row execute function public.enforce_last_write_wins();

create trigger trg_workouts_lww
  before update on public.workouts
  for each row execute function public.enforce_last_write_wins();

create trigger trg_workout_sets_lww
  before update on public.workout_sets
  for each row execute function public.enforce_last_write_wins();

-- 7. SQL View: exercise_progress (AC-06)
-- Uses security_invoker = true so caller RLS policies apply automatically.
create or replace view public.exercise_progress
with (security_invoker = true)
as
select
  w.user_id,
  ws.exercise_id,
  e.name as exercise_name,
  e.muscle_group,
  w.id as workout_id,
  w.started_at,
  (w.started_at at time zone 'UTC')::date as workout_date,
  max(ws.weight)::numeric(6, 2) as max_weight,
  round(
    max(
      case
        when ws.reps = 1 then ws.weight
        else ws.weight * (1 + ws.reps::numeric / 30.0)
      end
    ),
    2
  )::numeric(7, 2) as estimated_1rm,
  round(sum(ws.weight * ws.reps), 2)::numeric(10, 2) as session_volume,
  count(ws.id)::integer as working_sets_count
from public.workout_sets ws
join public.workouts w on w.id = ws.workout_id
join public.exercises e on e.id = ws.exercise_id
where ws.deleted_at is null
  and w.deleted_at is null
  and w.finished_at is not null
  and ws.is_completed = true
  and ws.kind = 'working'
group by w.user_id, ws.exercise_id, e.name, e.muscle_group, w.id, w.started_at;
