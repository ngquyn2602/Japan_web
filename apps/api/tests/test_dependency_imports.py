"""Dependency sanity gate.

M0 exists to find out whether the mandated stack actually installs and imports
on this host (Windows, Python 3.13, no C toolchain, Docker unusable without
WSL2). Every one of these imports has a documented failure mode we designed
around — asyncpg needs a wheel, argon2-cffi needs -bindings, pykakasi must not
need a compiler, and pyopenjtalk must never be imported by the API process.
Catching a broken wheel here beats discovering it inside M1's first migration.
"""

import ast
import importlib
from pathlib import Path

import pytest

APP_ROOT = Path(__file__).resolve().parents[1]

# module:distro-name — the import name can differ from the package name.
REQUIRED_IMPORTS = [
    "fastapi",
    "pydantic",
    "pydantic_settings",
    "sqlalchemy",
    "alembic",
    "asyncpg",
    "psycopg",
    "celery",
    "redis",
    "slowapi",
    "boto3",
    "argon2",
    "jwt",
    "httpx",
    "tenacity",
    "numpy",
    "scipy",
    "pykakasi",
]


@pytest.mark.parametrize("module_name", REQUIRED_IMPORTS)
def test_dependency_imports(module_name: str) -> None:
    importlib.import_module(module_name)


def test_heavy_optional_deps_are_never_imported_at_module_scope() -> None:
    """faster_whisper / av / pyopenjtalk are worker-image extras.

    If the API process imports one at module scope, `uv sync` on Windows dies
    (pyopenjtalk is sdist-only) or a 500 MB model download lands on the request
    path. They may only appear inside a function body, behind the provider
    registry. This is a static check so it needs no optional deps installed.
    """
    forbidden = {"faster_whisper", "av", "pyopenjtalk", "ctranslate2"}
    offenders: list[str] = []

    for source in (APP_ROOT / "app").rglob("*.py"):
        tree = ast.parse(source.read_text(encoding="utf-8"), filename=str(source))
        for node in tree.body:  # module scope only — this is the whole point
            names: list[str] = []
            if isinstance(node, ast.Import):
                names = [alias.name.split(".")[0] for alias in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
                names = [node.module.split(".")[0]]
            elif isinstance(node, (ast.If, ast.Try)):
                # `try: import x except ImportError:` is the documented lazy probe
                continue
            if forbidden.intersection(names):
                offenders.append(f"{source.relative_to(APP_ROOT)}:{node.lineno}")

    assert not offenders, "module-scope import of an optional worker dep: " + ", ".join(offenders)
