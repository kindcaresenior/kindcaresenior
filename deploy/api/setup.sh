#!/usr/bin/env bash
# First publication of the API on a Hostinger website. Safe to run again: it
# never overwrites the server .env and only seeds when asked.
#
# Usage: deploy/api/setup.sh [--seed]
#   --seed  runs ProductionSeeder (roles, first facility and admin). Use it ONCE.
#
# Steps:
#   1. checks PHP (>= 8.3) and the extensions on the server;
#   2. uploads api/.env.production as the server .env (only when there is none yet);
#   3. runs deploy/api/deploy.sh (files, composer, migrations, caches);
#   4. points the website's public_html to the app's public/ folder;
#   5. optionally seeds, and generates today's medication doses;
#   6. prints the cron commands to add in hPanel.
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/lib.sh"

SEED=false
[ "${1:-}" = "--seed" ] && SEED=true
ENV_FILE="$ROOT_DIR/api/.env.production"

echo "🔍 Checking PHP on the server"
remote_script "$PHP_BIN" <<'EOF'
set -e
"$1" -v | head -1
"$1" -r 'exit(version_compare(PHP_VERSION, "8.3.0", ">=") ? 0 : 1);' \
  || { echo "❌ PHP 8.3 or newer is required. Pick it in hPanel → Advanced → PHP Configuration." >&2; exit 1; }
missing=""
for ext in pdo_mysql bcmath gd mbstring openssl fileinfo tokenizer xml ctype curl; do
  "$1" -m | grep -qix "$ext" || missing="$missing $ext"
done
if [ -n "$missing" ]; then
  echo "❌ Missing PHP extensions:$missing" >&2
  exit 1
fi
echo "PHP extensions OK"
EOF

echo "📁 Preparing $API_APP_DIR"
remote "mkdir -p $(printf '%q' "$API_APP_DIR")"

if remote "test -f $(printf '%q' "$API_APP_DIR/.env")"; then
  echo "🔐 The server already has a .env: keeping it."
else
  if [ ! -f "$ENV_FILE" ]; then
    echo "❌ $ENV_FILE not found. Create it from api/.env.example (see TASK-729)." >&2
    exit 1
  fi
  if grep -qE '^APP_DEBUG=true' "$ENV_FILE"; then
    echo "❌ APP_DEBUG=true in $ENV_FILE. Set it to false before publishing." >&2
    exit 1
  fi
  echo "🔐 Uploading api/.env.production as the server .env"
  scp -P "$SSH_PORT" "$ENV_FILE" "$REMOTE:$API_APP_DIR/.env"
  remote "chmod 600 $(printf '%q' "$API_APP_DIR/.env")"
fi

"$DEPLOY_DIR/api/deploy.sh"

echo "🔗 Pointing public_html to the app's public/ folder"
remote_script "$API_DOMAIN_DIR" "$(basename "$API_APP_DIR")" <<'EOF'
set -e
cd "$1"
target="$2/public"
if [ -L public_html ]; then
  echo "public_html already is a link to $(readlink public_html)"
elif [ -e public_html ]; then
  backup="public_html.bak-$(date +%Y%m%d%H%M%S)"
  mv public_html "$backup"
  ln -s "$target" public_html
  echo "public_html moved to $backup and replaced by a link to $target"
else
  ln -s "$target" public_html
  echo "public_html created as a link to $target"
fi
EOF

remote_script "$API_APP_DIR" "$PHP_BIN" "$SEED" <<'EOF'
set -e
cd "$1"
if [ "$3" = "true" ]; then
  echo "🌱 Seeding roles, first facility and admin (ProductionSeeder)"
  "$2" artisan db:seed --class=ProductionSeeder --force
fi
echo "💊 Generating today's upcoming medication doses"
"$2" artisan medications:generate-schedule --upcoming-only
EOF

PHP_PATH="$(remote "command -v $(printf '%q' "$PHP_BIN")")"
cat <<EOF

✅ API ready: https://$API_DOMAIN/api/health

Add these two cron jobs in hPanel → Advanced → Cron Jobs (Custom).
The queue needs its own entry: Hostinger disables proc_open, so the scheduler
cannot start a worker process.

  Every 5 minutes (*/5 * * * *, aligned to :00, :05…: every scheduled task
  today runs on a multiple of 5 minutes):
  $PHP_PATH $API_APP_DIR/artisan schedule:run >> /dev/null 2>&1

  Every 2 minutes (*/2 * * * *):
  $PHP_PATH $API_APP_DIR/artisan queue:work --stop-when-empty --tries=3 --max-time=55 >> /dev/null 2>&1

EOF
