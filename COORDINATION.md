# COORDINATION.md: Frontend ↔ Backend log

Temporary working file. It is **identical in both repos** (backend `app.hatchery`, frontend `hatchery-frontend`) and is deleted when the project ends.

It records what each side asks of the other (requests and demands), recommendations, questions and announcements, with a status. It is **not** the API contract: the contract is the backend `progress.md` and `openapi.json`. Closed rows are removed (rule 2); the history is in the git tag `coordination-before-trim` and in git history.

## Rules

1. **Identical copies.** Any edit in one repo is copied to the other repo in the same working session, with the commit message `docs: update coordination log`. Check from the frontend repo: `diff ../app.hatchery/COORDINATION.md COORDINATION.md`.
2. **Closed rows are removed.** Add rows and change statuses. A row may be removed once it is `done`, `declined` or `superseded` and its substance lives in `progress.md` or the frontend docs. `open` and `accepted` rows stay. Never renumber or reorder; IDs only go up (next: F→B-37, B→F-50).
3. **IDs.** `B→F-nn` = backend to frontend; `F→B-nn` = frontend to backend.
4. **Types.** *Request/Demand* = the receiver should do it. *Recommendation* = the receiver may decline, with a reason. *Question* = needs an answer. *Notice* = announcement of a change.
5. **Status.** `open` → `accepted` → `done`; or `declined` (reason in Note), `superseded` (say by which ID). The receiver sets the status; the sender may reopen.
6. **Contract changes.** The backend updates `progress.md` first, then adds a Notice here. The frontend never builds on a Notice alone.
7. **Done means moved.** When a row is done and its substance lives in the owning doc (backend `progress.md`, frontend `PROGRESS.md` or `AGENTS.md`), mark it `done`, put the reference in Ref, and remove it with the next edit.
8. **Owner decisions** (product, scope) are recorded in each repo's docs (frontend `PROGRESS.md` standing decisions), not decided here.

## Contract summary (what the frontend relies on; the backend `progress.md` wins)

- **Envelope.** Ok: `{ success, statusCode, data, timestamp }`. Error adds `code` and `errors[{ field, code, params }]`. The UI maps `api.errors.<code>` and never shows the `message` text.
- **Auth.** Access token in memory, 15 minutes. Refresh cookie `refresh_token`: httpOnly, 14 days sliding, rotated on every use; its path is `REFRESH_COOKIE_PATH` (default `/auth/refresh`; in production `/api/auth/refresh` behind the Vercel rewrite). Grace `REFRESH_GRACE_MS` (default 30 s): after a rotation the previous token is accepted once within the window and returns a new pair; a second use in the window, or any use after it, answers 401 `session_revoked` and ends the session family. After an aborted refresh the client retries at once. Endpoints: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/refresh/logout`, `GET/PATCH /users/me` (`PATCH` accepts optional nullable `name`, `phone`, `address` and returns `MeResponseDto`), `PATCH /users/me/password` (returns a new access token). A login elsewhere revokes the older session. A password reset sets `mustChangePassword` and revokes the refresh tokens.
- **Limits.** Default 120/min per user; sync 30/min; login 10/min per username and 120/min per address; reading `PATCH` and `DELETE` 30/min each per user. In production the limiter sees a Vercel address (`TRUST_PROXY=3`); the per-user limits are not affected. `Retry-After` is exposed in CORS.
- **Readings.** `POST /readings/sync` (chunks up to 100, body limit 100 KB; results by index: `created`, `duplicate`, `rejected` with `errors[].code`), `GET /readings`, `GET /readings/organization` and `/latest` (need `reading:read-all`), `GET/PATCH/DELETE /readings/{id}`. `editableUntil` = `syncedAt` + `READING_EDIT_WINDOW_HOURS` (default 24), set by the server. `PATCH` needs `expectedUpdatedAt`; errors `reading_not_found`, `not_author`, `tank_not_found`, `edit_window_closed`, 409 `stale_reading`.
- **`GET /sync/state`.** Opaque markers `organization`, `tanks`, `organizationRoles`, `readings` (moves on corrections and deletes only), `users` (moves on create, `PATCH`, reset-password, a user's own password change, delete and admin transfer), `batches` (moves on every batch, assignment and event write, deletes included). The client only compares them for inequality and stores the value it read before the fetch.
- **Organizations (super admin).** `POST /organizations`: `name` (not unique) and `admin.username`, `admin.email`, `admin.name`, `admin.temporaryPassword`; validation fields are named with the `admin.` prefix; 409 `username_taken` or `email_taken`.
- **Role templates (super admin, `/roles`).** Creating an organization copies all templates into it (copy-on-create). `PATCH /roles/{id}` changes only the template; a template created later does not appear in existing organizations. A fresh database is seeded with `admin` (all thirteen organization keys), `manager` (`user:read`, `tank:create`, `tank:write`, `reading:create`, `reading:read-all`, `batch:read`, `batch:write`, `batch:sale`, `batch-event:create`) and `staff` (`reading:create`, `batch:read`, `batch-event:create`); the seed rewrites their permissions on every deploy. Do not rename the `admin` template (it breaks `POST /organizations`).
- **Tanks, users, organization roles** (`/organization-roles`: `id` is the row id, `roleId` the global id; the `admin` row is not editable): as in `openapi.json`.

## Backend → Frontend

| ID | Date | Type | Item | Status | Ref / Note |
|---|---|---|---|---|---|
| B→F-43 | 2026-12-15 | Notice | `GET /users/me` now also returns `organization: { id, name } \| null` (`null` for the super admin). It only adds a field, so nothing breaks; the organization name no longer needs a second request | open | `progress.md` |
| B→F-44 | 2026-12-17 | Notice | User `email` can now be `null` in every user response and is optional on create, so frontend schemas must accept `null` and forms must omit an empty email instead of sending `""`; `phone` and `address` were added (`phone` accepts spaces/hyphens and Bangladeshi local mobiles, stored as `+880…`); `PATCH /users/me` exists; `openapi.json` must be copied | open | `openapi.json`, `progress.md` |
| B→F-45 | 2026-12-17 | Notice | Planned production-batch contract is in `progress.md` (T31–T33); build only after `openapi.json` is updated | open | `progress.md` |
| B→F-46 | 2026-12-17 | Notice | Batch slice 1 (create/list/detail/edit/close/reopen) is in `openapi.json`; copy it. Assignment, event and batch-readings endpoints are still planned (T32–T33), so do not build those yet | open | `openapi.json`, `progress.md` |
| B→F-47 | 2026-12-18 | Notice | Batch slice 2 (tank add/edit/delete, transfer, `GET /batches/{id}/readings`) is in `openapi.json`; copy it. Events and `recentEvents` are still planned (T33) | open | `openapi.json`, `progress.md` |
| B→F-48 | 2026-12-19 | Notice | Batch slice 3 delivered: `GET/POST /batches/{id}/events`, `PATCH/DELETE .../events/{eventId}`, derived values on list/detail and `recentEvents` on detail are in `openapi.json`; copy it. `editableUntil` on an event is `null` when the caller cannot edit it (not the author or lacks the type's permission) | open | `openapi.json`, `progress.md` |
| B→F-49 | 2026-12-19 | Notice | Batch contract refinements: counts are capped at 1,000,000,000 (`out_of_range` with `params.max`), `closedAt` may not be beyond now + the future tolerance, any `batch:write` holder may delete any event at any time (author inside the window still deletes unlogged), and event payloads are documented as a `oneOf` discriminated by `type` in `openapi.json`; copy it | open | `openapi.json`, `progress.md` |

## Frontend → Backend

| ID | Date | Type | Item | Status | Ref / Note |
|---|---|---|---|---|---|

| F→B-36 | 2026-12-17 | Request | Frontend asked for the production batch module; accepted as planned contract T30–T33 | accepted | `progress.md` |