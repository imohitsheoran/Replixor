-- REPLIXOR cloud account schema
-- Run once in Supabase Dashboard -> SQL Editor -> New query.
-- This script is safe to re-run.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  company text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.environment_manifests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  operating_system text not null default 'Not specified',
  technology_stack text not null default '',
  created_at timestamptz not null default now(),
  version integer not null default 1,
  status text not null default 'draft'
);

alter table public.profiles enable row level security;
alter table public.environment_manifests enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can read their own environment" on public.environment_manifests;
create policy "Users can read their own environment"
  on public.environment_manifests for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own environment" on public.environment_manifests;
create policy "Users can update their own environment"
  on public.environment_manifests for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_replixor_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, company)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'company', '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    company = excluded.company;

  insert into public.environment_manifests
    (user_id, operating_system, technology_stack)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'operating_system', 'Not specified'),
    coalesce(new.raw_user_meta_data ->> 'technology_stack', '')
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_replixor on auth.users;
create trigger on_auth_user_created_replixor
  after insert on auth.users
  for each row execute procedure public.handle_new_replixor_user();

grant select, update on public.profiles to authenticated;
grant select, update on public.environment_manifests to authenticated;
