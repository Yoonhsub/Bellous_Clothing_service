-- Run as postgres after 20261128000100_user_profiles.sql, in a development DB.
-- All fixture accounts and changes are rolled back; no email is sent.
-- Stop on the first error. If using psql, pass -v ON_ERROR_STOP=1.
begin;

-- Deliberately fail on fixture ID collisions instead of modifying real users.
insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
   'bellous-rls-a@example.invalid', '{"display_name":"RLS user A"}'::jsonb, now(), now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
   'bellous-rls-b@example.invalid', '{"display_name":"RLS user B"}'::jsonb, now(), now());

-- The signup trigger must create profiles for both accounts.
do $$
begin
  if (select count(*) from public.profiles
      where id in ('11111111-1111-4111-8111-111111111111',
                   '22222222-2222-4222-8222-222222222222')) <> 2 then
    raise exception 'FAIL: signup trigger did not create both profiles';
  end if;
  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'profiles' and c.relrowsecurity
  ) then
    raise exception 'FAIL: profiles RLS is disabled';
  end if;
  if has_function_privilege('authenticated', 'public.handle_new_user_profile()', 'execute')
      or has_function_privilege('anon', 'public.handle_new_user_profile()', 'execute') then
    raise exception 'FAIL: signup trigger function is executable by API roles';
  end if;
end;
$$;

-- Simulate the role and JWT context set by the Supabase Data API.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

do $$
declare
  affected integer;
begin
  if auth.uid() <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'FAIL: user A JWT context was not set';
  end if;

  if (select count(*) from public.profiles) <> 1 then
    raise exception 'FAIL: user A must see exactly their own profile';
  end if;
  if not exists (select 1 from public.profiles
                 where id = '11111111-1111-4111-8111-111111111111'
                   and display_name = 'RLS user A') then
    raise exception 'FAIL: user A cannot read their own profile';
  end if;
  if exists (select 1 from public.profiles
             where id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'FAIL: user A can read user B profile';
  end if;

  update public.profiles set display_name = 'Updated user A'
  where id = '11111111-1111-4111-8111-111111111111';
  get diagnostics affected = row_count;
  if affected <> 1 or not exists (
    select 1 from public.profiles
    where id = '11111111-1111-4111-8111-111111111111'
      and display_name = 'Updated user A'
  ) then
    raise exception 'FAIL: user A cannot update their own display name';
  end if;

  update public.profiles set display_name = 'Unauthorized modification'
  where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'FAIL: user A can update user B profile';
  end if;

  begin
    update public.profiles set id = '33333333-3333-4333-8333-333333333333'
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: authenticated user can change a profile owner ID';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.profiles set created_at = now()
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: authenticated user can change created_at';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.profiles set updated_at = now()
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: authenticated user can set updated_at directly';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.profiles (id, display_name)
    values ('33333333-3333-4333-8333-333333333333', 'Unauthorized insert');
    raise exception 'FAIL: authenticated user can insert profiles';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.profiles
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: authenticated user can delete profiles';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.profiles set display_name = repeat('x', 51)
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: display names longer than 50 characters are accepted';
  exception when check_violation then null;
  end;
end;
$$;

-- Reversing the users catches accidentally hard-coded owner policies.
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

do $$
declare
  affected integer;
begin
  if (select count(*) from public.profiles) <> 1
      or not exists (select 1 from public.profiles
                     where id = '22222222-2222-4222-8222-222222222222'
                       and display_name = 'RLS user B') then
    raise exception 'FAIL: user B must see only their unchanged profile';
  end if;
  update public.profiles set display_name = 'Updated user B'
  where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'FAIL: user B cannot update own profile'; end if;

  update public.profiles set display_name = 'Unauthorized modification'
  where id = '11111111-1111-4111-8111-111111111111';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'FAIL: user B can update user A profile'; end if;
end;
$$;

-- A role without a user claim must not see any user's rows.
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
do $$
begin
  if (select count(*) from public.profiles) <> 0 then
    raise exception 'FAIL: authenticated role without user ID can read profiles';
  end if;
end;
$$;

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

do $$
begin
  begin
    perform 1 from public.profiles;
    raise exception 'FAIL: anonymous role can select profiles';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.profiles set display_name = 'Anonymous update'
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: anonymous role can update profiles';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.profiles (id, display_name)
    values ('33333333-3333-4333-8333-333333333333', 'Anonymous insert');
    raise exception 'FAIL: anonymous role can insert profiles';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.profiles
    where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'FAIL: anonymous role can delete profiles';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;

-- Verify owner-only updates persisted as expected inside this transaction,
-- and deleting an Auth account cascades its profile without affecting others.
do $$
begin
  if not exists (select 1 from public.profiles
                 where id = '11111111-1111-4111-8111-111111111111'
                   and display_name = 'Updated user A')
      or not exists (select 1 from public.profiles
                     where id = '22222222-2222-4222-8222-222222222222'
                       and display_name = 'Updated user B') then
    raise exception 'FAIL: cross-user update changed profile data';
  end if;

  delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
  if exists (select 1 from public.profiles
             where id = '11111111-1111-4111-8111-111111111111') then
    raise exception 'FAIL: Auth account deletion did not cascade to the profile';
  end if;
  if not exists (select 1 from public.profiles
                 where id = '22222222-2222-4222-8222-222222222222') then
    raise exception 'FAIL: deleting A also removed B profile';
  end if;
end;
$$;

select 'PASS: profile signup, ownership policies, column grants, anonymous denial and deletion cascade' as result;
rollback;
