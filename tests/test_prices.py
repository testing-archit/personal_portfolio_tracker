import sys, unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "deploy"))
import prices


class Summary(unittest.TestCase):
    PRICES = {"mf:1": [(date(2026, 8, 4), 10.0), (date(2026, 12, 29), 12.0), (date(2026, 12, 30), 11.0)],
              "etf:G": [(date(2026, 12, 29), 110.0), (date(2026, 12, 30), 120.0), (date(2026, 12, 31), 500.0)]}
    LOTS = [dict(instrument="mf:1", name="A", date="2026-08-04", amount=1000, units=None, price=None),
            dict(instrument="etf:G", name="G", date=None, amount=500, units=5, price=100)]

    def test_uses_the_day_every_fund_has_a_nav(self):
        when, text, card = prices.summary(self.LOTS, self.PRICES)
        self.assertEqual([(r["name"], r["text"]) for r in card["rows"]], [("A", "₹1,100"), ("G", "₹600")])
        self.assertEqual((card["big"], card["trend"][-1]["value"], len(card["trend"])), ("₹1,700", 1700, 2))
        self.assertEqual(when, date(2026, 12, 30))
        self.assertIn("₹1,700  −₹50 (−2.86%) since 29 Dec", text)
        self.assertIn("Total return +₹200 (+13.33%)", text)

    def test_money_added_today_is_not_a_gain(self):
        bought = dict(instrument="mf:1", name="A", date="2026-12-30", amount=1100, units=100, price=11)
        self.assertIn("₹2,800  −₹50", prices.summary(self.LOTS + [bought], self.PRICES)[1])

    def test_nothing_to_say_without_prices(self):
        self.assertIsNone(prices.summary(self.LOTS, {}))

    def test_indian_grouping(self):
        self.assertEqual([prices.rupees(v) for v in (5, 1000, 102301, 12345678)], ["₹5", "₹1,000", "₹1,02,301", "₹1,23,45,678"])


class Details(unittest.TestCase):
    def test_finds_the_fund_despite_different_naming(self):
        schemes = [dict(c=str(i), n=n) for i, n in enumerate(["Whiteoak Capital Large & Mid Cap Growth Direct Plan", "Whiteoak Capital Mid Cap IDCW Payout Direct Plan",
                   "Whiteoak Capital Mid Cap Growth Direct Plan", "TrustMF Small Cap Growth Direct Plan"])]
        self.assertEqual(prices.likeliest("WhiteOak Capital Mid Cap Fund Direct Plan Growth", schemes)[0]["c"], "2")
        self.assertEqual(prices.likeliest("TRUSTMF SMALL CAP FUND - Direct Plan - Growth", schemes)[0]["c"], "3")

    def test_category_leaves_out_young_stale_and_payout_funds(self):
        today, old = prices.TODAY.isoformat(), "2020-01-01"
        got = prices.category_returns([dict(c="A-GR", n="A Growth Direct Plan", r={"1": 5, "3": 0, "date": today}), dict(c="A-DP", n="A IDCW Payout Direct Plan", r={"1": 5, "date": today}),
                                       dict(c="B-GR", n="B Growth Direct Plan", r={"1": 9, "date": old})])
        self.assertEqual(got, {"date": today, "funds": [{"code": "A-GR", "name": "A", "1": 5, "3": None, "5": None}]})



class Sips(unittest.TestCase):
    SIP = {"start_date": "2026-01-31", "end_date": None, "last_added": None, "amount": 1000, "step_up": 10}

    def test_each_month_waits_for_its_nav(self):
        points = [(date(2026, 2, 2), 10.0), (date(2026, 2, 27), 11.0), (date(2026, 3, 2), 12.0)]
        found = prices.instalments(self.SIP, points, date(2026, 3, 31))
        self.assertEqual([(str(due), str(when)) for due, when, _, _ in found], [("2026-01-31", "2026-02-02"), ("2026-02-28", "2026-03-02")])

    def test_yearly_increase_and_what_was_already_added(self):
        points = [(date(2027, 2, 1), 10.0)]
        self.assertEqual([a for *_, a in prices.instalments(dict(self.SIP, last_added="2026-12-31"), points, date(2027, 2, 1))], [1100.0])
        self.assertEqual(prices.instalments(dict(self.SIP, last_added="2026-12-31", end_date="2027-01-01"), points, date(2027, 2, 1)), [])


class Sales(unittest.TestCase):
    def test_oldest_units_go_first(self):
        lots = [dict(instrument="mf:1", name="A", date=d, amount=1000, units=100, price=10) for d in ("2026-02-01", "2026-01-01")]
        done = prices.after_sales(lots, [{"instrument": "mf:1", "sale_date": "2026-03-01", "units": 150, "price": 12}], {})
        self.assertEqual([(l["date"], round(l["units"]), l.get("sold")) for l in done], [("2026-02-01", 50, None), ("2026-01-01", 100, "2026-03-01"), ("2026-02-01", 50, "2026-03-01")])


if __name__ == "__main__":
    unittest.main()
