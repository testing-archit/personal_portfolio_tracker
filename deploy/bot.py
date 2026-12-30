#!/usr/bin/env python3
"""The Telegram bot, run by folio-bot.service. It answers people who connected from Poonji, with
their own portfolio only: who someone is comes from their chat, never from what they write."""
import json, re, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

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

Or type part of a fund's name, like "small cap"."""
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
    facts = [{"label": "Total return", "text": f"{rupees(gain, True)}  {percent(gained)}", "up": gain >= 0}, {"label": "Invested", "text": rupees(invested)}, {"label": unit, "text": exact(now)}]
    if all(units):
        facts.append({"label": "Average paid", "text": exact(invested / sum(units))})
    if details and details.get("fee"):
        facts.append({"label": "Yearly fee", "text": f"{details['fee']}%"})
    rank = rank_of(details or {}, peers or {})
    if rank:
        facts.append({"label": "1-year rank", "text": f"{rank[0]} of {rank[1]}"})
    card = {"title": name if len(name) < 30 else name[:28] + "…", "logo": name, "date": day(latest), "big": rupees(value), "pill": {"text": percent(move), "up": move >= 0}, "note": f"since {day(before)}",
            "facts": facts, "trend": shown, "rows": []}
    text = f"{name}\n{rupees(value)}, {percent(move)} since {day(before)}\nTotal return {rupees(gain, True)} ({percent(gained)})\n{unit} chart: {RANGES.get(str(days), 'All').lower()}"
    buttons = [[button(("• " if key == str(days) else "") + label, f"fund:{instrument}:{key}") for key, label in RANGES.items()], [button("‹ Holdings", "holdings")] + HOME]
    return text, card, {"inline_keyboard": buttons}


def markets_text():
    with urllib.request.urlopen("http://127.0.0.1:3020/markets", timeout=15) as response:
        quotes = json.load(response)
    lines = [f"{'🟢' if q['change'] >= 0 else '🔴'} {q['name']}  {q.get('prefix') or ''}{q['price']:,.2f}  {percent(q['change'])}" + (f"  at {q['time']}" if q.get("time") else "") for q in quotes]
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


def connect(token, chat, code):
    if not re.fullmatch(r"[\w-]{16,64}", code):
        return None
    # One use only: the code stops working once a chat has it. A chat shows one account, the latest.
    return sql(f"update public.telegram_links set chat_id = null where chat_id = {chat} and exists (select 1 from public.telegram_links where code = '{code}' and chat_id is null);\n"
               f"update public.telegram_links set chat_id = {chat}, last_sent = null where code = '{code}' and chat_id is null returning user_id;") or None


def answer(token, chat, text, message=None):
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
    if not held:
        return reply.show("There are no holdings in your Poonji yet. Add one there and it will show up here.")
    if action == "holdings":
        return reply.show("Which one?", holdings_menu(held))
    fund = re.fullmatch(r"fund:((?:mf|etf):[A-Z0-9&_-]{1,30}):(\d{1,4})", action)
    instrument, days = (fund[1], int(fund[2])) if fund else (None if message is not None or text.startswith("/") else find(held, text), 365)
    if instrument and any(l["instrument"] == instrument for l in held):
        details = next(iter(rows(f"select data from public.fund_details where key = '{instrument}'")), {}).get("data") or {}
        category = (details.get("category") or "").replace("'", "''")
        peers = next(iter(rows(f"select data from public.fund_details where key = 'category:{category}'")), {}).get("data") if category else None
        view = fund_view(held, prices, instrument, days, details, peers)
        return reply.show(view[0], view[2], view[1]) if view else reply.show("There are no prices for this one yet. They usually arrive by tomorrow morning.", holdings_menu(held))
    if message is None and command != "/today":
        return reply.show("I couldn't match that to one of your holdings. Pick one below, or tap a command.", holdings_menu(held))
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
        answer(token, chat, (press.get("data") if press else message.get("text")) or "", message if press else None)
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
