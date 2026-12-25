#!/bin/bash
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
LANDING_LOG="/tmp/landing-backend.log"

# Colors
GREEN='\033[0;32m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m'

log()  { echo -e "${GREEN}[deploy]${NC} $1"; }
info() { echo -e "${CYAN}[deploy]${NC} $1"; }
err()  { echo -e "${RED}[deploy]${NC} $1"; exit 1; }

# ── Helpers ──
install_and_build() {
  local dir="$1" label="$2"
  log "$label — installing dependencies..."
  cd "$dir" && npm install
  log "$label — building..."
  npm run build
}

deploy_to_webroot() {
  local src="$1" dest="$2" label="$3"
  log "$label — syncing to $dest..."
  sudo rsync -a --delete "$src/" "$dest/"
}

check_syntax() {
  local dir="$1" label="$2"
  log "$label — checking syntax..."
  find "$dir" -path "$dir/node_modules" -prune -o -name "*.js" -print0 \
    | xargs -0 -n1 node --check
  log "$label — syntax OK."
}

# pm2 reports "online" even when an ESM app failed to load, so check that the
# app really answers HTTP. Any status below 500 counts (401/404 are fine).
wait_for_http() {
  local url="$1" label="$2" tries="${3:-30}" code i
  log "$label — waiting for $url..."
  for ((i = 1; i <= tries; i++)); do
    code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$url" || true)
    if [[ "$code" =~ ^[1-4][0-9][0-9]$ ]]; then
      log "$label — healthy (HTTP $code)."
      return 0
    fi
    sleep 1
  done
  return 1
}

restart_node_process() {
  local dir="$1" label="$2" logfile="$3"
  local pid
  pid=$(pgrep -f "node $dir/app.js" 2>/dev/null || true)
  if [ -n "$pid" ]; then
    log "$label — stopping (PID: $pid)..."
    kill "$pid" 2>/dev/null || true
    sleep 1
  fi
  cd "$dir"
  log "$label — starting..."
  nohup node app.js > "$logfile" 2>&1 &
  log "$label — running (PID: $!)"
}

# ══════════════════════════════════════
#  DEPLOY ALL
# ══════════════════════════════════════

echo ""
info "========== PULLING LATEST CODE =========="
cd "$ROOT_DIR"
log "Running git pull origin master..."
git pull origin master
log "Code updated."

echo ""
info "========== DATABASE MIGRATIONS =========="
# Applied before the backend restarts, so new code never runs against an old
# schema. List only idempotent migrations (IF NOT EXISTS / ON CONFLICT) — they
# run on every deploy. If one fails, set -e stops the deploy and the running
# backend is left untouched.
MIGRATIONS=(
  "029_multi_app.sql"
  "030_people_hub_active.sql"
  "031_people_hub_tables.sql"
  "032_job_status_closed.sql"
)
command -v psql > /dev/null || err "psql not found — install postgresql-client on this server."
# Same env file the backend loads (see backend/src/config/env.js).
ENV_FILE="$ROOT_DIR/backend/.env.dev"
DB_URL=$(grep -E '^DATABASEURL=' "$ENV_FILE" | head -1 | cut -d= -f2- | sed -e 's/^["'\'']//' -e 's/["'\'']$//')
[ -n "$DB_URL" ] || err "DATABASEURL missing in $ENV_FILE"
for m in "${MIGRATIONS[@]}"; do
  log "Applying $m..."
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$ROOT_DIR/backend/src/db/migrations/$m"
done
log "Migrations applied."

echo ""
info "========== PORTAL BACKEND =========="
log "Installing dependencies..."
cd "$ROOT_DIR/backend" && npm install --production
check_syntax "$ROOT_DIR/backend" "Portal backend"
# The portal backend imports routers from ai_lab/backend (src/shared/ai-lab.js),
# which resolve packages from their own node_modules.
log "Installing AI Lab backend dependencies..."
cd "$ROOT_DIR/ai_lab/backend" && npm install --omit=dev
check_syntax "$ROOT_DIR/ai_lab/backend" "AI Lab backend"
cd "$ROOT_DIR/backend"
log "Restarting pm2..."
pm2 restart ats-backend
if ! wait_for_http "http://localhost:3000/api/" "Portal backend"; then
  pm2 logs ats-backend --err --nostream --lines 30 || true
  err "Portal backend is not responding on port 3000 — see the log above."
fi
if pm2 describe ats-worker > /dev/null 2>&1; then
  log "Restarting worker..."
  pm2 restart ats-worker
else
  log "Starting worker (first run)..."
  pm2 start worker.js --name ats-worker
fi
pm2 save
log "Portal backend deployed."

echo ""
info "========== PORTAL FRONTEND =========="
install_and_build "$ROOT_DIR/frontend" "Portal frontend"
deploy_to_webroot "$ROOT_DIR/frontend/dist" "/var/www/html/portal" "Portal frontend"
log "Portal frontend deployed."

echo ""
info "========== LANDING BACKEND =========="
cd "$ROOT_DIR/landing/backend" && npm install --production
check_syntax "$ROOT_DIR/landing/backend" "Landing backend"
restart_node_process "$ROOT_DIR/landing/backend" "Landing backend" "$LANDING_LOG"
log "Landing backend deployed."

echo ""
info "========== LANDING FRONTEND =========="
install_and_build "$ROOT_DIR/landing/frontend" "Landing frontend"
deploy_to_webroot "$ROOT_DIR/landing/frontend/dist" "/var/www/html/landing" "Landing frontend"
log "Landing frontend deployed."

# ── Summary ──
echo ""
info "========== DEPLOY COMPLETE =========="
pm2 status
echo ""
pid=$(pgrep -f "node $ROOT_DIR/landing/backend/app.js" 2>/dev/null || true)
if [ -n "$pid" ]; then
  log "Landing backend: running (PID: $pid)"
else
  echo -e "${RED}[deploy]${NC} Landing backend: not running"
fi
echo ""
