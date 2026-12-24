#!/usr/bin/env python3
"""MCP SQL (LECTURE SEULE) : SQLite, PostgreSQL, MySQL/MariaDB.

Config (coffre) : dsn = chaîne de connexion, secrète car elle contient le mot de passe :
  sqlite:////chemin/absolu.db (ou sqlite:///relatif.db)   postgresql://utilisateur:mdp@hôte:5432/base   mysql://utilisateur:mdp@hôte:3306/base
Sécurité en deux couches : (1) la requête doit être UN SEUL SELECT / WITH / EXPLAIN / SHOW, sans mot-clé d'écriture ; (2) la
session est ouverte en lecture seule côté moteur (SQLite mode=ro + query_only, PostgreSQL et MySQL READ ONLY). Un compte
base de données en lecture seule reste recommandé.
"""
import re
import sqlite3
import sys
import urllib.parse
from pathlib import Path

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
import dash_common as dc  # noqa: E402

mcp = FastMCP("sql")
HERE = Path(__file__).parent
FORBIDDEN = re.compile(r"\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|attach|detach|merge|call|exec|execute|copy|vacuum|reindex|into)\b", re.I)
START = re.compile(r"^\s*(select|with|explain|show)\b", re.I)
IDENT = re.compile(r"^[A-Za-z_][A-Za-z0-9_$.]*$")


def check_query(sql: str) -> str:
    """Refuse tout ce qui n'est pas une unique requête de lecture."""
    s = re.sub(r"/\*.*?\*/", " ", sql, flags=re.S)
    s = re.sub(r"--[^\n]*", " ", s).strip().rstrip(";").strip()
    no_str = re.sub(r"'(?:[^']|'')*'", "''", s)
    if not s or ";" in no_str:
        raise ValueError("une seule requête, sans « ; » intermédiaire")
    if not START.match(s):
        raise ValueError("seules les requêtes SELECT / WITH / EXPLAIN / SHOW sont autorisées")
    bad = FORBIDDEN.search(no_str)
    if bad:
        raise ValueError(f"mot-clé interdit en lecture seule : {bad.group(0).upper()}")
    return s


def _dsn() -> urllib.parse.ParseResult:
    return urllib.parse.urlparse(str(dc.config("sql", HERE, ("dsn",))["dsn"]).strip())


def _run(sql: str, params: tuple = (), limit: int = 100) -> dict:
    u = _dsn()
    limit = dc.bounded(limit, 1, 500)
    scheme = u.scheme.split("+")[0]
    if scheme == "sqlite":
        # convention SQLAlchemy : sqlite:///relatif.db, sqlite:////absolu.db, sqlite:///C:/chemin.db
        path = Path(urllib.parse.unquote(u.path)[1:]).resolve()
        if not path.is_file():
            raise RuntimeError("fichier SQLite introuvable")
        con = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True, timeout=10)
        con.execute("PRAGMA query_only=ON")
        cur = con.cursor()
    elif scheme in ("postgresql", "postgres"):
        import pg8000.dbapi as pg
        con = pg.connect(user=urllib.parse.unquote(u.username or ""), password=urllib.parse.unquote(u.password or ""), host=u.hostname,
                         port=u.port or 5432, database=(u.path or "/").lstrip("/") or None, timeout=15)
        cur = con.cursor()
        cur.execute("SET TRANSACTION READ ONLY")
    elif scheme in ("mysql", "mariadb"):
        import pymysql
        con = pymysql.connect(user=urllib.parse.unquote(u.username or ""), password=urllib.parse.unquote(u.password or ""), host=u.hostname,
                              port=u.port or 3306, database=(u.path or "/").lstrip("/") or None, connect_timeout=15, read_timeout=30)
        cur = con.cursor()
        cur.execute("SET SESSION TRANSACTION READ ONLY")
    else:
        raise ValueError("DSN : schéma sqlite, postgresql ou mysql attendu")
    try:
        cur.execute(sql, params)
        cols = [d[0] for d in (cur.description or [])]
        rows = cur.fetchmany(limit + 1)
    finally:
        con.rollback() if hasattr(con, "rollback") else None
        con.close()
    out = [[v if isinstance(v, (int, float, str, bool, type(None))) else str(v) for v in r] for r in rows[:limit]]
    return {"columns": cols, "rows": out, "truncated": len(rows) > limit}


def _kind() -> str:
    return _dsn().scheme.split("+")[0]


@mcp.tool()
def list_tables() -> dict:
    """Tables (et vues) de la base."""
    k = _kind()
    q = {"sqlite": "SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name",
         "mysql": "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name",
         "mariadb": "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name"}.get(
        k, "SELECT table_schema || '.' || table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1")
    return _run(q, limit=500)


@mcp.tool()
def get_table_schema(table: str) -> dict:
    """Colonnes (nom, type) d'une table."""
    if not IDENT.match(table):
        raise ValueError("nom de table invalide")
    k = _kind()
    if k == "sqlite":
        return _run("SELECT name, type FROM pragma_table_info(?)", (table,), 500)
    return _run("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = %s ORDER BY ordinal_position", (table.split(".")[-1],), 500)


@mcp.tool()
def read_query(sql: str, limit: int = 100) -> dict:
    """Exécute UNE requête de lecture (SELECT/WITH/EXPLAIN/SHOW) ; 500 lignes au plus."""
    return _run(check_query(sql), limit=limit)


if __name__ == "__main__":
    mcp.run()
