# Frontend CLAUDE.md

Portal frontend for Myralix — React 19 + Vite 7 + Tailwind 4 SPA served under `/portal/`. One SPA hosts every app (Smart Recruitment, People Hub, Attendance Intelligence), the public candidate/career pages, and the Super Admin panel. The marketing site is a separate project in `landing/frontend/`.

## Commands

```bash
npm run dev       # Vite dev server → http://localhost:5173/portal/
npm run build     # Production build → dist/ (deployed to /var/www/html/portal)
npm run lint      # ESLint, incl. local/no-hardcoded-hex
npm run preview   # Preview production build
```

No test framework configured.

## Configuration
- **Base path**: `base: '/portal/'` in `vite.config.js` and `<BrowserRouter basename="/portal">` in `main.jsx`. Route paths in `App.jsx` are written without the prefix; hard redirects (`window.location.href`) must include `/portal`.
- **API base URL**: `VITE_API_BASE_URL` in `.env` (see `.env.example`); both Axios instances call `${VITE_API_BASE_URL}/portal/api`.
- **Version**: `vite.config.js` injects `VITE_APP_VERSION` (repo-root `package.json`) and `VITE_APP_COMMIT`; read them via `src/config/version.js`.
- **Path alias**: `@` → `./src` (`vite.config.js` + `jsconfig.json`).
- **UI**: Shadcn UI (New York, Radix) via `components.json`, Lucide icons, `sonner` toasts, `recharts` charts, `react-joyride` tours, `@dnd-kit` drag & drop, `next-themes` for light/dark.
- **Styling**: warm cream tokens in `src/theme-override.css` (see root `CLAUDE.md` → Design System). Saved accent color is restored from `localStorage.accent` in `main.jsx`.

## Folder Structure

```
src/
├── App.jsx                 # All route definitions
├── main.jsx                # ThemeProvider + BrowserRouter(basename="/portal")
├── index.css, theme-override.css
│
├── api/                    # One file per backend resource: <resource>.api.js (Axios)
│   ├── axios.js            # Staff API instance: JWT, expiry check, 401/402/403 handling
│   ├── portal-axios.js     # Candidate/employee portal instance (token in localStorage.portal_token)
│   └── job.api.js          # Uses raw fetch() for SSE streaming (AI job generation)
│
├── features/               # Newer code is organized by feature
│   ├── job/                # Job management: api/, components/, hooks/ (use-job-list/-edit/-detail), pages/
│   ├── job-account/        # Platform accounts (Seek/LinkedIn) settings
│   ├── company/            # Company settings + CompanyProvider context
│   └── application-form/   # Career-page application form editor/renderer
│
├── pages/                  # Route entry points — own state, data fetching, CRUD logic
│   ├── portal/             # Public token-link pages (no login): offer, contract, BG consent, interview pack, QA, leave, assessment
│   ├── Admin*.jsx          # Super Admin panel (companies, roles, changelog)
│   ├── People*.jsx         # People Hub
│   ├── Attendance*.jsx     # Attendance Intelligence
│   └── …                   # Smart Recruitment, Settings, Profile, UserGuide, AppPicker, Careers*
│
├── components/
│   ├── ui/                 # Shadcn primitives
│   ├── layout/             # Dashboard-Layout (app shell), app-sidebar, Admin-Dashboard-Layout, admin-sidebar, AppSwitcher, GlobalSearch, PipelineBar, breadcrumb-context
│   ├── dashboard-layout/   # Sidebar building blocks (NavItem, TenantCard, UserFooter, AppVersion, …)
│   ├── auth/               # LoginCard, RegisterCard, RecaptchaField, RequireSuperAdmin
│   ├── shared/             # TablePagination, PositionsRail, SkillChips
│   ├── tours/              # EndToEndTourProvider (guided product tour)
│   └── <feature>/          # Presentational components per feature (interview/, offer-contract/, background-check/, settings/, …)
│
├── config/                 # apps.js (APP_META: icons/labels per app code), version.js
├── hooks/                  # useApps, useRecaptcha, useSort, use-mobile
├── utils/                  # apps.js (URL → app, stored grants), permissions.js, assessment-resume.js
├── services/auth.js        # loginUser, registerUser, logoutUser, getCurrentUser
├── constants/, data/, lib/ # Static data, batteries, cn() helper
└── components/reui/        # Extra primitives (timeline, stepper)
```

## Key Patterns

### Routing (`App.jsx`)
Four groups of routes:

| Group | Paths | Guard |
|-------|-------|-------|
| Public | `/`, `/login`, `/register`, `/apps`, `/careers/:slug`, `/careers/:slug/jobs/:jobId` | none |
| Token portals | `/offer/send/:token`, `/contract/send/:token`, `/offer/approve-view/:token`, `/bg/consent/:token`, `/interview/:token`, `/qa/:token`, `/leave/:token`, `/assessment-placement/:hash` | link token (`portal-axios.js`) |
| Apps | inside `<DashboardLayout />` — Smart Recruitment (`/dashboard`, `/sourcing/*`, `/selection/*`, `/candidate-pipeline/*`, `/report-candidate/*`), People Hub (`/people/*`), Attendance (`/attendance/*`), shared (`/settings`, `/profile`, `/user-guide`); `*` → `ComingSoonPage` | login + app grant |
| Super Admin | `/admin/dashboard`, `/admin/companies[/:id]`, `/admin/roles`, `/admin/changelog` inside `<AdminDashboardLayout />` | `<RequireSuperAdmin>` |

### Multi-app
- The active app is derived from the URL by `appCodeForPath()` in `utils/apps.js`: `/people` → `people-hub`, `/attendance` → `attendance-intelligence`, shared prefixes (`/settings`, `/profile`, `/user-guide`) → none, everything else → `smart-recruitment`.
- `useApps()` loads the user's app grants (`GET /app/me`, cached in `localStorage.apps`). `DashboardLayout` redirects to `/apps` when the URL's app is not accessible; after login `landingPathFor()` goes straight to the only app or to the picker.
- A `403` with `code: 'APP_NOT_GRANTED'` for the current app clears the cache and sends the user to `/portal/apps`.
- Adding an app: register its prefix in `utils/apps.js`, display metadata in `config/apps.js`, and nav items in `app-sidebar.jsx`.

### Page → Feature Component Flow
1. **Page** (`pages/X.jsx` or `features/<f>/pages/`) — owns state, data fetching, CRUD handlers, permission checks. In `features/`, data logic lives in a `use-<thing>.js` hook.
2. **Feature components** (`components/<feature>/` or `features/<f>/components/`) — presentational: tables, form dialogs, delete dialogs, filters, pagination.

### API Layer
- `api/<resource>.api.js` — raw Axios calls, return the Axios response.
- `api/axios.js` — injects the JWT, rejects expired tokens client-side, and on `401` clears auth and redirects to `/portal/login`; `402` (AI budget exceeded) shows an alert.
- `api/portal-axios.js` — for public portal pages; never mix it with the staff instance.

### Auth & State
- localStorage keys: `token`, `user`, `role`, `permissions`, `userData` (set by `LoginCard`/`RegisterCard`), plus `apps`, `lastApp`, `portal_token`, `accent`.
- No global state library — component-level `useState`; React context only for narrow cases (`CompanyProvider`, breadcrumb, tours).
- Login/register/career forms use reCAPTCHA v2 when the backend reports a site key (`useRecaptcha`).

### RBAC / Permissions
- Permissions stored as `[{ module, menus: [{ menu, functionalities: [] }] }]`; modules carry `app_code`.
- Check with `hasPermission(module, menu, functionality)` (also `hasAnyPermission`, `hasAllPermissions`) from `utils/permissions.js`.
- `app-sidebar.jsx` renders nav items from permission modules whose `app` is the active app (or none); pages gate buttons with `canCreate` / `canEdit` / `canDelete`.

### Dialog Convention
Props: `open`, `onOpenChange`, entity-specific props, `onSubmit` / `onConfirm`, `loading`.

### Sorting / Pagination / Search
`useSort()` returns `{ toggle, apply, SortIcon }`. List pages follow `fetchData → filter → sort → paginate → render` with `TablePagination` (`components/shared/`, page sizes 10/25/50/100).

### AI Generation (Job edit)
`job.api.js` streams SSE from `/job/generate` with raw `fetch()`; the reply carries `[JOB_DESC]` and `[QUALIFICATIONS]` tags parsed client-side. Optional PDF/DOCX/TXT upload for context.
