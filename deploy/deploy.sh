#!/usr/bin/env bash
# Applies deploy/ and new database migrations to tiffin-relay. App code doesn't need this:
# CI publishes the image and Watchtower on the server pulls it.
set -euo pipefail
cd "$(dirname "$0")/.."
ssh tiffin-relay 'sudo install -d -o archit -g archit /srv/folio /srv/folio/db /srv/folio/migrations'
scp -q deploy/compose.yml deploy/gateway.Caddyfile deploy/init-env.sh deploy/migrate.sh deploy/prices.py deploy/gift.py deploy/bot.py deploy/ask.py deploy/notices.py tiffin-relay:/srv/folio/
scp -q deploy/db/init.sh tiffin-relay:/srv/folio/db/
scp -q database/migrations/*.sql tiffin-relay:/srv/folio/migrations/
ssh tiffin-relay 'sudo tee /srv/folio/backup.sh.new >/dev/null && sudo chmod 755 /srv/folio/backup.sh.new && sudo mv /srv/folio/backup.sh.new /srv/folio/backup.sh' < deploy/backup.sh
ssh tiffin-relay 'cd /srv/folio && bash init-env.sh && sudo docker compose pull -q folio && sudo docker compose up -d --wait db auth && bash migrate.sh && sudo docker compose up -d --wait'
ssh tiffin-relay 'sudo tee /etc/cron.d/folio-prices >/dev/null && sudo nice -n 19 python3 /srv/folio/prices.py' < deploy/folio-prices.cron
ssh tiffin-relay 'sudo tee /etc/systemd/system/folio-bot.service >/dev/null && sudo systemctl daemon-reload && sudo systemctl enable -q folio-bot && sudo systemctl restart folio-bot && sleep 3 && systemctl is-active folio-bot' < deploy/folio-bot.service
