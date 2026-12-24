"""Catalogue et état des MCP de mcp-one4all (copie projet) : nom, actif/inactif, outils."""
import asyncio
import json
import time

from mcp import ClientSession
from mcp.client.stdio import stdio_client

from mcp_paths import ADD_ON, one4all_params

CACHE_TTL = 60  # secondes : lister les outils relance l'agrégateur (lent), on évite de le refaire à chaque ouverture
_cache: dict = {"at": 0.0, "data": None}
_lock = asyncio.Lock()


def catalog() -> list[str]:
    """Noms des MCP déclarés (mcp.json de chaque dossier enfant). Rapide, sans démarrer de MCP."""
    names = []
    for manifest in sorted(ADD_ON.glob("*/mcp.json")):
        try:
            names += list(json.loads(manifest.read_text(encoding="utf-8")).get("servers", {}))
        except (OSError, json.JSONDecodeError):
            continue
    return names


async def _fetch() -> list[dict]:
    names = catalog()
    async with stdio_client(one4all_params(), errlog=open("/dev/null", "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            tools = (await session.list_tools()).tools
    out = []
    for n in names:
        mine = [t for t in tools if t.name.startswith(n + "_")]
        out.append({
            "name": n,
            # actif = le MCP a démarré et expose des outils ; 0 outil = enfant en panne
            "status": "up" if mine else "down",
            "tools": [{"name": t.name, "description": t.description or "", "input_schema": t.inputSchema} for t in mine],
        })
    return out


async def get_mcps(refresh: bool = False) -> list[dict]:
    async with _lock:  # une seule exécution à la fois ; les appels concurrents réutilisent le cache
        if not refresh and _cache["data"] is not None and time.time() - _cache["at"] < CACHE_TTL:
            return _cache["data"]
        try:
            data = await _fetch()
        except BaseExceptionGroup as eg:
            leaf = eg
            while isinstance(leaf, BaseExceptionGroup):
                leaf = leaf.exceptions[0]
            raise leaf
        _cache.update(at=time.time(), data=data)
        return data
