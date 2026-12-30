#!/usr/bin/env bash
# Runs on the server: creates /srv/folio/.env with random secrets, once.
set -euo pipefail
cd /srv/folio
[ -e .env ] && exit 0
b64() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
secret=$(openssl rand -hex 32)
jwt() {
  local now body
  now=$(date +%s)
  body="$(printf '{"alg":"HS256","typ":"JWT"}' | b64).$(printf '{"role":"%s","iss":"folio","iat":%d,"exp":%d}' "$1" "$now" $((now + 315360000)) | b64)"
  printf '%s.%s' "$body" "$(printf %s "$body" | openssl dgst -sha256 -hmac "$secret" -binary | b64)"
}
umask 077
cat > .env.new <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 24)
AUTH_DB_PASSWORD=$(openssl rand -hex 24)
REST_DB_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$secret
ANON_KEY=$(jwt anon)
SERVICE_ROLE_KEY=$(jwt service_role)
ENV
mv .env.new .env
