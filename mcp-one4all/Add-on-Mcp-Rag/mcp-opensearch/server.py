#!/usr/bin/env python3
"""MCP OpenSearch / Elasticsearch (LECTURE SEULE) : indices, santé, recherche de logs, comptage.

Config (coffre) : url, username, password ; mot de passe « - » = sans authentification. Seules des requêtes de lecture
(GET, _search, _count) sont émises : aucun outil n'écrit ni ne supprime.
"""
import re
import sys
import urllib.parse
from pathlib import Path

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
import dash_common as dc  # noqa: E402

mcp = FastMCP("opensearch")
HERE = Path(__file__).parent
NAME = re.compile(r"^[A-Za-z0-9_.,*\-:]+$")


def _call(path: str, *, method: str = "GET", body=None, params: dict | None = None):
    c = dc.config("opensearch", HERE, ("url", "username"))
    pw = str(c.get("password", ""))
    headers = {} if pw in ("", "-") else {"Authorization": dc.basic(c["username"], pw)}
    q = f"?{urllib.parse.urlencode(params)}" if params else ""
    return dc.http_json(c["url"].rstrip("/") + path + q, method=method, headers=headers, body=body)


def _index(index: str) -> str:
    if not NAME.match(index or ""):
        raise ValueError("nom d'index invalide (lettres, chiffres, _ . - * , : seulement)")
    return urllib.parse.quote(index, safe="*,")


@mcp.tool()
def get_cluster_health() -> dict:
    """Santé du cluster (status green/yellow/red, nombre de nœuds, shards non assignés)."""
    return _call("/_cluster/health")


@mcp.tool()
def list_indices(pattern: str = "*") -> list:
    """Liste des indices (nom, santé, nombre de documents, taille) correspondant au motif."""
    rows = _call(f"/_cat/indices/{_index(pattern)}", params={"format": "json", "h": "index,health,status,docs.count,store.size", "s": "index"})
    return rows[:200]


@mcp.tool()
def get_index_mapping(index: str) -> dict:
    """Champs (mapping) d'un index : utile avant une recherche."""
    return _call(f"/{_index(index)}/_mapping")


@mcp.tool()
def search_logs(index: str, query: str = "*", since: str = "now-1h", size: int = 20, time_field: str = "@timestamp") -> dict:
    """Recherche (syntaxe query_string, ex. `level:ERROR AND service:api`) dans un index, sur la période `since` (now-15m, now-1d…), plus récents d'abord."""
    if not re.match(r"^now(-\d+[smhdw])?$", since):
        raise ValueError("since : 'now-15m', 'now-1h', 'now-1d'…")
    body = {"size": dc.bounded(size, 1, 100), "sort": [{time_field: {"order": "desc", "unmapped_type": "date"}}],
            "query": {"bool": {"must": [{"query_string": {"query": query}}], "filter": [{"range": {time_field: {"gte": since}}}]}}}
    r = _call(f"/{_index(index)}/_search", method="POST", body=body)
    hits = r.get("hits", {})
    return {"total": hits.get("total"), "hits": [{"id": h.get("_id"), "index": h.get("_index"), **h.get("_source", {})} for h in hits.get("hits", [])]}


@mcp.tool()
def count_documents(index: str, query: str = "*", since: str = "now-1h", time_field: str = "@timestamp") -> dict:
    """Nombre de documents correspondant à la requête sur la période."""
    if not re.match(r"^now(-\d+[smhdw])?$", since):
        raise ValueError("since : 'now-15m', 'now-1h', 'now-1d'…")
    body = {"query": {"bool": {"must": [{"query_string": {"query": query}}], "filter": [{"range": {time_field: {"gte": since}}}]}}}
    return {"count": _call(f"/{_index(index)}/_count", method="POST", body=body).get("count")}


@mcp.tool()
def get_document(index: str, id: str) -> dict:
    """Document complet d'un index par son identifiant."""
    return _call(f"/{_index(index)}/_doc/{urllib.parse.quote(id, safe='')}")


if __name__ == "__main__":
    mcp.run()
