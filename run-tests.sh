#!/usr/bin/env bash
# One command for reviewers: installs what is missing, runs every test, then opens the HTML report.
#   ./run-tests.sh                    all tests
#   ./run-tests.sh --project=guest    extra arguments go to `playwright test`
set -eo pipefail
cd "$(dirname "$0")"

# 1. Node.js 20.12+ (built-in .env loading)
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20.12 or newer is required: https://nodejs.org (macOS: brew install node)" >&2
  exit 1
fi
if ! node -e 'process.exit(typeof process.loadEnvFile === "function" ? 0 : 1)'; then
  echo "Node.js $(node -v) is too old: install Node.js 20.12 or newer from https://nodejs.org" >&2
  exit 1
fi

# 2. npm packages (when missing or outdated) and Playwright's Chromium
if [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  npm ci --no-audit --no-fund
fi
npx playwright install --no-shell chromium

# 3. LINE account for the member tests: .env, or typed here (kept in memory for this run only)
[ -f .env ] || cp .env.example .env
if [ -t 0 ] && [ ! -f .auth/user.json ] && [ -z "${LINE_EMAIL:-}" ] && ! grep -Eq '^LINE_EMAIL="?[^"[:space:]]' .env; then
  echo "Member tests need a LINE account registered on ลอตเตอรี่พลัส.com (or LINE_EMAIL / LINE_PASSWORD in .env)."
  read -r -t 60 -p "LINE e-mail (Enter = run without member tests): " email || email=""
  if [ -n "$email" ]; then
    read -r -s -p "LINE password: " password
    echo
    export LINE_EMAIL="$email" LINE_PASSWORD="$password"
  fi
fi

# 4. Tests: a browser window opens for the Cloudflare check, and for the LINE login + 2FA when needed
status=0
npx playwright test "$@" || status=$?

if [ -t 1 ]; then
  echo "Opening the HTML report (Ctrl+C to quit)..."
  npx playwright show-report
fi
exit "$status"
