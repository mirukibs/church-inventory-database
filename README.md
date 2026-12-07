# Church Equipment & Asset Management System

A full-stack, containerized **Asset Management & Tracking System** built on a strictly normalized PostgreSQL 16 database, a Clean Architecture Fastify TypeScript API, and a modern React web interface.

## Core Capabilities

- **Master Asset Registry**: Individual (`INDIVIDUAL`, `qty = 1`) and bulk (`QUANTITY`) equipment tracking, sequential `EQ-XXXXXX` numbering, physical asset tags, printable QR labels, warranty/procurement metadata, and CSV export.
- **Locations & Movements**: Hierarchical church locations (`Main Church Campus` &rarr; rooms & stores), internal room transfers, external event checkouts, borrow request approvals, overdue alerts, and return condition inspections.
- **Custody & Department Assignments**: Historical assignment ledger tracking department and individual custodian accountability without overwriting past custody records.
- **Maintenance & Incident Tracking**: Corrective/preventive repair tickets with cost rollups, post-repair condition updates, and damage/loss/theft incident reporting.
- **Consumables & Stock Ledger**: Track batteries, cables, connectors, tape, and supplies via an append-only stock movement ledger with reorder alerts.
- **Security & Auditability**: Short-lived JWT access tokens (in memory), rotating `HttpOnly` refresh cookies with reuse detection, RBAC roles (`ADMIN`, `INVENTORY_MANAGER`, `DEPARTMENT_LEAD`, `STOREKEEPER`, `AUDITOR`, `VIEWER`), and PostgreSQL triggers logging field-level changes with actor attribution.

## Architecture

- **Database (`sql/`)**: PostgreSQL 16 (`01_schema/`, `02_views/`, `03_logic/`, `04_seed/`, `05_security/`)
- **Backend (`backend/`)**: Node.js 20 + TypeScript + Fastify + `pg` + Zod (`domain/`, `application/`, `infrastructure/`, `presentation/`)
- **Frontend (`frontend/`)**: React 18 + TypeScript + Vite + Tailwind CSS + TanStack Query, served by unprivileged Nginx
- **Documentation**: See [Architecture Guide](docs/architecture.md), [Domain Model](docs/domain-model.md), and [ER Model](docs/er-model.md)

## Quick Start (Docker Compose)

1. Start the full stack (PostgreSQL, API, Web UI, pgAdmin):
   ```bash
   make up
   ```
2. Open the application:
   - **Web App**: [http://localhost:3000](http://localhost:3000)
   - **API Health**: [http://localhost:4000/api/health](http://localhost:4000/api/health)
   - **pgAdmin4**: [http://localhost:5050](http://localhost:5050) (`admin@church.org` / `admin`)
   - **PostgreSQL**: `localhost:5435` (`inventory_admin` / `church_inventory`)

### Default Seeded Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| `ADMIN` | `admin@church.org` | `Admin@123456` |
| `INVENTORY_MANAGER` | `manager@church.org` | `Manager@123456` |
| `STOREKEEPER` | `usher@church.org` | `Usher@123456` |
| `AUDITOR` | `pastor@church.org` | `Pastor@123456` |

## Seed Data Behavior

- If `sql/04_seed/data/Equipment.csv` is present, `scripts/init-db.sh` executes the ELT staging/transform pipeline (`01_staging.sql` + `02_transform.sql`).
- If `Equipment.csv` is absent (e.g., fresh open-source clone or CI), `scripts/init-db.sh` falls back to `03_fallback_sample_seed.sql` so the system initializes cleanly.

## Operations & Verification

```bash
# Reset database volume and rebuild containers
make reset

# Open interactive psql shell
make shell

# Run backend unit tests
make test

# Backup & restore PostgreSQL database
make backup
make restore FILE=backups/church_inventory_YYYYMMDD_HHMMSS.dump
```
