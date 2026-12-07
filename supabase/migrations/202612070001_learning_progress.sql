-- Private learner data. Apply with the Supabase CLI or the project's SQL editor.
-- Educational content stays in Git; only user state is stored here.

-- Privileged implementations live outside Supabase Data API's exposed schemas.
-- Keep this schema out of the project's "Exposed schemas" setting.
create schema if not exists project_python_private;
revoke all on schema project_python_private from public, anon, authenticated;
grant usage on schema project_python_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_visited_concept_id text,
  last_visited_at timestamptz,
  constraint last_visited_concept_id_format check (
    last_visited_concept_id is null or
    (char_length(last_visited_concept_id) <= 128 and
      last_visited_concept_id ~ '^[a-z0-9][a-z0-9_-]*$')
  )
);

create table public.concept_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  concept_id text not null check (
    char_length(concept_id) <= 128 and concept_id ~ '^[a-z0-9][a-z0-9_-]*$'
  ),
  completed_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

create index concept_progress_completed_at_idx
  on public.concept_progress (completed_at desc);

create table public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  concept_id text not null check (
    char_length(concept_id) <= 128 and concept_id ~ '^[a-z0-9][a-z0-9_-]*$'
  ),
  created_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

-- One row per learner, concept and day. No IP, device ID, code or output.
-- A dashboard may count these rows; there is no public analytics endpoint.
create table public.learning_activity (
  user_id uuid not null references public.profiles (id) on delete cascade,
  concept_id text not null check (
    char_length(concept_id) <= 128 and concept_id ~ '^[a-z0-9][a-z0-9_-]*$'
  ),
  visited_on date not null default current_date,
  last_visited_at timestamptz not null default now(),
  primary key (user_id, concept_id, visited_on)
);

create index learning_activity_visited_on_idx
  on public.learning_activity (visited_on desc, concept_id);

create or replace function project_python_private.create_learner_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, created_at)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'Learner'), 80),
    new.created_at
  );
  return new;
end;
$$;

create trigger create_learner_profile_after_signup
after insert on auth.users
for each row execute function project_python_private.create_learner_profile();

-- Support projects that already have users when this migration is applied.
insert into public.profiles (id, display_name, created_at)
select
  id,
  left(coalesce(nullif(trim(raw_user_meta_data ->> 'name'), ''), 'Learner'), 80),
  created_at
from auth.users
on conflict (id) do nothing;

create or replace function public.touch_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger touch_profile_before_update
before update on public.profiles
for each row execute function public.touch_profile_updated_at();

alter table public.profiles enable row level security;
alter table public.concept_progress enable row level security;
alter table public.bookmarks enable row level security;
alter table public.learning_activity enable row level security;

create policy "Learners read their profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Learners edit their profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Learners read their completions"
on public.concept_progress for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners add their completions"
on public.concept_progress for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Learners remove their completions"
on public.concept_progress for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners read their bookmarks"
on public.bookmarks for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners add their bookmarks"
on public.bookmarks for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Learners remove their bookmarks"
on public.bookmarks for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "Learners read their activity"
on public.learning_activity for select to authenticated
using ((select auth.uid()) = user_id);

-- Restrict direct writes as well as reads. The visit RPC below owns activity writes.
revoke all on public.profiles, public.concept_progress, public.bookmarks,
  public.learning_activity from public, anon, authenticated;
grant select on public.profiles, public.concept_progress, public.bookmarks,
  public.learning_activity to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert, delete on public.concept_progress, public.bookmarks to authenticated;

create or replace function project_python_private.record_concept_visit(p_concept_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_concept_id is null or char_length(p_concept_id) > 128 or
      p_concept_id !~ '^[a-z0-9][a-z0-9_-]*$' then
    raise exception 'Invalid concept ID' using errcode = '22023';
  end if;

  insert into public.learning_activity (user_id, concept_id)
  values (v_user_id, p_concept_id)
  on conflict (user_id, concept_id, visited_on)
  do update set last_visited_at = now();

  update public.profiles
  set last_visited_concept_id = p_concept_id,
      last_visited_at = now()
  where id = v_user_id;
end;
$$;

revoke all on function project_python_private.record_concept_visit(text)
  from public, anon, authenticated;
grant execute on function project_python_private.record_concept_visit(text) to authenticated;

-- The exposed RPC is only an invoker wrapper; its privileged implementation
-- is private and always derives the user ID from the caller's verified JWT.
create or replace function public.record_concept_visit(p_concept_id text)
returns void
language sql
security invoker
set search_path = ''
as $$
  select project_python_private.record_concept_visit(p_concept_id);
$$;

revoke all on function public.record_concept_visit(text)
  from public, anon, authenticated;
grant execute on function public.record_concept_visit(text) to authenticated;

-- Deletes the caller's Auth identity. Cascades erase every project-owned row.
-- The UI requests confirmation before calling this function.
create or replace function project_python_private.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function project_python_private.delete_my_account()
  from public, anon, authenticated;
grant execute on function project_python_private.delete_my_account() to authenticated;

create or replace function public.delete_my_account()
returns void
language sql
security invoker
set search_path = ''
as $$
  select project_python_private.delete_my_account();
$$;

revoke all on function public.delete_my_account()
  from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

comment on table public.learning_activity is
  'Per-user concept visit days, retained for 90 days by the maintainer SQL task.';
