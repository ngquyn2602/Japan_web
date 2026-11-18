#!/usr/bin/env bash
# Docker-free PostgreSQL for local development and for hosts where WSL2 (and
# therefore the Docker Desktop Linux engine) is unavailable.
#
# Boots the PostgreSQL bundled inside the `pgserver` wheel, points DATABASE_URL
# at it for the command you pass, and leaves the server running afterwards. Data
# lives in .pgdata on the project drive — nothing is written to the system drive.
#
#   scripts/dev/test-db.sh                       boot + print URLs
#   scripts/dev/test-db.sh -- uv run pytest -m integration
#   scripts/dev/test-db.sh psql "select version()"
#   scripts/dev/test-db.sh stop | drop
#
# pgserver publishes no cp313 wheel for Windows, so it gets its own 3.12 venv
# separate from apps/api/.venv. That is deliberate: the app stays on 3.13 and
# only this helper needs the older interpreter.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
VENV="$ROOT/.venv-pg"

# A venv puts its interpreter in Scripts/ on Windows and bin/ elsewhere.
resolve_py() {
  if [ -x "$VENV/Scripts/python.exe" ]; then
    printf '%s' "$VENV/Scripts/python.exe"
  elif [ -x "$VENV/bin/python" ]; then
    printf '%s' "$VENV/bin/python"
  fi
}

PY="$(resolve_py)"
if [ -z "$PY" ]; then
  echo "== Tao .venv-pg (Python 3.12 + pgserver), lan dau tai ~30MB =="
  uv venv --python 3.12 "$VENV"
  uv pip install --python "$VENV" pgserver
  PY="$(resolve_py)"
  if [ -z "$PY" ]; then
    echo "Khong tim thay interpreter trong $VENV sau khi tao venv" >&2
    exit 1
  fi
fi

if [ "$#" -eq 0 ]; then
  exec "$PY" "$ROOT/scripts/dev/pgsrv.py" up
fi

case "$1" in
  up | uri | stop | drop) exec "$PY" "$ROOT/scripts/dev/pgsrv.py" "$1" ;;
  psql)
    shift
    exec "$PY" "$ROOT/scripts/dev/pgsrv.py" psql "$@"
    ;;
  --)
    shift
    if [ "$#" -eq 0 ]; then
      echo "Sau '--' can mot lenh, vi du: test-db.sh -- uv run pytest" >&2
      exit 2
    fi
    exec "$PY" "$ROOT/scripts/dev/pgsrv.py" run -- "$@"
    ;;
  *)
    echo "Lenh khong ho tro: $1 (dung: up | uri | psql | stop | drop | -- <cmd>)" >&2
    exit 2
    ;;
esac
