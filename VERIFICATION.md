# Verification pass (Step 27)

The deep check of the whole app on real Android phones against the live site, before the pilot.
Results are written in this file; a short summary goes to `PROGRESS.md`.

## Rules

- Site: `https://hatchery-system.vercel.app/` (the installed PWA unless a test says "Chrome tab"). Note the deployed commit (`git rev-parse --short HEAD`) in the run log below before starting.
- Use a **separate test organization**, never the pilot one.
- Result column: `Pass`, `Fail` (add a bug id) or `Skip` (say why). Write what really happened when it differs from "Expected", even if the test passes.
- Do not fix anything during the run. A failure becomes a bug in the Bugs list. Anything about looks (spacing, colors, wording) goes to the UI notes list, not to Bugs.
- Run the tests in a group in order; later tests use the data of earlier ones. Group H: the five-day test is skipped (owner decision 2026-12-14, a phone cannot stay offline for days); H4 to H6 replace it.

## Run log

| Item | Value |
| --- | --- |
| Deployed commit | |
| Start date | |
| Phone A (main) | model, Android version, Chrome version |
| Phone B (second) | model, Android version, Chrome version |
| Phone C (five-day test) | model, Android version, Chrome version |
| PC | browser with Swagger and DevTools (`chrome://inspect` for the phones) |

## Setup (once)

1. Create the test organization and its admin with a temporary password (the super admin page `/m/super-admin` once Step 33 is built; before that an API client such as curl or Postman, because Swagger is not served in production).
2. Log in as the admin on Phone A and change the password.
3. As admin create tanks `Tank A`, `Tank B`, `Tank C`.
4. As admin create users `staff1` and `staff2` (a role that can create readings) and `manager` (a role with `reading:read-all`); write down their temporary passwords.
5. Keep a list of what the admin created (it is used in the tests below).

## A. Install and start

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| A1 | Open the site in Chrome on Phone A, install the PWA | Install offer appears; the app has its icon, name and theme color; it opens without the browser bar | | |
| A2 | Before the first login, switch on flight mode and open the app | The login page opens; logging in needs the internet and says so | | |
| A3 | Log in, then close the app, switch on flight mode, open the app | It opens at once; the reading form works offline | | |
| A4 | Change the language (bn / en), close and reopen | The language stays | | |
| A5 | Deploy a new version of the app, reopen the installed app | The update is offered or applied as designed (note what happens) | | |
| A6 | After 20+ minutes without use (server asleep) open the app, logged in | It opens at once; after about 4 seconds the "server is starting" banner shows and goes away when the server answers; tanks load; no "cannot reach server" message. Note the seconds until the banner goes | | |
| A7 | Log out, wait 20+ minutes, open the app, log in | The login page opens at once with the banner; the login succeeds without a network error. Note the seconds | | |
| A8 | With DevTools on the phone open the app, then switch to another app and back several times | One `/api/health` at app start only; none on coming back to the app | | |
| A9 | With the server awake use the app for a few minutes | The banner never shows; there is no periodic request when the app is idle | | |

## B. Login and session

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| B1 | Log in as `staff1` with the temporary password | The forced password screen opens; no other page can be opened (try the back button and the address) | | |
| B2 | On that screen try a password of 5 characters, one without a digit, one without a letter | Each is refused with a message in the current language | | |
| B3 | Set a good password | The reading form opens | | |
| B4 | Close the app completely and reopen (online) | Still logged in | | |
| B5 | Log in with a wrong password | A clear message, in the current language | | |
| B6 | Make 11 wrong logins within a minute | A "too many attempts" message; it works again after waiting | | |
| B7 | Online logout with no unsent readings | The login page opens; local data is cleared (DevTools → IndexedDB) | | |
| B8 | Record a reading in flight mode, try to log out | Logout is refused offline with a message | | |
| B9 | Record a reading in flight mode, go online, log out at once | Sync runs first; if it cannot finish, the warning shows the number of unsent readings; "stay" keeps everything | | |
| B10 | Log in as admin, deactivate `staff2` in Users, then use `staff2`'s phone | `staff2` is logged out at the next server call and sees the login page | | |

## C. Recording readings

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| C1 | Open the reading form as `staff1` | The tanks of the test organization show; Tank C can be set inactive by the admin: it then disappears for new readings and stays in the history | | |
| C2 | Save a first reading, then open the form again | The last values show as unconfirmed (muted); Save is blocked until every field is confirmed (stepper, typing or "same as last") | | |
| C3 | Enter values just outside the limits: pH 14.1 and −0.1, temperature 60.1, salinity 100.1, oxygen 30.1, a note of 201 characters | Each is refused with a message; the limits themselves are accepted | | |
| C4 | Set the time of a reading more than 5 minutes ahead; set it before 2020 | Both refused | | |
| C5 | Save online | The reading shows `pending`, then `synced`; it appears in Swagger `GET /readings` | | |
| C6 | Flight mode: record 5 readings for two tanks, then go online | All sync by themselves; each shows once in Swagger (no duplicates) | | |
| C7 | Record 3 readings offline, then switch the connection on and off quickly several times | No duplicates and none lost | | |
| C8 | Record 65 readings offline (chunks of 20; it stands in for a long offline stretch), go online | They sync in 4 chunks (20, 20, 20, 5; DevTools Network); all `synced`; no duplicates; the sync limit (30 per minute) is not hit | | |
| C9 | Offline: record a reading for Tank B; as admin set Tank B inactive; go online | Note what happens (synced, or failed with a reason). If it fails: a fixable reason opens the edit mode with the same id; a delete-only reason offers delete with a confirmation. The reading never disappears silently | | |
| C10 | Set the phone clock 10 minutes ahead, open the form | A clock warning shows in the form and does not block saving; set the clock back | | |
| C11 | Record readings around midnight (or edit the time to just before and just after midnight) | The history and the dashboards group by `recordedAt`, so each reading is on the right day | | |
| C12 | In the history of `staff1` open failed, pending and synced readings | Badges are right; only a pending reading that was never tried can be edited | | |

## D. Corrections (within 24 hours of the sync)

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| D1 | Edit a synced reading (each field once) | The value changes in the history and on the server; the buttons show only more than 1 minute before the end of the window | | |
| D2 | Delete a synced reading | A confirmation sheet; the reading is gone from the history and from Swagger | | |
| D3 | Open the edit form of one reading in the installed app and in a Chrome tab (same session). Save in one, then in the other | The second save gets the "changed meanwhile" answer; the typed values stay and the server values show | | |
| D4 | The next day, open readings synced more than 24 hours ago | No edit or delete buttons | | |
| D5 | Offline, open the history | No correction buttons (online only) | | |
| D6 | After a correction check the own dashboard and, as admin, the organization dashboard | Both show the corrected value (the organization one after Refresh) | | |

## E. Two phones and session end

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| E1 | `staff1` is logged in on Phone A with one unsent reading (offline). Log in as `staff1` on Phone B | Phone A: at its next server call it is logged out; **the unsent reading and all local data are cleared (by design)**; the login page opens | | |
| E2 | Admin resets the password of `staff1`; use `staff1`'s phone | Forced logout at the next server call; the temporary password leads to the forced change screen | | |
| E3 | Installed app and Chrome tab open together; log out in one | The other ends its session at its next server call | | |
| E4 | Reload the installed app and a Chrome tab at the same moment, several times | The session survives (the lock serializes the refresh); note any forced logout | | |
| E5 | With DevTools (`chrome://inspect`) block the request URL `/api/auth/refresh`, then reload the app | Two refresh requests go out one right after the other and both fail; the app stays open from the local session; after unblocking and reloading the session is restored | | |
| E6 | Switch on flight mode and reload the app | Only one refresh attempt (no retry while offline); the app opens from the local session | | |

## F. Management (admin)

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| F1 | Users: open the list, then open it again within 10 minutes | The list shows at once with "last updated"; the second open sends no request; Refresh sends only `sync/state` when nothing changed | | |
| F2 | Create a user | A temporary password is shown once and can be copied; after leaving the page it is gone; the user is in the list at once | | |
| F3 | Create a user with an existing username or email | The field errors show in the current language | | |
| F4 | Edit the role, name and active flag of a user; reset a password | The list changes at once; "must change password" shows after the reset; the admin's own account and the org admin have no edit or reset | | |
| F5 | Change a user with Swagger or another phone, then Refresh on Phone A | The change appears | | |
| F6 | Tanks: create, rename, deactivate | A staff phone sees the change at the next app start, `online` event, or form open after 10 minutes | | |
| F7 | Roles: remove `reading:create` from the staff role | The staff phone loses the entry buttons at its next check (app start, `online`, form open after 10 minutes); the server refuses a reading anyway | | |
| F8 | Roles: add it back; the admin role | The admin role cannot be edited | | |
| F9 | Log in as `manager` (read-all, no user permissions) | No Management cards for users, tanks or roles; the organization dashboard is available | | |
| F10 | Switch on flight mode, open Users, Roles and the organization dashboard | The saved copy shows with "Offline. Saved copy from …"; Refresh is disabled; saving anything says the internet is needed | | |
| F11 | Clear the cache (More sheet) while offline, then open Users | "Internet needed" and a retry button | | |
| F12 | Super admin (no organization), if available | An empty state "no organization"; no organization data is requested | | |

## G. Dashboards

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| G1 | Own dashboard (staff): tank and period 7 / 30 days | Charts from the local data; works in flight mode; updates after a new reading and a correction | | |
| G2 | Organization dashboard (admin or manager): tank, period, person filter, latest values | The data is right against Swagger; the person filter works on the copy | | |
| G3 | Open the same tank and period twice within 10 minutes | The second open sends no request; Refresh sends `/readings/organization` and `/latest` | | |
| G4 | After `staff1` syncs a new reading, press Refresh on the organization dashboard | The new reading shows | | |
| G5 | A user without `reading:read-all` | Only the own dashboard | | |

## H. Five days offline (start first)

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| H1 | Day 1: log in on Phone C (online), switch on flight mode, record readings | Works offline | Skip | Five-day test skipped (owner decision 2026-12-14) |
| H2 | Days 2 to 5: record readings every day, stay offline, open the app each day | It opens from the local session every time; readings stay `pending`; nothing is lost | Skip | Five-day test skipped (owner decision 2026-12-14) |
| H3 | Day 5: go online | The refresh succeeds (14-day sliding cookie); the queue syncs in chunks; all `synced`; no duplicates; the last 30 days of the history restore | Skip | Five-day test skipped (owner decision 2026-12-14) |
| H4 | Access token: stay offline for 20+ minutes, record, go online | A refresh happens first, then the sync | | |
| H5 | In the evening log in on Phone C online, switch on flight mode, record readings in the evening and the next morning, go online in the morning | The app opens from the local session; the readings stay `pending`; then one refresh, then they sync; all `synced`; no duplicates | | |
| H6 | With DevTools (`chrome://inspect`) run `navigator.storage.persisted()` in the console of the installed app | `true`; if `false` write it here, it means Android may remove the local data when storage is low | | |

## I. Checks of the app and its limits

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| I1 | `grep -rn "v-html" src` | No result | | |
| I2 | Clear the site data in Chrome while unsent readings exist | The unsent readings are gone (expected: the browser removed them); note it for the pilot instructions | | |
| I3 | Set the system text size to the largest, look at the form, history, management and dashboards | No overlap, nothing cut off | | |
| I4 | Look at the pages in Bangla: login, form, history, management, errors | No English text left, no broken script | | |
| I5 | Open the app on a slow connection (DevTools throttling "Slow 3G") | The app stays usable; no false "cannot reach server" for normal calls | | |
| I6 | Use TalkBack for the login and the reading form | Labels are read; errors are announced | | |

## J. Super admin pages (after Step 33)

| ID | What to do | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| J1 | Log in as the super admin and look through the whole app (More sheet, Management, headers) | No menu, button or link leads to the super admin pages | | |
| J2 | As the super admin type `/m/super-admin` | The list of organizations opens | | |
| J3 | As an organization admin and as staff type `/m/super-admin` | Sent to the water page; nothing says such a page exists | | |
| J4 | Logged out, type `/m/super-admin`, then log in as an organization admin | The login page first, then the water page | | |
| J5 | Open the list | Every organization shows with its name; the next page loads when there is more than one | | |
| J6 | Create an organization with valid data | It is created; the temporary password shows once and can be copied; after leaving the page it is gone; the organization is in the list | | |
| J7 | Create one with an existing username, then with an existing email, then with an existing organization name | The username and the email errors show next to their own fields in the current language; the same organization name is accepted (names are not unique) | | |
| J8 | Open the pages offline | "Internet needed"; nothing is cached | | |
| J9 | Log in on a phone as the new admin with the temporary password | The forced password change, then the app works with no tanks and no users | | |
| J10 | With an API client and the token of an organization admin call `POST /organizations` | The backend answers 403 | | |
| J11 | As the super admin open the role templates from the button on `/m/super-admin` | The list shows every template with its permission count; the `admin` template has no edit button | | |
| J12 | Open the templates, then create one with a new name (for example `field-lead`, only `reading:create`) and try the name `staff` again | `admin`, `manager` and `staff` are already there (seeded); the new one is created and listed; `staff` again and a name shorter than 2 characters show a message next to the name | | |
| J13 | Create an organization after the templates; as its admin open the Roles page and the new user form | Every template, including `field-lead`, is in the organization (copy-on-create); the user form offers them | | |
| J14 | Change the permissions of `field-lead`, then look at an organization created before | That organization's role is unchanged | | |
| J15 | Create a template after an organization exists; look at that organization's Roles page | The new template does not show there | | |
| J16 | `grep -rn "super-admin" src` | Only `routes.ts` and the `SuperAdmin*View.vue` files | | |

## Bugs

| ID | Test | What happened | Expected | Status |
| --- | --- | --- | --- | --- |

## UI notes (not bugs; for the UI work after the pilot logic)

- 

## Summary

| Group | Pass | Fail | Skip |
| --- | --- | --- | --- |
| A | | | |
| B | | | |
| C | | | |
| D | | | |
| E | | | |
| F | | | |
| G | | | |
| H | | | |
| I | | | |
| J | | | |

Pilot ready: yes / no (all `Fail` closed or accepted, with the owner's decision written here).

## Changes from use

| 2026-12-14 | Login page held until the sleeping server answers | bug (blocker) | fixed in Step 37 |
| 2026-12-14 | Dashboard charts look too plain and have no animation | UI request | being designed (Step 38) |