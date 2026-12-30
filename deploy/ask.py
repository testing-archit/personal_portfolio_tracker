"""Understands what people type to the bot: questions about their money, and purchases to add.
It matches words here on the server, so nothing anyone writes is sent to another company."""
import re
from datetime import date, timedelta

import prices as folio
from prices import day, percent, price_on, rows, rupees

MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()
COMMON = set("fund funds cap index nifty direct growth plan the and etf mutual scheme india indian regular option of in my".split())
CATEGORIES = {"small cap": "Small Cap", "smallcap": "Small Cap", "mid cap": "Mid Cap", "midcap": "Mid Cap", "large cap": "Large Cap", "largecap": "Large Cap", "flexi": "Flexi Cap", "gold": "Gold ETF", "debt": "Debt", "hybrid": "Hybrid", "shares": "Shares", "stocks": "Shares", "index": "Index"}
words = lambda text: re.findall(r"[a-z0-9]+", text.lower())


def read_date(text, today):
    """(date, the text without it). No date means today."""
    low = text.lower()
    for name, back in (("day before yesterday", 2), ("yesterday", 1), ("today", 0)):
        if re.search(rf"\b{name}\b", low):
            return today - timedelta(days=back), re.sub(rf"\b(on\s+)?{name}\b", " ", low)
    for pattern, order in ((r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b", "ymd"), (r"\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b", "dmy"),
                           (rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({'|'.join(MONTHS)})[a-z]*\.?,?(?:\s+(\d{{4}}))?\b", "dny"), (rf"\b({'|'.join(MONTHS)})[a-z]*\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?,?(?:\s+(\d{{4}}))?\b", "ndy")):
        found = re.search(pattern, low)
        if not found:
            continue
        part = dict(zip(order, found.groups()))
        month = MONTHS.index(part["n"]) + 1 if "n" in part else int(part["m"])
        year = int(part["y"]) if part.get("y") else today.year
        year += 2000 if year < 100 else 0
        try:
            when = date(year, month, int(part["d"]))
        except ValueError:
            return None, low
        if not part.get("y") and when > today:  # "5 dec" said in January means last December.
            when = when.replace(year=year - 1)
        return when, re.sub(r"\bon\s*$", " ", low[:found.start()]) + " " + low[found.end():]
    return today, low


def read_purchase(text, today):
    """{amount or units and price, date, words} for something like "5000 in small cap on 5 jan", or None."""
    when, rest = read_date(text, today)
    verb = re.search(r"\b(add|added|bought|buy|invested|invest|purchased|put)\b", rest)
    number = r"(?:₹|rs\.?\s*|inr\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|l)?\b"
    lot = re.search(rf"\b(\d+(?:\.\d+)?)\s*(?:units?|shares?|qty)?\s*(?:of\s+)?(.+?)\s+(?:at|@)\s*{number}", rest)
    if verb and lot:
        return {"units": float(lot[1]), "price": float(lot[3].replace(",", "")), "amount": None, "date": when, "words": [w for w in words(lot[2]) if w not in ("units", "shares", "unit", "share", "of")]}
    found = re.search(rf"{number}\s*(?:rupees|rs\.?)?\s*(?:in|into|to|of|on)\s+(.+)", rest)
    if not found and verb:
        found = re.search(rf"{number}\s+(.+)", rest)
    if not found or not (verb or re.search(r"\b(in|into)\b", rest)) or "?" in text:
        return None
    many = {"k": 1e3, "t": 1e3, "l": 1e5}.get((found[2] or " ")[0], 1)
    amount = float(found[1].replace(",", "")) * many
    named = [w for w in words(found[3]) if w not in ("rupees", "rs", "please", "fund", "my", "the", "sip")]
    return {"units": None, "price": None, "amount": amount, "date": when, "words": named} if amount >= 1 and named else None


def matches(lots, wanted):
    """{instrument: name} of holdings whose name or category has every word."""
    return {l["instrument"]: l["name"] for l in lots if wanted and set(wanted) <= set(words(f"{l['name']} {l.get('category') or ''}"))}


def about(lots, text):
    """(the holdings a question is about, what to call them)."""
    low = " ".join(words(text))
    named = {l["instrument"]: l["name"] for l in lots if set(words(l["name"])) - COMMON - {"small", "mid", "large", "flexi", "gold", "150", "250", "50", "100"} & set(words(text))}
    if named:
        return [l for l in lots if l["instrument"] in named], " and ".join(sorted(set(named.values())))
    for word, category in CATEGORIES.items():
        if re.search(rf"\b{word}\b", low):
            return [l for l in lots if l.get("category") == category], category
    return lots, None


def about_markets(text):
    """Whether it's the markets that are asked about, not how someone's own money compares with them."""
    low = " ".join(words(text))
    return bool(re.search(r"\b(nifty|sensex|vix|crude|markets?|dollar)\b", low)) and not re.search(r"\b(my|i|me|portfolio|fund|index fund|bought|against|compared|beat)\b", low)


def period(text, today, latest):
    low = text.lower()
    if re.search(r"\btoday|day's\b", low):
        return None, "day"
    for pattern, back, name in ((r"\bweek\b", 7, "the past week"), (r"\bmonth\b", 30, "the past month"), (r"\b(3|three) months\b", 91, "the past 3 months"), (r"\b(6|six) months\b", 182, "the past 6 months"), (r"\byear\b", 365, "the past year")):
        found = re.search(pattern, low)
        if found:
            return latest - timedelta(days=back), name
    return None, None


def worth(lot, prices, when):
    price, units = price_on(prices.get(lot["instrument"]), when), folio.units_of(lot, prices)
    return price * units if price and units else lot["amount"]


def moved(lots, prices, since, latest):
    """What holdings gained since a day; money added after it only counts for what it earned."""
    return sum(worth(l, prices, latest) - (worth(l, prices, since) if not l["date"] or l["date"] <= since.isoformat() else l["amount"]) for l in lots)


def by_holding(lots):
    groups = {}
    for lot in lots:
        groups.setdefault(lot["name"], []).append(lot)
    return groups


def reply(text, lots, prices, user, today):
    """An answer in words, or None when this isn't a question we know."""
    low = " ".join(words(text))
    has = lambda pattern: re.search(rf"\b({pattern})\b", low)
    dates = [prices[l["instrument"]][-1][0] for l in lots if prices.get(l["instrument"])]
    if not dates:
        return None
    latest = max(dates)
    if has("next sip|sips?|instalments?|installments?"):
        due = []
        for sip in rows(f"select short_name, amount, start_date, end_date, step_up from public.sips where user_id = '{user}' and not paused"):
            first, months = date.fromisoformat(sip["start_date"]), 0
            while folio.month_after(first, months) < today:
                months += 1
            when = folio.month_after(first, months)
            if not sip["end_date"] or when.isoformat() <= sip["end_date"]:
                due.append((when, sip["short_name"], sip["amount"] * (1 + sip["step_up"] / 100) ** (months // 12)))
        return "Coming up:\n" + "\n".join(f"{day(when)}: {rupees(amount)} into {name}" for when, name, amount in sorted(due)) if due else "You have no running SIPs in Poonji. Add one with Add investment, then Monthly SIP."
    if has("tax|taxes|ltcg|stcg"):
        return "The Tax page works that out for each purchase, with what's tax-free this year:\nhttps://portfolio.architgupta.tech/tax"
    if has("goals?|on track"):
        goals = rows(f"select name, target_amount, target_date, instruments from public.goals where user_id = '{user}' order by target_date")
        lines = [f"{g['name']}: {sum(worth(l, prices, latest) for l in lots if not g['instruments'] or l['instrument'] in g['instruments']) / g['target_amount'] * 100:.0f}% of {rupees(g['target_amount'])}, by {day(date.fromisoformat(g['target_date']))} {g['target_date'][:4]}" for g in goals]
        return "\n".join(lines) or "You haven't set a goal yet. Add one on the Planner tab in Poonji."
    own, name = about(lots, text)
    if not own:
        return f"You don't hold anything in {name}."
    if has("fees?|expenses?|charges?|expense ratio"):
        facts = {r["key"]: r["data"].get("fee") for r in rows("select key, data from public.fund_details where key like 'mf:%'")}
        costs = [(n, facts.get(group[0]["instrument"]), sum(worth(l, prices, latest) for l in group)) for n, group in by_holding(own).items()]
        known = [(n, fee, value * fee / 100) for n, fee, value in costs if fee]
        return "\n".join(f"{n}: {fee}% a year, about {rupees(cost)}" for n, fee, cost in known) + f"\n\nAbout {rupees(sum(c for *_, c in known))} a year in all, already taken out of the NAV." if known else "I don't have fees for that yet."
    since, span = period(text, today, latest)
    if has("best|worst|top|highest|lowest|losing|winner|loser"):
        start = since or date.min
        ranked = []
        for n, group in by_holding(own).items():
            base = sum(l["amount"] if not since or (l["date"] and l["date"] > since.isoformat()) else worth(l, prices, since) for l in group)
            gain = moved(group, prices, since, latest) if since else sum(worth(l, prices, latest) - l["amount"] for l in group)
            ranked.append((gain / base * 100 if base else 0, n, gain))
        ranked.sort(reverse=not has("worst|lowest|losing|loser"))
        title = f"{'Worst' if has('worst|lowest|losing|loser') else 'Best'} first, {f'over {span}' if since else 'since you bought'}:"
        return title + "\n" + "\n".join(f"{n}: {percent(p)} ({rupees(g, True)})" for p, n, g in ranked[:6])
    why = has("why|reason")
    if why or span or has("fall|fell|is down|is up|am i up|am i down|rise|rose|change|changed|gain|gained|earn|earned|lost|loss|profit|return|returns|doing|perform|performance"):
        if span == "day" or why and not since:
            before = max((d for l in own for d, _ in prices.get(l["instrument"], []) if d < latest), default=latest)
            parts = sorted(((moved(group, prices, before, latest), n) for n, group in by_holding(own).items()), key=lambda x: -abs(x[0]))
            total = sum(p for p, _ in parts)
            return f"{name or 'Your portfolio'} moved {rupees(total, True)} on {day(latest)}.\n" + "\n".join(f"{n}: {rupees(p, True)}" for p, n in parts[:5])
        if since:
            gain, base = moved(own, prices, since, latest), sum(worth(l, prices, since) if not l["date"] or l["date"] <= since.isoformat() else l["amount"] for l in own)
            return f"{name or 'Your portfolio'} over {span}: {rupees(gain, True)} ({percent(gain / base * 100 if base else 0)}). New money isn't counted as gain."
        value, paid = sum(worth(l, prices, latest) for l in own), sum(l["amount"] for l in own)
        return f"{name or 'Your portfolio'}: {rupees(value - paid, True)} ({percent((value / paid - 1) * 100)}) since you bought."
    if has("how much|value|worth|total|invested|balance|kitna|share|percent"):
        value, paid = sum(worth(l, prices, latest) for l in own), sum(l["amount"] for l in own)
        whole = sum(worth(l, prices, latest) for l in lots)
        return f"{name or 'Your portfolio'}: {rupees(value)}, from {rupees(paid)} invested ({percent((value / paid - 1) * 100)})." + (f"\nThat's {value / whole * 100:.0f}% of your portfolio." if name else "")
    return None
