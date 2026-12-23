# Myralix

Multi-app HR platform: **Smart Recruitment** (ATS), **People Hub** and **Attendance Intelligence**. The repository holds three deployable parts:

| Part | Folder | Stack | Local dev | Production |
|------|--------|-------|-----------|------------|
| **Portal backend** | `backend/` (+ `worker.js`) | Express 5, PostgreSQL, Redis/BullMQ, Weaviate, OpenAI, Puppeteer | `:3000` | pm2 `ats-backend` + `ats-worker`, served at `/portal/api` |
| **Portal frontend** | `frontend/` | React 19, Vite 7, Tailwind 4, Shadcn UI | `:5173/portal/` | static build in `/var/www/html/portal`, served at `/portal` |
| **Landing page** | `landing/frontend/` + `landing/backend/` | React + Vite / Express 5 | `:5174` / `:3001` | static build in `/var/www/html/landing` at `/`, API at `/api` |

Supporting folders:
- `ai_lab/` — the standalone prototype where People Hub and Attendance were first built (own database, `AI_LAB_DATABASE_URL`). Both apps now run from `backend/src/modules` on the main database; the portal backend still imports two legacy AI Lab routers (`backend/src/shared/ai-lab.js`), so `ai_lab/backend` dependencies must be installed for the backend to start.
- `cookie-checker/` — browser extension that saves LinkedIn session cookies for the RPA (not deployed by `deploy.sh`).
- `landing/landing.conf`, `landing/landing-le-ssl.conf` — the Apache vhost for the production server (landing at `/`, portal at `/portal`).

See [DEPLOYMENT.md](DEPLOYMENT.md) for how production runs, and `CLAUDE.md` / `frontend/CLAUDE.md` for architecture and coding conventions.

## First-time setup

```bash
git clone https://github.com/rezaridwansyahh/ai-ats.git
cd ai-ats

# 1. REQUIRED — installs the git hook that checks commit messages
npm install

# 2. Dependencies
(cd backend && npm install)
(cd ai_lab/backend && npm install)   # the portal backend imports two legacy AI Lab routers
(cd frontend && npm install)
(cd landing/backend && npm install)
(cd landing/frontend && npm install)
```

Step 1 is easy to miss and matters: it activates the `commit-msg` hook. Without it, a badly formatted commit still gets deployed, but it won't bump the version or show up in the changelog.

### Services

PostgreSQL must run locally. Redis (job queues) and Weaviate (semantic search) run from Docker:

```bash
docker compose up -d   # redis :6379, weaviate :8080 (reads OPENAI_API_KEY from backend/.env.dev)
```

### Environment files

Ask the team for the values. None of these files are committed.

| File | Used by | Minimum keys |
|------|---------|--------------|
| `backend/.env.dev` | portal backend + worker | `DATABASEURL`, `JWT_SECRET`, `ENCRYPTION_KEY`, `OPENAI_API_KEY`; optional `RECAPTCHA_SITE_KEY` / `RECAPTCHA_SECRET_KEY`, `AI_LAB_DATABASE_URL`, `REDIS_*`, `WEAVIATE_*`, `SMTP_*` |
| `frontend/.env` | portal frontend | `VITE_API_BASE_URL=http://localhost:3000` (see `frontend/.env.example`) |
| `landing/backend/.env.dev` | landing backend | `DATABASEURL`, `PORT=3001`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, `SMTP_PASSWORD` |
| `landing/frontend/.env` | landing frontend | `VITE_API_BASE_URL=http://localhost:3001` |

The reCAPTCHA keys live **only** in `backend/.env.dev`; the landing backend reads those two keys from there. The landing backend's `DATABASEURL`, `JWT_SECRET` and `SMTP_*` are its own and may differ from the portal's.

### Database

```bash
cd backend && node src/db/run-script.js   # drops & recreates the schema, then seeds
```

Seeded logins: `user1@example.com` / `pass1` (company admin), `superadmin@example.com` / `adminpass`.

## Running locally

**Portal** — backend (`:3000`) and frontend (`:5173`) together:

```bash
./dev.sh
```

Open http://localhost:5173/portal/login. Background jobs (Seek/LinkedIn RPA, CV parsing, match rescoring) only run when the worker is started too:

```bash
cd backend && NODE_ENV=development node worker.js
```

**Landing page** — in two terminals:

```bash
cd landing/backend && npm run dev    # :3001
cd landing/frontend && npm run dev   # Vite picks the next free port (:5174 when the portal is running)
```

Routes: `/` (English), `/id` (Bahasa Indonesia), `/login` + `/admin` (demo-request admin panel).

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) — the version number is computed from them:

| Prefix | Use for | Version bump |
|--------|---------|--------------|
| `feat:` | new feature | minor — 1.2.0 → 1.3.0 |
| `fix:` | bug fix | patch — 1.2.0 → 1.2.1 |
| `feat!:` / `fix!:` | breaking change | major — 1.2.0 → 2.0.0 |
| `refactor:` `test:` `docs:` `chore:` `ci:` `build:` `style:` `perf:` | everything else (`perf` bumps patch) | none |

Examples: `feat(people-hub): tambah import karyawan`, `fix(landing): validasi form demo`. Descriptions can be in Bahasa Indonesia or English.

## Pushing and deploying

Team members can push straight to `master`. **Every push to `master` releases and deploys all three parts to production automatically:**

1. The version is bumped from the new commits, `CHANGELOG.md` is updated, and a `vX.Y.Z` tag + GitHub Release are created.
2. The production server pulls the code, applies database migrations, restarts the portal backend and worker, rebuilds the portal frontend, then restarts the landing backend and rebuilds the landing frontend. Details in [DEPLOYMENT.md](DEPLOYMENT.md).

So only push to `master` what is ready for users. For bigger changes, push a branch and open a PR — PRs also get the commit-message check on GitHub.

Never edit `version` in a `package.json`, `CHANGELOG.md`, or create `v*` tags by hand; the release job owns them. Superadmins can see every release and commit under **Admin → Changelog**.

## Tests

```bash
cd backend && npm run test:unit   # offline, no database
cd backend && npm test            # includes DB integration tests (needs backend/.env.dev)
```

The frontends and the landing backend have no test suite; run `npm run lint` in `frontend/` and `landing/frontend/`.

Every place the app calls an AI model must have unit tests — see `CLAUDE.md` for the rules and the rest of the conventions (architecture, design system, RBAC).
