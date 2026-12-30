-- Everything a page needs about the signed-in person, in one request instead of eight.
-- Runs as that person, so the row rules on each table still decide what comes back.
create function public.my_portfolio() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'funds', (select coalesce(jsonb_agg(to_jsonb(f)), '[]') from public.funds f where f.user_id = (select auth.uid())),
    'etfs', (select coalesce(jsonb_agg(to_jsonb(e)), '[]') from public.etfs e where e.user_id = (select auth.uid())),
    'sales', (select coalesce(jsonb_agg(to_jsonb(s) - 'user_id'), '[]') from public.sales s where s.user_id = (select auth.uid())),
    'goals', (select coalesce(jsonb_agg(to_jsonb(g) - 'user_id' order by g.target_date), '[]') from public.goals g where g.user_id = (select auth.uid())),
    'sips', (select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at), '[]') from public.sips p where p.user_id = (select auth.uid())),
    'settings', (select data from public.settings t where t.user_id = (select auth.uid())),
    'telegram', exists (select 1 from public.telegram_links l where l.user_id = (select auth.uid()) and l.chat_id is not null),
    'notices', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc), '[]') from (
      select id, title, body, link, created_at, seen_at from public.notices
      where user_id = (select auth.uid()) and key not like 'day:%' order by created_at desc limit 20) n))
$$;
revoke all on function public.my_portfolio() from public, anon;
grant execute on function public.my_portfolio() to authenticated;
