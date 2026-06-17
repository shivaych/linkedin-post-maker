#!/usr/bin/env bash
# Weekly LinkedIn draft generation, invoked from the server's system crontab.
#
# We moved scheduling off PM2: PM2 `cron_restart` only restarts a *running*
# process, but this job is a one-shot (`npm start` exits when done), so after
# the first launch it sat "stopped" and the weekly tick had nothing to restart.
# A plain cron entry calling this wrapper is the right tool for a run-once job.
#
# cron runs with a minimal environment (no nvm, sparse PATH), so we establish
# node/npm resolution ourselves before running.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

# Common locations first, then layer on nvm if present.
export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"
if [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi

echo "===== run $(date -u +%Y-%m-%dT%H:%M:%SZ) ====="
echo "[wrapper] node: $(command -v node || echo 'NOT FOUND') · npm: $(command -v npm || echo 'NOT FOUND')"

# dotenv loads .env from the cwd (APP_DIR), so secrets come from the server's
# untracked .env — same as before.
npm start
echo "===== done $(date -u +%Y-%m-%dT%H:%M:%SZ) ====="
