#!/usr/bin/env bash
# Builds the Vue SPA (web/) on this machine and publishes web/dist to the
# frontend website's public_html over SSH/rsync. Hostinger does not build it.
#
# Usage: deploy/web/deploy.sh [--dry-run]
#   --dry-run  builds, then only lists what rsync would send or delete.
set -euo pipefail

source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/lib.sh"

: "${WEB_DOMAIN:?WEB_DOMAIN is not set in $CONFIG_FILE}"

DRY_RUN=false
[ "${1:-}" = "--dry-run" ] && DRY_RUN=true

API_URL="${VITE_API_URL:-https://$API_DOMAIN/api}"
# Absolute og:url and og:image of link previews (TASK-752).
PUBLIC_URL="${VITE_PUBLIC_URL:-https://$WEB_DOMAIN}"
# Only export configured values so web/.env still applies otherwise.
if [ -n "${VITE_REPOSITORY_URL:-}" ]; then
  export VITE_REPOSITORY_URL
fi
if [ -n "${VITE_SOURCE_CODE_URL:-}" ]; then
  export VITE_SOURCE_CODE_URL
fi
# Identification and contacts in the Privacy Policy (TASK-754b).
for name in VITE_PRIVACY_CONTROLLER_NAME VITE_PRIVACY_CONTACT_EMAIL VITE_PRIVACY_DPO_NAME VITE_PRIVACY_DPO_EMAIL; do
  if [ -n "${!name:-}" ]; then
    export "$name"
  fi
done
REVISION="$(git -C "$ROOT_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
if [ -n "$(git -C "$ROOT_DIR" status --porcelain -- web 2>/dev/null)" ]; then
  echo "⚠️  web/ has uncommitted changes: they will be deployed as they are on disk."
fi

echo "🚀 Building the Kalea Senior SPA ($REVISION) for $WEB_DOMAIN (API: $API_URL)"
cd "$ROOT_DIR/web"
npm ci
# A variable already in the environment wins over web/.env (Vite rule).
VITE_API_URL="$API_URL" VITE_PUBLIC_URL="$PUBLIC_URL" npm run build

if [ ! -f dist/.htaccess ]; then
  echo "❌ dist/.htaccess is missing: without it, reloading /dashboard returns 404. Add web/public/.htaccess (TASK-729)." >&2
  exit 1
fi

RSYNC_FLAGS=(-az --delete --exclude='.well-known/' --exclude='.user.ini' --exclude='error_log' -e "$SSH_CMD")
if $DRY_RUN; then
  echo "🔎 Dry run: nothing will be changed."
  rsync "${RSYNC_FLAGS[@]}" --dry-run --itemize-changes dist/ "$REMOTE:$WEB_ROOT_DIR/"
  exit 0
fi

echo "📦 Sending dist/ (rsync)"
remote "mkdir -p $(printf '%q' "$WEB_ROOT_DIR")"
rsync "${RSYNC_FLAGS[@]}" dist/ "$REMOTE:$WEB_ROOT_DIR/"

echo "✅ SPA deployed: https://$WEB_DOMAIN"
