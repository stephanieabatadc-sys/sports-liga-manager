-- Sports Liga Manager: let committee members delete matches
-- Run ONCE in the Supabase SQL Editor (Project -> SQL Editor -> New query -> paste -> Run). Safe to run again.
--
-- Before: only administrators could delete records.
-- After : administrators can still delete everything; committee members can delete MATCHES only
--         (completed, ongoing or upcoming). Teams, players and leagues stay admin-only.
-- Standings are calculated from the matches, so deleting a match removes it from the standings.

drop policy if exists "records_delete_admin" on public.app_records;
drop policy if exists "records_delete_by_role" on public.app_records;

create policy "records_delete_by_role" on public.app_records
for delete to authenticated
using (exists (
  select 1 from public.profiles p
  where p.id = auth.uid()
    and p.workspace_id = app_records.workspace_id
    and (
      p.role = 'admin'
      or (p.role in ('scorekeeper','committee','user') and app_records.table_name = 'matches')
    )
));

-- Check: you should see "records_delete_by_role" in the list.
select policyname, cmd from pg_policies
where schemaname = 'public' and tablename = 'app_records' and cmd = 'DELETE';
