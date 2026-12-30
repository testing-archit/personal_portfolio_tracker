import sys, unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent.parent / "deploy"))
import bot

START = date(2026, 8, 4)
PRICES = {"mf:1": [(START + timedelta(days=i), 10 + i / 10) for i in range(100)], "etf:GOLD": [(START, 100.0), (START + timedelta(days=99), 90.0)]}
LOTS = [dict(instrument="mf:1", name="Trust Small Cap", date="2026-08-04", amount=1000, units=None, price=None), dict(instrument="etf:GOLD", name="ICICI Gold ETF", date=None, amount=1000, units=10, price=100)]


class Bot(unittest.TestCase):
    def say(self, text, linked=True, message=None):
        said = []
        with patch.object(bot, "rows", lambda q: [{"user_id": "u"}] if linked and "telegram_links" in q else []), patch.object(bot.folio, "load_person", lambda user: (LOTS, PRICES)), \
             patch.object(bot, "sql", lambda q: said.append(("sql", q)) or ""), patch.object(bot.Reply, "show", lambda self, text, buttons=None, card=None: said.append((text, card))):
            bot.answer("t", 5, text, message)
        return said

    def test_strangers_see_nothing(self):
        for text in ("hey", "/today", "trust", "/holdings"):
            said = self.say(text, linked=False)
            self.assertEqual(len(said), 1)
            self.assertIn("isn't connected", said[0][0])
            self.assertIsNone(said[0][1])

    def test_a_fund_can_be_asked_for_by_name(self):
        self.assertEqual(self.say("small cap")[0][1]["title"], "Trust Small Cap")
        self.assertEqual(self.say("gold")[0][1]["big"], "₹900")
        self.assertEqual(self.say("/today")[0][1]["title"], "Poonji")
        self.assertIn("didn't understand", self.say("what's up")[0][0])

    def test_introduces_itself(self):
        for text in ("hey", "Hi!", "/start", "/help"):
            self.assertTrue(self.say(text)[0][0].startswith("Hi, I'm the Poonji bot"))

    def test_connecting_introduces_the_bot_then_shows_the_portfolio(self):
        with patch.object(bot, "connect", lambda *_: "u"):
            said = self.say("/start abcdefghijklmnopqrst")
        self.assertTrue(said[0][0].startswith("You're connected."))
        self.assertEqual(said[1][1]["title"], "Poonji")

    def test_every_answer_ends_with_the_commands(self):
        sent = []
        with patch.object(bot, "rows", lambda q: [{"user_id": "u"}] if "telegram_links" in q else []), patch.object(bot.folio, "load_person", lambda user: (LOTS, PRICES)), patch.object(bot.folio, "draw", lambda *_: b"x"), \
             patch.object(bot, "markets_text", lambda: "Markets"), patch.object(bot, "telegram", lambda token, method, body, picture=None: sent.append(body)):
            for text in ("hey", "/help", "/today", "/holdings", "/markets", "/stop", "gold", "nonsense"):
                bot.answer("t", 5, text)
        self.assertEqual(len(sent), 8)
        for body in sent:
            text = body.get("caption") or body["text"]
            self.assertTrue(all(c in text for c in ("/today", "/holdings", "/markets")), text)
            self.assertLess(len(text), 1024)

    def test_buttons_cannot_reach_funds_the_person_does_not_hold(self):
        self.assertEqual(self.say("fund:mf:2:365", message={})[0][1]["title"], "Poonji")

    def test_codes_are_checked_before_they_reach_the_database(self):
        self.assertFalse([s for s in self.say("/start x'; drop table funds; --", linked=False) if s[0] == "sql"])

    def test_disconnecting_asks_first(self):
        self.assertFalse([s for s in self.say("/stop") if s[0] == "sql"])
        self.assertTrue([s for s in self.say("stop:yes", message={}) if s[0] == "sql"])

    def test_rank(self):
        peers = {"funds": [{"code": str(i), "1": i} for i in range(1, 7)] + [{"code": "new", "1": None}]}
        self.assertEqual(bot.rank_of({"source": "5"}, peers), (2, 6))
        self.assertIsNone(bot.rank_of({"source": "new"}, peers))


if __name__ == "__main__":
    unittest.main()
