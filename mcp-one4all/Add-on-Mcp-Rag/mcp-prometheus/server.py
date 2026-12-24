#!/usr/bin/env python3
"""MCP Prometheus (LECTURE SEULE) : requêtes PromQL, alertes actives, cibles, valeurs de labels.

Config (coffre) : url, token ; jeton « - » = sans authentification (sinon en-tête Bearer).
"""
import sys
import time
import urllib.parse
from pathlib import Path

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
import dash_common as dc  # noqa: E402

mcp = FastMCP("prometheus")
HERE = Path(__file__).parent


def _api(path: str, params: dict | None = None):
    c = dc.config("prometheus", HERE, ("url",))
    tok = str(c.get("token", "")).strip()
    headers = {} if tok in ("", "-") else {"Authorization": f"Bearer {tok}"}
    q = f"?{urllib.parse.urlencode(params)}" if params else ""
    r = dc.http_json(c["url"].rstrip("/") + "/api/v1" + path + q, headers=headers)
    if r.get("status") != "success":
        raise RuntimeError(f"Prometheus : {r.get('errorType', 'erreur')} {r.get('error', '')}")
    return r["data"]


@mcp.tool()
def query_instant(promql: str) -> dict:
    """Valeur instantanée d'une expression PromQL (ex. `up == 0`, `rate(http_requests_total[5m])`)."""
    d = _api("/query", {"query": promql})
    return {"type": d.get("resultType"), "result": d.get("result", [])[:200]}


@mcp.tool()
def query_range(promql: str, minutes: int = 60, step_seconds: int = 60) -> dict:
    """Série temporelle d'une expression PromQL sur les N dernières minutes (1 à 1440), pas en secondes."""
    end = time.time()
    d = _api("/query_range", {"query": promql, "start": end - dc.bounded(minutes, 1, 1440) * 60, "end": end, "step": dc.bounded(step_seconds, 5, 3600)})
    return {"type": d.get("resultType"), "result": d.get("result", [])[:50]}


@mcp.tool()
def list_alerts() -> list:
    """Alertes actuellement actives (firing/pending) avec labels, résumé et date d'activation."""
    return [{"name": a.get("labels", {}).get("alertname"), "state": a.get("state"), "severity": a.get("labels", {}).get("severity"),
             "since": a.get("activeAt"), "labels": a.get("labels"), "summary": a.get("annotations", {}).get("summary") or a.get("annotations", {}).get("description")}
            for a in _api("/alerts").get("alerts", [])][:200]


@mcp.tool()
def list_targets(state: str = "any") -> list:
    """Cibles de collecte (state : any | active | dropped) avec santé (up/down), job et dernière erreur."""
    if state not in ("any", "active", "dropped"):
        raise ValueError("state : any, active ou dropped")
    d = _api("/targets", {} if state == "any" else {"state": state})
    return [{"job": t.get("labels", {}).get("job"), "instance": t.get("labels", {}).get("instance"), "health": t.get("health"),
             "last_error": t.get("lastError"), "last_scrape": t.get("lastScrape")} for t in d.get("activeTargets", [])][:300]


@mcp.tool()
def get_label_values(label: str) -> list:
    """Valeurs possibles d'un label (ex. `job`, `instance`)."""
    return _api(f"/label/{urllib.parse.quote(label, safe='')}/values")[:500]


if __name__ == "__main__":
    mcp.run()
