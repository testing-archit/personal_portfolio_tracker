-- Each row in funds and etfs is one purchase; the app groups them into holdings.
alter table public.etfs add column if not exists purchase_date date;
alter table public.etfs drop constraint if exists etfs_user_id_exchange_symbol_key;
alter table public.funds drop constraint if exists funds_user_id_scheme_code_purchase_date_key;

-- Daily prices for everything anyone holds: 'mf:<AMFI code>', 'etf:<NSE symbol>', 'index:NIFTY50'.
-- Public market data, written only by deploy/prices.py on the server.
create table if not exists public.prices (
  instrument text not null check (length(instrument) between 4 and 40),
  date date not null,
  price numeric(14,4) not null check (price > 0),
  primary key (instrument, date)
);
alter table public.prices enable row level security;
revoke all on table public.prices from anon, authenticated;
grant select on table public.prices to authenticated;
create policy "Signed-in users can read prices" on public.prices for select to authenticated using (true);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  target_amount numeric(14,2) not null check (target_amount > 0),
  target_date date not null,
  created_at timestamptz not null default now()
);
create index if not exists goals_user_id_idx on public.goals (user_id);
alter table public.goals enable row level security;
revoke all on table public.goals from anon;
grant select, insert, update, delete on table public.goals to authenticated;
create policy "Users manage their own goals" on public.goals for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Where to send the evening summary. `code` proves a Telegram chat belongs to this user.
create table if not exists public.telegram_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null check (length(code) between 16 and 64),
  chat_id bigint,
  last_sent date
);
alter table public.telegram_links enable row level security;
revoke all on table public.telegram_links from anon;
grant select, insert, update, delete on table public.telegram_links to authenticated;
create policy "Users manage their own Telegram link" on public.telegram_links for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Statement import: swaps the purchases of the given funds in one transaction, so a failure
-- leaves the old ones in place. Runs with the caller's rights, so row security still applies.
create or replace function public.replace_fund_purchases(purchases jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare added integer;
begin
  if jsonb_array_length(purchases) = 0 then return 0; end if;
  delete from public.funds where user_id = (select auth.uid())
    and scheme_code in (select (p->>'scheme_code')::bigint from jsonb_array_elements(purchases) p);
  insert into public.funds (user_id, scheme_code, name, short_name, category, invested_amount, purchase_date, units, purchase_nav)
  select (select auth.uid()), p.scheme_code, p.name, p.short_name, p.category, p.invested_amount, p.purchase_date, p.units, p.purchase_nav
  from jsonb_to_recordset(purchases) as p(scheme_code bigint, name text, short_name text, category text, invested_amount numeric, purchase_date date, units numeric, purchase_nav numeric);
  get diagnostics added = row_count;
  return added;
end $$;
revoke all on function public.replace_fund_purchases(jsonb) from public, anon;
grant execute on function public.replace_fund_purchases(jsonb) to authenticated;
