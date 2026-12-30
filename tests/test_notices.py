import sys, unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent.parent / "deploy"))
import notices, prices

START = date(2026, 1, 5)


def lot(when="2026-01-05", amount=90000, units=9000, **more):
    return dict(instrument="mf:1", name="Fund", date=when, amount=amount, units=units, price=10, category="Small Cap", **more)


def history(end, last=12.0):
    days = (end - START).days
    return {"mf:1": [(START + timedelta(days=i), 10 + (last - 10) * i / days) for i in range(days + 1)]}


class Notices(unittest.TestCase):
    def keys(self, lots, today, last=12.0, settings=None):
        return [n[0] for n in notices.for_portfolio(lots, history(today, last), settings or {}, today)]

    def test_only_the_latest_milestone(self):
        self.assertEqual([k for k in self.keys([lot()], date(2026, 6, 3)) if k.startswith("value")], ["value:100000"])

    def test_tax_date_only_when_near_and_in_profit(self):
        self.assertIn("long:mf:1:2026-01-05", self.keys([lot()], date(2026, 12, 28)))
        self.assertNotIn("long:mf:1:2026-01-05", self.keys([lot()], date(2026, 12, 1)))
        self.assertNotIn("long:mf:1:2026-01-05", self.keys([lot()], date(2026, 12, 28), last=9.0))

    def test_sunday_recap_and_anniversary(self):
        self.assertIn("week:2026-12-27", self.keys([lot()], date(2026, 12, 27)))
        self.assertIn("years:1", self.keys([lot()], date(2027, 1, 5)))
        self.assertNotIn("years:1", self.keys([lot()], date(2027, 2, 5)))

    def test_drift(self):
        self.assertIn("drift:2026-06", self.keys([lot()], date(2026, 6, 3), settings={"targets": {"Small Cap": 50, "Large Cap": 50}}))
        self.assertNotIn("drift:2026-06", self.keys([lot()], date(2026, 6, 3), settings={"targets": {"Small Cap": 97, "Large Cap": 3}}))

    def test_sold_holdings_say_nothing(self):
        self.assertEqual(self.keys([lot(sold="2026-05-01")], date(2026, 6, 3)), [])

    def test_goal_behind(self):
        goal = {"id": "g", "name": "House", "target_amount": 1000000, "target_date": "2029-06-03", "instruments": []}
        today = date(2026, 6, 3)
        self.assertEqual(len(notices.for_goals([goal], [lot()], history(today), today)), 1)
        self.assertEqual(notices.for_goals([dict(goal, target_amount=100000)], [lot()], history(today), today), [])

    def test_nobody_is_woken_up(self):
        with patch.object(notices, "rows", side_effect=AssertionError):
            self.assertEqual(notices.send(datetime(2026, 1, 1, 0, 30, tzinfo=prices.IST)), 0)

    def test_fund_changes(self):
        old = {"managers": ["A", "B"], "fee": 1.0, "risk": "High"}
        self.assertEqual(prices.changes(old, {"managers": ["B", "A"], "fee": 1.02, "risk": "high"}), [])
        self.assertEqual([c[0] for c in prices.changes(old, {"managers": ["A"], "fee": 1.2, "risk": "Very High"})], ["managers", "fee", "risk"])
        self.assertEqual(prices.changes({}, old), [])


if __name__ == "__main__":
    unittest.main()
