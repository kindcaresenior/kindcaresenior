#!/usr/bin/env bash
# Deploys the Laravel API (api/) to Hostinger over SSH/rsync.
# First time on a server: run deploy/api/setup.sh instead (it calls this script).
#
# Usage: deploy/api/deploy.sh [--dry-run]
#   --dry-run  only lists what rsync would send or delete; changes nothing.
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/lib.sh"

DRY_RUN=false
[ "${1:-}" = "--dry-run" ] && DRY_RUN=true

REVISION="$(git -C "$ROOT_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
if [ -n "$(git -C "$ROOT_DIR" status --porcelain -- api 2>/dev/null)" ]; then
  echo "⚠️  api/ has uncommitted changes: they will be deployed as they are on disk."
fi

echo "🚀 Deploying the KindCareSenior API ($REVISION) to $API_DOMAIN"

RSYNC_FLAGS=(-az --delete --exclude-from="$DEPLOY_DIR/api/rsync-exclude.txt" -e "$SSH_CMD")
if $DRY_RUN; then
  echo "🔎 Dry run: nothing will be changed."
  rsync "${RSYNC_FLAGS[@]}" --dry-run --itemize-changes "$ROOT_DIR/api/" "$REMOTE:$API_APP_DIR/"
  exit 0
fi

if ! remote "test -f $(printf '%q' "$API_APP_DIR/.env")"; then
  echo "❌ $API_APP_DIR/.env does not exist on the server. Run deploy/api/setup.sh first." >&2
  exit 1
fi

echo "⏸️  Maintenance mode on"
remote_script "$API_APP_DIR" "$PHP_BIN" <<'EOF'
set -e
cd "$1"
if [ -f vendor/autoload.php ] && ! "$2" artisan down --retry=15; then
  echo "❌ Could not enable maintenance mode. Deployment aborted before rsync or migrations." >&2
  exit 1
fi
EOF

echo "📦 Sending files (rsync)"
rsync "${RSYNC_FLAGS[@]}" "$ROOT_DIR/api/" "$REMOTE:$API_APP_DIR/"

echo "⚙️  Composer, migrations and caches"
remote_script "$API_APP_DIR" "$PHP_BIN" "$COMPOSER_BIN" "$REVISION" <<'EOF'
set -euo pipefail
cd "$1"
PHP="$2"
COMPOSER="$3"

# Runtime folders that rsync does not create (their contents are excluded).
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions \
  storage/framework/views storage/logs bootstrap/cache public/images/avatar

# Hostinger disables proc_open, which Composer needs to run the post-install
# scripts (@php artisan package:discover): skip them and run the step directly.
"$COMPOSER" install --no-dev --optimize-autoloader --no-interaction --no-progress --no-scripts
"$PHP" artisan package:discover --ansi
"$PHP" artisan migrate --force
"$PHP" artisan optimize:clear
"$PHP" artisan optimize
"$PHP" artisan queue:restart
echo "$4" > REVISION
"$PHP" artisan up
EOF

echo "✅ API deployed: https://$API_DOMAIN/api/health"
