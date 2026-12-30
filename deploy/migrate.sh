#!/usr/bin/env bash
# Runs on the server: applies each file in /srv/folio/migrations once.
set -euo pipefail
cd /srv/folio
sql() { sudo docker compose exec -T db psql -v ON_ERROR_STOP=1 -qAt -U postgres "$@"; }
sql -c "set client_min_messages = warning; create schema if not exists ops; create table if not exists ops.migrations (name text primary key, applied_at timestamptz default now())" </dev/null
for f in migrations/*.sql; do
  n=$(basename "$f")
  [ "$(sql -c "select count(*) from ops.migrations where name = '$n'" </dev/null)" = 0 ] || continue
  { cat "$f"; echo; echo "insert into ops.migrations (name) values ('$n');"; } | sql -1
  echo "applied $n"
done
sql -c "notify pgrst, 'reload schema'" </dev/null
