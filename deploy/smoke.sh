#!/usr/bin/env bash
# CI only: starts the whole stack as the server does, from an empty database, and tries it.
# Usage: smoke.sh <image> <commit>
set -euo pipefail
[ "${CI:-}" = true ] || { echo "Runs only in CI: it creates /srv/folio."; exit 1; }
cd "$(dirname "$0")/.."
export FOLIO_IMAGE=$1
sudo install -d -o "$(id -u)" /srv/folio
cp -r deploy/. /srv/folio/
cp -r supabase/migrations /srv/folio/
docker network create mp098_default >/dev/null
bash /srv/folio/init-env.sh
cd /srv/folio
dc() { sudo --preserve-env=FOLIO_IMAGE docker compose "$@"; }
trap 'dc logs --tail 40' ERR
dc up -d --wait db auth
bash migrate.sh
bash migrate.sh # A second run must change nothing.
dc up -d --wait
app=http://127.0.0.1:3020
[ "$(curl -fsS $app/healthz)" = "$2" ]
[ "$(curl -s -o /dev/null -w '%{http_code}' $app/)" = 307 ]
curl -fsS $app/login | grep 'Welcome back' > /dev/null
. ./.env
dc exec -T -e SERVICE="$SERVICE_ROLE_KEY" folio node --input-type=module - <<'JS'
const base = process.env.SUPABASE_URL, anon = process.env.SUPABASE_ANON_KEY;
const call = async (path, token, body) => {
  const r = await fetch(base + path, { method: body ? "POST" : "GET", headers: { apikey: anon, authorization: `Bearer ${token}`, "content-type": "application/json", prefer: "return=representation" }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const expect = (ok, what, got) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) { console.log(got); process.exit(1); } };
const signIn = async (email) => {
  const user = { email, password: "ci-only-password" };
  const made = await call("/auth/v1/admin/users", process.env.SERVICE, { ...user, email_confirm: true });
  const session = await call("/auth/v1/token?grant_type=password", anon, user);
  expect(session.status === 200, `${email} signs in`, session);
  return { id: made.body.id, token: session.body.access_token, session: session.body };
};
const a = await signIn("a@example.com"), b = await signIn("b@example.com");
const fund = { user_id: a.id, scheme_code: 120586, name: "Test fund", short_name: "Smoke fund", category: "Large Cap", invested_amount: 1000, purchase_date: "2026-08-04" };
let r = await call("/rest/v1/funds", a.token, fund); expect(r.status === 201, "a user adds a fund", r);
r = await call("/rest/v1/funds", b.token); expect(r.body.length === 0, "another user can't see it", r);
r = await call("/rest/v1/funds", b.token, { ...fund, scheme_code: 1 }); expect(r.status === 403, "or add to the first user's account", r);
r = await call("/rest/v1/funds", anon); expect(r.status === 401, "signed-out reads are refused", r);
r = await call("/auth/v1/signup", anon, { email: "c@example.com", password: "ci-only-password" }); expect(r.status === 422, "public sign-up is off", r);
const value = "base64-" + Buffer.from(JSON.stringify(a.session)).toString("base64url");
const cookie = value.match(/.{1,3180}/g).map((part, i, all) => `sb-folio-gateway-auth-token${all.length > 1 ? `.${i}` : ""}=${part}`).join("; ");
const page = await fetch("http://127.0.0.1:3000/", { headers: { cookie }, redirect: "manual" });
expect(page.status === 200 && (await page.text()).includes("Smoke fund"), "the dashboard shows the fund", page.status);
JS
