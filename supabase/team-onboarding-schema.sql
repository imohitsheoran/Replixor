-- REPLIXOR human team membership and project-scoped roles
create table if not exists public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_id text not null unique default ('RX-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.team_memberships (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id),
  role text not null check (role in ('tester','debugger','reverse_engineer','project_lead')),
  status text not null default 'invited' check (status in ('invited','active','suspended','revoked')),
  created_at timestamptz not null default now(),
  unique(project_id, member_user_id)
);

create index if not exists team_memberships_member_idx on public.team_memberships(member_user_id);
create index if not exists team_memberships_project_idx on public.team_memberships(project_id);

create or replace function public.create_replixor_member_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.member_profiles(user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name',''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_member_profile on auth.users;
create trigger on_auth_user_created_member_profile
after insert on auth.users
for each row execute procedure public.create_replixor_member_profile();

alter table public.member_profiles enable row level security;
alter table public.team_memberships enable row level security;

drop policy if exists "member reads own profile" on public.member_profiles;
create policy "member reads own profile" on public.member_profiles
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "project lead reads assigned member profiles" on public.member_profiles;
create policy "project lead reads assigned member profiles" on public.member_profiles
for select to authenticated using (
  exists (
    select 1 from public.team_memberships tm
    join public.projects p on p.id = tm.project_id
    where tm.member_user_id = member_profiles.user_id
      and p.user_id = (select auth.uid())
  )
);

drop policy if exists "members read own assignments" on public.team_memberships;
create policy "members read own assignments" on public.team_memberships
for select to authenticated using (member_user_id = (select auth.uid()));

drop policy if exists "project owners read assignments" on public.team_memberships;
create policy "project owners read assignments" on public.team_memberships
for select to authenticated using (
  exists (select 1 from public.projects p where p.id = team_memberships.project_id and p.user_id = (select auth.uid()))
);

drop policy if exists "project owners create assignments" on public.team_memberships;
create policy "project owners create assignments" on public.team_memberships
for insert to authenticated with check (
  assigned_by = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = team_memberships.project_id and p.user_id = (select auth.uid()))
);

drop policy if exists "project owners update assignments" on public.team_memberships;
create policy "project owners update assignments" on public.team_memberships
for update to authenticated using (
  exists (select 1 from public.projects p where p.id = team_memberships.project_id and p.user_id = (select auth.uid()))
) with check (
  assigned_by = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = team_memberships.project_id and p.user_id = (select auth.uid()))
);

drop policy if exists "project owners revoke assignments" on public.team_memberships;
create policy "project owners revoke assignments" on public.team_memberships
for delete to authenticated using (
  exists (select 1 from public.projects p where p.id = team_memberships.project_id and p.user_id = (select auth.uid()))
);

grant select on public.member_profiles, public.team_memberships to authenticated;
grant insert, update, delete on public.team_memberships to authenticated;

-- Backfill profile IDs for users who already registered before this migration.
insert into public.member_profiles(user_id, display_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name','')
from auth.users u
on conflict (user_id) do nothing;

-- Mark pending project invitations active only after email confirmation.
create or replace function public.activate_replixor_memberships_after_confirmation()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    update public.team_memberships
       set status = 'active'
     where member_user_id = new.id and status = 'invited';
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_email_confirmed_activate_memberships on auth.users;
create trigger on_auth_email_confirmed_activate_memberships
after update of email_confirmed_at on auth.users
for each row execute procedure public.activate_replixor_memberships_after_confirmation();
