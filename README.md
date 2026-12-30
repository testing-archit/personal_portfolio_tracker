# Poonji by archit

<img src="app/icon.png" alt="" width="96">

[![CI/CD](https://github.com/testing-archit/personal_portfolio_tracker/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/testing-archit/personal_portfolio_tracker/actions/workflows/ci-cd.yml)

Poonji (पूँजी, savings) is a private, self-hosted tracker for mutual funds and ETFs, live at [portfolio.architgupta.tech](https://portfolio.architgupta.tech) (sign-in required).

## Features

- Value over time against what you put in, with a Nifty 50 comparison and yearly return (XIRR)
- Several purchases per holding, including monthly SIPs, each with its own units and NAV
- A page for each fund: price history with your purchases marked, and returns over 1, 3 and 5 years
- Import of CAMS+KFintech statements, read in the browser so the PDF is never uploaded
- Goals, with the monthly amount needed to reach each one
- Optional evening summary on Telegram
- Live market ticker with GIFT Nifty and India VIX
- Works as an app from a phone's home screen
- Each holding's trend, latest move, price range and long-term tax date
- What made and lost money, and a day-by-day calendar
- Add a fund by searching its name; no scheme codes needed
- Fund facts (fee, managers, size, risk) and how each fund ranks in its category, from Kuvera
- Official AMFI NAVs and NSE prices for ETFs, saved on the server so pages load without waiting for them
- A what-if tool for changing your mix
- Search, filters, sorting, CSV export and printable reports
- Dark mode, privacy mode and a mobile layout
- Separate accounts: Postgres row-level security lets each user see only their own holdings

## How it works

| Part | What runs it |
|---|---|
| App | Next.js 16, React 19, TypeScript 7, Node.js 26 |
| Sign-in | Supabase Auth, self-hosted; public sign-up is off |
| Data | Our own Postgres 19 on the server, through PostgREST. Nothing is stored with Supabase the company; only its open-source login server is used |
| Prices | [AMFI](https://www.amfiindia.com) for NAVs, [mfapi.in](https://www.mfapi.in) for older history, Yahoo Finance for ETFs and the index |
| Hosting | Docker Compose behind Caddy; only the app is reachable from outside |

Prices are fetched each time the dashboard loads. Funds publish one NAV per business day, usually late in the evening. Exact returns need the allotted units and purchase NAV from the fund statement. Until those are entered, units are estimated from the NAV on the purchase date and marked as estimates.

## Local setup

1. Create a Supabase project and run both files in `database/migrations/` in its SQL editor.
2. In Authentication → Users, create a login. Turn off public sign-up.
3. Copy `.env.example` to `.env.local` and add the project URL and publishable key.
4. Run `npm install`, then `npm run dev`.

## Deployment

- **App changes deploy themselves.** [`ci-cd.yml`](.github/workflows/ci-cd.yml) lints and type-checks every push and pull request, then starts the whole stack from an empty database and tries signing in, adding a fund and reading another user's data. When `main` passes, it publishes the image and Watchtower on the server pulls it.
- **Changes in `deploy/` or `database/migrations/` do not.** Run `./deploy/deploy.sh`. For a migration, run it before pushing the code that needs it.
- **Prices** are fetched every 30 minutes through the evening by `deploy/prices.py` from cron, which then sends the Telegram summaries. `deploy/bot.py` (`folio-bot.service`) answers messages to the bot. Set `TELEGRAM_BOT_TOKEN` in `/srv/folio/.env` to turn those on.
- **Backups** run nightly from cron (`deploy/backup.sh`), with a copy in Cloud Storage.
- **The name "folio"** is still used inside the server (containers, `/srv/folio`, the image) from before the app was renamed.
- **Secrets** are generated on the server and never committed.
