"""Météo pour la tuile « Météo » : appelle directement la logique du MCP météo (Open-Meteo, sans clé, aucun LLM).

La logique (`mcp-meteo/meteo_core.py`, stdlib seule) est partagée avec le MCP et exécutée DANS la Gateway : pas de
sous-processus à lancer à chaque requête (c'était lent : ~2 s de démarrage), juste l'appel réseau (~0,3 s).
Cache de 10 min par position et unité (ménage l'API gratuite).
"""
import asyncio
import sys
import time

from mcp_paths import ADD_ON
from runner import SkillError

sys.path.insert(0, str(ADD_ON / "mcp-meteo"))
import meteo_core  # noqa: E402

TTL = 600
_cache: dict = {}
_search_cache: dict = {}


def _guard(fn, *args):
    try:
        return fn(*args)
    except (RuntimeError, ValueError) as e:
        raise SkillError(str(e)) from e


async def search(query: str) -> list:
    q = query.strip()
    if len(q) < 2:
        return []
    hit = _search_cache.get(q.casefold())
    if hit and time.time() - hit[0] < 3600:
        return hit[1]
    res = await asyncio.to_thread(_guard, meteo_core.search_city, q, 6)
    _search_cache[q.casefold()] = (time.time(), res)
    return res


async def weather(lat: float, lon: float, unit: str, force: bool = False) -> dict:
    if unit not in ("celsius", "fahrenheit"):
        raise SkillError("unit doit valoir 'celsius' ou 'fahrenheit'")
    key = (round(lat, 3), round(lon, 3), unit)
    hit = _cache.get(key)
    if hit and not force and time.time() - hit[0] < TTL:
        return {**hit[1], "cached": True}
    data = await asyncio.to_thread(_guard, meteo_core.get_weather, lat, lon, unit, 5)
    _cache[key] = (time.time(), data)
    return {**data, "cached": False}
