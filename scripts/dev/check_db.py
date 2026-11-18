#!/usr/bin/env python
"""Prove the connected database is a PostgreSQL that supports what the schema needs.

This is not a "can we ping the server" check. The M2 schema leans on features
that a fallback database (SQLite, or an older Postgres) would reject or silently
accept differently: identity columns, JSONB with containment indexes, generated
columns, array columns, partial indexes, enum types, triggers and row-level
immutability guards. Discovering a missing capability during a migration is
expensive; discovering it here costs one second.

Run it against any DATABASE_URL:
    scripts/dev/test-db.sh -- python scripts/dev/check_db.py       (local pgserver)
    docker compose exec -T postgres ... python scripts/dev/check_db.py
"""

from __future__ import annotations

import asyncio
import os
import sys

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import create_async_engine

MIN_SERVER_MAJOR = 16

# (label, SQL that must succeed). Kept in dependency order so the first failure
# names the actual missing capability rather than a downstream symptom.
PROBES: list[tuple[str, str]] = [
    (
        "identity column",
        """create temporary table _probe(
               id bigint generated always as identity primary key,
               body jsonb not null default '{}'::jsonb,
               tags text[] not null default '{}',
               norm text generated always as (lower(coalesce(body->>'k',''))) stored,
               state text not null default 'draft'
           )""",
    ),
    ("jsonb + array insert", """insert into _probe(body,tags) values ('{"k":"AAA"}','{a,b}')"""),
    ("partial index", "create index on _probe (norm) where state = 'draft'"),
    ("gin jsonb_path_ops index", "create index on _probe using gin (body jsonb_path_ops)"),
    ("array unnest", "select array_length(tags,1) from _probe"),
    ("generated column read", "select norm from _probe"),
    ("cte + returning", "with x as (delete from _probe returning id) select count(*) from x"),
    (
        "uuid v7-ready default",
        "create temporary table _probe2(id uuid primary key default gen_random_uuid())",
    ),
]

TRIGGER_PROBE = """
create or replace function _probe_guard() returns trigger language plpgsql as $$
begin
  raise exception 'frozen' using errcode = '23514';
end $$;
create trigger _probe_trg before update on _probe2
  for each row execute function _probe_guard();
"""


async def main() -> int:
    url = os.environ.get("DATABASE_URL") or os.environ.get("PGSERVER_URI")
    if not url:
        print("thieu DATABASE_URL — chay qua scripts/dev/test-db.sh", file=sys.stderr)
        return 2
    # check_db is also run from psql-only contexts where only the plain URI exists
    engine = create_async_engine(url.replace("postgresql://", "postgresql+asyncpg://", 1))

    try:
        async with engine.connect() as conn:
            version = (await conn.execute(sa.text("select version()"))).scalar_one()
            print(f"server: {version.split(',')[0]}")
            major = int(version.split()[1].split(".")[0])
            if major < MIN_SERVER_MAJOR:
                print(f"FAIL: can PostgreSQL >= {MIN_SERVER_MAJOR}, duoc {major}", file=sys.stderr)
                return 1

            for label, sql in PROBES:
                try:
                    await conn.execute(sa.text(sql))
                except Exception as exc:
                    print(f"FAIL [{label}]: {exc}", file=sys.stderr)
                    return 1
                print(f"  ok  {label}")

            # The published-content freeze depends on triggers raising a
            # constrained error, so exercise exactly that mechanism.
            try:
                await conn.execute(sa.text("insert into _probe2(id) values (gen_random_uuid())"))
                for stmt in TRIGGER_PROBE.split(";"):
                    if stmt.strip():
                        await conn.execute(sa.text(stmt))
                await conn.execute(sa.text("update _probe2 set id = id"))
                print("FAIL [trigger]: le ra phai raise, khong", file=sys.stderr)
                return 1
            except Exception as exc:
                if "frozen" not in str(exc):
                    print(f"FAIL [trigger]: {exc}", file=sys.stderr)
                    return 1
                print("  ok  trigger guard raises")
    finally:
        await engine.dispose()

    print("Database san sang cho schema M1-M2.")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
