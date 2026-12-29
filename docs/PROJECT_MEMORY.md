# Project Memory

Last verified against the repository: 2026-08-11 (app version `1.14.1`).

This is the short, code-derived context to read before changing the project. `AGENTS.md` remains the detailed conventions guide; `docs/DOMAIN_MAP.md` is the feature locator.

## Fast start

```bash
source "$HOME/.nvm/nvm.sh"
nvm use
npm run dev
```

- Verified runtime: Node `24.18.0`, npm `11.16.0`; `.nvmrc` pins the Node 24 release line.
- `node-sass` was removed because it is EOL and incompatible with Node 24; SCSS compilation uses the existing Dart Sass (`sass`) dependency.
- The Docker builder uses `node:24-bookworm-slim`.
- Dev server: Vite 5, normally `http://localhost:5173`.
- Build: `npm run build` (verified passing on 2026-07-11).
- Lint baseline: `npm run lint` currently cannot start because `eslint-plugin-react` is referenced in `package.json` but is not installed.
- Tests use the old `react-scripts test` command; do not assume the test setup is aligned with Vite.
- TypeScript 4.9 is available for typed feature modules; `tsconfig.json` currently scopes strict checking to the local-backup feature while the legacy application remains JS/JSX.

## Runtime shape

```text
main.jsx
  Redux Provider
  AuthProvider
  BrowserRouter
    App.jsx
      AuthProvider (second/nested instance)
      public route -> NonAuthLayout
      protected route -> token guard -> selected layout -> page
```

- `src/routes/index.jsx` eagerly imports both active business pages and many unused template/demo pages. This is why the production bundle is large.
- Layout selection is Redux-backed (`Layout.layoutType`); vertical is the default.
- Business page data should remain local component state. Redux/sagas are mostly inherited template infrastructure plus layout/auth.
- The UI is Persian RTL. Prefer Reactstrap/Bootstrap utilities and existing shared components.
- Boolean controls have a durable RTL constraint: bare Reactstrap `FormGroup switch` controls can display normally while their input/label hit areas fail to toggle. New on/off controls must use `components/Common/AccessibleSwitch.jsx`; conventional checkboxes must use the repository's clickable-wrapper/read-only-input pattern. Include a click plus `aria-checked` regression test.
- When adding or editing a boolean control, follow [the RTL troubleshooting and regression checklist](RTL_BOOLEAN_CONTROLS.md). Verify false survives API mapping, editing, submission and reload. Check create and update contracts independently.

## Configuration and authentication

- API base precedence in `src/helpers/apiRoutes.jsx`: `window.__ENV__.VITE_API_BASE_URL` -> build-time `VITE_API_BASE_URL` -> `https://apiv2.isoogh.ir`.
- The Docker/nginx image generates `/env.js` from runtime `VITE_API_BASE_URL` on container start; `index.html` loads it before the React bundle, so changing the container env does not require rebuilding the frontend image.
- Local backend commonly uses `VITE_API_BASE_URL=http://127.0.0.1:8040`.
- Swagger: local `http://localhost:8040/api-docs#/`; remote `https://apiv2.isoogh.ir/api-docs#/`.
- Authentication is hybrid JWT + server-side session management: the frontend sends the signed JWT as `Authorization: Bearer <accessToken>`, while the backend validates that the token `jti` still has an active `login_sessions` row across replicas. Frontend logout calls `POST /auth/logout`, then clears local token/user/permission storage and redirects to `/login`; if logout fails, local auth is still cleared.
- Access token key: `localStorage.isoogh_access_token` or `sessionStorage.isoogh_access_token` depending on "remember me". The protected-route guard only checks token presence.
- `AuthContext` loads `/auth/me`, normalizes permission names, and refreshes on mount, focus, and visibility changes.
- The shared `PresenceHeartbeat` in `App.jsx` uses a bodyless JWT POST to `/auth/heartbeat` for signed-in accounts in visible, online tabs. It runs independently of the privileged live report and never polls `/auth/me`.
- Important existing caveat: `AuthProvider` is mounted in both `src/main.jsx` and `src/App.jsx`; the inner provider is what routed components consume and this can duplicate `/auth/me` work.
- HTTP requests go through `src/helpers/httpClient.jsx`. It injects the bearer token for internal API requests, avoids sending the internal bearer token to `/external-api/v1/*`, clears auth data on 401, parses blob errors, and displays Persian error toasts unless `config.silent` is true.
- Session-management endpoints under `/auth/sessions*` and `/auth/admin/*/sessions*` are active product behavior. If deleting the current session invalidates the current token, the next authenticated request returns `401`, which clears auth state and redirects to `/login`.
- Do not show the same API error toast again in page components.

## Change path

For a normal CRUD feature, inspect and change in this order:

1. `src/helpers/apiRoutes.jsx`
2. matching file in `src/services/`
3. matching folder in `src/pages/`
4. `src/routes/index.jsx`
5. `src/components/VerticalLayout/SidebarContent.jsx`
6. locale files only when the label actually uses i18n

Use `apiPatch` for partial updates and `getApiUrl(API_ROUTES...)` for every endpoint. Use `TableContainer` with external `Paginations`; server sorting is mapped through each column's `meta.sortKey`. Confirm before destructive operations and refresh the current page afterward.

## Special workflows

- CSV downloads: native streaming `fetch`, bearer token from `authStorage`, UTF-8 BOM, progress from content-length headers. References: `Users.jsx`, `OutboundCallHistories.jsx`.
- Local backups stream CSV reports and recordings directly to a user-selected File System Access directory. Each selected section can carry an independent optional Jalali UI range converted to a half-open ISO range at Tehran day boundaries. Recording downloads use the reserved `/files/batch` contract with a persisted 1–10 worker pool; every batch member settles before one idempotently retried batch ACK, and pause waits for that ACK. Report responses are raw authenticated `text/csv` Web Streams written chunk-by-chunk without Blob/ArrayBuffer buffering; report states/bytes, job date ranges, concurrency, failures, and the last acknowledged batch are tracked in the local manifest. Execute scope is explicit: admins send either numeric `school_ids` plus `all_schools: false` or only `all_schools: true`; managers never receive the all-schools control. Returned `schoolIds` must match the requested selection before local work starts, and recording totals come only from the new job's nested `progress`. `backupController.ts` owns AbortController cancellation, the cross-tab lock, storage streaming/retry, rolling progress, and finalization; directory handles are persisted only in IndexedDB by backup id.
- Excel import: lazy `import("xlsx")`, virtualized preview, multipart upload with `onUploadProgress`. Reference: `StudentList.jsx`.
- Parent-tag user import is job-based: `POST /parent-tags/import` accepts `file` plus `schoolId`, then `ParentTagList.jsx` persists the returned active `logId`/`schoolId` in session storage and polls the server-paginated `/parent-tags/imports/:logId` row log until a terminal status.
- User role Excel import: `UserRoleImportModal.jsx` uses the protected `users.roles.import` action, downloads the backend xlsx template, submits `file` plus numeric `roleId`, and reports partial row issues without replacing existing roles.
- Dynamic report execution separates raw and display values: tables use `displayRows ?? rows`, KPI values use `displaySummary ?? summary`, and charts continue to consume the backend-normalized raw `visualization.data`. Backend display dates are final Jalali/Tehran strings and must not be converted again.
- Dynamic report Jalali date filters are serialized as Latin-digit `YYYY/MM/DD` strings. A `between` filter sends two independent date-only values; the backend applies Tehran start/end-of-day boundaries. Jalali strings must never be passed to the browser Gregorian `Date` parser.
- Dashboard widget date filters are schema-driven: only widgets containing both `dateRangeFrom` and `dateRangeTo` expose the Jalali picker. They persist timezone-aware Tehran ISO values in `userConfig`, use an exclusive next-day `to`, and include the range in each data request/cache key; `/dashboard/stats` requests are grouped by identical ranges.
- Dynamic report Preview, Execute, and widget-table requests share `useDynamicReportPagination`: `page`, capped `limit` (maximum 100), and `search` are sent in POST bodies; metadata is read from `meta ?? pagination`; browser-side row pagination/filtering is forbidden; stale requests are aborted and ignored.
- Back-navigation list restoration: `src/hooks/useListState.js`, which persists under `sessionStorage` keys prefixed with `list:` and restores only on POP navigation.
- User impersonation: `userSwitchService.jsx` plus `ImpersonationBanner`/`SwitchUserButton`; treat token switching as auth-sensitive work.
- Realtime VoIP view uses socket.io; inspect `OutboundCallHistoriesLive.jsx` and socket docs service before changing event handling.
- Bale Mini App is mounted directly from `main.jsx` for `/bale-mini-app`, outside the dashboard `BrowserRouter` and auth providers. It owns a `MemoryRouter`, a session-only Bale token, a dedicated axios client, and a single testable SDK adapter; dashboard Bale administration continues to use the standard authenticated HTTP client.
- Bale Mini App bootstrap preserves object-shaped capabilities and hidden drill-down routes, uses a 12-second abortable watchdog plus render boundaries, and emits rate-limited sanitized client telemetry to `/bale/mini-app/client-logs` after authentication.
- Bale Mini App resource queries are DTO-allowlisted by role/resource; path-scoped adviser IDs are not duplicated in query strings, and manager dashboard data must come from the bootstrap-provided Mini App endpoint rather than `/dashboard/stats`.
- Bale routes, deployment notes, public configuration, and security boundaries are documented in `docs/BALE_FRONTEND.md`.
- Bale call-room initialization uses the scoped single-request `/bale/mini-app/adviser/support-forms/:formId/students/:studentId/call-room` contract. Admin Bale management also includes bulk school settings (maximum 500 IDs), server-configured webhook registration/removal, and the permission-gated outbox route.
- Bale call start uses an in-app React confirmation modal, requires explicit call-room readiness, renders only masked contact numbers, and rotates the call idempotency key only after a definitive 502/invalid call-group response.
- Bale call-room questions are normalized at the service boundary from backend `question`/`options[].answer` fields; `multiChoice` controls radio versus checkbox rendering and numeric option IDs are preserved through draft restore and final submit.
- Bale connection administration supports permission-gated exceptional manual links through `/bale/admin/connections/manual`; submitted Bale IDs are normalized to 1–32 ASCII digits while remaining strings, and conflicts are never force-overridden.
- Bale global configuration is database-backed through `/bale/admin/settings`; secret inputs are write-only and deliberately normalized to empty client state. Per-school settings also support raw `HH:mm` quiet hours plus an IANA timezone.
- Nginx keeps `X-Frame-Options: SAMEORIGIN` for the dashboard, but `/bale-mini-app` deliberately omits it and uses `Content-Security-Policy: frame-ancestors 'self' https://bale.ai https://*.bale.ai` so Bale Web can embed only the separately authenticated Mini App route.

## Known baseline and risks

- Production build passes, with a Vite CJS API deprecation warning.
- Main JS is about 10.2 MB minified (about 2.59 MB gzip); main CSS is about 1.05 MB. Routes are not lazy-loaded.
- `react-toastify` is both statically and dynamically imported, so the dynamic import in `voipAnalyticsService.jsx` does not create a separate chunk.
- The repository contains extensive Skote/template demo routes, pages, stores, and assets. Do not treat all registered routes as product features and do not refactor/remove template code incidentally.
- Code style is inconsistent between inherited and business code. Match the file being edited; avoid repo-wide formatting.
- `src/config.jsx` contains empty legacy Google/Facebook settings and is not the API environment source.

## Source-of-truth files

| Question | Read first |
|---|---|
| Route/component mapping | `src/routes/index.jsx` |
| API URL or endpoint | `src/helpers/apiRoutes.jsx` |
| Request/error behavior | `src/helpers/httpClient.jsx` |
| Token/user persistence | `src/helpers/authStorage.jsx` |
| Current user/permissions | `src/context/AuthContext.jsx` |
| Visible navigation/permission gates | `src/components/VerticalLayout/SidebarContent.jsx` |
| Domain response normalization | matching `src/services/*Service.jsx` |
| Shared table behavior | `src/components/Common/TableContainer.jsx` and `Paginations.jsx` |
| Build aliases/CKEditor shim | `vite.config.js` and `src/shims/ckeditor5-watchdog.js` |

## Before handing off a change

- Preserve unrelated user changes and inspect `git diff`.
- Run the smallest relevant check, then `npm run build` for routing/dependency/build changes.
- Do not claim lint passed until the missing lint dependency/configuration is fixed.
- For endpoint changes, compare Swagger with `apiRoutes.jsx` and the service response normalization.
- Update this memory only when architecture, commands, conventions, domain ownership, or a durable baseline changes.

- Incoming supporter answer sheets use `/incoming-calls/my-submissions` with `incoming-calls.result.update`. Data stays local to the current account and school, and the backend scopes list/detail/patch to the owning supporter. Persian date boundaries are passed unchanged to these endpoints; only changed answers are patched.

## Test dashboard deployment
- newdash.isoogh.ir tracks develop. Security work stays on security until explicitly integrated.
- Set VITE_API_BASE_URL explicitly in the test runtime or dedicated test build. Runtime wins. Missing or invalid HTTPS configuration prevents mounting the test panel. Do not infer the test API from the hostname.
- Docker leaves the API address unset by default. The fallback in src/helpers/apiBase.js applies outside newdash.

## S10–S11 deployment
- Docker uses npm ci with the committed package-lock and optional platform dependencies. Local env files and private key material stay outside the build context. Pass VITE_APP_DEFAULTAUTH at build time only if used.
- Both panel.isoogh.ir and newdash.isoogh.ir require HTTPS API URLs. The production fallback remains available only when unset outside newdash. The Hamravesh edge owns public TLS. Keep internal nginx on port 80.
- HTML and runtime env are not stored. Versioned assets remain immutable. A failed lazy import offers manual refresh to avoid discarding work or replaying a payment automatically.
