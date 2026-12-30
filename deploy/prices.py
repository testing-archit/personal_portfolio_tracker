#!/usr/bin/env python3
"""Runs on the server as root from /etc/cron.d/folio-prices, through the evening.

Saves daily prices and fund facts for everything held in Poonji, then sends the Telegram summary to anyone
who asked for it, once all their funds have a new NAV. Safe to run at any time, repeatedly.
With the argument "new" it only fills in funds added since the last run.
"""
import json, re, subprocess, sys, time, urllib.parse, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
TODAY = datetime.now(IST).date()
NIFTY = "index:NIFTY50"


def TODAY_NOW():
    """Today in India; the bot runs for weeks, so it can't keep the date it started with."""
    return datetime.now(IST).date()


def sql(script):
    run = subprocess.run(["docker", "exec", "-i", "folio-db-1", "psql", "-v", "ON_ERROR_STOP=1", "-qAt", "-U", "postgres"],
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
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(ticker)}?{f'period1=1546300800&period2={int(time.time())}' if new else 'range=1mo'}&interval=1d"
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


# Always kept, for the crash test: indexes by company size, and a bond fund. Gold is the ETF added below.
STANDINS = {"147622", "147623", "147625", "147666", "120716", "118987"}


def update_prices():
    known = {r["instrument"]: date.fromisoformat(r["latest"]) for r in rows("select instrument, max(date) latest from public.prices group by 1")}
    codes = {str(r["scheme_code"]) for r in rows("select scheme_code from public.funds union select scheme_code from public.sips where not paused union "
                                                "select (data->>'benchmarkCode')::bigint from public.fund_details where data->>'benchmarkCode' is not null")}
    # Symbols are typed in by users, so only plain ones go into an address.
    etfs = {f"etf:{r['symbol']}" for r in rows("select distinct symbol from public.etfs") if re.fullmatch(r"[A-Z0-9&_-]{1,24}", r["symbol"])}
    codes |= STANDINS
    etfs.add("etf:GOLDBEES")
    total = 0
    for code in sorted(codes):
        if f"mf:{code}" not in known:
            try:
                total += save(full_history(code))
            except Exception as error:
                # Without its past, the last few days alone would look like all there is, and it
                # would never be asked for again. Leave the fund for the next run instead.
                print(f"history {code}: {type(error).__name__}")
                attempt.failed = True
                codes = codes - {code}
    if codes:
        # Reaches back over any days missed, but AMFI allows at most 90 at a time.
        oldest = min([known.get(f"mf:{c}", TODAY) for c in codes] + [TODAY - timedelta(days=10)])
        since = max(oldest - timedelta(days=3), TODAY - timedelta(days=85))
        total += save(attempt("AMFI archive", lambda: amfi_archive(codes, since)))
    for instrument in sorted(etfs | {NIFTY}):
        total += save(attempt(f"Yahoo {instrument}", lambda: yahoo(instrument, instrument not in known)))
    return total


def month_after(first, months):
    """The same day `months` later, or that month's last day."""
    year, month = divmod(first.year * 12 + first.month - 1 + months, 12)
    end = (date(year + (month == 11), (month + 1) % 12 + 1, 1) - timedelta(days=1)).day
    return date(year, month + 1, min(first.day, end))


def instalments(sip, points, today=None):
    """(due date, NAV date, NAV, amount) for each instalment that's due and whose NAV is out."""
    first, found = date.fromisoformat(sip["start_date"]), []
    for months in range(600):
        due = month_after(first, months)
        if due > (today or TODAY) or (sip["end_date"] and due.isoformat() > sip["end_date"]):
            break
        if sip["last_added"] and due.isoformat() <= sip["last_added"]:
            continue
        nav = next(((d, p) for d, p in points if d >= due), None)
        if not nav:
            break  # Not published yet. A later run adds it.
        found.append((due, *nav, round(sip["amount"] * (1 + sip["step_up"] / 100) ** (months // 12), 2)))
    return found


def add_instalments():
    added = 0
    for sip in rows("select id, scheme_code, amount, step_up, start_date, end_date, last_added from public.sips where not paused"):
        points = [(date.fromisoformat(r["date"]), r["price"]) for r in rows(f"select date, price from public.prices where instrument = 'mf:{sip['scheme_code']}' and date >= '{sip['last_added'] or sip['start_date']}' order by date")]
        for due, when, nav, amount in instalments(sip, points):
            units = amount * 0.99995 / nav  # Stamp duty of 0.005% comes off first.
            # Moving last_added and adding the purchase is one step, so two runs at once can't add it twice.
            added += len(sql(f"""with moved as (update public.sips set last_added = '{due}' where id = '{sip['id']}' and not paused and (last_added is null or last_added < '{due}') returning *)
                insert into public.funds (user_id, sip_id, scheme_code, name, short_name, category, invested_amount, purchase_date, units, purchase_nav)
                select user_id, id, scheme_code, name, short_name, category, {amount}, '{when}', {units:.6f}, {nav} from moved returning 'x';""").split())
    return added


KUVERA = "https://api.kuvera.in/mf/api"


def words(name):
    name = re.sub(r"\(.*?\)", " ", name.lower()).replace("trustmf", "trust mf")
    return set(re.findall(r"[a-z0-9]+", name)) - {"fund", "direct", "plan", "option", "mf"}


def likeliest(name, schemes, count=6):
    wanted = words(name)
    return sorted(schemes, key=lambda s: -len(wanted & words(s["n"])) / len(wanted | words(s["n"])))[:count]


def fund_facts(scheme, category):
    managers = [m.strip() for m in (scheme.get("fund_manager") or "").split(";") if m.strip()]
    def number(key):
        try:
            return float(scheme.get(key) or 0) or None
        except (TypeError, ValueError):
            return None
    size = number("aum")
    return {"source": scheme["code"], "category": category, "house": scheme.get("fund_name"), "managers": managers,
            "fee": number("expense_ratio"), "feeDate": scheme.get("expense_ratio_date"), "sizeCrore": size / 10 if size else None,
            "risk": re.sub(r" risk$", "", scheme.get("crisil_rating") or "", flags=re.I) or None,
            "objective": scheme.get("investment_objective"), "started": scheme.get("start_date"),
            "minSip": number("sip_min"), "minLump": number("lump_min"), "lockInDays": number("lock_in_period")}


def category_returns(schemes):
    """Yearly returns of each direct growth fund. A 0 from the source means the fund is too young."""
    oldest = (TODAY - timedelta(days=10)).isoformat()
    funds = {}
    for s in schemes:
        returns = s.get("r") or {}
        if s["c"].endswith("-GR") and "direct" in s["n"].lower() and (returns.get("date") or "") >= oldest:
            funds[s["n"]] = {"code": s["c"], "name": re.sub(r"\s+Growth Direct Plan$", "", s["n"]), **{y: returns.get(y) or None for y in ("1", "3", "5")}}
    return {"date": max((s["r"]["date"] for s in schemes if s["n"] in funds), default=None), "funds": list(funds.values())}


# Index funds stand in for benchmarks: their NAVs include dividends, and the index itself isn't free to use.
BENCHMARKS = [(r"small ?cap 250", "147623"), (r"mid ?cap 150", "147622"), (r"(nifty|bse) 500", "147625"), (r"nifty 100|bse 100", "147666"), (r"nifty 50|sensex", "120716")]
GROWW = "https://groww.in/v1/api"


def groww(name, isins):
    """Exit load, benchmark and the shares inside a fund, or nothing when it isn't listed there."""
    query = urllib.parse.quote(re.sub(r"\s*-?\s*(direct|growth|plan|option|fund).*$", "", name, flags=re.I))
    found = json.loads(get(f"{GROWW}/search/v3/query/global/st_p_query?query={query}&page=0&size=6&web=true", 30))["data"]["content"]
    for item in found:
        if item.get("entity_type") != "Scheme" or not re.fullmatch(r"[a-z0-9-]+", item["id"]):
            continue
        scheme = json.loads(get(f"{GROWW}/data/mf/web/v4/scheme/search/{item['id']}", 30))
        if scheme.get("isin") not in isins:
            continue
        benchmark = scheme.get("benchmark_name") or scheme.get("benchmark")
        shares = [{"name": h["company_name"], "sector": h.get("sector_name") or "Other", "kind": h.get("nature_name") or "", "percent": round(h["corpus_per"], 3)} for h in scheme.get("holdings") or [] if h.get("corpus_per") and h.get("company_name")]
        when = next((h["portfolio_date"][:10] for h in scheme.get("holdings") or [] if h.get("portfolio_date")), None)
        if when:  # A moment before midnight UTC on the day before.
            when = (date.fromisoformat(when) + timedelta(days=1)).isoformat()
        return {"exitLoad": scheme.get("exit_load") or "Nil", "benchmark": re.sub(r" Total Return Index$| TRI$", "", benchmark or "") or None,
                "benchmarkCode": next((code for pattern, code in BENCHMARKS if re.search(pattern, benchmark or "", re.I)), None)}, {"date": when, "shares": shares}
    return {}, None


def standing(funds, code, years):
    """(place, out of how many) by return over some years, or None."""
    own = next((f[years] for f in funds if f["code"] == code), None)
    values = [f[years] for f in funds if f[years] is not None]
    return (sum(v > own for v in values) + 1, len(values)) if own is not None and len(values) >= 5 else None


def changes(old, new):
    """What a holder would want to know: [(field, before, after)]."""
    found = []
    if old.get("managers") and new.get("managers") and set(old["managers"]) != set(new["managers"]):
        found.append(("managers", ", ".join(old["managers"]), ", ".join(new["managers"])))
    if old.get("fee") and new.get("fee") and abs(old["fee"] - new["fee"]) >= 0.05:
        found.append(("fee", f"{old['fee']}%", f"{new['fee']}%"))
    if old.get("risk") and new.get("risk") and old["risk"].lower() != new["risk"].lower():
        found.append(("risk", old["risk"], new["risk"]))
    return found


def note_changes(fresh, ready):
    """Keeps what changed in each fund, and its place in its category once a day."""
    if not fresh:
        return
    old = {r["key"]: r["data"] for r in rows("select key, data from public.fund_details where key like 'mf:%'")}
    events = [(key, field, before, after) for key, data in fresh.items() for field, before, after in changes(old.get(key) or {}, data)]
    ranks = [(key, years, *place) for key, data in fresh.items() for years in ("1", "3", "5")
             if (place := standing((ready.get(f"category:{data['category']}") or {}).get("funds", []), data["source"], years))]
    clean = lambda text: str(text).replace("\\", " ").replace("\t", " ").replace("\n", " ")[:300]
    sql("begin; create temp table seen (i text, d date, f text, b text, a text) on commit drop; create temp table placed (i text, d date, y int, p int, o int) on commit drop;\n"
        "copy seen from stdin;\n" + "".join(f"{key}\t{TODAY}\t{field}\t{clean(before)}\t{clean(after)}\n" for key, field, before, after in events) + "\\.\n"
        "copy placed from stdin;\n" + "".join(f"{key}\t{TODAY}\t{years}\t{place}\t{of}\n" for key, years, place, of in ranks) + "\\.\n"
        "insert into public.fund_events select * from seen on conflict do nothing; insert into public.fund_ranks select * from placed on conflict do nothing; commit;")


def update_inflation():
    """Yearly inflation from the World Bank, looked up once a week."""
    if rows("select 1 from public.fund_details where key = 'rates:inflation' and updated_at > now() - interval '7 days'"):
        return
    found = json.loads(get("https://api.worldbank.org/v2/country/IN/indicator/FP.CPI.TOTL.ZG?format=json&per_page=30", 30))[1]
    data = json.dumps({r["date"]: round(r["value"], 2) for r in found if r["value"] is not None})
    sql(f"insert into public.fund_details (key, data) values ('rates:inflation', '{data}') on conflict (key) do update set data = excluded.data, updated_at = now();")


def update_details(only_new=False):
    held = rows("select distinct on (f.scheme_code) f.scheme_code code, f.name, d.updated_at > now() - interval '20 hours' fresh from public.funds f "
                "left join public.fund_details d on d.key = 'mf:' || f.scheme_code order by f.scheme_code")
    due = [f for f in held if (f["fresh"] is None if only_new else not f["fresh"])]
    if not due:
        return 0
    market = {name: schemes for kind in json.loads(get(f"{KUVERA}/v4/fund_schemes/list.json")).values() for name, houses in kind.items()
              for schemes in [[s for house in houses.values() for s in house]]}
    everything = [s for schemes in market.values() for s in schemes]
    ready = {}

    def look_up(fund):
        meta = json.loads(get(f"https://api.mfapi.in/mf/{fund['code']}/latest", 30))["meta"]
        isins = {meta.get("isin_growth"), meta.get("isin_div_reinvestment")} - {None, ""}
        facts = {}  # Saved even when empty, so an unlisted fund isn't searched for every few minutes.
        for candidate in likeliest(meta["scheme_name"], everything):
            scheme = json.loads(get(f"{KUVERA}/v5/fund_schemes/{urllib.parse.quote(candidate['c'])}.json", 30))
            # Names only narrow it down. The ISIN decides, so one fund never shows another's facts.
            if scheme and scheme[0].get("ISIN") in isins:
                category = next(name for name, schemes in market.items() if candidate in schemes)
                facts = fund_facts(scheme[0], category)
                ready[f"category:{category}"] = category_returns(market[category])
                break
        if facts:
            extra, inside = attempt(f"shares {fund['code']}", lambda: groww(meta["scheme_name"], isins)) or ({}, None)
            facts.update(extra)
            if inside and inside["shares"]:
                ready[f"inside:{fund['code']}"] = inside
        ready[f"mf:{fund['code']}"] = facts

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda fund: attempt(f"details {fund['code']}", lambda: look_up(fund)), due))
    if ready:
        note_changes({key: data for key, data in ready.items() if key.startswith("mf:") and data}, ready)
        lines = "".join(f"{key}\t{json.dumps(data)}\n".replace("\\", "\\\\") for key, data in ready.items())
        sql("begin; create temp table fresh (key text, data jsonb) on commit drop;\n"
            f"copy fresh from stdin;\n{lines}\\.\n"
            "insert into public.fund_details (key, data) select * from fresh on conflict (key) do update set data = case when excluded.key like 'mf:%' then fund_details.data || excluded.data else excluded.data end, updated_at = now(); commit;")
    return len(ready)


def sign_of(value, digits=0):
    """'+', '−' or, when it rounds to nothing, ''."""
    return "" if round(abs(value), digits) == 0 else "+" if value > 0 else "−"


def up(value, digits=2):
    """What a picture's colour follows: True for a gain, False for a loss, None for no change worth showing."""
    return {"+": True, "−": False, "": None}[sign_of(value, digits)]


def rupees(value, sign=False):
    whole = str(abs(round(value)))
    head, tail = whole[:-3], whole[-3:]
    head = re.sub(r"(\d)(?=(\d\d)+$)", r"\1,", head)
    return (sign_of(value) if sign else "") + "₹" + (head + "," if head else "") + tail


def percent(value):
    return f"{sign_of(value, 2)}{abs(value):.2f}%"


def day(d):
    return f"{d.day} {d:%b}"


def price_on(points, when):
    return next((p for d, p in reversed(points or []) if d <= when), None)


def units_of(lot, prices):
    paid = lot["price"]
    if not lot["units"] and not paid:
        paid = next((p for d, p in prices.get(lot["instrument"], []) if d.isoformat() >= lot["date"]), None)
    return lot["units"] or (lot["amount"] / paid if paid else None)


def thin(points, most=160):
    step = max(1, -(-len(points) // most))
    return [p for i, p in enumerate(points) if (len(points) - 1 - i) % step == 0]


def summary(lots, prices, days=31):
    """(NAV date, message, picture) for one person, or None when their funds have nothing to report.
    `days` is how far back the chart goes; None means since the first purchase."""
    held_now = [l for l in lots if not l.get("sold")]
    funds = {l["instrument"] for l in held_now if l["instrument"].startswith("mf:")} or {l["instrument"] for l in held_now}
    if not funds or not all(len(prices.get(i, [])) > 1 for i in funds):
        return None
    latest = min(prices[i][-1][0] for i in funds)  # The day every fund has a NAV for.
    before = max(d for i in funds for d, _ in prices[i] if d < latest)
    everything = [dict(l, units=units_of(l, prices)) for l in lots if not l["date"] or l["date"] <= latest.isoformat()]
    lots = [l for l in everything if not l.get("sold") or l["sold"] > latest.isoformat()]
    if not lots:
        return None
    first = min((l["date"] for l in lots if l["date"]), default=before.isoformat())
    start = max(first, (latest - timedelta(days=days)).isoformat()) if days else first

    def worth(lot, when):
        price = price_on(prices.get(lot["instrument"]), when)
        return price * lot["units"] if price and lot["units"] else lot["amount"]

    dates = thin(sorted({d for i in funds for d, _ in prices[i] if start <= d.isoformat() <= latest.isoformat()}))

    def gained_by(lot, when):
        """What a purchase had made or lost by a day, whether or not it's since been sold."""
        return (lot["proceeds"] if lot.get("sold") and lot["sold"] <= when.isoformat() else worth(lot, when)) - lot["amount"]

    # The gain and not the value: money added would otherwise look like a rise.
    trend = [{"date": d.isoformat(), "value": sum(gained_by(l, d) for l in everything if not l["date"] or l["date"] <= d.isoformat())} for d in dates]
    value, invested = sum(worth(l, latest) for l in lots), sum(l["amount"] for l in lots)
    change = base = 0
    moves, held = {}, {}
    for lot in lots:
        now, then = price_on(prices.get(lot["instrument"]), latest), price_on(prices.get(lot["instrument"]), before)
        held[lot["name"]] = held.get(lot["name"], 0) + worth(lot, latest)
        if now and then and lot["units"] and (not lot["date"] or lot["date"] <= before.isoformat()):
            change += (now - then) * lot["units"]
            base += then * lot["units"]
            moves[lot["name"]] = (now / then - 1) * 100
    if not base:
        return None
    gain, gained = value - invested, (value / invested - 1) * 100
    moved = f"{rupees(change, True)} ({percent(change / base * 100)})"
    text = [f"Poonji, {day(latest)}", f"{rupees(value)}  {moved} since {day(before)}", f"Total return {rupees(gain, True)} ({percent(gained)})", ""]
    text += [f"{name}  {percent(move)}" for name, move in sorted(moves.items(), key=lambda m: -m[1])]
    facts = [{"label": "Total return", "text": f"{rupees(gain, True)}  {percent(gained)}", "up": up(gain, 0)}, {"label": "Invested", "text": rupees(invested)}]
    index, index_before = price_on(prices.get(NIFTY), latest), price_on(prices.get(NIFTY), before)
    if index and index_before:
        facts.append({"label": "Nifty 50", "text": percent((index / index_before - 1) * 100), "up": up((index / index_before - 1) * 100)})
    card = {"title": "Poonji", "date": f"{day(latest)} {latest.year}", "big": rupees(value), "pill": {"text": f"{rupees(change, True)}  {percent(change / base * 100)}", "up": up(change, 0)},
            "note": f"since {day(before)}", "facts": facts, "trend": trend, "measure": "Gain or loss", "signed": True,
            "rows": [{"name": n, "text": rupees(v), "small": percent(moves[n]) if n in moves else "New", "up": up(moves[n]) if n in moves else None} for n, v in sorted(held.items(), key=lambda h: -h[1])]}
    return latest, "\n".join(text), card


def bot_token():
    return next((l.split("=", 1)[1].strip() for l in open("/srv/folio/.env") if l.startswith("TELEGRAM_BOT_TOKEN=")), "")


def telegram(token, method, body, picture=None, timeout=30):
    """Calls Telegram. A picture goes along as an upload named 'photo'."""
    data, kind = json.dumps(body).encode(), "application/json"
    if picture:
        edge = uuid.uuid4().hex
        fields = "".join(f'--{edge}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v if isinstance(v, str) else json.dumps(v)}\r\n' for k, v in body.items())
        data = f'{fields}--{edge}\r\nContent-Disposition: form-data; name="photo"; filename="poonji.png"\r\nContent-Type: image/png\r\n\r\n'.encode() + picture + f"\r\n--{edge}--\r\n".encode()
        kind = f"multipart/form-data; boundary={edge}"
    with urllib.request.urlopen(urllib.request.Request(f"https://api.telegram.org/bot{token}/{method}", data, {"Content-Type": kind}), timeout=timeout) as response:
        return json.load(response)["result"]


def draw(token, card):
    """The picture, or None if it can't be made: a plain message is better than nothing."""
    try:
        request = urllib.request.Request("http://127.0.0.1:3020/telegram-card", json.dumps(card).encode(), {"Content-Type": "application/json", "x-bot-token": token})
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.read()
    except OSError as error:
        print(f"Picture: {type(error).__name__} {getattr(error, 'code', '')}, using text", flush=True)


def after_sales(lots, sales, prices):
    """Splits lots into what's still held and what was sold (marked with the date), oldest units first."""
    lots = sorted((dict(l, units=units_of(l, prices)) for l in lots), key=lambda l: l["date"] or "")
    for sale in sorted(sales, key=lambda s: s["sale_date"]):
        left = sale["units"]
        for lot in list(lots):
            if left <= 0.0005:
                break
            if lot["instrument"] != sale["instrument"] or lot.get("sold") or not lot["units"] or (lot["date"] or "") > sale["sale_date"]:
                continue
            part = min(left, lot["units"])
            cost = lot["amount"] * part / lot["units"]
            lots.append(dict(lot, units=part, amount=cost, sold=sale["sale_date"], proceeds=part * sale["price"]))
            lot["units"], lot["amount"], left = lot["units"] - part, lot["amount"] - cost, left - part
    return [l for l in lots if l["units"] is None or l["units"] > 0.0005]


def load_person(user):
    """(purchases, saved prices) for one user. `user` is a UUID from our own tables, never from a message."""
    lots = rows(f"""select 'mf:' || scheme_code instrument, short_name as name, purchase_date as date, invested_amount amount, units, purchase_nav price, category from public.funds where user_id = '{user}'
        union all select 'etf:' || symbol, short_name, purchase_date, invested_amount, quantity, avg_price, category from public.etfs where user_id = '{user}'""")
    prices = {}
    for r in rows(f"""select instrument, date, price from public.prices where instrument in (select 'mf:' || scheme_code from public.funds where user_id = '{user}'
        union select 'etf:' || symbol from public.etfs where user_id = '{user}' union select '{NIFTY}') order by date""") if lots else []:
        prices.setdefault(r["instrument"], []).append((date.fromisoformat(r["date"]), r["price"]))
    sales = rows(f"select instrument, sale_date, units, price from public.sales where user_id = '{user}'") if lots else []
    return (after_sales(lots, sales, prices) if sales else lots), prices


# Telegram turns these into links, so each is one tap away in every message.
FOOTER = "\n\n/today  /holdings  /markets  /help"
MENU = {"inline_keyboard": [[{"text": "Holdings", "callback_data": "holdings"}, {"text": "Markets", "callback_data": "markets"}],
                            [{"text": "1 month", "callback_data": "today:31"}, {"text": "3 months", "callback_data": "today:92"}, {"text": "All", "callback_data": "today:0"}]]}


def send_summaries():
    token = bot_token()
    people = rows("select user_id, chat_id, last_sent, coalesce((select data->>'quiet' from public.settings s where s.user_id = l.user_id), 'false') = 'true' quiet from public.telegram_links l where chat_id is not null") if token else []
    sent = 0
    for person in people:
        user = person["user_id"]
        ready = summary(*load_person(user))
        if not ready or (person["last_sent"] and ready[0].isoformat() <= person["last_sent"]):
            continue
        if person["quiet"] and person["last_sent"] and (ready[0] - date.fromisoformat(person["last_sent"])).days < 7:
            continue  # Quiet mode: one a week.
        picture = draw(token, ready[2])
        try:
            # The caption is what shows in the notification and what a screen reader reads.
            telegram(token, "sendPhoto" if picture else "sendMessage", {"chat_id": person["chat_id"], "caption" if picture else "text": ("\n".join(ready[1].split("\n")[:3]) if picture else ready[1]) + FOOTER, "reply_markup": MENU}, picture)
        except OSError as error:
            print(f"Telegram: {type(error).__name__} {getattr(error, 'code', '')}")  # Never the address: it holds the token.
            attempt.failed = True
            continue
        sql(f"update public.telegram_links set last_sent = '{ready[0]}' where user_id = '{user}';")
        sent += 1
    return sent


if __name__ == "__main__":
    only_new = sys.argv[1:] == ["new"]
    if only_new and not rows("select 1 from public.funds f where not exists (select 1 from public.fund_details d where d.key = 'mf:' || f.scheme_code) union select 1 from public.etfs e where not exists (select 1 from public.prices p where p.instrument = 'etf:' || e.symbol) limit 1"):
        sys.exit()
    count = update_prices()
    instalments_added = attempt("SIP instalments", add_instalments) or 0
    details = attempt("fund details", lambda: update_details(only_new)) or 0
    attempt("inflation", update_inflation)
    messages = 0 if only_new else send_summaries()
    sys.modules["prices"] = sys.modules["__main__"]
    import notices
    attempt("notices", notices.collect)
    told = attempt("sending notices", notices.send) or 0
    print(f"{datetime.now(IST):%F %T} {'PARTLY FAILED' if attempt.failed else 'ok'} {count} prices checked, {details} details saved, {instalments_added} instalments added, {messages} summaries and {told} notices sent")
    sys.exit(attempt.failed)
