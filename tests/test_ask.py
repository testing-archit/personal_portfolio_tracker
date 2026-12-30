import sys, unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent.parent / "deploy"))
import ask

TODAY = date(2026, 1, 10)
START = date(2025, 1, 1)
LOTS = [dict(instrument="mf:1", name="ICICI Prudential Large Cap", date="2025-01-01", amount=1000, units=100, price=10, category="Large Cap"),
        dict(instrument="mf:2", name="TRUSTMF Small Cap", date="2025-01-01", amount=1000, units=100, price=10, category="Small Cap")]
DAYS = (TODAY - START).days
PRICES = {"mf:1": [(START + timedelta(days=i), 10 + i / DAYS) for i in range(DAYS + 1)], "mf:2": [(START + timedelta(days=i), 10 + 5 * i / DAYS) for i in range(DAYS + 1)]}


class Purchases(unittest.TestCase):
    def read(self, text):
        found = ask.read_purchase(text, TODAY)
        return found and (found["amount"], found["units"], found["price"], found["date"] and found["date"].isoformat(), " ".join(found["words"]))

    def test_amounts_and_dates(self):
        self.assertEqual(self.read("5000 in small cap on 5 jan"), (5000, None, None, "2026-01-05", "small cap"))
        self.assertEqual(self.read("Bought ₹5,000 of ICICI large cap yesterday"), (5000, None, None, "2026-01-09", "icici large cap"))
        self.assertEqual(self.read("invested 1.5 lakh into parag parikh flexi on 20/12/2025"), (150000, None, None, "2025-12-20", "parag parikh flexi"))
        self.assertEqual(self.read("add 5k trustmf 28 dec"), (5000, None, None, "2025-12-28", "trustmf"))
        self.assertEqual(self.read("put 2000 in small cap on 31/02/2026")[3], None)

    def test_quantity_at_price(self):
        self.assertEqual(self.read("bought 10 goldietf at 95.50 on 2 january 2026"), (None, 10, 95.5, "2026-01-02", "goldietf"))

    def test_questions_and_names_are_not_purchases(self):
        for text in ("small cap", "how much do I have in small cap?", "nifty 50", "how did it do in 2025?", "gained in the last 30 days", "hi"):
            self.assertIsNone(self.read(text), text)


class Questions(unittest.TestCase):
    def ask(self, text):
        with patch.object(ask, "rows", return_value=[]):
            return ask.reply(text, LOTS, PRICES, "u", TODAY)

    def test_answers(self):
        self.assertIn("₹2,600", self.ask("how much is my portfolio worth?"))
        self.assertIn("TRUSTMF Small Cap: ₹1,500", self.ask("how much do I have in trustmf"))
        self.assertIn("Small Cap: ₹1,500", self.ask("what's my small cap value"))
        self.assertTrue(self.ask("best fund").split("\n")[1].startswith("TRUSTMF"))
        self.assertTrue(self.ask("which is my worst fund").split("\n")[1].startswith("ICICI"))
        self.assertIn("the past month", self.ask("how much did I gain this month?"))
        self.assertIn("moved", self.ask("why did it fall?"))
        self.assertIn("/tax", self.ask("how much tax will I pay"))
        self.assertIn("no running SIPs", self.ask("when is my next sip"))
        self.assertIn("don't hold anything in Gold", self.ask("how much gold do i have"))

    def test_leaves_the_rest_alone(self):
        self.assertIsNone(self.ask("small cap"))
        self.assertIsNone(self.ask("thanks"))


if __name__ == "__main__":
    unittest.main()
