-- Sports Liga Manager update 2.0: profile migration
-- Run this ONCE in the Supabase SQL Editor (Project -> SQL Editor -> New query -> Run).
-- It is safe to run again.
--
-- What it does
--   Lets a signed-in user edit their own display name on the Profile page.
--   It does NOT let anyone change their own role or workspace.
--   Administrators can still change roles through the existing admin policies.
--
-- What it does not change
--   No tables or columns are added. Volleyball player positions, notifications
--   and match data are stored in the existing app_records table, protected by
--   the Row Level Security policies you already have.

-- 1) Helper functions (they read the signed-in user's own row without triggering RLS recursion).
create or replace function public.my_workspace_id()
returns uuid language sql stable security definer set search_path = public as $$
  select workspace_id from public.profiles where id = auth.uid()
$$;

create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

revoke execute on function public.my_workspace_id(), public.my_role() from public, anon;
grant execute on function public.my_workspace_id(), public.my_role() to authenticated;

-- 2) A user may update only their own profile row, and only with an unchanged role and workspace.
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (
  id = auth.uid()
  and role = public.my_role()
  and workspace_id is not distinct from public.my_workspace_id()
);

-- 3) Make sure signed-in users can update the table at all (already true if you followed the earlier setup).
grant update on public.profiles to authenticated;

-- 4) Check: you should see the policies below.
select policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'profiles'
order by policyname;
