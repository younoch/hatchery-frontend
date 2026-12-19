# Progress

## Status

All pilot logic is built (code through Step 35). **Now: Step 27, the deep verification run** on real Android phones against the live site; the checklist and the results are in `VERIFICATION.md`. After it: the pilot; then the UI look work.

## Done

| Group | Steps |
|---|---|
| Foundation, components, shells, PWA, Vercel | 0 to 14c (11c notifications sheet, 12 desktop shell and 13 swipe navigation are deferred) |
| Water entry, storage, history, errors | 15 to 19 |
| Auth, backend contract v2, limits, tanks, sync engine, restore | 20 to 21f |
| Dashboards, management screens, corrections | 23, 26, 28 |
| Local copies, cold start | 29 (tanks, roles, users, dashboard), 30 (Render) |
| Hidden super admin pages, role templates | 33, 34 |
| Password eye button | 35 |
| Refresh retry after a lost answer | 36 |

## Open

| Step | What | Status |
|---|---|---|
| 27 | Verification pass (`VERIFICATION.md`, groups A to J; the five-day offline test is skipped and replaced by an overnight test, H5, and a storage check, H6) | in progress |
| 38 | Water History: permission-gated organization readings, author filter and initials badge | in review |
| 39 | Own profile editing through `PATCH /users/me` | in review |

## After the pilot

- 22 notifications (which events notify is undecided: ask first), 24 desktop views, 25 batch screen (needs the real field list), deferred 11c, 12, 13.
- Offline correction queue (only after the pilot results); API type generation from `/api-json` (declined once, undecided).
- UI look work (after the pilot logic is complete).
- Super admin extras kept in an API client for now: transfer-admin, deleting users, resetting an organization admin's password.
- Owner idea for later: free users' data kept 6 months, a warning a week before deletion asking them to download, basic free and premium later.

## Standing decisions

**Product and scope**
- One user belongs to one organization. No signup: the super admin creates the organization and its single admin; the admin adds users. Login by lowercase username. Super admin has `organizationId` null: an empty "no organization" state, no tank or sync calls.
- Water reading: `ph`, `temperatureC`, `salinityPpt`, `oxygenMgL`, optional `note` (max 200 characters), `tankId` (UUID), `recordedAt`. One fixed unit each, no conversion.
- Validation refuses only impossible values: pH 0 to 14, temperature 0 to 60, salinity 0 to 100, oxygen 0 to 30. `recordedAt` more than 5 minutes ahead or before 2020-01-01 is refused. If the phone and server clocks differ by more than 5 minutes the form warns (never blocks).
- The last value has no age limit: the user's own newest reading of the tank pre-fills the fields, unconfirmed, and every save replaces it.
- Users can edit their own name, phone and address from Profile through `PATCH /users/me`; username and email are read-only. Empty values clear nullable fields. Saving requires an online request; no offline edit queue.
- Permission keys: `user:read user:create user:write user:reset-password organization-role:write tank:create tank:write reading:create reading:read-all`. Password rules (6 to 72 characters, letter and digit) belong to the backend.

**Auth and session**
- Access token in memory only (15 minutes). Refresh cookie: httpOnly, path `/auth/refresh`, 14 days, sliding. One refresh at a time (single in-flight promise plus a Web Lock across tabs). A 401 on login is `invalid_credentials`; on refresh `session_ended`; on another call `unauthorized` (one refresh, one retry). A network error during a refresh keeps the token. The backend accepts the previous refresh token once for 30 seconds after a rotation; a second use, or any use after the window, answers 401 `session_revoked` and ends the session, so after an online refresh whose answer may have been lost (network error or 5xx) the client retries once at once and never waits. When a refresh ends the session, the login page shows its reason code and time; this non-secret hint is kept in localStorage and removed after the next successful login.
- The app opens at once from the local session (as it does offline); the refresh and `/users/me` run in the background. Without a local session the login page opens at once.
- A forced logout (refresh fails, `user_inactive`, login elsewhere, password reset elsewhere) clears all local data including unsent readings. Accepted for the pilot.
- Logout is online only; it runs a sync first and warns "N unsent readings will be deleted" (pending plus failed). The clear-cache button (More sheet) keeps the session and carries the same warning.
- Forced password change: a full screen where only logout is reachable, online only, the new token from the answer is kept, no local session is saved while `mustChangePassword` is true.

**Readings and sync**
- Chunks of 20 sent one after another (the server allows 100); results matched by `index`: `created` and `duplicate` become `synced`, `rejected` becomes `failed` with its code. A whole-request 400 means a frontend bug: the chunk stays pending and goes to `errorStore`.
- Per chunk 3 attempts, 2 s doubling, cap 60 s; 413 halves the chunk; 429 waits for `Retry-After` (else backoff) and never becomes `failed`; 401 goes through a refresh, then a forced logout.
- Triggers: login or app start, `online`, back to the app, after a save, before logout. No timer. One run at a time (Web Lock). Nothing is sent when no reading is waiting.
- A reading is editable or deletable only while `pending` with `attempts` 0. Failed readings: fixable codes (`out_of_range`, `recorded_at_in_future`, `tank_not_found`, `invalid_datetime`, `invalid_format`, `invalid_type`, `required`, `too_long`, `not_allowed`) open the form in edit mode with the same id; delete-only codes (`id_conflict`, `payload_too_large`, `invalid_uuid`, unknown) offer a delete with a confirmation.
- Rate limits: default 120 per minute, sync 30, login 10, reading PATCH 30.

**Corrections (online only)**
- The server sets `editableUntil` (sync time plus 24 hours); the client never computes it. Edit and delete buttons show only on a synced reading whose `editableUntil` is more than 1 minute away by the estimated server time (`Date.now()` minus the clock skew).
- `PATCH` needs `expectedUpdatedAt`. A 409 `stale_reading` keeps the typed values and shows the server's values. `edit_window_closed` marks the local window as past.
- When the `readings` marker moves (corrections and deletes only, not new readings): fetch the last 30 days, apply `updatedAt` changes, remove local `synced` rows that are absent only after all pages arrived; never touch `pending`, `syncing` or `failed`.
- Water History: users with `reading:read-all` see the organization's readings from the last 30 days online, with a server-side `userId` filter; own unsynced readings are included. The filter sits above the list. The author's badge uses the first initials of the first two name words; a one-word or missing name uses its first two characters (the username when the name is missing). Offline, show only the user's local readings and disable the organization filter; do not cache organization history.

**Local copies of server data (free-plan server: ask as little as possible)**
- Tanks, the organization's roles, the users and the organization dashboard are kept on the phone and shown at once. Online, when the last check is older than 10 minutes (a refresh button forces it), `GET /sync/state` is read and the list is fetched only when its marker differs (`tanks`, `organizationRoles`, `users`). The marker read before the fetch is stored with the list; a list is replaced only after every page arrived.
- The roles and users lists keep their own stored marker (`rolesListMarker`, `usersListMarker`), separate from `marker:organizationRoles`, which means "my own permissions are current" (a moved roles marker calls `auth.reloadUser()`).
- Forced refreshes (not limited): login, app start, `online`, the retry button. Own changes (create, edit, reset, permissions) update the copy at once. Copies can be viewed offline; every change needs the internet.
- Inactive tanks are hidden for new readings and kept in the history.
- Users: at most about 20 staff (maybe 50): one page of 100, more pages only if `hasNextPage`.
- Dashboard: a user without `reading:read-all` sees his own readings from the local data; with it the organization's data from the server, one copy per tank and period (`org:<tankId>:<days>`: all people's readings plus `/readings/organization/latest`), fetched again when there is none, when it is older than 10 minutes, or on refresh. D3 only computes (`d3-scale`, `d3-shape`, `d3-array`), Vue draws the SVG; no threshold zones.
- All copies are cleared with the rest of the local data.

**Management and super admin**
- Organization admin screens (mobile, writes online only) under the More sheet "Management": users, tanks, roles. Cards need the permission and `auth.canUseOrganization`. Edit and reset are hidden for the `admin` role and for the own account. A temporary password is generated by the app, shown once with a copy button and never stored.
- Super admin pages are hidden (typing the URL, buttons only inside that area, route meta `superAdminOnly`, lazy chunks); the backend's 403 is the real protection. They list and create organizations (with the admin) and manage the global role templates (the `admin` template is read only, there is no delete). Templates are copied into an organization only when it is created: changing a template never changes an existing organization's roles, and a template created later does not appear in existing organizations (backend answer 2026-12-13; J13 to J15 confirm it). A fresh database is seeded with `admin` (all nine keys), `manager` and `staff`; the seed rewrites their permissions on every backend deploy, so edits to them do not last, and the `admin` template must not be renamed (it breaks organization creation).
- A password eye button (`PasswordInput`) on the login and change-password pages; generated temporary passwords stay visible.

**Batch module (the backend delivered all three slices, backend `progress.md` T30 to T38)**
- A batch is one larval-rearing cycle: code, source, start (a datetime), initial count and stage, status `active`, `completed` or `discarded`, tank assignments over time (intervals `[start, end)`, they never overlap on a tank, touching is allowed), and a timeline of events. Water readings stay per tank and never get a `batchId`; the readings of a batch are those of its tanks during its assignments (`GET /batches/{id}/readings`, batch:read is enough, always fetched online).
- Permissions: `batch:read` (list, detail, events, the batch's readings), `batch:write` (create, edit, close, reopen, assignments, transfer, deleting any event), `batch-event:create` (note, stage change, count update), `batch:sale` (sale). Staff by default: `batch:read` and `batch-event:create`.
- Buttons: edit an event only when its `editableUntil` is not null; delete when the batch status allows the event type and (`editableUntil` is not null or the user has `batch:write`). Event types by status: `active` all, `completed` note and sale, `discarded` note; otherwise 409 `batch_closed`.
- Event payloads: `note` {text, 1 to 500}; `stage_change` {stage: nauplius, zoea, mysis, pl, other}; `count_update` {count >= 0, method: sample, estimate or harvest, required}; `sale` {count >= 1, buyer optional, up to 100}. Field errors come as `payload.text`, `payload.stage`, `payload.count`, `payload.method`. `occurredAt` is not before 2020-01-01, not before the batch start, not more than 10 minutes ahead. The event POST answers `created` or `duplicate` (first write wins) and the event id is a client UUID.
- Numbers: the day number is computed by the client from `startedAt` in Asia/Dhaka, the stocking day is day 1. `currentCount`, `soldCount`, `survivalPercent` (one decimal, may exceed 100) and `currentStage` come from the server; the client only shows them. A sale larger than `currentCount` is accepted by the server: the form warns, it does not block.
- Batch rules: edit (`PATCH`, `expectedUpdatedAt`) only on an `active` batch; `startedAt` may not move after any assignment start or event time; `close` ends all open assignments at `closedAt`; `reopen` clears `closedAt` and `closeNote` and restores no assignment; the code is generated as B-001, B-002 when absent and is unique per organization ignoring case. An inactive tank cannot be assigned (the pickers do not offer it). A transfer needs `at` strictly after the start of the assignment it ends.
- When a tank is taken (409 `tank_occupied`, `params.tankIds` only) the screen names the batch that holds it from the local list copy (`openTankIds`), not from another request.
- Screens: its own bottom-nav tab for users with `batch:read`; list, detail, new batch, close. Creating, closing, tank changes and events are online only in version 1 (event ids are client UUIDs so they can be queued offline later). The list has a local copy driven by the `batches` marker (the same 10-minute rule as the other copies); the detail, the events and the batch readings are fetched online.
- The database is reset once, on the date the owner sets; the restore drill passed on 2026-12-19. After the reset every deployment preserves data. Real data starts after that reset; after it the set-up is done again from the super admin pages.

**Hosting and cold start**
- Vercel (frontend) + Render (backend `https://app-hatchery.onrender.com`, sleeps when idle) + Neon (Postgres), all free plans. `vercel.json` rewrites `/api/*` to Render and everything else to `index.html`; `VITE_API_URL` is `https://hatchery-system.vercel.app/api` (one origin, first-party cookie).
- Timeouts: 10 seconds (sync 20). When the last successful answer is more than 12 minutes old (or there was none since the app started) a request waits up to 90 seconds and, after 4 seconds, a "server is starting" banner shows. On online startup, `index.html` sends `GET /live` (it wakes Render only; the database wakes with the first real call, `/health` is not used for waking) before app boot; keep the splash until the router is ready and the answer is ok, capped at 4 seconds from the request start. Then open the app even if Render is still waking. Offline startup does not wait. The splash progress represents this bounded splash interval, not backend readiness. `GET /live` runs once at app start; no periodic ping, no call on coming back to the app.

**Tooling**
- Native `fetch`; `env.ts` (`src/shared/utils`) stops the app if `VITE_API_URL` is invalid. Lazy route imports. PWA: the precached shell is the offline fallback; only woff2 fonts are precached; the dev styleguide never ships. Server-state errors go through `errorStore`.

## Parking lot

- `scripts/check-i18n-keys.ts` should also fail on a duplicate key inside one JSON object.
- Move the offline banner in `MobileShell` to `NoticeBanner`.
- `SummaryCard` is promised in `COMPONENTS.md` rules but may not exist: check.
- `routes.ts` has a dead duplicate placeholder route `manage/tanks/new` at the end; remove it.
- If the first refresh and its immediate retry both lose the answer, the next try is a second use of the old token and ends the session (rare; the backend grace window allows one reuse).
- An organization admin cannot add a role to an existing organization (templates are copied only when the organization is created). Decide before the pilot whether `admin`, `manager` and `staff` are enough.
- No forgot-password screen yet (the backend has the endpoints; decide where the email link lands).
- Pilot instructions for staff (not written): open the app online at least once a week; unsent readings are lost if the session ends or the browser data is cleared; do not clear the site data.
- Wrap each route view in `ErrorBoundary`.
- Toast when saving a reading to Dexie fails (`error.saveFailed`).
- Dedupe `formatWhen` (`WaterEntryView`) and `formatReadingTime` (`datetime.ts`), and the water fields list that exists in both views.
- `StepperInput`: move the "same as last" chip into the label row; `chip-row` uses scoped CSS; login view layout should fill the height.
- Layout audit reports a few false positives (`min-w-0`, `h-3.5`, `required-indicator`).
- `class-variance-authority` is a devDependency used at runtime (ask before moving); switch to the single `typescript-eslint` package; clean woff files in `dist`; CSP check for vue-i18n; a shadow token for `StickyActionBar`; `manualChunks` names are misleading; Zod 3 (frontend) versus Zod 4 (backend) matters only if schemas are shared.