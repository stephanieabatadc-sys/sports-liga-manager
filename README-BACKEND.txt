
# Sports Liga Manager — repaired project + Supabase backend starter

## What was repaired / improved
- Renamed the page to `index.html` so the service worker and manifest can load it.
- Corrected icon paths (`icons/icon-192.png`, `icons/icon-512.png`).
- Updated the service worker cache version and asset list.
- Improved visual styling, responsive layout, form focus states, and dashboard cards.
- Changed login to email/password for real Supabase accounts.
- Added Supabase Auth integration and a cloud data adapter while retaining local IndexedDB storage.
- Added queued local changes when offline; the app attempts to sync when the connection returns.
- Kept demo mode available for testing. Demo accounts are NOT secure and data stays on that browser/device.

## Important limitation
This is a backend-ready starter, not a fully production-certified deployment. Configure Supabase, apply the SQL, test with separate accounts, and review the role permissions before using it for a real league. Back up data before importing or testing. The current app's scoring rules and screens were preserved; this pass does not redesign every individual screen or independently validate every sports scoring edge case.

## A. Create Supabase project
1. Go to https://supabase.com and create a project.
2. In Project Settings → API, copy the Project URL and the publishable/anon key.
3. Open `auth.js`.
4. Paste them into `supabaseUrl` and `supabaseKey`.
5. Do NOT paste a `service_role` or secret key into browser JavaScript.

Example:
```js
window.SLM_CONFIG = {
  supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
  supabaseKey: 'YOUR_PUBLISHABLE_OR_ANON_KEY'
};
```

## B. Create database tables and security
1. In Supabase, open SQL Editor → New query.
2. Open `supabase-schema.sql` from this folder.
3. Run the entire script.
4. The schema creates workspaces, profiles, app_records, and Row Level Security policies.

## C. Create the first Admin
1. In Supabase → Authentication → Users, invite the system administrator's email.
2. After the user appears in the Users list, copy that user's UUID (ID).
3. In SQL Editor, run the following, replacing the uppercase placeholders:

```sql
insert into public.workspaces (id, name)
values ('WORKSPACE_UUID', 'Barangay Sports Liga');

insert into public.profiles (id, email, display_name, role, workspace_id)
values (
  'ADMIN_AUTH_USER_UUID',
  'admin@example.com',
  'Liga Administrator',
  'admin',
  'WORKSPACE_UUID'
);
```

Use a real UUID copied from Supabase for `ADMIN_AUTH_USER_UUID`; create a valid UUID for `WORKSPACE_UUID` (or use `gen_random_uuid()` and copy the returned value).

## D. Add Committee / Scorekeeper members
Recommended: each committee member gets their OWN email login. Do not share one account.
1. Admin invites the committee member's email in Authentication → Users.
2. Copy the new user's Auth UUID.
3. Add their profile, using the SAME workspace UUID as the Admin:

```sql
insert into public.profiles (id, email, display_name, role, workspace_id)
values (
  'COMMITTEE_AUTH_USER_UUID',
  'committee@example.com',
  'Scorekeeper Name',
  'scorekeeper',
  'WORKSPACE_UUID'
);
```

The role `scorekeeper` is the Committee / Scorekeeper role in this version. They can read the workspace data and update match records and activity log entries. They can see all matches; an unassigned match can be scored by a committee account, while a match assigned to a specific scorekeeper email is restricted to that member. Admins manage the league setup and other records. Keep the SQL RLS policies enabled.

## E. Test
1. Serve the folder from a local web server (not by double-clicking `index.html`).
   - VS Code: install/use Live Server, then right-click `index.html` → Open with Live Server.
   - Or use a static hosting service with HTTPS.
2. Log in as Admin; create a league, teams, players, and a match.
3. Log out; log in as the Committee/Scorekeeper account.
4. Confirm the same league and match data appear.
5. Enter a score as Committee; log out and back in as Admin; confirm the result is still present.
6. Test offline only after a successful online login and initial data load. A previously authenticated session can reopen with its cached profile while offline. Reconnect and verify queued changes sync. Avoid having two people edit the same match while one device is offline: this starter uses last-write-wins synchronization and is not a conflict-resolution system.
7. Test a second browser/device to confirm records are truly cloud-backed.

## Moving existing browser-only data into Supabase
If you already created leagues/teams in the old local/demo version:
1. Before enabling Supabase, log in to the old version and use Backup & Restore → Export JSON.
2. Configure Supabase and create the Admin profile.
3. Log in as Admin in the new version.
4. Open Backup & Restore → Import JSON and select the exported file.
5. Confirm the import. The records will be written into that Admin's workspace.
Do not import the same backup more than once unless you intend to replace the current workspace data.

## How committee data is restored
It is not restored from the email itself. Email/password identifies the member. Supabase Auth verifies the account, then the member's `profiles` row connects that account to the same `workspace_id`. The app loads all records belonging to that workspace. That is why all committee members must be assigned the same workspace ID.

## Suggested committee roles for a real league
- Admin / League Director: creates leagues, edits teams, schedules, assigns committee, publishes results, manages backups.
- Scorekeeper: enters live scores and final results.
- Registration Committee: registers teams and players (would require a separate role and matching RLS/UI permissions before enabling).
- Scheduler / Court Manager: manages fixtures and court assignments (would require a separate role and matching RLS/UI permissions before enabling).
- Public Viewer: read-only published schedules, results, and standings (not yet provisioned as a separate Supabase role in this starter).

For a first version, keep it simple: one Admin account per organizer and one individual Scorekeeper account per person who enters scores. Add extra roles only when the workflow is clear.

## Backup recommendation
- Keep using Backup & Restore → Export JSON for a manual file backup.
- Cloud storage is the shared source of truth for accounts in the same workspace.
- Do not rely only on browser storage: clearing browser data or changing devices can remove local-only demo data.
- Schedule database backups from Supabase and periodically export a JSON copy.


UI ENHANCEMENTS (December 2026)
- New navy-blue responsive landing page.
- Forgot-password email flow and reset-password screen use Supabase Auth.
  Add the deployed website URL and local development URL to Supabase Auth
  > URL Configuration > Redirect URLs. The reset redirect uses index.html#reset-password.
- Profile, change-password, dark-mode and Help & Support screens.
- Notification center derives reminders/results/announcements from the existing
  workspace data. Read state and preferences are currently stored per user in
  this browser; this is not a server-pushed or cross-device notification service.
- All Matches, Upcoming, Ongoing and Completed match views use existing matches.
- Volleyball player positions are selected from a dropdown and saved in the
  existing players.pos field. No database migration is required for this field.
- Existing Supabase tables and app_records schema are retained. No SQL migration
  is included or required for these UI changes.

IMPORTANT: After updating files in your GitHub-connected project, test locally,
then commit/push and allow your hosting provider to deploy. Supabase password
recovery requires the correct redirect URL to be allow-listed in Supabase.
