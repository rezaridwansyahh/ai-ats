# Myralix

Multi-app HR platform: **Smart Recruitment** (ATS), with **People Hub** and **Attendance Intelligence** on the way. Express + PostgreSQL backend in `backend/`, React + Vite frontend in `frontend/`.

## First-time setup

```bash
git clone https://github.com/rezaridwansyahh/ai-ats.git
cd ai-ats

# 1. REQUIRED — installs the git hook that checks commit messages
npm install

# 2. App dependencies
(cd backend && npm install)
(cd frontend && npm install)
```

Step 1 is easy to miss and matters: it activates the `commit-msg` hook. Without it, a badly formatted commit still gets deployed, but it won't bump the version or show up in the changelog.

Then:

1. Create `backend/.env.dev` (ask the team for the values; at least `DATABASEURL`, `JWT_SECRET`, `ENCRYPTION_KEY`, `OPENAI_API_KEY`) and `frontend/.env` with `VITE_API_BASE_URL=http://localhost:3000`.
2. Create a local PostgreSQL database and load schema + seed data:
   ```bash
   cd backend && node src/db/run-script.js
   ```
3. Start backend (`:3000`) and frontend (`:5173`) together:
   ```bash
   ./dev.sh
   ```
   Open http://localhost:5173/portal/login. Seeded logins: `user1@example.com` / `pass1` (company admin), `superadmin@example.com` / `adminpass`.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) — the version number is computed from them:

| Prefix | Use for | Version bump |
|--------|---------|--------------|
| `feat:` | new feature | minor — 1.2.0 → 1.3.0 |
| `fix:` | bug fix | patch — 1.2.0 → 1.2.1 |
| `feat!:` / `fix!:` | breaking change | major — 1.2.0 → 2.0.0 |
| `refactor:` `test:` `docs:` `chore:` `ci:` `build:` `style:` `perf:` | everything else (`perf` bumps patch) | none |

Examples: `feat(people-hub): tambah import karyawan`, `fix(auth): redirect superadmin ke admin panel`. Descriptions can be in Bahasa Indonesia or English.

## Pushing and deploying

Team members can push straight to `master`. **Every push to `master` releases and deploys to production automatically:**

1. The version is bumped from the new commits, `CHANGELOG.md` is updated, and a `vX.Y.Z` tag + GitHub Release are created.
2. The production server pulls the code, applies database migrations, restarts the backend and rebuilds the frontend.

So only push to `master` what is ready for users. For bigger changes, push a branch and open a PR — PRs also get the commit-message check on GitHub.

Never edit `version` in a `package.json`, `CHANGELOG.md`, or create `v*` tags by hand; the release job owns them. Superadmins can see every release and commit under **Admin → Changelog**.

## Tests

```bash
cd backend && npm run test:unit   # offline, no database
```

Every place the app calls an AI model must have unit tests — see `CLAUDE.md` for the rules and the rest of the conventions (architecture, design system, RBAC).
