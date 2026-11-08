#!/bin/sh
set -eu
psql --username "$POSTGRES_USER" --dbname postgres --set=ON_ERROR_STOP=1 \
  --set=app_password="$APP_DB_PASSWORD" --set=openshell_password="$OPENSHELL_DB_PASSWORD" <<'SQL'
CREATE ROLE workspace LOGIN PASSWORD :'app_password';
CREATE DATABASE workspace OWNER workspace;
CREATE ROLE openshell LOGIN PASSWORD :'openshell_password';
CREATE DATABASE openshell OWNER openshell;
REVOKE ALL ON DATABASE workspace FROM PUBLIC;
REVOKE ALL ON DATABASE openshell FROM PUBLIC;
SQL
