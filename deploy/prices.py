#!/usr/bin/env python3
"""Runs on the server as root from /etc/cron.d/folio-prices, through the evening.

Saves daily prices for everything held in Folio, then sends the Telegram summary to anyone
who asked for it, once all their funds have a new NAV. Safe to run at any time, repeatedly.
"""
import json, re, subprocess, sys, time, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
TODAY = datetime.now(IST).date()
NIFTY = "index:NIFTY50"


def sql(script):
    run = subprocess.run(["docker", "compose", "exec", "-T", "db", "psql", "-v", "ON_ERROR_STOP=1", "-qAt", "-U", "postgres"],
                         input=script, text=True, capture_output=True, cwd="/srv/folio", timeout=60)
    if run.returncode:
        raise RuntimeError(run.stderr.strip()[:500])
    return run.stdout.strip()


def rows(query):
    return json.loads(sql(f"select coalesce(json_agg(q), '[]') from ({query}) q;"))


def get(url, timeout=60):
    for attempt in (1, 2, 3):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 Folio/1.0"})
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read().decode("utf-8", "replace")
        except OSError:
            if attempt == 3:
                raise
            time.sleep(3 * attempt)


def attempt(what, work):
    """One source being down must not stop the others."""
    try:
        return work()
    except Exception as error:
        print(f"{what}: {type(error).__name__} {str(error)[:200]}")
        attempt.failed = True
        return []


attempt.failed = False


def amfi_archive(codes, since):
    """Exact daily NAVs for the last few days, for every scheme at once."""
    def day(d):
        return d.strftime("%d-%b-%Y")
    text = get(f"https://portal.amfiindia.com/DownloadNAVHistoryReport_Po.aspx?frmdt={day(since)}&todt={day(TODAY)}", 90)
    found = []
    for line in text.splitlines():
        # Scheme Code;Scheme Name;Plan;Option;ISIN;ISIN;Net Asset Value;Date
        cells = line.split(";")
        if len(cells) == 8 and cells[0] in codes:
            try:
                price = float(cells[6])
                when = datetime.strptime(cells[7].strip(), "%d-%b-%Y").date()
            except ValueError:
                continue  # "N.A."
            if price > 0:
                found.append((f"mf:{cells[0]}", when, price))
    if not found:
        raise RuntimeError("no NAVs in AMFI's reply; its format may have changed")
    return found


def full_history(code):
    data = json.loads(get(f"https://api.mfapi.in/mf/{code}", 30)).get("data") or []
    return [(f"mf:{code}", datetime.strptime(p["date"], "%d-%m-%Y").date(), float(p["nav"])) for p in data if float(p["nav"]) > 0]


def yahoo(instrument, new):
    ticker = "^NSEI" if instrument == NIFTY else instrument[4:] + ".NS"
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(ticker)}?range={'5y' if new else '1mo'}&interval=1d"
    result = json.loads(get(url, 30))["chart"]["result"][0]
    closes = result["indicators"]["quote"][0]["close"]
    return [(instrument, datetime.fromtimestamp(t, IST).date(), c) for t, c in zip(result["timestamp"], closes) if c]


def save(points):
    if points:
        lines = "".join(f"{i}\t{d}\t{p:.4f}\n" for i, d, p in dict(((i, d), (i, d, p)) for i, d, p in points).values())
        sql("begin; create temp table fresh (instrument text, date date, price numeric) on commit drop;\n"
            f"copy fresh from stdin;\n{lines}\\.\n"
            "insert into public.prices select * from fresh on conflict (instrument, date) do update set price = excluded.price "
            "where prices.price is distinct from excluded.price; commit;")
    return len(points)


def update_prices():
    known = {r["instrument"]: date.fromisoformat(r["latest"]) for r in rows("select instrument, max(date) latest from public.prices group by 1")}
    codes = {str(r["scheme_code"]) for r in rows("select distinct scheme_code from public.funds")}
    # Symbols are typed in by users, so only plain ones go into an address.
    etfs = {f"etf:{r['symbol']}" for r in rows("select distinct symbol from public.etfs") if re.fullmatch(r"[A-Z0-9&_-]{1,24}", r["symbol"])}
    total = 0
    for code in sorted(codes):
        if f"mf:{code}" not in known:
            total += save(attempt(f"history {code}", lambda: full_history(code)))
    if codes:
        # Reaches back over any days missed, but AMFI allows at most 90 at a time.
        oldest = min([known.get(f"mf:{c}", TODAY) for c in codes] + [TODAY - timedelta(days=10)])
        since = max(oldest - timedelta(days=3), TODAY - timedelta(days=85))
        total += save(attempt("AMFI archive", lambda: amfi_archive(codes, since)))
    for instrument in sorted(etfs | {NIFTY}):
        total += save(attempt(f"Yahoo {instrument}", lambda: yahoo(instrument, instrument not in known)))
    return total


def rupees(value, sign=False):
    whole = str(abs(round(value)))
    head, tail = whole[:-3], whole[-3:]
    head = re.sub(r"(\d)(?=(\d\d)+$)", r"\1,", head)
    return (("+" if value >= 0 else "−") if sign else "") + "₹" + (head + "," if head else "") + tail


def percent(value):
    return f"{'+' if value >= 0 else '−'}{abs(value):.2f}%"


def summary(lots, prices):
    """(NAV date, message) for one person, or None when their funds have nothing to report."""
    def on(instrument, when):
        return next((p for d, p in reversed(prices.get(instrument, [])) if d <= when), None)
    funds = {l["instrument"] for l in lots if l["instrument"].startswith("mf:")} or {l["instrument"] for l in lots}
    if not all(len(prices.get(i, [])) > 1 for i in funds):
        return None
    latest = min(prices[i][-1][0] for i in funds)  # The day every fund has a NAV for.
    before = max(d for i in funds for d, _ in prices[i] if d < latest)
    value = invested = change = base = 0
    moves = {}
    for lot in lots:
        if lot["date"] and lot["date"] > latest.isoformat():
            continue
        paid = lot["price"]
        if not lot["units"] and not paid:
            paid = next((p for d, p in prices.get(lot["instrument"], []) if d.isoformat() >= lot["date"]), None)
        units = lot["units"] or (lot["amount"] / paid if paid else None)
        now, then = on(lot["instrument"], latest), on(lot["instrument"], before)
        invested += lot["amount"]
        value += now * units if now and units else lot["amount"]
        if now and then and units and (not lot["date"] or lot["date"] <= before.isoformat()):
            change += (now - then) * units
            base += then * units
            moves[lot["name"]] = (now / then - 1) * 100
    if not base:
        return None
    text = [f"Folio, {latest.day} {latest:%b}", f"{rupees(value)}  {rupees(change, True)} ({percent(change / base * 100)}) since {before.day} {before:%b}",
            f"Total return {rupees(value - invested, True)} ({percent((value / invested - 1) * 100)})", ""]
    text += [f"{name}  {percent(move)}" for name, move in sorted(moves.items(), key=lambda m: -m[1])]
    return latest, "\n".join(text)


def send_summaries():
    token = next((l.split("=", 1)[1].strip() for l in open("/srv/folio/.env") if l.startswith("TELEGRAM_BOT_TOKEN=")), "")
    people = rows("select user_id, chat_id, last_sent from public.telegram_links where chat_id is not null") if token else []
    sent = 0
    for person in people:
        user = person["user_id"]  # A UUID from our own table.
        lots = rows(f"""select 'mf:' || scheme_code instrument, short_name as name, purchase_date as date, invested_amount amount, units, purchase_nav price from public.funds where user_id = '{user}'
            union all select 'etf:' || symbol, short_name, purchase_date, invested_amount, quantity, avg_price from public.etfs where user_id = '{user}'""")
        if not lots:
            continue
        prices = {}
        for r in rows(f"""select instrument, date, price from public.prices where instrument in (select 'mf:' || scheme_code from public.funds where user_id = '{user}'
            union select 'etf:' || symbol from public.etfs where user_id = '{user}') order by date"""):
            prices.setdefault(r["instrument"], []).append((date.fromisoformat(r["date"]), r["price"]))
        ready = summary(lots, prices)
        if not ready or (person["last_sent"] and ready[0].isoformat() <= person["last_sent"]):
            continue
        body = json.dumps({"chat_id": person["chat_id"], "text": ready[1]}).encode()
        try:
            urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", body, {"Content-Type": "application/json"}), timeout=20).close()
        except OSError as error:
            print(f"Telegram: {type(error).__name__} {getattr(error, 'code', '')}")  # Never the address: it holds the token.
            attempt.failed = True
            continue
        sql(f"update public.telegram_links set last_sent = '{ready[0]}' where user_id = '{user}';")
        sent += 1
    return sent


if __name__ == "__main__":
    count = update_prices()
    messages = send_summaries()
    print(f"{datetime.now(IST):%F %T} {'PARTLY FAILED' if attempt.failed else 'ok'} {count} prices checked, {messages} summaries sent")
    sys.exit(attempt.failed)
