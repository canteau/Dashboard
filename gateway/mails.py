"""Fournisseurs de mails : `mock` (défaut) ou `outlook` (via mcp-one4all)."""
import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from typing import Protocol

from mcp import ClientSession
from mcp.client.stdio import stdio_client

from mcp_paths import one4all_params


class MailProvider(Protocol):
    def fetch(self, limit: int) -> list[dict]: ...


class MockProvider:
    _DATA = [
        {"id": "1", "from": "direction@example.com", "subject": "URGENT : validation budget avant 17h",
         "body": "<p>Merci de valider <b>aujourd'hui</b>.</p>"},
        {"id": "2", "from": "newsletter@example.com", "subject": "Newsletter de la semaine",
         "body": "<style>x{}</style><p>Les actus.</p>"},
        {"id": "3", "from": "equipe@example.com", "subject": "Réunion demain 10h",
         "body": "<p>Rappel de la réunion projet.</p>"},
    ]

    def fetch(self, limit: int) -> list[dict]:
        return self._DATA[:limit]


class OutlookProvider:
    """Lit la boîte Outlook via le MCP `mcp-one4all` (outils `outlook_*`, lecture seule).

    Lance la copie projet de mcp-one4all en sous-processus stdio à chaque appel (lent : monte tous ses MCP enfants).
    """

    async def _call(self, session: ClientSession, tool: str, args: dict) -> dict:
        res = await session.call_tool(tool, args)
        data = res.structuredContent or {}
        if res.isError or "error" in data:
            raise RuntimeError(data.get("error", f"{tool} a échoué"))
        return data

    async def _fetch(self, limit: int) -> list[dict]:
        params = one4all_params()
        async with stdio_client(params) as (r, w):
            async with ClientSession(r, w) as session:
                await session.initialize()
                listing = await self._call(session, "outlook_list_messages", {"limit": limit})
                mails = []
                for m in listing.get("messages", []):
                    detail = await self._call(session, "outlook_get_message", {"message_id": m["id"]})
                    mails.append({
                        "id": m["id"],
                        "from": (m.get("sender") or {}).get("email"),
                        "subject": m.get("subject") or "(sans objet)",
                        "body": detail["message"].get("body", ""),
                    })
                return mails

    def fetch(self, limit: int) -> list[dict]:
        # Thread dédié : l'appelant peut déjà tourner dans une boucle asyncio.
        with ThreadPoolExecutor(max_workers=1) as pool:
            try:
                return pool.submit(lambda: asyncio.run(self._fetch(limit))).result()
            except BaseExceptionGroup as eg:  # anyio emballe l'erreur réelle
                leaf = eg
                while isinstance(leaf, BaseExceptionGroup):
                    leaf = leaf.exceptions[0]
                raise leaf


def get_provider() -> MailProvider:
    name = os.environ.get("MAIL_PROVIDER", "mock")
    if name == "mock":
        return MockProvider()
    if name == "outlook":
        return OutlookProvider()
    raise NotImplementedError(f"MAIL_PROVIDER={name} non implémenté")
