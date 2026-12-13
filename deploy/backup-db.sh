#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="/opt/rallies/dev/.env"
BACKUP_DIR="/opt/rallies/backups"
CONTAINER_NAME="rallies-dev-postgres"
RETENTION_DAYS=7

if [ ! -f "$ENV_FILE" ]; then
  echo "Env file $ENV_FILE not found; skipping backup."
  exit 0
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

if ! docker inspect -f '{{.State.Running}}' "$CONTAINER_NAME" 2>/dev/null | grep -q '^true$'; then
  echo "Container $CONTAINER_NAME is not running; skipping backup."
  exit 0
fi

mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/rallies_dev_${TIMESTAMP}.sql.gz"
TMP_FILE="${BACKUP_FILE}.tmp"

PGUSER="${POSTGRES_USER:-rallies_dev}"
PGDB="${POSTGRES_DB:-rallies_dev}"

docker exec "$CONTAINER_NAME" pg_dump -U "$PGUSER" -d "$PGDB" --no-owner --no-acl | gzip -9 > "$TMP_FILE"
mv "$TMP_FILE" "$BACKUP_FILE"
chmod 600 "$BACKUP_FILE"

find "$BACKUP_DIR" -type f -name 'rallies_dev_*.sql.gz' -mtime +"$RETENTION_DAYS" -delete

echo "Backup completed: $BACKUP_FILE"
