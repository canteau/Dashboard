#!/usr/bin/env python3
"""MCP Slack (LECTURE SEULE) : canaux, historique, recherche, profils.

Config (coffre) : token = jeton du bot (xoxb-…) avec les portées channels:read, groups:read, channels:history, groups:history,
users:read ; la recherche exige un jeton utilisateur (search:read). Aucun outil ne publie de message.
"""
import sys
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
import dash_common as dc  # noqa: E402

mcp = FastMCP("slack")
HERE = Path(__file__).parent


def _api(method: str, **params):
    token = str(dc.config("slack", HERE, ("token",))["token"]).strip()
    q = urllib.parse.urlencode({k: v for k, v in params.items() if v not in (None, "")})
    r = dc.http_json(f"https://slack.com/api/{method}?{q}", headers={"Authorization": f"Bearer {token}"})
    if not r.get("ok"):
        raise RuntimeError(f"Slack : {r.get('error', 'erreur')}" + (f" (portée requise : {r['needed']})" if r.get("needed") else ""))
    return r


def _ts(v: str) -> str:
    try:
        return datetime.fromtimestamp(float(v), timezone.utc).isoformat(timespec="seconds")
    except (TypeError, ValueError):
        return ""


@mcp.tool()
def list_channels(limit: int = 100) -> list:
    """Canaux publics et privés accessibles au bot (id, nom, sujet, nombre de membres)."""
    r = _api("conversations.list", limit=dc.bounded(limit, 1, 200), types="public_channel,private_channel", exclude_archived="true")
    return [{"id": c["id"], "name": c.get("name"), "topic": (c.get("topic") or {}).get("value", ""), "members": c.get("num_members")} for c in r.get("channels", [])]


@mcp.tool()
def get_channel_history(channel: str, limit: int = 20) -> list:
    """Derniers messages d'un canal (id de canal, ex. C0123), du plus récent au plus ancien."""
    r = _api("conversations.history", channel=channel, limit=dc.bounded(limit, 1, 100))
    return [{"time": _ts(m.get("ts")), "user": m.get("user") or m.get("bot_id"), "text": dc.clip(m.get("text", ""), 2000), "replies": m.get("reply_count", 0)}
            for m in r.get("messages", [])]


@mcp.tool()
def search_messages(query: str, limit: int = 20) -> list:
    """Recherche de messages (jeton utilisateur avec search:read requis ; opérateurs Slack : in:#canal from:@nom)."""
    r = _api("search.messages", query=query, count=dc.bounded(limit, 1, 50), sort="timestamp")
    return [{"time": _ts(m.get("ts")), "channel": (m.get("channel") or {}).get("name"), "user": m.get("username"), "text": dc.clip(m.get("text", ""), 2000), "link": m.get("permalink")}
            for m in r.get("messages", {}).get("matches", [])]


@mcp.tool()
def get_user_info(user: str) -> dict:
    """Profil d'un utilisateur (id Uxxxx) : nom, titre, fuseau, statut."""
    u = _api("users.info", user=user)["user"]
    p = u.get("profile", {})
    return {"id": u.get("id"), "name": u.get("real_name") or u.get("name"), "title": p.get("title"), "timezone": u.get("tz"), "status": p.get("status_text"), "bot": u.get("is_bot")}


if __name__ == "__main__":
    mcp.run()
