#!/usr/bin/env python
"""Boot a real PostgreSQL 16 with no Docker and no administrator rights.

Why this exists: on a Windows host without WSL2 the Docker Desktop Linux engine
cannot start, so `docker compose up postgres` is unavailable — yet the design
assumes real PostgreSQL (JSONB, partial + GIN indexes, generated columns, CHECK
constraints, triggers). SQLite is not a substitute: it accepts silently what
Postgres rejects, so tests built on it prove nothing about this schema.

`pgserver` ships a full PostgreSQL build inside a wheel, so this is the same
major version CI uses. It must run under Python 3.12 (no cp313 wheel for
Windows) — scripts/dev/test-db.sh creates that venv and calls this file.

The server binds 127.0.0.1 with trust auth and no password: local development
only, never a hosted environment.

Usage (usually through scripts/dev/test-db.sh, which supplies the interpreter):
    pgsrv.py up                     start if needed, print connection URLs
    pgsrv.py psql "select 1"
    pgsrv.py stop
    pgsrv.py drop                   also deletes .pgdata (destroys local data)
    pgsrv.py run -- <command ...>   export URLs, then run the command
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pgserver

ROOT = Path(__file__).resolve().parents[2]
PGDATA = Path(os.environ.get("JPAN_PGDATA", ROOT / ".pgdata"))
DBNAME = os.environ.get("JPAN_PGDB", os.environ.get("POSTGRES_DB", "jpan"))


def _server(cleanup_mode: str | None = None) -> pgserver.PostgresServer:
    """cleanup_mode=None leaves the postmaster running after this process exits
    (what `up` wants); "stop" schedules shutdown when the handle is released."""
    PGDATA.parent.mkdir(parents=True, exist_ok=True)
    return pgserver.get_server(PGDATA, cleanup_mode=cleanup_mode)


def _ensure_database(srv: pgserver.PostgresServer) -> None:
    """pgserver initialises only its own default database.

    srv.psql() reports SQL errors as text rather than raising, so existence is
    re-read after the CREATE instead of trusting the return value.
    """
    if DBNAME in srv.psql("select datname from pg_database"):
        return
    srv.psql(f'create database "{DBNAME}"')
    if DBNAME not in srv.psql("select datname from pg_database"):
        raise RuntimeError(f"khong tao duoc database {DBNAME!r}")


def _ensure_running() -> pgserver.PostgresServer:
    srv = _server()
    srv.ensure_pgdata_inited()
    srv.ensure_postgres_running()
    _ensure_database(srv)
    return srv


def _urls(raw_uri: str) -> dict[str, str]:
    """Rewrite pgserver's libpq URI into the forms the repo consumes.

    pgserver emits `postgresql://postgres:@127.0.0.1:PORT/db`; the empty
    password segment makes asyncpg throw, so drop the colon. SQLAlchemy needs a
    driver suffix per use case, and psql/backup tooling needs the plain one.
    """
    clean = raw_uri.replace(":@", "@", 1)
    body = clean.split("://", 1)[1]
    return {
        "PGSERVER_URI": clean,
        "DATABASE_URL": f"postgresql+asyncpg://{body}",
        "DATABASE_URL_SYNC": f"postgresql+psycopg://{body}",
    }


def _print_urls() -> int:
    for key, value in _urls(_ensure_running().get_uri(DBNAME)).items():
        print(f"{key}={value}")
    return 0


def cmd_up(_: argparse.Namespace) -> int:
    srv = _ensure_running()
    info = srv.get_postmaster_info()
    print(f"# PostgreSQL san len tai {info.pgdata} (pid={srv.get_pid()}, port={info.port})")
    return _print_urls()


def cmd_uri(_: argparse.Namespace) -> int:
    return _print_urls()


def cmd_psql(args: argparse.Namespace) -> int:
    out = _ensure_running().psql(" ".join(args.sql))
    sys.stdout.write(out if out.endswith("\n") else out + "\n")
    return 0


def cmd_stop(_: argparse.Namespace) -> int:
    if not PGDATA.exists():
        print("khong co .pgdata — khong co gi de dung")
        return 0
    # pgserver's bundled tools are callables, not paths: pg_ctl(args, pgdata=...).
    try:
        pgserver.pg_ctl(["stop", "-m", "fast"], pgdata=PGDATA)
        print("da dung PostgreSQL")
        return 0
    except Exception as exc:
        print(f"pg_ctl stop that bai: {exc}", file=sys.stderr)
        return 1


def cmd_drop(args: argparse.Namespace) -> int:
    cmd_stop(args)
    if PGDATA.exists():
        shutil.rmtree(PGDATA, ignore_errors=True)
        print(f"da xoa {PGDATA}")
    return 0


def cmd_run(args: argparse.Namespace) -> int:
    rest = [a for a in args.rest if a != "--"]
    if not rest:
        print("run can mot lenh, vi du: pgsrv.py run -- uv run pytest", file=sys.stderr)
        return 2
    env = {**os.environ, **_urls(_ensure_running().get_uri(DBNAME))}
    return subprocess.call(rest, env=env, shell=False)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("up").set_defaults(func=cmd_up)
    sub.add_parser("uri").set_defaults(func=cmd_uri)
    sub.add_parser("stop").set_defaults(func=cmd_stop)
    sub.add_parser("drop").set_defaults(func=cmd_drop)

    psql = sub.add_parser("psql")
    psql.add_argument("sql", nargs="+")
    psql.set_defaults(func=cmd_psql)

    runner = sub.add_parser("run")
    runner.add_argument("rest", nargs=argparse.REMAINDER)
    runner.set_defaults(func=cmd_run)

    ns = parser.parse_args()
    return ns.func(ns)


if __name__ == "__main__":
    sys.exit(main())
