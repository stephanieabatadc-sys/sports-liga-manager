
-- Sports Liga Manager: Supabase schema
-- Run this in Supabase SQL Editor AFTER creating your Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null check (role in ('admin','scorekeeper')),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.app_records (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  table_name text not null check (table_name in ('leagues','teams','players','matches','announcements','audit','awards')),
  record_id text not null,
  data jsonb not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, table_name, record_id)
);

create index if not exists app_records_workspace_table_idx
  on public.app_records(workspace_id, table_name);

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.app_records enable row level security;

-- A signed-in user can read only their own profile.
drop policy if exists "profile_select_self" on public.profiles;
create policy "profile_select_self" on public.profiles
for select to authenticated using (id = auth.uid());

-- Workspace rows are not read directly by the browser.
-- App data can only be read by users who have a profile in that workspace.
drop policy if exists "records_read_workspace" on public.app_records;
create policy "records_read_workspace" on public.app_records
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid() and p.workspace_id = app_records.workspace_id
));

-- Admins can create/update all records. Scorekeepers (committee members)
-- can create/update match scores and audit entries only.
drop policy if exists "records_insert_by_role" on public.app_records;
create policy "records_insert_by_role" on public.app_records
for insert to authenticated
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and p.workspace_id = app_records.workspace_id
    and (p.role = 'admin' or (p.role = 'scorekeeper' and app_records.table_name in ('matches','audit')))
));

drop policy if exists "records_update_by_role" on public.app_records;
create policy "records_update_by_role" on public.app_records
for update to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and p.workspace_id = app_records.workspace_id
    and (p.role = 'admin' or (p.role = 'scorekeeper' and app_records.table_name in ('matches','audit')))
))
with check (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and p.workspace_id = app_records.workspace_id
    and (p.role = 'admin' or (p.role = 'scorekeeper' and app_records.table_name in ('matches','audit')))
));

drop policy if exists "records_delete_admin" on public.app_records;
create policy "records_delete_admin" on public.app_records
for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and p.workspace_id = app_records.workspace_id
    and p.role = 'admin'
));

-- IMPORTANT: create your first workspace and profile after inviting the admin
-- through Authentication > Users. Replace the placeholders in the README.
