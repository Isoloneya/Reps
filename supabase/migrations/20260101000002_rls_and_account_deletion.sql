alter table public.exercises enable row level security;
alter table public.templates enable row level security;
alter table public.template_exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.exercises to anon, authenticated;
grant insert, update, delete on public.exercises to authenticated;
grant select, insert, update, delete on public.templates to authenticated;
grant select, insert, update, delete on public.template_exercises to authenticated;
grant select, insert, update, delete on public.workouts to authenticated;
grant select, insert, update, delete on public.workout_sets to authenticated;
grant select on public.exercise_progress to authenticated;

create policy "exercises_select_catalog_or_own"
  on public.exercises
  for select
  to anon, authenticated
  using (is_custom = false or owner_id = (select auth.uid()));

create policy "exercises_insert_own_custom"
  on public.exercises
  for insert
  to authenticated
  with check (is_custom = true and owner_id = (select auth.uid()));

create policy "exercises_update_own_custom"
  on public.exercises
  for update
  to authenticated
  using (is_custom = true and owner_id = (select auth.uid()))
  with check (is_custom = true and owner_id = (select auth.uid()));

create policy "exercises_delete_own_custom"
  on public.exercises
  for delete
  to authenticated
  using (is_custom = true and owner_id = (select auth.uid()));

create policy "templates_select_own"
  on public.templates
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "templates_insert_own"
  on public.templates
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "templates_update_own"
  on public.templates
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "templates_delete_own"
  on public.templates
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy "template_exercises_all_own"
  on public.template_exercises
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.templates t
      where t.id = template_exercises.template_id
        and t.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.templates t
      where t.id = template_exercises.template_id
        and t.user_id = (select auth.uid())
    )
  );

create policy "workouts_select_own"
  on public.workouts
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "workouts_insert_own"
  on public.workouts
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "workouts_update_own"
  on public.workouts
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "workouts_delete_own"
  on public.workouts
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create policy "workout_sets_all_own"
  on public.workout_sets
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.workouts w
      where w.id = workout_sets.workout_id
        and w.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.workouts w
      where w.id = workout_sets.workout_id
        and w.user_id = (select auth.uid())
    )
  );

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Необхідна автентифікація';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
