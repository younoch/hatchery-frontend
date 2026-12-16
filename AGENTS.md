# AGENTS.md: Hatchery Frontend

How to work on this repo. Status, standing decisions and open work: `PROGRESS.md`. Shared components: `COMPONENTS.md`. Backend contract: `openapi.json` (repo root), the backend `progress.md` (the owner pastes it; the AI cannot see the backend repo) and `COORDINATION.md`. These repo docs are the authority; a chat summary is only orientation.

## 1. Start of every session

1. Get the code: `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 60 https://github.com/younoch/hatchery-frontend`, then `git pull` every turn (the sandbox resets).
2. Read this file, `PROGRESS.md`, `COORDINATION.md`, `COMPONENTS.md`.
3. Limits of the AI: it cannot run the app or the verify commands, has no test account, and cannot see the backend repo. The live site (`https://hatchery-system.vercel.app/`) is a SPA: `web_fetch` shows only the shell. The owner runs and tests. Never claim a result you did not see.

Which source wins:

- Behavior (offline, sync, auth, local copies): the standing decisions in `PROGRESS.md`.
- Look: the code and `COMPONENTS.md`.
- Backend: `openapi.json` and the backend `progress.md`. For a new change a `COORDINATION.md` row wins. Never build on a Notice alone; the backend `progress.md` must say it is delivered.
- Anything else: ask the owner. Do not invent.

## 2. How to work with the owner

- He is an experienced frontend developer (about 6 years). Write industry-standard code from the start; do not simplify first and refine later.
- **Reply in pure Bangla script**, even if he writes Banglish. Short, plain, direct: a recommendation with reasons, honest disagreement, no flattery. Code, identifiers, comments, commit messages, file names, docs and locale keys are in English.
- **Change format.** Per change: the file path, then `পুরনো:` with the exact old text (copy-searchable in VS Code, no line numbers) and `নতুন:` with the new text. A new file is given in full. **One variant per change** (two variants once caused a duplicate block). When an anchor is uncertain, replace the whole block. Every checkpoint ends with a conventional-commit message, the verify commands and a hand-test list. New file paths are written from the repo root (`src/...`).
- **Workflow.** Business logic: options and a recommendation, the owner decides, then docs (`PROGRESS.md` standing decisions and rows, this file, `COORDINATION.md`), then code. One small step at a time. If the owner says "all code together", give it together but still docs first. Small fixes (bugs, wording, small look changes) get no doc edit: the commit message is the record. Only a remarkable feature, or a decision that binds later code, goes into the docs (owner rule 2026-12-14).
- The owner runs the verify commands, commits and pushes himself ("push korechi"). The AI never commits or pushes, and never marks a step done before his message.
- **After every push the AI pulls and audits:** the files exist (also check no file ended up in a wrong folder), the anchors were applied, every used identifier is imported, each top-level locale block appears exactly once (`check:i18n` does not catch duplicate keys), no stray code, the docs rows. Re-give only the missing diffs.
- No new dependency without asking. Approved extras: `d3-scale`, `d3-shape`, `d3-array` (+ types), `pinia`, `vite-plugin-pwa`, `@lucide/vue`.
- Tooling in the sandbox: read files with `python3` and `errors='replace'` (binary or non-UTF-8 output breaks the tool), wrap commands in `timeout`, avoid binary output.
- Past AI errors to avoid: a duplicate top-level locale key; anchors that do not match his file; a missing import line; `v-else` not adjacent to its `v-if`; unverified backend claims; two alternatives in one instruction; a new file given with a wrong path.
- The backend is a separate project. When a frontend step needs a backend change (or the reverse), tell the owner at once and give a ready `COORDINATION.md` row. The file is identical in both repos (his machine: frontend `/g/personal/hatchery-frontend`, backend `/g/personal/app.hatchery`). His editor auto-formats Markdown tables (noisy diffs, harmless).

## 3. Verify (the owner runs it)

`pnpm typecheck && pnpm lint && pnpm build && pnpm check:i18n`, then `node scripts/check-layout-classes.mjs`. There is no test runner. Run `typecheck` before every commit: it catches a missing file or a wrong import path at once.

Definition of done: all of the above pass; no hardcoded text, color or spacing; the UI works at 360px in Bangla and English; touch targets follow section 5; accessibility basics (semantic HTML, a label for every control, visible focus, ARIA on custom components, errors announced).

## 4. Hard rules

**Stack (fixed):** Vue 3, Vite, TypeScript (strict), Pinia, Zod 3.25.76 (pinned for `@vee-validate/zod`), VeeValidate v4, Tailwind 4 (tokens only), Reka UI (shadcn-vue style), vue-i18n, Dexie, vite-plugin-pwa, D3 for calculation only, native `fetch` (no axios), pnpm.

**Code:**

- Never `v-html` or `innerHTML`.
- No hardcoded UI text: every string is an i18n key (`bn` default, `en`); validation messages are keys plus params. Backend errors: show `api.errors.<code>`, never the backend `message`. A non-`ApiError` is a bug: rethrow it.
- No hardcoded colors, px sizes or spacing in components; use tokens and the layout components. Views use no margin or padding utilities (lint rule `hatchery-layout/no-view-spacing-utils`): use `FieldGrid`, `PageBody`, `CardList`, `StickyActionBar`, `StateMessage`, `NoticeBanner`. No literal text such as `·` in templates (`@intlify` no-raw-text).
- Check permissions by permission key, never by role name. Hiding a button is UX only.
- `mobile/` and `desktop/` contain no API calls and no business logic; that lives in `shared/`.
- Access token in memory only; never write a token to storage.
- Numbers and units show in English numerals and English symbols (°C, ppt, mg/L), even in Bangla text. No unit conversion.
- Send only the fields the contract allows.
- Reuse rule: check `COMPONENTS.md` and `src/shared/components/` before building UI. The second time a pattern is needed, extract it; text, data and variants come through props, slots and cva variants. Update `COMPONENTS.md` in the same step.
- Android phones are the only mobile target; light mode only.
- Tailwind: arbitrary values such as `min-w-[0]` are fine. The Prettier lint rule is off; never run Prettier on `src/mobile`.
- Field slot: `#default="{ id, errorId, hasError }"`. Forms: vee-validate + zod, messages are i18n keys. `ConfirmSheet` for destructive confirmations.

**Offline:** a reading gets a client UUID; `recordedAt` (user) and `syncedAt` (server) are different things; data is never deleted for being old; Dexie versions only go up (now version 5). The only things that clear local data are logout, a forced logout and the clear-cache button (see `PROGRESS.md`).

**Security and privacy:** no `v-html`, no token in storage, API errors are mapped by code, other users' data is cleared with the session.

## 5. UI rules (the design lives in the code)

- Spacing only from the five-step scale 4, 8, 12, 16, 24px (`s-1, s-2, s-3, s-4, s-6`). Radius: control 10px, card 12px, sheet 20px. Type in rem; no 11px text. Bangla and English use the same font sizes; Bangla line-height 1.6.
- Controls: field, primary and cancel buttons are 44px on touch (36px with a mouse). Small buttons, chips and sub-tabs may look 32px but keep a 44px touch area.
- Primary button uses `primary-600`. Cancel is a red outline button of the same size as Save.
- At most two columns of fields on a phone; long inputs span the full width; rarely used fields go in a collapsible "more details" section.
- Water fields are single-column steppers (−, value, +, long-press repeat; typing works). The user's own latest reading for the tank pre-fills them as an unconfirmed (muted italic) value with a "same as last" chip; every field must be confirmed before Save. Step sizes: pH 0.1, temperature 0.5, salinity 1, oxygen 0.1.
- Sync-status badges show color, icon and text together. Reading-range colors are separate tokens from the sync colors. Chart lines use the neutral `chart-1` to `chart-4` tokens, never the status colors (`success`, `warning`, `danger`): a line must not look like an alarm.
- The layout classes audit (`scripts/check-layout-classes.mjs`) checks both view files and built CSS.

## 6. Code map

- `src/shared/api/`: `request.ts` (timeouts, errors), `serverStatus.ts` and `healthApi.ts` (cold start), `authedRequest.ts`, `sessionManager.ts` (single refresh, Web Lock), `httpAuthAdapter.ts`, `apiError.ts`, `errorKey.ts`, and one file per resource (`readingsApi`, `tanksApi`, `usersApi`, `organizationRolesApi`, `organizationsApi`, `roleTemplatesApi`, `syncStateApi`, `httpSyncAdapter`).
- `src/shared/stores/`: `authStore` (`canUseOrganization`, `hasPermission`, `reloadUser`, `clearSession`, `bootstrap`), `tankStore`, `userStore`, `roleStore`, `errorStore`.
- `src/shared/storage/`: `db.ts` (Dexie v5: `readings`, `session`, `tanks`, `meta`, `organizationRoles`, `users`, `dashboardCache`), one module per table, `localData.ts` (`clearAllLocalData`, `clearCachedData`; every new table goes in both).
- `src/shared/lib/`: `syncEngine`, `syncRunner`, `restoreReadings`, `tankSync`, `syncState`, `correction`, `clockSkew`, `tempPassword`, `rejection`, `userRole`, `datetime`, `chart/` (`chartData`, `orgChartData`, `orgDashboardCache`).
- `src/shared/schemas/`: Zod schemas. `src/shared/locales/`: `bn.json`, `en.json` (`check:i18n` compares them).
- `src/mobile/views/`, `src/mobile/router/routes.ts`, `src/mobile/layouts/MobileShell.vue`; the root guard is in `src/router/index.ts` (private routes, forced password change, `superAdminOnly`).
- Own profile: `/m/profile` and `/m/profile/edit`; `PATCH /users/me` updates the signed-in user's name, phone and address only.
- Hidden super admin area: `/m/super-admin` (organizations), `/m/super-admin/new`, `/m/super-admin/roles`, `/m/super-admin/roles/new`, `/m/super-admin/roles/:id`. Only typing the URL or a button inside that area leads there. Check: `grep -rn "super-admin" src` finds only `routes.ts` and the `SuperAdmin*View.vue` files.

## 7. Where to test

- Localhost: lint, typecheck, build, quick checks.
- Everything else on the production link with real phones: PWA install, service worker updates, offline, fonts, real device differences. Vercel deploys from `main`; `VITE_API_URL` comes from the committed `.env.production`.
- The deep run is `VERIFICATION.md` (Step 27). The owner tests login and everything that needs an account.
- Pilot data: the super admin creates role templates first, then the organization (and its admin) on the hidden pages; the admin then uses the app for users, tanks and roles.