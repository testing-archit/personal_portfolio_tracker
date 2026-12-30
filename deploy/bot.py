#!/usr/bin/env python3
"""The Telegram bot, run by folio-bot.service. It answers people who connected from Poonji, with
their own portfolio only: who someone is comes from their chat, never from what they write."""
import base64, json, re, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import ask
import prices as folio
from prices import day, percent, price_on, rows, rupees, sql, telegram

RANGES = {"31": "1 month", "183": "6 months", "365": "1 year", "0": "All"}
COMMANDS = [("today", "Your portfolio now"), ("holdings", "Pick a holding"), ("markets", "Nifty, GIFT Nifty, India VIX"), ("help", "What I can do"), ("stop", "Disconnect from Poonji")]
HOME = [{"text": "‹ Portfolio", "callback_data": "today:31"}]
INTRO = """Hi, I'm the Poonji bot. I keep an eye on your mutual funds and ETFs.

Every evening, once the day's NAVs are in, I send you a picture of how your portfolio did. You can also ask me any time:

/today  your total, the day's change and a chart
/holdings  pick a fund to see its return, NAV, fee and rank
/markets  Nifty 50, GIFT Nifty, India VIX and more
/stop  disconnect this chat from Poonji

Or just type:
• a fund's name, like "small cap"
• a question, like "how much did I gain this month?" or "why did it fall?"
• a purchase, like "5000 in small cap on 5 jan"

You can also send me your CAMS statement PDF and I'll import it. I always ask before saving anything."""
STRANGER = """Hi, I'm the Poonji bot. I send people a picture of how their mutual funds and ETFs did each evening, and answer questions about them.

This chat isn't connected to a Poonji account yet. Open Poonji, choose the menu, then Evening summary, and use the link there."""
OPEN = {"inline_keyboard": [[{"text": "Open Poonji", "url": "https://portfolio.architgupta.tech"}]]}


def exact(value):
    return f"₹{value:,.2f}" if value < 100000 else rupees(value)


def button(text, data):
    return {"text": text, "callback_data": data}


def holdings_menu(lots):
    names = {}
    for lot in lots:
        names.setdefault(lot["instrument"], lot["name"])
    return {"inline_keyboard": [[button(name, f"fund:{instrument}:365")] for instrument, name in names.items()] + [HOME]}


def rank_of(details, peers):
    """(place, how many) by one-year return among the fund's category, or None."""
    own = next((f["1"] for f in peers.get("funds", []) if f["code"] == details.get("source")), None)
    values = [f["1"] for f in peers.get("funds", []) if f["1"] is not None]
    return (sum(v > own for v in values) + 1, len(values)) if own is not None and len(values) >= 5 else None


def fund_view(lots, prices, instrument, days, details=None, peers=None):
    """(caption, picture contents, buttons) for one holding, or None if this person doesn't hold it."""
    own = [l for l in lots if l["instrument"] == instrument]
    points = prices.get(instrument, [])
    if not own or len(points) < 2:
        return None
    (before, then), (latest, now) = points[-2:]
    units = [folio.units_of(l, prices) for l in own]
    value = sum(now * u if u else l["amount"] for l, u in zip(own, units))
    invested = sum(l["amount"] for l in own)
    gain, gained, move = value - invested, (value / invested - 1) * 100, (now / then - 1) * 100
    name, unit = own[0]["name"], "NAV" if instrument.startswith("mf:") else "Price"
    shown = folio.thin([{"date": d.isoformat(), "value": p} for d, p in points if not days or d >= latest - timedelta(days=days)])
    facts = [{"label": "Total return", "text": f"{rupees(gain, True)}  {percent(gained)}", "up": folio.up(gain, 0)}, {"label": "Invested", "text": rupees(invested)}, {"label": unit, "text": exact(now)}]
    if all(units):
        facts.append({"label": "Average paid", "text": exact(invested / sum(units))})
    if details and details.get("fee"):
        facts.append({"label": "Yearly fee", "text": f"{details['fee']}%"})
    rank = rank_of(details or {}, peers or {})
    if rank:
        facts.append({"label": "1-year rank", "text": f"{rank[0]} of {rank[1]}"})
    card = {"title": name if len(name) < 30 else name[:28] + "…", "logo": name, "date": day(latest), "big": rupees(value), "pill": {"text": percent(move), "up": folio.up(move)}, "note": f"since {day(before)}",
            "facts": facts, "trend": shown, "measure": unit, "rows": []}
    text = f"{name}\n{rupees(value)}, {percent(move)} since {day(before)}\nTotal return {rupees(gain, True)} ({percent(gained)})\n{unit} chart: {RANGES.get(str(days), 'All').lower()}"
    buttons = [[button(("• " if key == str(days) else "") + label, f"fund:{instrument}:{key}") for key, label in RANGES.items()], [button("‹ Holdings", "holdings")] + HOME]
    return text, card, {"inline_keyboard": buttons}


def markets_text():
    with urllib.request.urlopen("http://127.0.0.1:3020/markets", timeout=15) as response:
        quotes = json.load(response)
    lines = [f"{ {True: '🟢', False: '🔴', None: '⚪'}[folio.up(q['change'])]} {q['name']}  {q.get('prefix') or ''}{q['price']:,.2f}  {percent(q['change'])}" + ("  live" if q.get("live") else "") for q in quotes]
    return "Markets\n\n" + "\n".join(lines) if lines else "Market prices aren't available right now. Try again in a minute."


def find(lots, text):
    """The one holding whose name has every word typed, or None."""
    wanted = set(re.findall(r"[a-z0-9]+", text.lower()))
    hits = {l["instrument"] for l in lots if wanted and wanted <= set(re.findall(r"[a-z0-9]+", l["name"].lower()))}
    return hits.pop() if len(hits) == 1 else None


class Reply:
    """Changes the message whose button was pressed, or sends a new one."""

    def __init__(self, token, chat, message=None):
        self.token, self.chat, self.message = token, chat, message
        self.footer = False  # Turned on once we know the person can use the commands.

    def show(self, text, buttons=None, card=None):
        picture = folio.draw(self.token, card) if card else None
        text += folio.FOOTER if self.footer else ""
        extra = {"reply_markup": buttons} if buttons else {}
        old = self.message
        try:
            if picture and old and "photo" in old:
                return telegram(self.token, "editMessageMedia", {"chat_id": self.chat, "message_id": old["message_id"], "media": {"type": "photo", "media": "attach://photo", "caption": text}, **extra}, picture)
            if old and "photo" in old:
                return telegram(self.token, "editMessageCaption", {"chat_id": self.chat, "message_id": old["message_id"], "caption": text, **extra})
            if old and not picture:
                return telegram(self.token, "editMessageText", {"chat_id": self.chat, "message_id": old["message_id"], "text": text, **extra})
        except urllib.error.HTTPError as error:
            if error.code != 400:
                raise
            if b"not modified" in error.read():
                return None  # The same button pressed twice.
        telegram(self.token, "sendPhoto" if picture else "sendMessage", {"chat_id": self.chat, "caption" if picture else "text": text, **extra}, picture)


# What each chat has been asked to confirm: {chat: (when, what, details, number)}. Forgotten after 15 minutes.
# The number is on the buttons too, so an older question's button can't confirm a newer one.
WAITING = {}


def wait_for(chat, what, details):
    number = format(time.time_ns() // 1000, "x")
    WAITING[chat] = (time.time(), what, details, number)
    return number


def waiting(chat, what):
    since, kind, details, _ = WAITING.get(chat, (0, None, None, None))
    return details if kind == what and time.time() - since < 900 else None


def confirmed(chat, what, number):
    """The details a button belongs to, once. Taking them out in one step means two quick presses can't save twice."""
    entry = WAITING.pop(chat, None)
    if entry and entry[3] != number:
        WAITING.setdefault(chat, entry)  # Another question's button: that one still stands.
        return None
    return entry[2] if entry and entry[1] == what and time.time() - entry[0] < 900 else None


def quoted(value):
    return "null" if value is None else "'" + str(value).replace("\x00", "").replace("'", "''") + "'"


def as_person(user, statement):
    """Runs one statement with exactly the rights this person has in the app."""
    claims = quoted(json.dumps({"sub": user, "role": "authenticated"}))
    return sql(f"begin; select set_config('request.jwt.claims', {claims}, true) \\g /dev/null\nset local role authenticated;\n{statement}\ncommit;")


def describe(p):
    paid = f"{p['units']:.6f}".rstrip("0").rstrip(".") + f" at ₹{p['price']:,.2f}" if p["units"] else rupees(p["amount"])
    return f"{paid} in {p['name']}, bought on {day(p['date'])} {p['date'].year}"


def offer(reply, chat, purchase):
    number = wait_for(chat, "add", purchase)
    reply.show(f"Add this purchase?\n\n{describe(purchase)}" + ("" if purchase["units"] else "\nUnits will be worked out from that day's NAV."), {"inline_keyboard": [[button("Add it", f"add:{number}"), button("Cancel", "no")]]})


def start_purchase(reply, chat, user, found, lots):
    """Works out which fund was meant. Held ones come first, then every fund there is."""
    if found["date"] is None or found["date"] > folio.TODAY_NOW():
        return reply.show("I couldn't read that date. Try it like 5 Jan 2026.")
    held = ask.matches(lots, found["words"])
    if len(held) == 1:
        instrument, name = held.popitem()
        if instrument.startswith("etf:") and not found["units"]:
            return reply.show(f"For {name} I need the quantity and price, like: bought 10 {name} at 95.50")
        return offer(reply, chat, {**found, "instrument": instrument, "name": name, "label": next(l for l in lots if l["instrument"] == instrument)})
    if held:
        number = wait_for(chat, "pick", {**found, "choices": {i: {"name": n, "label": next(l for l in lots if l["instrument"] == i)} for i, n in held.items()}})
        return reply.show("Which one did you buy?", {"inline_keyboard": [[button(name, f"pick:{number}:{instrument}")] for instrument, name in held.items()] + [[button("Cancel", "no")]]})
    if found["units"]:
        return reply.show("I can add shares and ETFs you already hold. For a new one, use Add investment in Poonji.", OPEN)
    query = urllib.parse.quote(" ".join(found["words"]))
    request = urllib.request.Request(f"http://127.0.0.1:3020/bot-statement?q={query}", headers={"x-bot-token": folio.bot_token()})
    with urllib.request.urlopen(request, timeout=30) as response:
        schemes = json.load(response)[:8]
    if not schemes:
        return reply.show(f"I couldn't find a fund called \"{' '.join(found['words'])}\". Try fewer words of its name.")
    number = wait_for(chat, "pick", {**found, "choices": {f"mf:{s['code']}": {"name": s["name"], "label": None} for s in schemes}})
    reply.show("You don't hold that yet. Which fund is it?", {"inline_keyboard": [[button(s["name"][:60], f"pick:{number}:mf:{s['code']}")] for s in schemes] + [[button("Cancel", "no")]]})


GUESSES = [("index|nifty|sensex", "Index"), (r"small\s*cap", "Small Cap"), (r"large\s*(&|and)\s*mid", "Other"), (r"mid\s*cap", "Mid Cap"), ("flexi", "Flexi Cap"), (r"large\s*cap|bluechip", "Large Cap"), ("liquid|debt|bond|gilt|duration|overnight", "Debt"), ("hybrid|balanced|arbitrage", "Hybrid")]


def save_purchase(user, p):
    kind, code = p["instrument"].split(":", 1)
    table, key = ("funds", "scheme_code") if kind == "mf" else ("etfs", "symbol")
    known = next(iter(rows(f"select name, short_name, category from public.{table} where user_id = '{user}' and {key} = {quoted(code)} limit 1")), None)
    if not known:
        short = re.sub(r"\s+fund\s*$", "", re.split(r"\s*-\s*|\s+(?=direct|regular|growth)", p["name"], flags=re.I)[0], flags=re.I).strip()[:80]
        known = {"name": p["name"][:180], "short_name": short if len(short) > 1 else p["name"][:80], "category": next((c for pattern, c in GUESSES if re.search(pattern, p["name"], re.I)), "Other")}
    amount = p["amount"] or round(p["units"] * p["price"], 2)
    label = f"{quoted(user)}, {quoted(known['name'])}, {quoted(known['short_name'])}, {quoted(known['category'])}, {quoted(p['date'])}, {amount:.2f}"
    if kind == "mf":
        as_person(user, f"insert into public.funds (user_id, name, short_name, category, purchase_date, invested_amount, scheme_code, units, purchase_nav) values ({label}, {int(code)}, {p['units'] or 'null'}, {p['price'] or 'null'});")
    else:
        as_person(user, f"insert into public.etfs (user_id, name, short_name, category, purchase_date, invested_amount, symbol, exchange, quantity, avg_price) values ({label}, {quoted(code)}, 'NSE', {p['units']}, {p['price']});")


def read_pdf(token, chat, reply, file_id, password):
    path = telegram(token, "getFile", {"file_id": file_id})["file_path"]
    try:
        with urllib.request.urlopen(f"https://api.telegram.org/file/bot{token}/{urllib.parse.quote(path)}", timeout=60) as response:
            pdf = response.read(6_000_000)
    except OSError:
        raise OSError("download failed") from None  # The address holds the bot's token.
    body = json.dumps({"pdf": base64.b64encode(pdf).decode(), "password": password}).encode()
    with urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:3020/bot-statement", body, {"Content-Type": "application/json", "x-bot-token": token}), timeout=90) as response:
        found = json.load(response)
    if found.get("wrongPassword"):
        wait_for(chat, "password", file_id)
        return reply.show("That password doesn't open the file. Send the one you chose when you asked for the statement." if password else "What's the PDF's password? It's the one you chose when you asked for the statement. I'll delete your message as soon as I've used it.", {"inline_keyboard": [[button("Cancel", "no")]]})
    if found.get("problem"):
        return reply.show(found["problem"])
    number = wait_for(chat, "import", {"purchases": found["purchases"], "sold": found["sold"], "until": found.get("until")})
    lines = [f"• {f['name']}: {f['purchases']} purchase{'s' if f['purchases'] != 1 else ''}" + (f", {f['sales']} sale{'s' if f['sales'] != 1 else ''}" if f["sales"] else "") for f in found["funds"]]
    skipped = [f"• {f['name']}: {f['problem']}" for f in found["left"]]
    text = "I read your statement:\n\n" + "\n".join(lines[:15]) + ("\n\nLeft out:\n" + "\n".join(skipped[:5]) if skipped else "") + "\n\nImporting replaces what Poonji has for these funds" + (f" up to {day(date.fromisoformat(found['until']))} {found['until'][:4]}. Newer purchases" if found.get("until") else ". Other holdings") + " stay as they are."
    reply.show(text[:3900], {"inline_keyboard": [[button("Import", f"import:{number}"), button("Cancel", "no")]]})


def save_statement(user, found):
    known = {r["scheme_code"]: r for r in rows(f"select distinct on (scheme_code) scheme_code, name, short_name, category from public.funds where user_id = '{user}'")}
    purchases = [{**p, **{k: known[p["scheme_code"]][k] for k in ("name", "short_name", "category")}} if p["scheme_code"] in known else p for p in found["purchases"]]
    sold, count = found["sold"], len(purchases)
    if found.get("until"):  # An older statement says nothing about what was added since.
        until, codes = date.fromisoformat(found["until"]), ",".join(str(int(c)) for c in {p["scheme_code"] for p in purchases})
        purchases = purchases + rows(f"select scheme_code, name, short_name, category, invested_amount, purchase_date, units, purchase_nav from public.funds where user_id = '{user}' and scheme_code in ({codes}) and purchase_date > '{until}'")
        sold = sold + rows(f"select instrument, sale_date, units, price from public.sales where user_id = '{user}' and instrument in (select 'mf:' || c from unnest(array[{codes}]) c) and sale_date > '{until}'")
    as_person(user, f"select public.import_statement({quoted(json.dumps(purchases))}::jsonb, {quoted(json.dumps(sold))}::jsonb);")
    return count


def connect(token, chat, code):
    if not re.fullmatch(r"[\w-]{16,64}", code):
        return None
    # One use only: the code stops working once a chat has it. A chat shows one account, the latest.
    return sql(f"update public.telegram_links set chat_id = null where chat_id = {chat} and exists (select 1 from public.telegram_links where code = '{code}' and chat_id is null);\n"
               f"update public.telegram_links set chat_id = {chat}, last_sent = null where code = '{code}' and chat_id is null returning user_id;") or None


def answer(token, chat, text, message=None, sent=None):
    """`text` is a typed message, or the data of a pressed button when `message` is given."""
    reply = Reply(token, chat, message)
    command, _, rest = text.partition(" ")
    if command == "/start" and rest and connect(token, chat, rest.strip()):
        reply.show(f"You're connected.\n\n{INTRO}")
        text = command = "/today"  # Then straight to the first picture.
    linked = rows(f"select user_id from public.telegram_links where chat_id = {chat} limit 1")
    if not linked:
        return reply.show(STRANGER, OPEN)
    user = linked[0]["user_id"]
    if message is None and (command in ("/start", "/help") or re.fullmatch(r"\W*(hi+|hey+|hello+|help|menu|start|namaste)\W*", text.lower())):
        return reply.show(INTRO, folio.MENU)
    document = (sent or {}).get("document")
    if document:
        if not (document.get("file_name") or "").lower().endswith(".pdf") or document.get("file_size", 0) > 5_000_000:
            return reply.show("I can read CAMS statement PDFs, up to 5 MB.")
        return read_pdf(token, chat, reply, document["file_id"], (sent.get("caption") or "").strip())
    if message is None and waiting(chat, "password") and not text.startswith("/"):
        file_id = waiting(chat, "password")
        WAITING.pop(chat, None)
        try:
            telegram(token, "deleteMessage", {"chat_id": chat, "message_id": sent["message_id"]})
        except OSError:
            pass  # Old messages can't be deleted; the import still goes ahead.
        return read_pdf(token, chat, reply, file_id, text.strip())
    if message is not None and text == "no":
        WAITING.pop(chat, None)
        return reply.show("Cancelled. Nothing was changed.")
    if message is not None and re.match(r"(add|import|pick):", text):
        kind, number, *rest = text.split(":", 2)
        details = confirmed(chat, kind, number)
        picked = rest[0] if rest else ""
        chosen = details and kind == "pick" and details["choices"].get(picked)
        if not details or (kind == "pick" and not chosen):
            return reply.show("That was a while ago, so I've let it go. Please send it again.")
        if kind == "pick":
            if picked.startswith("etf:") and not details["units"]:
                return reply.show(f"For {chosen['name']} I need the quantity and price, like: bought 10 {chosen['name']} at 95.50")
            return offer(reply, chat, {**details, "instrument": picked, **chosen})
        if kind == "add":
            save_purchase(user, details)
            return reply.show(f"Added: {describe(details)}.", folio.MENU)
        return reply.show(f"Imported {save_statement(user, details)} purchases. Your portfolio is up to date.", folio.MENU)
    reply.footer = True
    action = text if message is not None else {"/holdings": "holdings", "/markets": "markets", "/stop": "stop"}.get(command.split("@")[0], "")

    if action == "markets":
        return reply.show(markets_text(), {"inline_keyboard": [[button("Refresh", "markets")] + HOME]})
    if action == "stop":
        return reply.show("Disconnect this chat from Poonji? Your portfolio isn't touched, and you can connect again from Poonji.", {"inline_keyboard": [[button("Disconnect", "stop:yes"), button("Cancel", "today:31")]]})
    if action == "stop:yes":
        sql(f"delete from public.telegram_links where user_id = '{user}' and chat_id = {chat};")
        reply.footer = False
        return reply.show("Disconnected. You won't get any more summaries. To connect again, use Evening summary in Poonji's menu.", OPEN)

    lots, prices = folio.load_person(user)
    held = [l for l in lots if not l.get("sold")]
    typed = message is None and not text.startswith("/")
    purchase = ask.read_purchase(text, folio.TODAY_NOW()) if typed else None
    if purchase:
        reply.footer = False
        return start_purchase(reply, chat, user, purchase, held)
    if not held:
        return reply.show("There are no holdings in your Poonji yet. Add one there and it will show up here.")
    if action == "holdings":
        return reply.show("Which one?", holdings_menu(held))
    if typed and ask.about_markets(text) and not find(held, text):
        return reply.show(markets_text(), {"inline_keyboard": [[button("Refresh", "markets")] + HOME]})
    answered = ask.reply(text, held, prices, user, folio.TODAY_NOW()) if typed and not find(held, text) else None
    if answered:
        return reply.show(answered, folio.MENU)
    fund = re.fullmatch(r"fund:((?:mf|etf):[A-Z0-9&_-]{1,30}):(\d{1,4})", action)
    instrument, days = (fund[1], int(fund[2])) if fund else (None if message is not None or text.startswith("/") else find(held, text), 365)
    if instrument and any(l["instrument"] == instrument for l in held):
        details = next(iter(rows(f"select data from public.fund_details where key = '{instrument}'")), {}).get("data") or {}
        category = (details.get("category") or "").replace("'", "''")
        peers = next(iter(rows(f"select data from public.fund_details where key = 'category:{category}'")), {}).get("data") if category else None
        view = fund_view(held, prices, instrument, days, details, peers)
        return reply.show(view[0], view[2], view[1]) if view else reply.show("There are no prices for this one yet. They usually arrive by tomorrow morning.", holdings_menu(held))
    if message is None and command != "/today":
        return reply.show("I didn't understand that. Try a fund's name, \"how much did I gain this month?\", or \"5000 in small cap on 5 jan\". Or pick one below.", holdings_menu(held))
    chart = re.fullmatch(r"today:(\d{1,4})", action)
    days = int(chart[1]) if chart else 31
    ready = folio.summary(lots, prices, days or None)
    if not ready:
        return reply.show("There are no prices for your holdings yet. They usually arrive by tomorrow morning.")
    reply.show("\n".join(ready[1].split("\n")[:3]), folio.MENU, ready[2])


def handle(token, update):
    press = update.get("callback_query")
    message = press.get("message") if press else update.get("message")
    if not message or message["chat"]["type"] != "private":
        return
    chat = int(message["chat"]["id"])
    try:
        if press:
            telegram(token, "answerCallbackQuery", {"callback_query_id": press["id"]})
        else:
            telegram(token, "sendChatAction", {"chat_id": chat, "action": "typing"})
        answer(token, chat, (press.get("data") if press else message.get("text")) or "", message if press else None, message)
    except Exception as error:  # One bad message must not stop the bot. The token and the message stay out of the log.
        print(f"Answering failed: {type(error).__name__} {getattr(error, 'code', '')}", flush=True)
        try:
            telegram(token, "sendMessage", {"chat_id": chat, "text": "Something went wrong. Try again in a minute."})
        except OSError:
            pass


def main():
    offset, ready = 0, None
    with ThreadPoolExecutor(3) as pool:
        while True:
            token = folio.bot_token()  # Read each time, so a replaced token works without a restart.
            if not token:
                time.sleep(60)
                continue
            try:
                if token != ready:
                    telegram(token, "setMyCommands", {"commands": [{"command": c, "description": d} for c, d in COMMANDS]})
                    ready, offset = token, 0
                    print("Listening", flush=True)
                updates = telegram(token, "getUpdates", {"offset": offset, "timeout": 50, "allowed_updates": ["message", "callback_query"]}, timeout=65)
            except (OSError, ValueError) as error:
                print(f"Telegram: {type(error).__name__} {getattr(error, 'code', '')}", flush=True)
                time.sleep(10)
                continue
            for update in updates:
                offset = update["update_id"] + 1
                pool.submit(handle, token, update)


if __name__ == "__main__":
    main()
