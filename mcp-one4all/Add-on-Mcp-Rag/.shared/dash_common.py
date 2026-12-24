"""Outils communs aux MCP lecture seule du Dashboard (opensearch, prometheus, sql, slack, containers) : stdlib seule.

Config : `DASHBOARD_CONFIG_DIR/<nom>_config.json` (dossier d'exécution reconstruit depuis le coffre par la Gateway), sinon
`config.json` du MCP. Aucun secret n'est écrit ni renvoyé dans un message d'erreur.
"""
import base64
import json
import os
import ssl
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

MAX_CHARS = 60000


def config(name: str, folder: Path, required: tuple[str, ...]) -> dict:
    run = os.environ.get("DASHBOARD_CONFIG_DIR")
    f = Path(run) / f"{name}_config.json" if run and (Path(run) / f"{name}_config.json").exists() else folder / "config.json"
    try:
        d = json.loads(f.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        d = {}
    missing = [k for k in required if not str(d.get(k, "")).strip()]
    if missing:
        raise RuntimeError(f"{name} non configuré (champs manquants : {', '.join(missing)}). Renseigne-les dans la tuile du MCP "
                           "(coffre déverrouillé requis : les identifiants vivent dans le coffre).")
    return d


def basic(user: str, password: str) -> str:
    return "Basic " + base64.b64encode(f"{user}:{password}".encode()).decode()


def http_json(url: str, *, method: str = "GET", headers: dict | None = None, body: Any = None, timeout: int = 25, verify: bool = True) -> Any:
    data = None if body is None else json.dumps(body).encode()
    h = {"Accept": "application/json", "User-Agent": "dashboard-mcp", **(headers or {})}
    if data is not None:
        h["Content-Type"] = "application/json"
    ctx = None if verify else ssl._create_unverified_context()
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
            raw = r.read()
    except urllib.error.HTTPError as e:
        detail = e.read(300).decode("utf-8", "replace")
        raise RuntimeError(f"HTTP {e.code} {e.reason} : {detail}") from None
    except (urllib.error.URLError, TimeoutError) as e:
        raise RuntimeError(f"service injoignable : {getattr(e, 'reason', e)}") from None
    try:
        return json.loads(raw.decode("utf-8"))
    except json.JSONDecodeError:
        raise RuntimeError("réponse non JSON du service") from None


def clip(text: str, limit: int = MAX_CHARS) -> str:
    return text if len(text) <= limit else text[:limit] + f"\n… (tronqué, {len(text) - limit} caractères en plus)"


def bounded(n: int, low: int, high: int) -> int:
    return max(low, min(int(n), high))
