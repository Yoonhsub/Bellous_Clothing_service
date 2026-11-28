-- Bellous account data. Apply once as the database owner (Supabase SQL Editor
-- or migrations). Client requests always use the signed-in user's JWT and RLS.
begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (char_length(display_name) <= 50)
);

alter table public.profiles enable row level security;

-- Do not depend on the project's automatic grants setting. In particular,
-- users must not edit owner IDs or the server-maintained timestamps.
revoke all on table public.profiles from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_profile_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

-- This function is invoked only by the auth.users trigger. It intentionally
-- runs as the migration owner so signup does not need a client INSERT policy.
create function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    pg_catalog.left(pg_catalog.btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 50)
  );
  return new;
end;
$$;

revoke all on function public.handle_new_user_profile() from public, anon, authenticated;

create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

-- Accounts created before this migration also need a profile. No existing
-- profile is overwritten if signup inserts one concurrently.
insert into public.profiles (id, display_name)
select
  id,
  pg_catalog.left(pg_catalog.btrim(coalesce(raw_user_meta_data ->> 'display_name', '')), 50)
from auth.users
on conflict (id) do nothing;

commit;
