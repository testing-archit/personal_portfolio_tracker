# Folio

[![CI/CD](https://github.com/testing-archit/personal_portfolio_tracker/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/testing-archit/personal_portfolio_tracker/actions/workflows/ci-cd.yml)

A private, self-hosted tracker for mutual funds and ETFs, live at [portfolio.architgupta.tech](https://portfolio.architgupta.tech) (sign-in required).

## Features

- Value over time against what you paid, with a Nifty 50 comparison
- Each holding's trend, latest move, price range and long-term tax date
- What made and lost money, and a day-by-day calendar
- Add a fund by searching its name; no scheme codes needed
- Latest official AMFI NAVs, and NSE prices for ETFs
- SIP projection and a what-if tool for changing your mix
- Search, filters, sorting, CSV export and printable reports
- Dark mode, privacy mode and a mobile layout
- Separate accounts: Postgres row-level security lets each user see only their own holdings

## How it works

| Part | What runs it |
|---|---|
| App | Next.js 16, React 19, TypeScript 7, Node.js 26 |
| Sign-in | Supabase Auth, self-hosted; public sign-up is off |
| Data | Postgres 19 through PostgREST |
| Prices | [AMFI](https://www.amfiindia.com) for the latest NAV, [mfapi.in](https://www.mfapi.in) for history, Yahoo Finance for ETFs |
| Hosting | Docker Compose behind Caddy; only the app is reachable from outside |

Prices are fetched each time the dashboard loads. Funds publish one NAV per business day, usually late in the evening. Exact returns need the allotted units and purchase NAV from the fund statement. Until those are entered, units are estimated from the NAV on the purchase date and marked as estimates.

## Local setup

1. Create a Supabase project and run both files in `supabase/migrations/` in its SQL editor.
2. In Authentication → Users, create a login. Turn off public sign-up.
3. Copy `.env.example` to `.env.local` and add the project URL and publishable key.
4. Run `npm install`, then `npm run dev`.

## Deployment

- **App changes deploy themselves.** [`ci-cd.yml`](.github/workflows/ci-cd.yml) lints and type-checks every push and pull request, then starts the whole stack from an empty database and tries signing in, adding a fund and reading another user's data. When `main` passes, it publishes the image and Watchtower on the server pulls it.
- **Changes in `deploy/` or `supabase/migrations/` do not.** Run `./deploy/deploy.sh`. For a migration, run it before pushing the code that needs it.
- **Backups** run nightly from cron (`deploy/backup.sh`), with a copy in Cloud Storage.
- **Secrets** are generated on the server and never committed.
