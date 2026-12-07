#!/bin/bash
set -e

echo "Running database initialization scripts..."

run_sql() {
    local file="$1"
    if [ -f "$file" ]; then
        echo "Executing $file..."
        psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$file"
    fi
}

# 1. Schema, Views, Logic
for dir in /app/sql/01_schema /app/sql/02_views /app/sql/03_logic; do
    echo "Processing directory: $dir"
    for file in "$dir"/*.sql; do
        run_sql "$file"
    done
done

# 2. Seed Data (always seed reference data, then CSV ELT or fallback sample)
echo "Processing directory: /app/sql/04_seed"
run_sql "/app/sql/04_seed/00_reference_seed.sql"

if [ -f "/app/sql/04_seed/data/Equipment.csv" ]; then
    echo "Found Equipment.csv, running CSV ELT pipeline..."
    run_sql "/app/sql/04_seed/01_staging.sql"
    run_sql "/app/sql/04_seed/02_transform.sql"
else
    echo "Equipment.csv not found; loading fallback sample dataset..."
    run_sql "/app/sql/04_seed/03_fallback_sample_seed.sql"
fi

# 3. Security Roles & Grants
echo "Processing directory: /app/sql/05_security"
for file in /app/sql/05_security/*.sql; do
    run_sql "$file"
done

echo "Database initialization complete."
