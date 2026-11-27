# Shared helpers for the deploy scripts. Sourced, never executed.
# Reads the connection settings from deploy/deploy.env (not versioned).

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$DEPLOY_DIR/.." && pwd)"
CONFIG_FILE="${DEPLOY_ENV:-$DEPLOY_DIR/deploy.env}"

if [ ! -f "$CONFIG_FILE" ]; then
  echo "❌ $CONFIG_FILE not found. Copy deploy/deploy.env.example to deploy/deploy.env and fill it in." >&2
  exit 1
fi

# shellcheck source=/dev/null
source "$CONFIG_FILE"

: "${SSH_HOST:?SSH_HOST is not set in $CONFIG_FILE}"
: "${SSH_PORT:?SSH_PORT is not set in $CONFIG_FILE}"
: "${SSH_USER:?SSH_USER is not set in $CONFIG_FILE}"
: "${REMOTE_HOME:?REMOTE_HOME is not set in $CONFIG_FILE}"
: "${API_DOMAIN:?API_DOMAIN is not set in $CONFIG_FILE}"

PHP_BIN="${PHP_BIN:-php}"
COMPOSER_BIN="${COMPOSER_BIN:-composer2}"
API_DOMAIN_DIR="$REMOTE_HOME/domains/$API_DOMAIN"
API_APP_DIR="${API_APP_DIR:-$API_DOMAIN_DIR/kindcaresenior-api}"
if [ -n "${WEB_DOMAIN:-}" ]; then
  WEB_ROOT_DIR="${WEB_ROOT_DIR:-$REMOTE_HOME/domains/$WEB_DOMAIN/public_html}"
fi

REMOTE="$SSH_USER@$SSH_HOST"
SSH_CMD="ssh -p $SSH_PORT"

remote() {
  ssh -p "$SSH_PORT" "$REMOTE" "$@"
}

# Runs a bash script read from stdin on the server; extra arguments become $1, $2…
remote_script() {
  local args=""
  for arg in "$@"; do
    args+=" $(printf '%q' "$arg")"
  done
  ssh -p "$SSH_PORT" "$REMOTE" "bash -s --$args"
}
