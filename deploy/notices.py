"""Works out what's worth telling each person, once, and sends it to their phone and Telegram.
Run by prices.py after new prices are in."""
import json, urllib.error, urllib.request
from datetime import date, datetime, timedelta

import prices as p
from prices import day, percent, price_on, rows, rupees, sql

STEPS = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000]
EQUITY = {"Large Cap", "Mid Cap", "Small Cap", "Flexi Cap", "Index", "Shares"}
FIELDS = {"managers": "Manager changed", "fee": "Yearly fee changed", "risk": "Risk level changed"}


def round_name(value):
    return f"₹{value / 1e7:g} crore" if value >= 1e7 else f"₹{value / 1e5:g} lakh" if value >= 1e5 else rupees(value)


def long_from(lot):
    """The day a purchase becomes long-term, or None when it never does or we can't tell."""
    if not lot["date"] or lot.get("category") not in EQUITY | {"Gold ETF"}:
        return None
    return p.month_after(date.fromisoformat(lot["date"]), 12) + timedelta(days=1)


def for_portfolio(lots, prices, settings, today):
    """[(key, title, body, link)] from one person's holdings. The key makes sure each is said only once."""
    lots = [dict(l, units=p.units_of(l, prices)) for l in lots]
    held = [l for l in lots if not l.get("sold")]
    if not held:
        return []

    def worth(lot, when):
        price = price_on(prices.get(lot["instrument"]), when)
        return price * lot["units"] if price and lot["units"] else lot["amount"]

    found = []
    latest = max((prices[l["instrument"]][-1][0] for l in held if prices.get(l["instrument"])), default=today)
    value, invested = sum(worth(l, latest) for l in held), sum(l["amount"] for l in held)
    reached = [s for s in STEPS if s <= value]
    if reached:
        found.append((f"value:{reached[-1]}", f"You've reached {round_name(reached[-1])}", f"Your portfolio is worth {rupees(value)}.", "/"))
    dated = [l["date"] for l in lots if l["date"]]
    if dated:
        years = today.year - int(min(dated)[:4]) - (today.isoformat()[5:] < min(dated)[5:])
        if years and p.month_after(date.fromisoformat(min(dated)), 12 * years) >= today - timedelta(days=3):
            found.append((f"years:{years}", f"{years} year{'s' if years > 1 else ''} of investing", f"You began on {day(date.fromisoformat(min(dated)))} {min(dated)[:4]}. You're {'up' if value >= invested else 'down'} {rupees(abs(value - invested))}.", "/recap?period=year"))
        # A best-ever gain is said at most once a month, and not in the noisy first two months.
        if min(dated) < (today - timedelta(days=60)).isoformat():
            days = sorted({d for l in held for d, _ in prices.get(l["instrument"], []) if min(dated) <= d.isoformat() <= latest.isoformat()})
            gains = [sum(worth(l, d) - l["amount"] for l in held if not l["date"] or l["date"] <= d.isoformat()) for d in days]
            if len(gains) > 20 and gains[-1] > 0 and gains[-1] >= max(gains):
                found.append((f"high:{today:%Y-%m}", "Your gains are at a new high", f"You're up {rupees(value - invested)} in all.", "/"))
    for lot in held:
        when = long_from(lot)
        left = (when - today).days if when else -1
        if 0 < left <= 12 and worth(lot, latest) > lot["amount"]:
            found.append((f"long:{lot['instrument']}:{lot['date']}", f"{lot['name']}: long-term in {left} day{'s' if left > 1 else ''}", f"The {rupees(lot['amount'])} you put in on {day(date.fromisoformat(lot['date']))} moves to a lower tax rate on {day(when)}.", "/tax"))
    if today.month == 3:
        ready = sum(max(0, worth(l, latest) - l["amount"]) for l in held if l.get("category") in EQUITY and (long_from(l) or today + timedelta(days=1)) <= today)
        if ready > 5000:
            found.append((f"allowance:{today.year}", "This year's tax-free gains end on 31 March", f"Up to {rupees(min(ready, 125000))} of your long-term gains could count towards the ₹1.25 lakh limit. See the Tax page.", "/tax"))
    targets = settings.get("targets") or {}
    total = sum(targets.values())
    if total:
        share = {}
        for lot in held:
            share[lot["category"]] = share.get(lot["category"], 0) + worth(lot, latest) / value * 100
        name, off = max(((c, share.get(c, 0) - targets.get(c, 0) / total * 100) for c in {*share, *targets}), key=lambda x: abs(x[1]))
        if abs(off) >= (settings.get("drift") or 5):
            found.append((f"drift:{today:%Y-%m}", "Your mix has moved away from your target", f"{name} is {abs(off):.0f} points {'above' if off > 0 else 'below'} what you set. New money can bring it back without selling.", "/#planner"))
    if today.weekday() == 6:
        start = latest - timedelta(days=7)
        base = sum(worth(l, start) if not l["date"] or l["date"] <= start.isoformat() else l["amount"] for l in held)
        move = sum(worth(l, latest) - (worth(l, start) if not l["date"] or l["date"] <= start.isoformat() else l["amount"]) for l in held)
        if base:
            found.append((f"week:{today}", f"Your week: {percent(move / base * 100)}", f"{rupees(move, True)}. Your recap is ready.", "/recap"))
    if (today.month, today.day) == (12, 31):
        found.append((f"yearly:{today.year}", f"Your {today.year} is ready", "The best days, the hardest ones and what moved your money.", "/recap?period=year"))
    return found


def monthly_need(target, have, months, rate=12):
    r = (1 + rate / 100) ** (1 / 12) - 1
    grown = (1 + r) ** months
    return max(0, (target - have * grown) / ((grown - 1) / r * (1 + r)))


def for_goals(goals, lots, prices, today):
    """Once a month, for goals that the last six months' investing won't reach."""
    found = []
    for goal in goals:
        own = [l for l in lots if not goal["instruments"] or l["instrument"] in goal["instruments"]]
        months = round((date.fromisoformat(goal["target_date"]) - today).days / 30.44)
        if months < 1:
            continue
        have = sum((price_on(prices.get(l["instrument"]), today) or 0) * (p.units_of(l, prices) or 0) or l["amount"] for l in own if not l.get("sold"))
        paid = sum(l["amount"] for l in own if l["date"] and l["date"] > p.month_after(today, -6).isoformat()) / 6
        need = monthly_need(goal["target_amount"], have, months)
        if need > paid * 1.1 and need > 500:
            found.append((f"goal:{goal['id']}:{today:%Y-%m}", f"{goal['name']} is running behind", f"It needs about {rupees(round(need, -2))} a month at 12% a year. You've put in {rupees(paid)} a month lately.", "/#planner"))
    return found


def hit(alert, price):
    return price >= alert["target"] if alert["above"] else price <= alert["target"]


def save(user, found):
    if not found:
        return
    # COPY keeps names typed by people out of the SQL text.
    lines = "".join("\t".join([user, *(str(x).replace("\\", "\\\\").replace("\t", " ").replace("\n", " ") for x in (k[:160], t[:120], b[:400], link))]) + "\n" for k, t, b, link in found)
    sql("begin; create temp table fresh (user_id uuid, key text, title text, body text, link text) on commit drop;\n"
        f"copy fresh from stdin;\n{lines}\\.\n"
        "insert into public.notices (user_id, key, title, body, link) select * from fresh on conflict (user_id, key) do nothing; commit;")


def collect():
    today = p.TODAY
    choices = {r["user_id"]: r["data"] for r in rows("select user_id, data from public.settings")}
    phones = {r["user_id"] for r in rows("select distinct user_id from public.push_subscriptions")}
    for person in rows("select user_id from public.funds union select user_id from public.etfs"):
        user = person["user_id"]
        settings = choices.get(user, {})
        lots, prices = p.load_person(user)
        found = for_portfolio(lots, prices, settings, today)
        found += for_goals(rows(f"select id, name, target_amount, target_date, instruments from public.goals where user_id = '{user}'"), lots, prices, today)
        for s in rows(f"select id, scheme_code, short_name, invested_amount amount, units, purchase_nav nav, purchase_date from public.funds where user_id = '{user}' and sip_id is not null and created_at > now() - interval '2 days' and purchase_date > current_date - 10"):
            found.append((f"sip:{s['id']}", f"{s['short_name']}: SIP added", f"{rupees(s['amount'])} bought {s['units'] or 0:.3f} units at ₹{s['nav'] or 0:.2f}." if s["units"] else f"{rupees(s['amount'])} on {s['purchase_date']}.", f"/holding/mf-{s['scheme_code']}"))
        held = {l["instrument"]: l["name"] for l in lots if not l.get("sold")}
        for e in rows("select instrument, date, field, before, after from public.fund_events where date > current_date - 5"):
            if e["instrument"] in held:
                found.append((f"event:{e['instrument']}:{e['date']}:{e['field']}", f"{held[e['instrument']]}: {FIELDS[e['field']].lower()}", f"From {e['before']} to {e['after']}.", f"/holding/{e['instrument'].replace(':', '-')}"))
        fired = []
        for a in rows(f"select id, instrument, name, target, above from public.price_alerts where user_id = '{user}' and fired_at is null"):
            last = next(iter(rows(f"select price from public.prices where instrument = '{a['instrument']}' order by date desc limit 1")), None)
            if last and hit(a, last["price"]):
                found.append((f"alert:{a['id']}", f"{a['name']} is {'above' if a['above'] else 'below'} ₹{a['target']:,.2f}", f"The latest price is ₹{last['price']:,.2f}.", f"/holding/{a['instrument'].replace(':', '-')}"))
                fired.append(a["id"])
        if user in phones and not settings.get("quiet"):
            ready = p.summary(lots, prices)
            if ready:
                found.append((f"day:{ready[0]}", ready[2]["big"], f"{ready[2]['pill']['text']} {ready[2]['note']}", "/"))
        save(user, found)
        for alert in fired:  # Only once it's safely saved.
            sql(f"update public.price_alerts set fired_at = now() where id = '{alert}';")


def push(token, phone, message):
    """True when it was sent. A phone that has turned notifications off is forgotten."""
    body = json.dumps({"endpoint": phone["endpoint"], "keys": phone["keys"], "message": message}).encode()
    try:
        urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:3020/push", body, {"Content-Type": "application/json", "x-bot-token": token}), timeout=20).close()
        return True
    except urllib.error.HTTPError as error:
        if error.code == 410:
            sql("delete from public.push_subscriptions where endpoint = $end$" + phone["endpoint"].replace("$", "") + "$end$;")
        return False
    except OSError:
        return False


def send(now=None):
    """Sends what hasn't been sent. Nobody is woken up: it waits for morning between 11:30 pm and 8 am."""
    now = now or datetime.now(p.IST)
    if not 8 <= now.hour + now.minute / 60 < 23.5:
        return 0
    token = p.bot_token()
    waiting = rows("select n.id, n.user_id, n.key, n.title, n.body, n.link, l.chat_id, (select count(*) from public.notices u where u.user_id = n.user_id and u.seen_at is null and u.key not like 'day:%') unseen "
                   "from public.notices n left join public.telegram_links l using (user_id) where n.sent_at is null and n.created_at > now() - interval '2 days' order by n.created_at") if token else []
    phones = {}
    for phone in rows("select user_id, endpoint, keys from public.push_subscriptions") if waiting else []:
        phones.setdefault(phone["user_id"], []).append(phone)
    for notice in waiting:
        sql(f"update public.notices set sent_at = now() where id = '{notice['id']}';")  # First, so a crash can't repeat it.
        for phone in phones.get(notice["user_id"], []):
            push(token, phone, {"title": notice["title"], "body": notice["body"], "link": notice["link"], "tag": notice["key"], "unseen": notice["unseen"]})
        if notice["chat_id"] and not notice["key"].startswith("day:"):  # Telegram has its own evening summary.
            try:
                p.telegram(token, "sendMessage", {"chat_id": notice["chat_id"], "text": f"{notice['title']}\n{notice['body']}", "reply_markup": {"inline_keyboard": [[{"text": "Open Poonji", "url": "https://portfolio.architgupta.tech" + notice["link"]}]]}})
            except OSError as error:
                print(f"Telegram notice: {type(error).__name__} {getattr(error, 'code', '')}")
    return len(waiting)
