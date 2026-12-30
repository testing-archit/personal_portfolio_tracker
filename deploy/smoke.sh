#!/usr/bin/env bash
# CI only: starts the whole stack as the server does, from an empty database, and tries it.
# Usage: smoke.sh <image> <commit>
set -euo pipefail
[ "${CI:-}" = true ] || { echo "Runs only in CI: it creates /srv/folio."; exit 1; }
cd "$(dirname "$0")/.."
export FOLIO_IMAGE=$1
sudo install -d -o "$(id -u)" /srv/folio
cp -r deploy/. /srv/folio/
cp -r database/migrations /srv/folio/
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
# The public address shows its own pages, renewed hourly, and nothing private under any path.
site() { curl -s --path-as-is -H 'Host: poonji.architgupta.tech' "$@"; }
site $app/ | grep 'fills the pot' > /dev/null
site $app/sitemap.xml | grep '/capital-gains-tax-calculator' > /dev/null
site -D - -o /dev/null $app/sip-calculator | grep -i 's-maxage=3600' > /dev/null
for path in login tax wealth live holding/mf-120586 share/x join/x markets healthz push telegram-card share-card bot-statement sw.js site; do
  code=$(site -o /dev/null -w '%{http_code}' $app/$path)
  [ "$code" = 404 ] || { echo "The public address answers $code at /$path"; exit 1; }
done
[ "$(site -X POST -o /dev/null -w '%{http_code}' $app/)" = 405 ]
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
const holding = await fetch("http://127.0.0.1:3000/holding/mf-120586", { headers: { cookie } });
expect((await holding.text()).includes("Remove this holding"), "the fund has its own page", holding.status);
r = await call("/rest/v1/prices", a.token); expect(r.status === 200, "a user reads prices", r);
r = await call("/rest/v1/prices", a.token, { instrument: "mf:120586", date: "2026-08-04", price: 1 }); expect(r.status === 403, "but can't change them", r);
r = await call("/rest/v1/fund_details", a.token); expect(r.status === 200, "a user reads fund details", r);
r = await call("/rest/v1/fund_details", a.token, { key: "mf:120586", data: {} }); expect(r.status === 403, "but can't change those either", r);
r = await call("/rest/v1/goals", a.token, { user_id: a.id, name: "Goal", target_amount: 5, target_date: "2030-01-01" }); expect(r.status === 201, "a user adds a goal", r);
r = await call("/rest/v1/goals", b.token); expect(r.body.length === 0, "another user can't see it", r);
const lot = { scheme_code: 120586, name: "Test fund", short_name: "Smoke fund", category: "Large Cap", invested_amount: 500, purchase_date: "2026-08-04", units: 5, purchase_nav: 100 };
r = await call("/rest/v1/rpc/replace_fund_purchases", b.token, { purchases: [lot] }); expect(r.body === 1, "a statement import works", r);
r = await call("/rest/v1/funds", a.token); expect(r.body.length === 1 && r.body[0].invested_amount === 1000, "and leaves other users' purchases alone", r);
r = await call("/rest/v1/rpc/replace_fund_purchases", b.token, { purchases: [{ ...lot, units: -1 }] }); expect(r.status === 400, "a bad import is refused", r);
r = await call("/rest/v1/funds", b.token); expect(r.body.length === 1, "and changes nothing", r);
r = await call("/rest/v1/rpc/replace_fund_purchases", anon, { purchases: [lot] }); expect(r.status === 401, "signed-out imports are refused", r);
for (const table of ["sales", "sips", "assets", "records", "settings", "price_alerts", "push_subscriptions", "notices", "share_links"]) {
  r = await call(`/rest/v1/${table}`, a.token); expect(r.status === 200, `a user reads their own ${table}`, r);
  r = await call(`/rest/v1/${table}`, anon); expect(r.status === 401, `signed-out reads of ${table} are refused`, r);
}
r = await call("/rest/v1/sales", b.token, { user_id: a.id, instrument: "mf:120586", sale_date: "2026-09-01", units: 1, price: 1 }); expect(r.status === 403, "nobody records a sale for someone else", r);
const { createHash } = await import("node:crypto");
const share = async (kind, secret) => call("/rest/v1/share_links?select=id", a.token, { user_id: a.id, kind, owner_name: "A", token_hash: createHash("sha256").update(secret).digest("hex"), expires_at: new Date(Date.now() + 9e5).toISOString() });
r = await call("/rest/v1/rpc/family_portfolios", b.token, {}); expect(r.body.length === 0, "nothing is shared to begin with", r);
r = await call("/rest/v1/rpc/portfolio_of", b.token, { owner: a.id }); expect(r.status === 403 || r.status === 404, "nobody can ask for a portfolio by user", r);
r = await share("family", "family-secret"); expect(r.status === 201, "a user offers to share", r);
r = await call("/rest/v1/rpc/family_portfolios", b.token, {}); expect(r.body.length === 0, "an offer alone shows nothing", r);
r = await call("/rest/v1/rpc/shared_portfolio", anon, { token: "family-secret" }); expect(r.body === null, "a family offer isn't a public link", r);
r = await call("/rest/v1/rpc/accept_family", b.token, { token: "family-secret", my_name: "B" }); expect(r.body === "A", "the other person accepts", r);
r = await call("/rest/v1/rpc/family_portfolios", b.token, {}); expect(r.body.length === 1 && r.body[0].data.funds.length === 1, "and then sees it", r);
r = await call("/rest/v1/rpc/family_portfolios", a.token, {}); expect(r.body.length === 0, "but sharing goes one way", r);
r = await share("link", "link-secret");
r = await call("/rest/v1/rpc/shared_portfolio", anon, { token: "link-secret" }); expect(r.body?.data.funds.length === 1, "a link opens without a login", r);
r = await call("/rest/v1/rpc/shared_portfolio", anon, { token: "wrong" }); expect(r.body === null, "a wrong link opens nothing", r);
r = await fetch(`${base}/rest/v1/share_links?kind=eq.family`, { method: "DELETE", headers: { apikey: anon, authorization: `Bearer ${b.token}` } });
r = await call("/rest/v1/rpc/family_portfolios", b.token, {}); expect(r.body.length === 0, "either side can end it", r);
JS
