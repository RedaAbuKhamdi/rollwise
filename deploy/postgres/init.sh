#!/bin/sh
# Runs once, when the database is first created.
# ARCH-1, SEC-14: each service can log in only as itself and sees only its own schema.
set -eu

create_service() {
  psql -v ON_ERROR_STOP=1 -v name="$1" -v password="$2" \
    --username "${POSTGRES_USER:-postgres}" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE :"name" LOGIN PASSWORD :'password' CONNECTION LIMIT 10;
GRANT CONNECT ON DATABASE :"DBNAME" TO :"name";
CREATE SCHEMA :"name" AUTHORIZATION :"name";
ALTER ROLE :"name" SET search_path = :"name";
SQL
}

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname "$POSTGRES_DB" <<'SQL'
REVOKE ALL ON DATABASE :"DBNAME" FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
SQL

create_service identity "$IDENTITY_DB_PASSWORD"
create_service rooms "$ROOMS_DB_PASSWORD"
create_service assets "$ASSETS_DB_PASSWORD"
create_service game "$GAME_DB_PASSWORD"
