.PHONY: up down restart logs reset shell test backup restore

up:
	docker compose up --build -d

down:
	docker compose down

restart: down up

logs:
	docker compose logs -f

reset:
	docker compose down -v
	docker compose up --build -d

shell:
	docker compose exec db psql -U $${POSTGRES_USER:-inventory_admin} -d $${POSTGRES_DB:-church_inventory}

test:
	cd backend && npm test

backup:
	./scripts/backup.sh

restore:
	./scripts/restore.sh $(FILE)
