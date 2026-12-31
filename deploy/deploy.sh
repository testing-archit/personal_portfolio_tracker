#!/usr/bin/env bash
# Applies deploy/ and new database migrations to the server (avni-azure in ~/.ssh/config). App code doesn't need this:
# CI publishes the image and Watchtower on the server pulls it.
set -euo pipefail
cd "$(dirname "$0")/.."
ssh avni-azure 'sudo install -d -o archit -g archit /srv/folio /srv/folio/db /srv/folio/migrations'
scp -q deploy/compose.yml deploy/gateway.Caddyfile deploy/init-env.sh deploy/migrate.sh deploy/prices.py deploy/gift.py deploy/bot.py deploy/ask.py deploy/notices.py avni-azure:/srv/folio/
scp -q deploy/db/init.sh avni-azure:/srv/folio/db/
scp -q database/migrations/*.sql avni-azure:/srv/folio/migrations/
ssh avni-azure 'sudo tee /srv/folio/backup.sh.new >/dev/null && sudo chmod 755 /srv/folio/backup.sh.new && sudo mv /srv/folio/backup.sh.new /srv/folio/backup.sh' < deploy/backup.sh
ssh avni-azure 'cd /srv/folio && bash init-env.sh && sudo docker compose pull -q folio && sudo docker compose up -d --wait db auth && bash migrate.sh && sudo docker compose up -d --wait'
ssh avni-azure 'sudo tee /etc/cron.d/folio-prices >/dev/null && sudo nice -n 19 python3 /srv/folio/prices.py' < deploy/folio-prices.cron
ssh avni-azure 'sudo tee /etc/systemd/system/folio-bot.service >/dev/null && sudo systemctl daemon-reload && if sudo grep -q ^TELEGRAM_BOT_TOKEN=. /srv/folio/.env; then sudo systemctl enable -q folio-bot && sudo systemctl restart folio-bot && sleep 3 && systemctl is-active folio-bot; else echo "No TELEGRAM_BOT_TOKEN in /srv/folio/.env, so the bot stays off"; fi' < deploy/folio-bot.service
