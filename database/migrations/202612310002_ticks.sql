-- Prices through the day for GIFT Nifty, whose past nobody publishes. Public market data, written
-- every minute by deploy/gift.py on the server: each minute for 8 days, then each day's last price.
create table public.ticks (
  instrument text not null,
  at timestamptz not null,
  price numeric not null check (price > 0),
  primary key (instrument, at)
);
alter table public.ticks enable row level security;
revoke all on table public.ticks from anon, authenticated;
grant select on table public.ticks to authenticated;
create policy "Signed-in users can read ticks" on public.ticks for select to authenticated using (true);

-- The last price in each step of time, oldest first, as [milliseconds, price].
create function public.tick_line(name text, since timestamptz, step interval) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array((extract(epoch from q.at) * 1000)::bigint, q.price) order by q.at), '[]')
  from (select distinct on (date_bin(step, t.at, '2026-01-01 00:00+05:30')) t.at, t.price from public.ticks t
        where t.instrument = name and t.at >= since order by date_bin(step, t.at, '2026-01-01 00:00+05:30'), t.at desc) q
$$;
revoke all on function public.tick_line(text, timestamptz, interval) from public, anon;
grant execute on function public.tick_line(text, timestamptz, interval) to authenticated;
