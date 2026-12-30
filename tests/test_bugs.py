"""One test for each mistake found in the full review of 31 December 2026."""
import sys, unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent.parent / "deploy"))
import ask, bot, gift, prices


class Bot(unittest.TestCase):
    def test_an_old_button_cannot_confirm_a_newer_question(self):
        first = bot.wait_for(1, "add", "first")
        second = bot.wait_for(1, "add", "second")
        self.assertNotEqual(first, second)
        self.assertIsNone(bot.confirmed(1, "add", first))
        self.assertEqual(bot.confirmed(1, "add", second), "second")
        self.assertIsNone(bot.confirmed(1, "add", second))  # Pressed twice.

    def test_long_numbers_are_shown_whole(self):
        text = bot.describe({"units": 1234.567, "price": 25078.65, "name": "X", "date": date(2026, 1, 5)})
        self.assertIn("1234.567 at ₹25,078.65", text)

    def test_a_question_about_the_market_is_not_about_your_money(self):
        self.assertTrue(ask.about_markets("how is nifty doing"))
        self.assertFalse(ask.about_markets("is my portfolio beating the nifty"))

    def test_money_added_today_is_not_a_gain(self):
        lots = [dict(instrument="mf:1", name="A", date="2026-01-02", amount=1000, units=100, price=10, category="Index")]
        points = {"mf:1": [(date(2026, 1, 1), 8), (date(2026, 1, 2), 10)]}
        self.assertIn("+₹0", ask.reply("why did it move", lots, points, "u", date(2026, 1, 2)))


class Prices(unittest.TestCase):
    def test_a_fund_whose_history_failed_is_left_for_the_next_run(self):
        asked = []
        def rows(query):
            return [{"scheme_code": 999}] if "from public.funds" in query else [{"instrument": f"mf:{c}", "latest": prices.TODAY.isoformat()} for c in prices.STANDINS] if "max(date)" in query else []
        def archive(codes, since):
            asked.extend(codes)
            return []
        def fail(code):
            raise OSError("down")
        with patch.object(prices, "rows", rows), patch.object(prices, "full_history", fail), patch.object(prices, "amfi_archive", archive), patch.object(prices, "yahoo", lambda *a: []), patch("builtins.print"):
            prices.update_prices()
        prices.attempt.failed = False
        self.assertNotIn("999", asked)
        self.assertTrue(asked)


class Gift(unittest.TestCase):
    def test_reads_the_time_as_indian(self):
        at, price = gift.read('{"giftnifty": {"TIMESTMP": "31-Dec-2026 00:55", "LASTPRICE": "25284.0"}}')
        self.assertEqual((at.isoformat(), price), ("2026-12-31T00:55:00+05:30", 25284.0))


if __name__ == "__main__":
    unittest.main()
