# Poonji by archit

<img src="app/icon.png" alt="" width="96">

[![CI/CD](https://github.com/testing-archit/personal_portfolio_tracker/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/testing-archit/personal_portfolio_tracker/actions/workflows/ci-cd.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=white)
![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)
![PostgreSQL 19](https://img.shields.io/badge/PostgreSQL-19-4169e1?logo=postgresql&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ed?logo=docker&logoColor=white)
![PWA installable](https://img.shields.io/badge/PWA-installable-5a0fc8?logo=pwa&logoColor=white)

Poonji (पूँजी, savings) is a private, self-hosted tracker for mutual funds, ETFs and everything else you own, live at [poonji.architgupta.tech](https://poonji.architgupta.tech). The tracker needs a login; the calculators and guides there are open to everyone.

![The landing page: a pot that fills as you change the monthly amount and years](docs/landing.png)

![The tracker's holdings page, with made-up funds and amounts](public/shots/holdings.png)

## Features

**Open to everyone**
- Calculators for SIPs, step-up SIPs, retirement, monthly withdrawals and capital gains tax, each with its method and worked examples
- Short guides to XIRR, exit loads, the ₹1.25 lakh tax-free limit and CAMS statements

**Your money**
- Total, day change and gain over time, compared with the Nifty 50. The chart shows gain by default, so money you add never looks like profit
- Several purchases per holding, sales, and monthly SIPs that add their own instalments
- A page for each holding: price history with your purchases marked, returns, rolling returns, fund facts and rank in its category
- Import of CAMS+KFintech statements, read in the browser so the PDF is never uploaded
- Net worth with deposits, PPF, EPF, NPS, gold, property and loans, plus folios and nominees
- Family sharing and view-only links

**Understanding it**
- Analysis in short sections: health check, the companies and sectors inside your funds, fund overlap, fees, a March 2020 replay and a fixed deposit comparison
- Tax by fund: tax-free gains left this year, purchases worth holding a little longer, exit loads and a capital gains report
- Goals, a SIP calendar, what-if, retirement and withdrawal calculators, and a target split
- Weekly and yearly recaps, and side-by-side fund comparison

**Markets**
- Live prices for Indian and world indices, crude, metals and currencies, each with its own page and history
- GIFT Nifty's chart, drawn from prices saved here every minute because NSE only publishes the latest one

**Using it**
- Installs from a phone's browser to the Home Screen, updates itself, opens offline with the last figures, and supports swiping between tabs and pulling to refresh
- Face ID or fingerprint sign-in, phone notifications, price alerts, and a Telegram bot with an evening summary
- Hindi labels, larger text, quiet mode, hidden amounts, and dark or light mode
- Separate accounts: Postgres row-level security lets each user see only their own data and what's shared with them

## How it works

| Part | What runs it |
|---|---|
| App | Next.js 16, React 19, TypeScript 7, Node.js 26 |
| Sign-in | Supabase Auth, self-hosted; public sign-up is off |
| Data | Our own Postgres 19 on the server, through PostgREST. Nothing is stored with Supabase the company; only its open-source login server is used |
| Server jobs | Python scripts run by cron, and the Telegram bot as a service |
| Hosting | Docker Compose behind Caddy; only the app is reachable from outside |

### The public pages

Public pages are in `app/(site)` and the private app is in `app/(app)`. At `/`, signed-in people see their holdings and everyone else the landing page. Every private page needs a login and asks search engines not to index it; `lib/places.ts` lists them, and CI checks this.

- **Pages** are listed in `lib/site.ts`, which also makes their titles, descriptions, structured data, sharing pictures, `sitemap.xml` and `llms.txt`. Update `checked` only after checking a page's facts again.
- **Caching**: pages are pre-made and renewed at most hourly (ISR). Their headers let a CDN keep them for the same time.
- **Visits** are counted without cookies or IP addresses: `ssh tiffin-relay bash -s < deploy/visits.sh`.
- **Fund prices aren't shown there.** AMFI's terms allow personal use only, and NSE needs a licence.
- **Store listings** are drafted in [`docs/store-listing.md`](docs/store-listing.md).

### Where prices come from

| What | Source |
|---|---|
| Fund NAVs | [AMFI](https://www.amfiindia.com), with older history from [mfapi.in](https://www.mfapi.in) |
| ETFs, indices and currencies | Yahoo Finance |
| Crude, gold, silver and the dollar index | CNBC and Yahoo Finance, whichever traded last, matched to the same futures contract. About 10 minutes late, except the dollar index |
| Crude, gold and silver if both of those fail | [OilPriceAPI](https://www.oilpriceapi.com) (crude only), then [API Ninjas](https://api-ninjas.com) (last daily close). Both are optional and kept within their free limits |
| GIFT Nifty | NSE |
| Fund facts and ranks | Kuvera |
| Companies inside each fund | Groww |
| Inflation | World Bank |

Fund NAVs are saved on the server, so pages don't wait for them. Funds publish one NAV per business day, usually late in the evening. Exact returns need the allotted units and purchase NAV from the fund statement. Until those are entered, units are estimated from the NAV on the purchase date and marked as estimates.

## Local setup

1. Create a Supabase project and run every file in `database/migrations/` in its SQL editor, in name order.
2. In Authentication → Users, create a login. Turn off public sign-up.
3. Copy `.env.example` to `.env.local` and add the project URL and publishable key.
4. Run `npm install`, then `npm run dev`.

Before pushing, run the same checks as CI: `npm run lint`, `npx tsc --noEmit`, `npm test` and `python3 -m unittest discover -s tests`.

## Deployment

- **App changes deploy themselves.** [`ci-cd.yml`](.github/workflows/ci-cd.yml) lints, type-checks and tests every push and pull request, then starts the whole stack from an empty database and tries signing in, adding a fund and reading another user's data. When `main` passes, it publishes the image and Watchtower on the server pulls it.
- **Changes in `deploy/` or `database/migrations/` do not.** Run `./deploy/deploy.sh`. For a migration, run it before pushing the code that needs it.
- **Prices** are fetched every 30 minutes through the evening by `deploy/prices.py` from cron, which then sends the Telegram summaries. `deploy/bot.py` (`folio-bot.service`) answers messages to the bot. `deploy/gift.py` saves GIFT Nifty every minute.
- **Optional keys** go in `/srv/folio/.env`: `TELEGRAM_BOT_TOKEN` for the bot and summaries, `OILPRICE_API_KEY` and `NINJAS_API_KEY` for the backup prices.
- **Backups** run nightly from cron (`deploy/backup.sh`), with a copy in Cloud Storage.
- **The name "folio"** is still used inside the server (containers, `/srv/folio`, the image) from before the app was renamed.
- **Secrets** live only on the server and are never committed.
