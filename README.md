# Sports Liga Manager: update 2.0

This update adds to the existing Sports Liga Manager PWA. It does not replace the Supabase backend, IndexedDB local-first storage, scoring logic, brackets, standings or any other working feature.

## What is new

| Area | What you get |
|---|---|
| Landing page | Split-screen page: light left side, curved navy right side with a scoreboard preview, Sign in button, features and how-it-works sections. Responsive. |
| Forgot password | Login page link, email screen, "check your email" screen, reset-password screen (opened from the Supabase email), "password updated" screen, handling of expired or invalid links. Uses Supabase password recovery. |
| Log out | Confirmation dialog ("Log out?", Cancel / Yes, Log Out) from the sidebar and the profile menu. Returns to the landing page. |
| Save password | A confirmation dialog before a new password is saved (Change Password and Reset Password). The login page also has "Remember my email" and correct autocomplete fields so the browser can offer to save the password. |
| Volleyball positions | "Player Position" dropdown (Outside Hitter, Opposite Hitter, Setter, Middle Blocker, Libero, Service Specialist). Optional, editable, volleyball only. Basketball keeps the free-text field. |
| Matches pages | Sports > Matches > All Matches, Upcoming, Ongoing, Completed, each with filters. Create, edit, reschedule, change status, open live scoring. |
| Downloads | Completed matches and scorecards download as PDF or Word. The old print buttons were removed. |
| Notification bell | Unread count, panel, Notifications page, mark as read / all as read, categories, preferences. |
| Profile | Avatar, name, email, role, workspace, edit name, change photo. |
| Settings | Account, Preferences (dark mode), App, About, and an administrator section. |
| Change password | Current / new / confirm password with show-hide and validation, through Supabase. |
| Dark mode | Light, dark or device theme. Saved on the device and applied before the page draws. |
| Help & Support | FAQs, system guide, contact, report a problem, system information, about. |

## Files

Put all files in the same folder as your existing project and replace the ones with the same name.

| File | Status |
|---|---|
| `index.html` | Replaced (landing page, auth screens, script order) |
| `enhance.css` | New |
| `matches.js` | New |
| `players.js` | New |
| `account.js` | New |
| `migration-profile-update.sql` | New (run once in Supabase) |
| `README.md` | New |

Unchanged and still required: `app.js`, `auth.js`, `db.js`, `extras.js`, `extras2.js`, `install.js`, `style.css`, `manifest.json`, `sw.js`, `icons/`.

Script order in `index.html` matters: `app.js`, `extras.js`, `extras2.js`, `install.js`, `matches.js`, `players.js`, `account.js`.

## Setup

1. Copy the files into your project folder.
2. Open the Supabase SQL Editor and run `migration-profile-update.sql`. This lets users edit their own name on the Profile page. It does not let them change their role or workspace. Everything else works without it.
3. In Supabase, open Authentication, URL Configuration. Set Site URL to your live address and add `https://YOUR-ADDRESS/index.html` under Redirect URLs. Password reset emails need this.
4. If your `sw.js` lists files to cache, add `enhance.css`, `matches.js`, `players.js` and `account.js` to the list.
5. Upload to GitHub (Add file, Upload files), wait for Pages to rebuild, then hard refresh (Ctrl + Shift + R). If an old screen appears, open DevTools, Application, Service Workers, Unregister, then reload.

## How the new parts work

**Position:** stored in the `pos` field of the existing player records, so it syncs like everything else.

**Matches pages:** they read the existing `matches` records and reuse the existing scoring, status and schedule functions. Nothing is duplicated.

**Notifications:** built from the existing activity log (the `audit` records, which sync across your workspace), plus reminders for matches starting in the next 24 hours. Read or unread state and preferences are saved per account on the device. They update when the app loads, saves or syncs. This is not a push or real-time service, and email notifications are not implemented.

**Downloads:** PDF files are made in the browser with jsPDF, loaded from a CDN the first time you download (an internet connection is needed for that first download). Word files are Word-compatible `.doc` files.

**Profile photo and theme:** stored on the device, not in the database.

## Known limits

- Notifications for activity done before this update are included, but older entries cannot open the exact record.
- Contact details in Help & Support are set by an administrator in Settings and stored on that device.
- Report a Problem opens your email app or copies the report. There is no ticket system.
- The PDF library needs internet the first time it is used.

## Update 2.1: sidebar, sport pages and dialogs

New files: `nav.js`, `nav.css`. Changed: `index.html`, `account.js`, `sw.js`.

- Sidebar rebuilt: Overview (League Dashboard, Leagues), League Operations (Sports, Matches, League Tools, Committee, Reports), Account (Settings), then Log out at the bottom. Search box, collapsible rail, dropdowns stay open while you navigate. On phones it is a slide-in menu (hamburger button).
- Log out and other confirmations: centered, main button on top, Cancel below.
- Login: "Remember my email" row fixed.
- Basketball and Volleyball workspaces: Quick actions, and a Delete button beside Open league.
- Teams, Schedule, Live scoring, Standings, Brackets, Awards, Committee and Reports show a Basketball label and a Volleyball label so the sports are not mixed.
- League Dashboard restyled (greeting, summary tiles, Needs your attention, Today).
- Script order: ... `account.js`, then `nav.js`. Hard refresh after uploading.
