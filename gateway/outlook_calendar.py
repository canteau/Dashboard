"""Agenda Outlook pour la tuile calendrier : appel DIRECT de l'outil `outlook_list_calendar_events` du MCP (aucun LLM).

Cache court (2 min) par période pour ne pas solliciter Exchange à chaque rafraîchissement de tuile.
"""
import os
import time

from mcp import ClientSession
from mcp.client.stdio import stdio_client

from mcp_paths import one4all_params
from runner import SkillError, _unwrap

TOOL = "outlook_list_calendar_events"
TTL = 120
_cache: dict = {}


async def events(period: str, start: str | None, end: str | None, force: bool = False) -> dict:
    return await _unwrap(_events(period, start, end, force))


async def _events(period: str, start: str | None, end: str | None, force: bool) -> dict:
    if period not in ("day", "week"):
        raise SkillError("period doit valoir 'day' ou 'week'")
    key = (period, start or "", end or "")
    hit = _cache.get(key)
    from vault import vault
    if hit and not force and time.time() - hit[0] < TTL and vault.is_unlocked():  # coffre verrouillé : plus de données servies
        return {**hit[1], "cached": True}
    args = {"period": period}
    if start:
        args["start"] = start
    if end:
        args["end"] = end
    try:
        params = one4all_params()
    except FileNotFoundError as e:
        raise SkillError(str(e)) from e
    async with stdio_client(params, errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            names = {t.name for t in (await session.list_tools()).tools}
            if TOOL not in names:
                raise SkillError("l'outil d'agenda est absent : MCP Outlook indisponible ou ancien (redémarrer l'application)")
            res = await session.call_tool(TOOL, args)
    data = res.structuredContent or {}
    if res.isError or "error" in data or not data:
        raise SkillError(data.get("error") or "".join(getattr(b, "text", "") for b in res.content) or "agenda indisponible")
    _cache[key] = (time.time(), data)
    return {**data, "cached": False}
