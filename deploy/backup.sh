#!/usr/bin/env bash
# Runs nightly as root from /etc/cron.d/folio-backup. Dumps the whole database (logins and
# holdings), keeps 14 days here and copies each dump to Cloud Storage, which keeps 90 days.
# The key can only add files to the bucket, not read, replace or delete them.
# Restore: sudo docker compose exec -T db pg_restore -U postgres -d <db> < file.dump
set -euo pipefail
umask 077
cd /srv/folio
bucket=ssh-portfolio-485817-folio-backups
mkdir -p backups
name="folio-$(date -u +%Y%m%dT%H%M%SZ).dump"
trap 'rm -f "backups/$name.part"' EXIT
trap 'echo "$(date -u +%FT%TZ) BACKUP FAILED (line $LINENO)"' ERR
docker compose exec -T db pg_dump -U postgres -Fc postgres > "backups/$name.part"
# Not `grep -q`: it stops reading early, which fails the whole pipe at random.
docker compose exec -T db pg_restore --list < "backups/$name.part" | grep 'TABLE DATA public funds' > /dev/null
mv "backups/$name.part" "backups/$name"
export CLOUDSDK_CONFIG=/srv/folio/gcloud
token=$(gcloud auth print-access-token --quiet)
curl -fsS --retry 5 -m 120 -o /dev/null -X POST -H @- -H 'Content-Type: application/octet-stream' \
  --data-binary "@backups/$name" \
  "https://storage.googleapis.com/upload/storage/v1/b/$bucket/o?uploadType=media&ifGenerationMatch=0&name=$name" \
  <<< "Authorization: Bearer $token"
find backups -name 'folio-*.dump' -mtime +14 -delete
echo "$(date -u +%FT%TZ) ok $name $(stat -c %s "backups/$name") bytes"
