"""Sources de données de la tuile Rapport : API HTTP (JSON / CSV) ou outil MCP en lecture seule.

Les valeurs secrètes des en-têtes (jetons, clés) vivent dans le coffre sous `rpt:<id>:<en-tête>` : le fichier du rapport
ne garde que les NOMS des en-têtes secrets. Coffre verrouillé = VaultError (423), comme pour les MCP."""
import csv
import io
import json
import os
import re
import ssl

import httpx
from mcp import ClientSession
from mcp.client.stdio import stdio_client

import mcp_chat
import mcp_runtime
from mcp_paths import one4all_params
from vault import VaultError

MAX_BYTES = 5_000_000
_NAME = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
_HEADER = re.compile(r"^[A-Za-z0-9-]{1,64}$")


class SourceError(Exception):
    pass


def _secret_id(rid: str, name: str) -> str:
    if not _NAME.match(rid) or not _HEADER.match(name):
        raise SourceError("identifiant ou nom d'en-tête invalide")
    return f"rpt:{rid}:{name}"


def set_secret(rid: str, name: str, value: str) -> dict:
    sid = _secret_id(rid, name)
    if value:
        mcp_runtime.put(sid, value)
    else:
        mcp_runtime.delete(sid)
    return {"ok": True}


def secret_names(rid: str) -> list[str]:
    """Noms d'en-têtes dont un secret existe (sans déverrouiller, sans les valeurs)."""
    return [i.split(":", 2)[2] for i in mcp_runtime.ids(f"rpt:{rid}:")]


def _ndjson(text: str) -> list | None:
    """Un objet JSON par ligne (journaux) ; None si le texte n'a pas cette forme."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if not lines or not all(line.startswith("{") for line in lines):
        return None
    try:
        return [json.loads(line) for line in lines[:20000]]
    except ValueError:
        return None


def _rows_of_csv(text: str) -> list[dict]:
    sample = text[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    return [dict(r) for r in csv.DictReader(io.StringIO(text), dialect=dialect)][:20000]


def _explain(e: Exception) -> str:
    """Message lisible pour une panne réseau : dit ce qui s'est passé ET quoi faire, avec le détail technique à la fin."""
    detail = str(e) or type(e).__name__
    if "CERTIFICATE_VERIFY_FAILED" in detail or "certificate verify failed" in detail:
        return ("certificat du serveur non reconnu (certificat auto-signé ?) : indiquez son fichier .pem dans « Certificat de confiance » "
                f"de la source, ou déclarez-le au lancement du Dashboard (variable SSL_CERT_FILE). Détail : {detail[:160]}")
    if isinstance(e, httpx.ConnectTimeout) or isinstance(e, httpx.ReadTimeout) or "timed out" in detail:
        return "le service n'a pas répondu à temps : il est peut-être arrêté ou surchargé. Les dernières données reçues restent affichées."
    if isinstance(e, httpx.ConnectError):
        return f"connexion impossible : le service est-il démarré, l'adresse et le port sont-ils justes ? Détail : {detail[:160]}"
    return f"requête impossible : {detail[:200]}"


def fetch_http(rid: str, src: dict):
    url = str(src.get("url", "")).strip()
    if not re.match(r"^https?://", url, re.I):
        raise SourceError("l'adresse doit commencer par http:// ou https://")
    method = "POST" if str(src.get("method", "GET")).upper() == "POST" else "GET"
    headers = {str(k): str(v) for k, v in (src.get("headers") or {}).items() if _HEADER.match(str(k))}
    for name in src.get("secret_headers") or []:
        value = mcp_runtime.get(_secret_id(rid, name))  # VaultError si verrouillé
        if value:
            headers[name] = value
    body = src.get("body") or None
    ca = str(src.get("ca_file", "") or "").strip()  # certificat de confiance propre à la source (serveur en HTTPS auto-signé)
    if ca and not os.path.isfile(ca):
        raise SourceError(f"certificat introuvable : {ca}")
    try:
        with httpx.Client(timeout=httpx.Timeout(20.0, connect=5.0), follow_redirects=True, verify=ssl.create_default_context(cafile=ca) if ca else True) as c, c.stream(
            method, url, headers=headers, content=body.encode() if isinstance(body, str) else None) as r:
            raw = b""
            for chunk in r.iter_bytes():
                raw += chunk
                if len(raw) > MAX_BYTES:
                    raise SourceError("réponse trop volumineuse (5 Mo max)")
            if r.status_code >= 400:
                raise SourceError(f"HTTP {r.status_code} : {raw[:200].decode('utf-8', 'replace')}")
    except httpx.HTTPError as e:
        raise SourceError(_explain(e)) from e
    text = raw.decode("utf-8-sig", "replace")
    try:
        return json.loads(text)
    except ValueError:
        rows = _ndjson(text) or _rows_of_csv(text)
        if not rows:
            raise SourceError("réponse ni JSON ni CSV") from None
        return rows


async def _call_tool(tool: str, args: dict):
    if not mcp_chat.is_read_only(tool):
        raise SourceError(f"outil « {tool} » refusé : seuls les outils en lecture seule sont autorisés")
    try:
        params = one4all_params()
    except FileNotFoundError as e:
        raise SourceError(str(e)) from e
    async with stdio_client(params, errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            res = await session.call_tool(tool, args)
    if res.isError:
        raise SourceError(f"{tool} a échoué")
    if res.structuredContent:
        sc = res.structuredContent
        return sc.get("result", sc) if isinstance(sc, dict) and list(sc) == ["result"] else sc
    text = "".join(getattr(c, "text", "") for c in res.content)
    try:
        return json.loads(text)
    except ValueError:
        return {"text": text}


async def fetch(rid: str, src: dict):
    kind = src.get("kind")
    if kind == "http":
        import asyncio
        return await asyncio.to_thread(fetch_http, rid, src)
    if kind == "mcp":
        args = src.get("args") or {}
        if not isinstance(args, dict):
            raise SourceError("arguments invalides")
        return await _call_tool(str(src.get("tool", "")), args)
    raise SourceError("type de source inconnu")
