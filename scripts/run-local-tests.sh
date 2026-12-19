#!/usr/bin/env bash
# One-command local run: ephemeral service (in-memory SQLite) -> generate from
# its live /openapi.json -> Playwright API tests -> teardown.
set -euo pipefail
cd "$(dirname "$0")/.."
export PORT="${PORT:-3100}"
export DATABASE_PATH=":memory:"
export AUTOMATION_USERNAME="${AUTOMATION_USERNAME:-automation_user}"
export AUTOMATION_PASSWORD="${AUTOMATION_PASSWORD:-local-test-password}"
export JWT_SECRET="${JWT_SECRET:-local-test-jwt-secret}"
export BASE_URL="http://127.0.0.1:${PORT}"

node src/server.js > /tmp/product-api-service.log 2>&1 &
SERVER_PID=$!
trap 'kill ${SERVER_PID} 2>/dev/null || true' EXIT
for i in $(seq 1 50); do curl -sf "${BASE_URL}/health" > /dev/null && break; sleep 0.2; done
curl -sf "${BASE_URL}/health" > /dev/null

OPENAPI_URL="${BASE_URL}/openapi.json" node scripts/generate-from-openapi.mjs
npx playwright test "$@"
