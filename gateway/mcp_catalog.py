"""Catalogue et état des MCP de mcp-one4all (copie projet) : nom, actif/inactif, outils."""
import asyncio
import json
import os
import shutil
import time

from mcp import ClientSession
from mcp.client.stdio import stdio_client

import mcp_runtime
from mcp_paths import ADD_ON, one4all_params
from vault import vault

CACHE_TTL = 60  # secondes : lister les outils relance l'agrégateur (lent), on évite de le refaire à chaque ouverture
_cache: dict = {"at": 0.0, "data": None}
_lock = asyncio.Lock()


# Programmes du poste dont un MCP dépend (au moins un des deux) : absents = MCP non utilisable, donc rouge.
REQUIRES = {"containers": ("docker", "kubectl")}


def unavailable() -> dict[str, str]:
    """MCP inutilisables maintenant (nom -> raison) : bloqués par le coffre verrouillé, ou programme requis absent du poste."""
    out = {}
    if not vault.is_unlocked():
        out.update({n: "coffre verrouillé" for n in mcp_runtime.locked_mcps()})
    for n, exes in REQUIRES.items():
        if not any(shutil.which(e) for e in exes):
            out[n] = "programme requis absent : " + " / ".join(exes)
    return out


def invalidate() -> None:
    """Le déverrouillage/verrouillage du coffre change l'état des MCP : la liste est relue au prochain appel."""
    _cache.update(at=0.0, data=None)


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
    with open(os.devnull, "w") as errlog:  # "/dev/null" n'existe pas sous Windows
        async with stdio_client(one4all_params(), errlog=errlog) as (r, w):
            async with ClientSession(r, w) as session:
                await session.initialize()
                tools = (await session.list_tools()).tools
    out = []
    blocked = unavailable()
    for n in names:
        mine = [t for t in tools if t.name.startswith(n + "_")]
        out.append({
            "name": n,
            # actif = le MCP a démarré, expose des outils et a ce qu'il lui faut (coffre, programme) ; sinon rouge
            "status": "up" if mine and n not in blocked else "down",
            "reason": blocked.get(n, ""),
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
