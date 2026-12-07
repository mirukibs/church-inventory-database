#!/bin/bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
POSTGRES_USER="${POSTGRES_USER:-inventory_admin}"
POSTGRES_DB="${POSTGRES_DB:-church_inventory}"
OUT_FILE="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.dump"

echo "Creating compressed PostgreSQL backup at ${OUT_FILE}..."
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$OUT_FILE"
echo "Backup created successfully: ${OUT_FILE} ($(du -h "$OUT_FILE" | cut -f1))"

