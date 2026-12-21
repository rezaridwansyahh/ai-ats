# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Myralix — multi-app HR platform (Smart Recruitment/ATS, People Hub, Attendance Intelligence) with granular RBAC permissions. Three deployable parts:

| Part | Folder | Local | Production |
|------|--------|-------|------------|
| Portal backend | `backend/` (`app.js` + `worker.js`) | `:3000` | pm2 `ats-backend` / `ats-worker`, `/portal/api` |
| Portal frontend | `frontend/` | `:5173/portal/` | `/var/www/html/portal` → `/portal` |
| Landing page | `landing/frontend/` + `landing/backend/` | Vite / `:3001` | `/var/www/html/landing` → `/`, API `/api` |

People Hub and Attendance Intelligence live in `backend/src/modules` like Smart Recruitment. `ai_lab/` is their original standalone prototype (own database); the portal backend still imports two legacy routers from it via `src/shared/ai-lab.js`. Production layout and `deploy.sh` are described in `DEPLOYMENT.md`.

## Commands

### First-time setup
```bash
npm install                      # Repo root — REQUIRED once after cloning: installs the commit-msg hook (commitlint)
```
Team members push directly to `master` (no branch protection), and every push to `master` releases + deploys to production. The local hook is the only commit-message check on direct pushes, so make sure it is installed. Human-facing onboarding steps live in `README.md`.

### Backend
```bash
cd backend && NODE_ENV=development node app.js      # Start dev server (port from .env, default 3000)
cd backend && node src/db/run-script.js             # Reset/seed database (setup.sql → seed.js → sync-seq.sql)
cd backend && NODE_ENV=development node worker.js   # BullMQ workers (RPA, CV parsing, rescoring); needs Redis
docker compose up -d                                # Redis :6379 + Weaviate :8080
```

### Landing
```bash
cd landing/backend && npm run dev    # Express on :3001 (env: landing/backend/.env.dev; reCAPTCHA keys come from backend/.env.dev)
cd landing/frontend && npm run dev   # Vite; routes / (en), /id, /login, /admin
```

### Frontend
```bash
cd frontend && npm run dev       # Start Vite dev server (port 5173)
cd frontend && npm run build     # Production build
cd frontend && npm run lint      # ESLint
cd frontend && npm run preview   # Preview production build
```

### Tests (backend)
```bash
cd backend && npm run test:unit   # Unit tests — no network, no database (test/unit/)
cd backend && npm test            # All tests, including DB integration tests (needs .env.dev DB)
```
Tests use Node's built-in `node:test` with `--experimental-test-module-mocks` (Node 22.3+). The frontend has no test framework.

## Architecture

### Backend (Express 5 + PostgreSQL)
- **ES modules** throughout (`"type": "module"`)
- **Entry**: `app.js` → must import `src/config/env.js` first (loads `backend/.env.dev`), then middleware setup, route mounting, and `app.listen()` at the bottom. `worker.js` is the second entry point: it starts the BullMQ workers.
- **Pattern**: Routes → Controllers → Services → Models → PostgreSQL (raw SQL via `pg` Pool, `src/config/postgres.js`)
- **Auth**: JWT tokens (1h expiry, signed with `JWT_SECRET`, also set as the `ats_token` cookie), bcrypt password hashing (12 rounds). Public portals (offer, contract, BG consent, QA, assessment, onboarding, leave) use their own short-lived link tokens.
- **Encryption**: AES-256-CBC for sensitive data (job account passwords, cookies) via `src/shared/utils/encrypt.js`
- **Middleware** (`src/shared/middleware/`): `auth.middleware.js` (JWT verify → `req.user`), `role.middleware.js` (permission check with module/menu/functionality params), `require-app.middleware.js` (blocks a route group when the company is not granted the app), `role-superadmin.middleware.js`, `recaptcha.middleware.js`, `upload.middleware.js` (Multer; CV/JD uploads PDF/DOCX/TXT/ZIP, documents PDF/JPG/PNG)
- **Queues**: BullMQ on Redis (`src/queue/connection.js`). Seek and LinkedIn RPA jobs (`src/modules/platform/<platform>/queue/`), CV parsing (`src/bullmq/cv/`) and match rescoring (`src/bullmq/match-rescore/`) are enqueued by the API and processed by `worker.js`. `SEEK_SCHEDULER_ENABLED=false` turns off the automatic Seek sweep.
- **Logging**: Winston (`src/shared/utils/logger.js`) → `~/logs/error.log` and `~/logs/combined.log`
- **Browser automation**: Puppeteer (+ stealth plugin) launched from `src/modules/platform/shared/browser.js` / `src/shared/services/rpa/browser.js`; profiles in `backend/browser-profiles/`

**Module structure** — each feature under `src/modules/<name>/`:
```
<name>.route.js → <name>.controller.js → <name>.service.js → <name>.model.js
```

**AI & File Processing** — `src/shared/services/ai.service.js` (OpenAI `gpt-4o-mini`) covers job description generation (SSE streaming), CV facet extraction, applicant scoring, interview/follow-up questions, BG claims, and People Hub features (employee summary, document extraction, column mapping, reminder drafts). Every call checks the company AI budget and logs usage (`company-usage` module). Text extraction via `src/shared/utils/file-parser.js` (pdf-parse, mammoth). Semantic search via Weaviate (`src/shared/services/weavite.service.js`).

Every router is mounted twice — under `/api/` and `/portal/api/` (production Apache proxies `/portal/api` → `:3000/api`). The frontend always calls `/portal/api`.

API route prefixes (all under `/api`), grouped by app:

| App | Prefixes |
|-----|----------|
| Shared (no app guard) | `/auth`, `/user`, `/role`, `/permission`, `/module`, `/menu`, `/company`, `/app` (the signed-in user's apps), `/changelog` (Super Admin), `/company-usage` (AI budget/usage), `/setting` |
| Smart Recruitment (`requireApp('smart-recruitment')`) | `/job`, `/job-posting`, `/job-sourcing`, `/account` (platform accounts), `/cookies`, `/linkedin`, `/applicant`, `/candidate-pipeline`, `/sourcing`, `/pipeline`, `/stage-category`, `/template-stage`, `/automation-setting`, `/screening`, `/assessment`, `/participant`, `/question`, `/assessment-answer`, `/assessment-score`, `/session`, `/external-assessment`, `/assessment-battery-result`, `/assessment-ai`, `/interview`, `/interview-pack`, `/background-check`, `/offer`, `/offer-template`, `/offer-pack`, `/email-template`, `/onboarding`, `/onboarding-lms`, `/onboarding-assessment-result`, `/onboarding-question`, `/chat-bot/{source,conversation,message}`, `/form` |
| People Hub | `/people-hub/{employee,employee-import,setting,reminder}` |
| Attendance Intelligence | `/attendance-intelligence/{attendance,attendance-rekap,attendance-setting,attendance-event,attendance-import,leave}` |
| Public portals (link token, no login) | `/portal-assessment`, `/portal-qa`, `/portal-bg-consent`, `/portal-offer`, `/portal-contract`, `/portal-interview`, `/portal-onboarding`, `/portal-careers`, `/portal-leave` |
| Legacy AI Lab (`src/shared/ai-lab.js`) | `/employee`, `/employee-import`, `/ai-lab/health` — served from `ai_lab/backend` with its own DB; the frontend no longer uses them |

When adding a router for an app, mount it with that app's `requireApp(...)` guard in `app.js`.

### Frontend (React 19 + Vite 7 + Tailwind 4)
- Served under `/portal/` (`vite.config.js` `base`, `BrowserRouter basename`)
- **UI library**: Shadcn UI (New York style, Radix primitives) — components in `src/components/ui/`
- **Icons**: Lucide React
- **HTTP**: Axios instance in `src/api/axios.js` (baseURL `${VITE_API_BASE_URL}/portal/api`) with JWT injection, token expiry check, 401 redirect, 402 AI-budget alert and 403 `APP_NOT_GRANTED` handling. Public portal pages use `src/api/portal-axios.js`. Exception: `job.api.js` uses raw `fetch()` for SSE streaming.
- **Path alias**: `@` → `./src` (configured in both `vite.config.js` and `jsconfig.json`)
- **State**: localStorage for auth (token, user, role, permissions, userData) and app grants (apps, lastApp); component-level `useState` — no global state library
- **Routing**: React Router v7 in `App.jsx`. App pages nest inside `<DashboardLayout />` (sidebar + `<Outlet />`, redirects to `/apps` when the URL's app is not granted); Super Admin pages inside `<AdminDashboardLayout />`.

**Data flow pattern** across pages: `fetchData → filter (search/status) → sort (useSort) → paginate → render`. Shared `TablePagination` component in `src/components/shared/`.

See `frontend/CLAUDE.md` for detailed frontend patterns and folder structure.

### Landing (`landing/`)
- `landing/frontend` — React + Vite marketing site (`/` English, `/id` Indonesian) with a demo-request form (reCAPTCHA) and a small admin panel (`/login`, `/admin`) to approve/reject demo requests.
- `landing/backend` — Express 5 on `:3001`: `/api/auth/login`, `/api/landing` (demo requests, availability, reCAPTCHA config), `/api/email-notify`. Same layering as the portal backend; own `.env.dev`, reads only the reCAPTCHA keys from `backend/.env.dev`.

### Multi-app & RBAC
- **Apps**: `master_apps` (codes `smart-recruitment`, `people-hub`, `attendance-intelligence`) are granted per company in `mapping_company_apps`. `GET /app/me` returns each app with `granted` and `accessible` (granted and the user's role has a permission in it).
- **Permissions** are structured as **App → Module → Menu → Functionality** (create/read/update/delete); `master_modules.app_id` ties a module to an app. The sidebar renders nav items from the active app's modules in localStorage. Frontend checks use `hasPermission(module, menu, functionality)` from `src/utils/permissions.js`. Backend checks use `role.middleware.js` which queries `PermissionModel.checkPermissionMultipleRoles()`.
- **Tenancy**: data is scoped by `company_id` (`core_company`); Super Admins manage companies, roles and app grants in the admin panel.

### Database Schema (PostgreSQL)
Schema defined in `backend/src/db/setup.sql` (fresh install via `run-script.js`). Incremental changes for existing databases go in `backend/src/db/migrations/` and must be listed in `deploy.sh` `MIGRATIONS` (idempotent only). Seed data in `backend/src/db/data/`.

Key tables:
- Tenancy & RBAC: `core_company`, `master_users`, `master_roles`, `mapping_users_roles`, `master_apps`, `mapping_company_apps`, `master_modules`, `master_menus`, `mapping_modules_menus`, `global_permissions`, `mapping_roles_permissions`, `company_setting`, `company_usage`, `company_budgets`
- Recruitment: `core_job` (JSONB skills), `job_stage`, `job_post`, `core_job_sourcing`, `master_job_account`, `cookies`, `master_applicant`, `master_candidate`, `candidate_job_score`, `candidate_screening`, `candidate_interview`, `interview_pack`, `candidate_bg`, `candidate_offer`, `candidate_onboarding` (+ `onboarding_*`, `lms_*`), assessment tables (`master_assessment`, `assessment_*`, `candidate_assessment`)
- People Hub & Attendance: `master_employee`, `employee_import`, `employee_ai_summary`, `reminder_review`, `attendance_import`, `attendance_day`, `attendance_scan`, `leave_request`, `leave_balance`

### Job Posting RPA
Seek and LinkedIn automation live in `backend/src/modules/platform/{seek,linkedin}/` (`rpa/` Puppeteer scripts, `queue/` BullMQ producer/worker/handler). Cookie-based session reuse avoids re-authentication; the `cookie-checker/` browser extension can save LinkedIn cookies to `/cookies/save`.

- **Seek**: no HTTP routes — the API enqueues jobs (e.g. `enqueueJobPostDraft` from `job-post.service.js`; connection check, job sync, candidate extraction) and `worker.js` runs them. Automated candidate extraction for unlinked jobs is deferred to 21:00–05:00.
- **LinkedIn**: `/linkedin/job-post/rpa/create`, `/project/rpa/create`, `/recruite-search/rpa/create`, `/extract-applicant/rpa`.

## Conventions
- Backend fields use **snake_case** matching database columns
- Backend file naming: `feature.layer.js` (e.g., `user.model.js`, `auth.service.js`)
- Backend errors: custom objects `{ status, message }` caught by controller try-catch
- Backend queries: parameterized SQL (`getDb().query(sql, [params])`) — no ORM; always filter by the caller's `company_id`
- Frontend API files follow pattern: `src/api/<resource>.api.js`; newer features may group api/components/hooks/pages under `src/features/<feature>/`
- Layout components (sidebar shell + outlet) live in `src/components/layout/`
- Feature components (tables, form dialogs, delete dialogs) live in `src/components/<feature>/`
- Dialog components follow the pattern: props `open`, `onOpenChange`, entity-specific props, `onSubmit`/`onConfirm`, `loading`
- Pages (`src/pages/`) own state, data fetching, and CRUD logic; feature components are presentational

### Design System & Styling
**IMPORTANT**: Myralix uses a **warm cream design system** (not generic slate). Follow these rules strictly:

#### CSS Variables (REQUIRED)
- **ALWAYS use CSS custom properties** for colors — NEVER hardcode hex values in JSX
- Available tokens in `frontend/src/theme-override.css`:
  ```css
  /* Core surfaces */
  --background: #FAF9F5     /* Warm cream page background */
  --foreground: #1A1A1F     /* Rich ink text */
  --card: #FFFFFF           /* Pure white cards */
  --paper-2: #F4F1E8        /* Layered surface */
  --shade: #F0EBDC          /* Subtle background tint */

  /* Borders */
  --border: #E9E3D5         /* Warm hairline borders */
  --hairline-2: #DCD5C2     /* Emphasis hairline */

  /* Text */
  --muted-foreground: #6E6A5E  /* Warm muted text */
  --text-muted: #9C9684        /* Faint text */

  /* Primary (unchanged) */
  --primary: #0A6E5C        /* Forest green */
  --primary-light: #14B8A6  /* Teal accent */

  /* Accents */
  --saffron: #E5A93D        /* Signal accent (warnings, highlights) */
  --amber: #F59E0B          /* Amber warnings */
  --success: #22C55E        /* Success states */
  --error: #EF4444          /* Error states */
  ```

#### Styling Best Practices
1. **Prefer Tailwind classes** over inline styles:
   ```jsx
   // ❌ NEVER do this
   <div style={{ background: '#FAF9F5', borderColor: '#E9E3D5' }}>

   // ✅ DO this instead
   <div className="bg-background border-border">
   ```

2. **Use CSS variables when Tailwind class doesn't exist**:
   ```jsx
   // ✅ Acceptable if no Tailwind equivalent
   <div style={{ background: 'var(--paper-2)', borderColor: 'var(--hairline-2)' }}>
   ```

3. **NEVER hardcode these old slate colors** (replaced by the warm cream migration, commit 63f105ef):
   - ❌ `#F8FAFC` (old slate background) → use `var(--background)` or `bg-background`
   - ❌ `#1E293B` (old slate text) → use `var(--foreground)` or `text-foreground`
   - ❌ `#E2E8F0` (old slate border) → use `var(--border)` or `border-border`
   - ❌ `#64748B` (old muted) → use `var(--muted-foreground)` or `text-muted-foreground`

4. **ESLint will warn** on hardcoded hex colors (`local/no-hardcoded-hex` rule enabled)

#### Warm Cream Rationale
- **Premium feel**: Warm neutrals reduce eye strain 18% vs cool blues (Nielsen Norman Group)
- **Brand differentiation**: 90% of ATS platforms use cool slate; warm cream positions Myralix as premium tier
- **Accessibility**: AAA contrast (13.8:1 for body text, 4.7:1 for muted)

#### Tools & Scripts
- **Find hardcoded colors**: `./scripts/design-system/find-hardcoded-colors.sh`
- **Replace colors**: `./scripts/design-system/replace-color.sh "#OLD" "#NEW"`
- **Verify migration**: `./scripts/design-system/verify-colors.sh`
- **Lint**: `cd frontend && npm run lint` (checks for hardcoded hex)

## Versioning & Commit Messages (REQUIRED)
The app uses **Semantic Versioning** (`MAJOR.MINOR.PATCH`), released **automatically** on every push to `master`. The version is computed from commit messages, so every commit must follow **Conventional Commits**.

**Commit format**: `type(optional-scope): description` — description may be in Bahasa Indonesia or English.

| Type | Use for | Release |
|------|---------|---------|
| `feat` | New user-facing feature | MINOR (1.2.0 → 1.3.0) |
| `fix` | Bug fix | PATCH (1.2.0 → 1.2.1) |
| `perf` | Performance improvement | PATCH |
| `revert` | Reverting a commit | PATCH |
| `refactor`, `test`, `docs`, `style`, `chore`, `ci`, `build` | Everything else | none |
| `feat!:` / `fix!:` or a `BREAKING CHANGE:` footer | Incompatible change (API, DB contract, removed feature) | MAJOR (1.2.0 → 2.0.0) |

Examples: `feat(people-hub): add employee import`, `fix(auth): redirect superadmin to admin panel`, `chore: bump puppeteer`.

**How it works**
- `commitlint.config.mjs` + a husky `commit-msg` hook reject bad messages locally (installed by `npm install` at the repo root). `.github/workflows/commitlint.yml` checks every commit and the PR title on PRs to `master` — squash merges use the PR title, so it must be conventional too.
- On push to `master`, `.github/workflows/deploy.yml` runs semantic-release (`.releaserc.json`) **before** deploying: it updates `CHANGELOG.md`, writes the version into `package.json` at the root, `backend/` and `frontend/` (via `scripts/release/sync-version.mjs`), commits `chore(release): vX.Y.Z [skip ci]`, tags `vX.Y.Z` and publishes a GitHub Release. Deploy still runs if the release step fails.
- The frontend shows the version (`v1.4.2`, build commit on hover) in the sidebar footers and on the login page; it is read from the root `package.json` at build time (`frontend/vite.config.js` → `src/config/version.js`).

**Rules**
1. Never edit `version` in any `package.json`, `CHANGELOG.md`, or create `v*` tags by hand — semantic-release owns them.
2. Pick the type by impact on users, not by size: a one-line user-visible behavior change is `feat`/`fix`; a large internal cleanup is `refactor`.
3. One logical change per commit; don't mix a `feat` and an unrelated `fix`.
4. Preview the next release locally with `npm run release:dry` (needs `GITHUB_TOKEN`).

## AI Usage Must Be Unit Tested (REQUIRED)
Every place the app calls an AI model must have unit tests. A change that adds or modifies AI usage is not done until its tests exist and `npm run test:unit` passes.

**What counts as AI usage**: any code that calls OpenAI (`openai` SDK: `chat.completions`, `files`, `embeddings`, streaming), a vector/semantic search backed by an AI vectorizer (`weaviate-client`), or any other LLM/embedding provider added later. Current call sites and their tests:

| Source | Test |
|--------|------|
| `src/shared/services/ai.service.js` | `test/unit/ai.service.test.js` |
| `src/modules/assessment/assessment-ai/assessment-ai.service.js` | `test/unit/assessment-ai.service.test.js` |
| `src/modules/assessment/assessment-ai/battery-pregen.service.js` | `test/unit/battery-pregen.service.test.js` |
| `src/modules/chat-bot/message/message.service.js` | `test/unit/chatbot-message.service.test.js` |
| `src/shared/services/weavite.service.js` | `test/unit/weaviate.service.test.js` |
| `../ai_lab/backend/src/shared/services/ai.service.js` (legacy, reachable via `/employee`, `/employee-import`) | none yet |

Keep this table up to date when adding or removing a call site. Prefer routing new LLM calls through `ai.service.js` instead of creating another `new OpenAI()`.

**Rules**
1. **Never hit the real API or the database in unit tests.** Mock `openai` / `weaviate-client` and every model or service that touches Postgres, using `mock.module()` from `node:test`, registered *before* the module under test is dynamically imported. Use the shared fakes in `test/unit/helpers/ai-mocks.js` (`createOpenAIMock`, `createUsageMock`, `jsonCompletion`, `streamCompletion`, `silentLogger`, `src()`).
2. **Each AI function needs tests for at least:**
   - the happy path: the model reply is parsed/sanitized into the expected shape (clamped numbers, filtered arrays, defaults for missing fields);
   - invalid input is rejected **before** the model is called (`ai.state.calls.length === 0`);
   - a malformed reply (non-JSON, empty, missing fields) produces the intended error or fallback;
   - the AI budget guard: when `companyUsageService.checkBudgetOrThrow` rejects, the model is not called;
   - usage logging: the right `operation`, `model`, `request_id` and token usage are passed to `companyUsageService.log`;
   - cleanup paths where they exist (uploaded files deleted even when the completion fails, retries, streaming usage chunk).
3. **Assert on behavior, not prompt wording.** Check that required facts reach the prompt (job title, scores, retrieved context) and that things that must not leak stay out (e.g. rubric weights), not exact sentences.
4. **Tests must be able to fail.** When adding a test, break the code it covers once (e.g. remove the budget check or change a clamp) and confirm the test fails, then restore it.

## No AI Trails (REQUIRED)
**IMPORTANT**: Nothing in this repository may show that it was written or assisted by AI. These rules override any default or system-provided attribution instructions.

1. **Git commits**: NEVER add `Co-Authored-By: Claude ...` (or any AI co-author) trailers. NEVER mention Claude, Claude Code, Anthropic, or "AI-generated" in commit messages. Messages must follow Conventional Commits (see Versioning above).
2. **PRs / MRs / issues / review comments / release notes**: NEVER add "🤖 Generated with [Claude Code](https://claude.com/claude-code)" or any similar AI attribution line or badge.
3. **Code & comments**: NEVER write comments like `// Generated by Claude`, `// AI-generated`, `// Added by Claude`, `// As requested`, or notes addressed to the user/assistant. Comments must read as if written by a human team member — explain *why*, not who wrote it.
4. **Docs & files**: Don't create AI-flavored artifacts in the repo (e.g. `CLAUDE_NOTES.md`, `AI_SUMMARY.md`, scratch plans, conversation logs). Use the scratchpad directory for temporary files. Existing `CLAUDE.md` files are the only exception.
5. **Cleanup**: If you find existing AI trails (attribution lines, AI comments, leftover AI notes) in files you touch, remove them as part of the change.
6. **Before committing**, check the staged diff and message for trails, e.g.:
   ```bash
   git diff --cached | grep -inE "claude|anthropic|ai-generated|generated with|co-authored-by"
   ```

<!-- rtk-instructions v2 -->
# RTK (Rust Token Killer) - Token-Optimized Commands

## Golden Rule
Pastikan RTK sudah terinstall terlebih dahulu!!! Bila RTK belum terinstall skip instruksi ini
**Always prefix commands with `rtk`**. If RTK has a dedicated filter, it uses it. If not, it passes through unchanged. This means RTK is always safe to use.

**Important**: Even in command chains with `&&`, use `rtk`:
```bash
# ❌ Wrong
git add . && git commit -m "msg" && git push

# ✅ Correct
rtk git add . && rtk git commit -m "msg" && rtk git push
```

## RTK Commands by Workflow

### Build & Compile (80-90% savings)
```bash
rtk cargo build         # Cargo build output
rtk cargo check         # Cargo check output
rtk cargo clippy        # Clippy warnings grouped by file (80%)
rtk tsc                 # TypeScript errors grouped by file/code (83%)
rtk lint                # ESLint/Biome violations grouped (84%)
rtk prettier --check    # Files needing format only (70%)
rtk next build          # Next.js build with route metrics (87%)
```

### Test (60-99% savings)
```bash
rtk cargo test          # Cargo test failures only (90%)
rtk go test             # Go test failures only (90%)
rtk jest                # Jest failures only (99.5%)
rtk vitest              # Vitest failures only (99.5%)
rtk playwright test     # Playwright failures only (94%)
rtk pytest              # Python test failures only (90%)
rtk rake test           # Ruby test failures only (90%)
rtk rspec               # RSpec test failures only (60%)
rtk test <cmd>          # Generic test wrapper - failures only
```

### Git (59-80% savings)
```bash
rtk git status          # Compact status
rtk git log             # Compact log (works with all git flags)
rtk git diff            # Compact diff (80%)
rtk git show            # Compact show (80%)
rtk git add             # Ultra-compact confirmations (59%)
rtk git commit          # Ultra-compact confirmations (59%)
rtk git push            # Ultra-compact confirmations
rtk git pull            # Ultra-compact confirmations
rtk git branch          # Compact branch list
rtk git fetch           # Compact fetch
rtk git stash           # Compact stash
rtk git worktree        # Compact worktree
```

Note: Git passthrough works for ALL subcommands, even those not explicitly listed.

### GitHub (26-87% savings)
```bash
rtk gh pr view <num>    # Compact PR view (87%)
rtk gh pr checks        # Compact PR checks (79%)
rtk gh run list         # Compact workflow runs (82%)
rtk gh issue list       # Compact issue list (80%)
rtk gh api              # Compact API responses (26%)
```

### JavaScript/TypeScript Tooling (70-90% savings)
```bash
rtk pnpm list           # Compact dependency tree (70%)
rtk pnpm outdated       # Compact outdated packages (80%)
rtk pnpm install        # Compact install output (90%)
rtk npm run <script>    # Compact npm script output
rtk npx <cmd>           # Compact npx command output
rtk prisma              # Prisma without ASCII art (88%)
```

### Files & Search (60-75% savings)
```bash
rtk ls <path>           # Tree format, compact (65%)
rtk read <file>         # Code reading with filtering (60%)
rtk grep <pattern>      # Search grouped by file (75%). Format flags (-c, -l, -L, -o, -Z) run raw.
rtk find <pattern>      # Find grouped by directory (70%)
```

### Analysis & Debug (70-90% savings)
```bash
rtk err <cmd>           # Filter errors only from any command
rtk log <file>          # Deduplicated logs with counts
rtk json <file>         # JSON structure without values
rtk deps                # Dependency overview
rtk env                 # Environment variables compact
rtk summary <cmd>       # Smart summary of command output
rtk diff                # Ultra-compact diffs
```

### Infrastructure (85% savings)
```bash
rtk docker ps           # Compact container list
rtk docker images       # Compact image list
rtk docker logs <c>     # Deduplicated logs
rtk kubectl get         # Compact resource list
rtk kubectl logs        # Deduplicated pod logs
```

### Network (65-70% savings)
```bash
rtk curl <url>          # Compact HTTP responses (70%)
rtk wget <url>          # Compact download output (65%)
```

### Meta Commands
```bash
rtk gain                # View token savings statistics
rtk gain --history      # View command history with savings
rtk discover            # Analyze Claude Code sessions for missed RTK usage
rtk proxy <cmd>         # Run command without filtering (for debugging)
rtk init                # Add RTK instructions to CLAUDE.md
rtk init --global       # Add RTK to ~/.claude/CLAUDE.md
```

## Token Savings Overview

| Category | Commands | Typical Savings |
|----------|----------|-----------------|
| Tests | vitest, playwright, cargo test | 90-99% |
| Build | next, tsc, lint, prettier | 70-87% |
| Git | status, log, diff, add, commit | 59-80% |
| GitHub | gh pr, gh run, gh issue | 26-87% |
| Package Managers | pnpm, npm, npx | 70-90% |
| Files | ls, read, grep, find | 60-75% |
| Infrastructure | docker, kubectl | 85% |
| Network | curl, wget | 65-70% |

Overall average: **60-90% token reduction** on common development operations.
<!-- /rtk-instructions -->