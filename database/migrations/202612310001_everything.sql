-- Monthly SIPs. deploy/prices.py adds each instalment to funds on its day.
create table public.sips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scheme_code bigint not null check (scheme_code > 0),
  name text not null check (length(name) between 2 and 180),
  short_name text not null check (length(short_name) between 2 and 80),
  category text not null check (length(category) between 2 and 40),
  amount numeric(14,2) not null check (amount > 0),
  start_date date not null,
  end_date date,
  step_up numeric(5,2) not null default 0 check (step_up between 0 and 100),
  paused boolean not null default false,
  last_added date,
  created_at timestamptz not null default now()
);
alter table public.funds add column sip_id uuid references public.sips(id) on delete set null;

-- Units sold. The app takes them out of the oldest purchases first, as tax rules do.
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instrument text not null check (instrument ~ '^(mf:[0-9]{1,9}|etf:[A-Z0-9&_-]{1,24})$'),
  sale_date date not null,
  units numeric(18,6) not null check (units > 0),
  price numeric(14,4) not null check (price > 0),
  created_at timestamptz not null default now()
);

-- Everything that isn't a fund, ETF or share. Loans are amounts owed.
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('fd', 'ppf', 'epf', 'nps', 'gold', 'property', 'cash', 'loan', 'other')),
  name text not null check (length(name) between 1 and 80),
  amount numeric(16,2) check (amount >= 0),
  rate numeric(6,3) check (rate between 0 and 60),
  grams numeric(12,3) check (grams > 0),
  emi numeric(14,2) check (emi >= 0),
  as_of date not null,
  end_date date,
  created_at timestamptz not null default now()
);

-- What the family would need to find: where each thing is held and who the nominee is.
create table public.records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(title) between 1 and 100),
  reference text not null default '' check (length(reference) <= 100),
  nominee text not null default '' check (length(nominee) <= 100),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now()
);

create table public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}' check (pg_column_size(data) < 8000)
);

create table public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instrument text not null check (instrument ~ '^(mf:[0-9]{1,9}|etf:[A-Z0-9&_-]{1,24})$'),
  name text not null check (length(name) between 1 and 80),
  target numeric(14,4) not null check (target > 0),
  above boolean not null,
  fired_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) < 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  keys jsonb not null check (pg_column_size(keys) < 1000),
  created_at timestamptz not null default now()
);

-- Things worth telling someone once: a milestone, a changed fund, an alert that came true.
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (length(key) between 1 and 160),
  title text not null check (length(title) between 1 and 120),
  body text not null default '' check (length(body) <= 400),
  link text not null default '/' check (link ~ '^/'),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  seen_at timestamptz,
  unique (user_id, key)
);

-- Funds that count towards a goal; none means the whole portfolio.
alter table public.goals add column instruments text[] not null default '{}';

do $$
declare t text;
begin
  foreach t in array array['sips', 'sales', 'assets', 'records', 'settings', 'price_alerts', 'push_subscriptions', 'notices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy "Users manage their own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user_id_idx', t);
  end loop;
end $$;

-- Changes noticed in a fund, and its place in its category over time. Public data, written by prices.py.
create table public.fund_events (
  instrument text not null, date date not null, field text not null, before text, after text,
  primary key (instrument, date, field)
);
create table public.fund_ranks (
  instrument text not null, date date not null, years smallint not null, place int not null, of int not null,
  primary key (instrument, date, years)
);
do $$
declare t text;
begin
  foreach t in array array['fund_events', 'fund_ranks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('create policy "Signed-in users can read" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;

-- Sharing, always started by the owner. 'family' needs the other person to accept with their own
-- login; 'link' opens a read-only page until it expires. Only a hash of each secret is kept.
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('family', 'link')),
  owner_name text not null check (length(owner_name) between 1 and 40),
  token_hash text not null unique check (length(token_hash) = 64),
  viewer_id uuid references auth.users(id) on delete cascade,
  viewer_name text check (length(viewer_name) <= 40),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.share_links enable row level security;
revoke all on table public.share_links from anon, authenticated;
grant select, delete on table public.share_links to authenticated;
grant insert (user_id, kind, owner_name, token_hash, expires_at) on table public.share_links to authenticated;
create policy "Owners and viewers see a share" on public.share_links for select to authenticated using ((select auth.uid()) in (user_id, viewer_id));
create policy "Either side can end a share" on public.share_links for delete to authenticated using ((select auth.uid()) in (user_id, viewer_id));
create policy "Only owners can share" on public.share_links for insert to authenticated with check ((select auth.uid()) = user_id);

create function public.portfolio_of(owner uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'funds', (select coalesce(jsonb_agg(to_jsonb(f) - 'user_id'), '[]') from public.funds f where f.user_id = owner),
    'etfs', (select coalesce(jsonb_agg(to_jsonb(e) - 'user_id'), '[]') from public.etfs e where e.user_id = owner),
    'sales', (select coalesce(jsonb_agg(to_jsonb(s) - 'user_id'), '[]') from public.sales s where s.user_id = owner))
$$;
create function public.family_portfolios() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', l.owner_name, 'data', public.portfolio_of(l.user_id)) order by l.created_at), '[]')
  from public.share_links l where l.kind = 'family' and l.viewer_id = auth.uid()
$$;
create function public.shared_portfolio(token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', l.owner_name, 'expires', l.expires_at, 'data', public.portfolio_of(l.user_id))
  from public.share_links l where l.kind = 'link' and l.expires_at > now() and l.token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
$$;
create function public.accept_family(token text, my_name text) returns text language plpgsql security definer set search_path = '' as $$
declare found public.share_links;
begin
  if auth.uid() is null then return null; end if;
  update public.share_links l set viewer_id = auth.uid(), viewer_name = left(my_name, 40)
  where l.kind = 'family' and l.viewer_id is null and l.expires_at > now() and l.user_id <> auth.uid()
    and l.token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex') returning * into found;
  if found.id is null then return null; end if;
  delete from public.share_links l where l.kind = 'family' and l.user_id = found.user_id and l.viewer_id = auth.uid() and l.id <> found.id;
  return found.owner_name;
end $$;
revoke all on function public.portfolio_of(uuid) from public, anon, authenticated;
revoke all on function public.family_portfolios() from public, anon;
revoke all on function public.shared_portfolio(text) from public;
revoke all on function public.accept_family(text, text) from public, anon;
grant execute on function public.family_portfolios() to authenticated;
grant execute on function public.shared_portfolio(text) to anon, authenticated;
grant execute on function public.accept_family(text, text) to authenticated;
-- The read-only page has no login, and prices are public market data.
grant select on table public.prices to anon;
create policy "Anyone can read prices" on public.prices for select to anon using (true);

-- Statement import with sales. Replaces everything recorded for the funds it covers.
create function public.import_statement(purchases jsonb, sold jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare added integer; me uuid := (select auth.uid());
begin
  delete from public.sales where user_id = me and instrument in (select 'mf:' || (p->>'scheme_code') from jsonb_array_elements(purchases) p);
  added := public.replace_fund_purchases(purchases);
  insert into public.sales (user_id, instrument, sale_date, units, price)
  select me, s.instrument, s.sale_date, s.units, s.price from jsonb_to_recordset(sold) as s(instrument text, sale_date date, units numeric, price numeric);
  -- Instalments already in the statement must not be added a second time.
  update public.sips s set last_added = greatest(s.last_added, m.latest) from (select (p->>'scheme_code')::bigint code, max((p->>'purchase_date')::date) latest from jsonb_array_elements(purchases) p group by 1) m
  where s.user_id = me and s.scheme_code = m.code;
  return added;
end $$;
revoke all on function public.import_statement(jsonb, jsonb) from public, anon;
grant execute on function public.import_statement(jsonb, jsonb) to authenticated;

-- Fetch exit loads, benchmarks and the shares inside each fund at the next run.
update public.fund_details set updated_at = now() - interval '2 days' where key like 'mf:%';
