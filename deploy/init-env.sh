#!/usr/bin/env bash
# Runs on the server: creates /srv/folio/.env with random secrets, once.
set -euo pipefail
cd /srv/folio
b64() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
umask 077
# The key pair that proves notifications come from us. Changing it disconnects every phone.
notification_keys() {
  local der
  der=$(openssl ecparam -name prime256v1 -genkey -noout -outform DER | openssl base64 -A)
  echo "VAPID_PRIVATE_KEY=$(openssl base64 -d -A <<<"$der" | tail -c +8 | head -c 32 | b64)"
  echo "VAPID_PUBLIC_KEY=$(openssl base64 -d -A <<<"$der" | tail -c 65 | b64)"
}
if [ -e .env ]; then
  grep -q ^VAPID_PRIVATE_KEY= .env || notification_keys >> .env
  exit 0
fi
secret=$(openssl rand -hex 32)
jwt() {
  local now body
  now=$(date +%s)
  body="$(printf '{"alg":"HS256","typ":"JWT"}' | b64).$(printf '{"role":"%s","iss":"folio","iat":%d,"exp":%d}' "$1" "$now" $((now + 315360000)) | b64)"
  printf '%s.%s' "$body" "$(printf %s "$body" | openssl dgst -sha256 -hmac "$secret" -binary | b64)"
}
cat > .env.new <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 24)
AUTH_DB_PASSWORD=$(openssl rand -hex 24)
REST_DB_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$secret
ANON_KEY=$(jwt anon)
SERVICE_ROLE_KEY=$(jwt service_role)
ENV
notification_keys >> .env.new
mv .env.new .env
