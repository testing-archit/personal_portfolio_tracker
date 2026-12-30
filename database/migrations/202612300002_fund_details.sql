-- Facts about each held fund ('mf:<AMFI code>') and the returns of every fund in its category
-- ('category:<name>'). Public data, written only by deploy/prices.py on the server.
create table if not exists public.fund_details (
  key text primary key check (length(key) between 4 and 100),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.fund_details enable row level security;
revoke all on table public.fund_details from anon, authenticated;
grant select on table public.fund_details to authenticated;
create policy "Signed-in users can read fund details" on public.fund_details for select to authenticated using (true);
