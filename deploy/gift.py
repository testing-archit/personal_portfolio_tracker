#!/usr/bin/env python3
"""Runs on the server as root every minute from /etc/cron.d/folio-prices.

NSE publishes only GIFT Nifty's latest price, so its chart is drawn from what is saved here.
While the market is closed NSE repeats the last trade's time, and nothing new is saved.
"""
import json
from datetime import datetime, timedelta, timezone

import prices

NAME = "GIFT"


def read(reply):
    """(time, price) from NSE's market status."""
    gift = json.loads(reply)["giftnifty"]
    at = datetime.strptime(gift["TIMESTMP"], "%d-%b-%Y %H:%M").replace(tzinfo=prices.IST)
    price = float(gift["LASTPRICE"])
    if price <= 0:
        raise ValueError("no price")
    return at, price


def save(at, price):
    prices.sql(f"""
insert into public.ticks (instrument, at, price) values ('{NAME}', '{at.isoformat()}', {price}) on conflict (instrument, at) do update set price = excluded.price;
""")


def tidy():
    """Keeps each older day's last price."""
    prices.sql(f"""
delete from public.ticks t where t.instrument = '{NAME}' and t.at < now() - interval '8 days'
  and exists (select 1 from public.ticks n where n.instrument = t.instrument and n.at > t.at and (n.at at time zone 'Asia/Kolkata')::date = (t.at at time zone 'Asia/Kolkata')::date);
""")


if __name__ == "__main__":
    now = datetime.now(timezone.utc)
    try:
        save(*read(prices.get("https://www.nseindia.com/api/marketStatus", timeout=10)))
        if now.minute == 0:
            tidy()
    except Exception as error:
        print(f"{now.astimezone(prices.IST):%Y-%m-%d %H:%M} GIFT Nifty: {type(error).__name__} {str(error)[:200]}")
