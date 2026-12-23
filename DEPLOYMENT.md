# Deployment Guide

Production runs on one Ubuntu server (`/home/ubuntu/ATS/ai-ats`) behind Apache at `myralix.com`. Every push to `master` triggers `.github/workflows/deploy.yml`:

1. **release** (GitHub-hosted runner) — semantic-release bumps the version, updates `CHANGELOG.md`, tags `vX.Y.Z` and publishes a GitHub Release.
2. **deploy** (self-hosted runner on the server) — runs `./deploy.sh`. It runs even if the release step failed.

## What runs where

```
https://myralix.com/              → /var/www/html/landing     Landing frontend (static)
https://myralix.com/api/*         → localhost:3001/api        Landing backend  (nohup)
https://myralix.com/portal/       → /var/www/html/portal      Portal frontend  (static)
https://myralix.com/portal/api/*  → localhost:3000/api        Portal backend   (pm2: ats-backend)
                                                              Portal worker    (pm2: ats-worker)
```

| Part | Source | Process | Port | Config |
|------|--------|---------|------|--------|
| Portal backend | `backend/app.js` (all apps; imports legacy routers from `ai_lab/backend`) | pm2 `ats-backend` | 3000 | `backend/.env.dev` |
| Portal worker | `backend/worker.js` (Seek/LinkedIn RPA, CV parsing, match rescoring queues) | pm2 `ats-worker` | — | `backend/.env.dev` |
| Portal frontend | `frontend/` → `frontend/dist/` | Apache static, base `/portal/` | — | `frontend/.env` |
| Landing backend | `landing/backend/app.js` | `nohup`, log `/tmp/landing-backend.log` | 3001 | `landing/backend/.env.dev` (+ reCAPTCHA keys from `backend/.env.dev`) |
| Landing frontend | `landing/frontend/` → `landing/frontend/dist/` | Apache static, root `/` | — | `landing/frontend/.env` |

Also needed on the server: PostgreSQL (`localhost:5432`; the legacy `ai_lab` database only for `AI_LAB_DATABASE_URL`), Redis and Weaviate (`docker compose up -d`), `psql` (postgresql-client), PM2, and Node via nvm.

The Apache vhosts are versioned in `landing/landing.conf` (HTTP) and `landing/landing-le-ssl.conf` (HTTPS, Let's Encrypt). `ProxyPass /portal/api` must stay **before** `Alias /portal`. `landing/renew-ssl.sh` renews the certificate and reloads Apache.

## `deploy.sh` (production)

No arguments — it always deploys everything, in this order, and stops at the first error (`set -e`):

1. `git pull origin master`
2. **Database migrations** — applies the files listed in the `MIGRATIONS` array (from `backend/src/db/migrations/`) with `psql`, using `DATABASEURL` from `backend/.env.dev`. Runs before the backend restart so new code never meets an old schema. Only list idempotent migrations (`IF NOT EXISTS`, `ON CONFLICT`): they run on every deploy.
3. **Portal backend** — `npm install --production` in `backend/` and `ai_lab/backend/`, `node --check` on every file, `pm2 restart ats-backend`, then waits for `http://localhost:3000/api/` to answer (pm2 shows "online" even when an ESM import fails). If it doesn't answer, prints the pm2 error log and aborts. Restarts `ats-worker` (starts it on first run) and `pm2 save`.
4. **Portal frontend** — `npm install && npm run build`, then `rsync --delete` of `frontend/dist/` to `/var/www/html/portal`.
5. **Landing backend** — `npm install --production`, syntax check, kills the old `node …/landing/backend/app.js` and starts a new one with `nohup`.
6. **Landing frontend** — `npm install && npm run build`, then `rsync --delete` to `/var/www/html/landing`.

### Adding a migration

1. Put the file in `backend/src/db/migrations/` and make it idempotent.
2. Add its name to `MIGRATIONS` in `deploy.sh`.
3. Also reflect the change in `backend/src/db/setup.sql` so fresh databases match.

## Other scripts

| Script | What it does |
|--------|--------------|
| `./deploy-dev.sh` | Like `deploy.sh`, but **resets the database** (`node src/db/run-script.js`: drop schema → seed) after asking for confirmation. Runs no migrations and no health check. Never use it on production data. |
| `./deploy frontend.sh` | Rebuilds and syncs the portal frontend only. No `git pull`. |
| `./backup-db.sh` | `pg_dump` of the portal database into `backend/backups/`, keeps 7 days. Meant for cron (every 3 hours). |
| `./dev.sh` | Local development only (portal backend + frontend). |

## First-time server setup

```bash
# 1. Tools
npm install -g pm2
sudo apt install postgresql-client

# 2. Env files (see README.md for the keys)
#    backend/.env.dev, frontend/.env, landing/backend/.env.dev, landing/frontend/.env

# 3. Redis + Weaviate
docker compose up -d

# 4. Database (creates the schema and seeds — only on an empty database)
cd backend && npm install && node src/db/run-script.js

# 5. Register the portal backend with pm2 (deploy.sh only restarts it)
pm2 start app.js --name ats-backend && pm2 save

# 6. Apache
sudo cp landing/landing.conf landing/landing-le-ssl.conf /etc/apache2/sites-available/
sudo a2enmod proxy proxy_http rewrite ssl && sudo a2ensite landing landing-le-ssl
sudo systemctl reload apache2

# 7. Deploy everything
./deploy.sh
```

`ats-worker` is created by `deploy.sh` on its first run.

## Monitoring

```bash
pm2 status
pm2 logs ats-backend          # portal backend
pm2 logs ats-worker           # queues / RPA
tail -f /tmp/landing-backend.log
pgrep -af "landing/backend/app.js"

# Portal backend Winston logs
tail -f ~/logs/error.log ~/logs/combined.log

# Apache
tail -f /var/log/apache2/landing-error.log
```

### Manual restarts

```bash
pm2 restart ats-backend ats-worker

pkill -f "node .*/landing/backend/app.js"
cd landing/backend && nohup node app.js > /tmp/landing-backend.log 2>&1 &
```
