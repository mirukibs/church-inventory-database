#!/bin/bash
set -euo pipefail

if [ $# -lt 1 ]; then
    echo "Usage: $0 <path-to-backup.dump>"
    exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
    echo "Error: backup file not found: $BACKUP_FILE"
    exit 1
fi

POSTGRES_USER="${POSTGRES_USER:-inventory_admin}"
POSTGRES_DB="${POSTGRES_DB:-church_inventory}"

echo "Restoring ${BACKUP_FILE} into ${POSTGRES_DB}..."
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < "$BACKUP_FILE"
echo "Restore complete."

