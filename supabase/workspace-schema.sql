-- REPLIXOR workspace expansion (run once in Supabase SQL Editor)
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 description text not null default '',
 target_type text not null default 'ELF binary',
 created_at timestamptz not null default now()
);
create table if not exists public.workspace_environments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 operating_system text not null default 'Linux',
 architecture text not null default 'x86_64',
 execution_mode text not null default 'Planned / not provisioned',
 runtime text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists public.agent_assignments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete cascade,
 agent_code text not null,
 task text not null default '',
 status text not null default 'queued',
 created_at timestamptz not null default now()
);
create table if not exists public.investigation_runs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete cascade,
 environment_id uuid references public.workspace_environments(id) on delete set null,
 run_name text not null,
 run_status text not null default 'planned',
 notes text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists public.investigation_claims (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete cascade,
 claim_text text not null,
 evidence_level text not null default 'E1',
 status text not null default 'INCONCLUSIVE',
 created_at timestamptz not null default now()
);
create table if not exists public.investigation_evidence (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete cascade,
 claim_id uuid references public.investigation_claims(id) on delete set null,
 evidence_type text not null default 'Observation',
 description text not null,
 source_ref text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists public.investigation_verdicts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid references public.projects(id) on delete cascade,
 claim_id uuid references public.investigation_claims(id) on delete cascade,
 verdict text not null check (verdict in ('VERIFIED','REFUTED','INCONCLUSIVE','NOT_TESTABLE')),
 rationale text not null default '',
 created_at timestamptz not null default now()
);
do $$
declare t text;
begin
 foreach t in array array['projects','workspace_environments','agent_assignments','investigation_runs','investigation_claims','investigation_evidence','investigation_verdicts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists "owner full access" on public.%I',t);
  execute format('create policy "owner full access" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',t);
  execute format('grant select, insert, update, delete on public.%I to authenticated',t);
 end loop;
end $$;
