#!/usr/bin/env bash
# Run a read-only SQL query against the LiftLogger database and print JSON.
# Usage: agent/fetch.sh "select ..."   or   agent/fetch.sh < file.sql
# Auth: in the "liftlogger" Claude environment the network proxy injects the Supabase
# access token for api.supabase.com, so no secret lives in this repo. The endpoint
# runs the query in a read-only transaction: writes are rejected.
set -euo pipefail
REF=kgopevacbpipprndcbpp
SQL="${1:-$(cat)}"
python3 -c 'import json,sys; print(json.dumps({"query": sys.argv[1]}))' "$SQL" |
  curl -sS --fail-with-body -X POST "https://api.supabase.com/v1/projects/$REF/database/query/read-only" \
    -H "Authorization: Bearer proxy-injected" -H "Content-Type: application/json" --data @-
echo
