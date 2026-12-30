#!/bin/sh
# Runs once, when the database volume is empty: the roles Supabase's services expect.
set -e
psql -v ON_ERROR_STOP=1 -U postgres -v auth_pw="$AUTH_DB_PASSWORD" -v rest_pw="$REST_DB_PASSWORD" <<'SQL'
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit password :'rest_pw';
grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login noinherit createrole password :'auth_pw';
create schema auth authorization supabase_auth_admin;
grant usage on schema auth to anon, authenticated, service_role;
alter role supabase_auth_admin set search_path = auth;
grant create on database postgres to supabase_auth_admin;
SQL
