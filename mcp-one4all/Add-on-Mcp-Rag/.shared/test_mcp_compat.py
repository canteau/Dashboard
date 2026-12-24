"""Tests : les echecs d'outils sortent en isError=true, les succes restent intacts.

    cd Add-on-Mcp-Rag/.shared && ../.venv/bin/python3 -m unittest test_mcp_compat
"""
import asyncio
import os
import unittest

os.environ.setdefault("FASTMCP_SHOW_SERVER_BANNER", "false")

from fastmcp import FastMCP
from fastmcp.client import Client

from mcp_compat import cache_kwargs, install_error_semantics


def build() -> FastMCP:
    mcp = FastMCP("t", **cache_kwargs())
    install_error_semantics(mcp)

    @mcp.tool()
    def dict_error() -> dict:
        return {"error": "Erreur HTTP 403: Forbidden", "status_code": 403}

    @mcp.tool()
    def str_error() -> str:
        return "[ERREUR] Piece jointe introuvable"

    @mcp.tool()
    def json_string_error() -> str:
        return '{\n  "error": "Impossible de parser l\'URL",\n  "url": "x"\n}'

    @mcp.tool()
    def ok_json_string() -> str:
        return '{"id": "12", "title": "Page", "error": null}'

    @mcp.tool()
    def ok_dict() -> dict:
        return {"success": True, "items": [1, 2], "error": None}

    @mcp.tool()
    def ok_dict_with_partial_errors() -> dict:
        return {"success": True, "errors": ["a"], "moved": 3}

    @mcp.tool()
    def ok_str() -> str:
        return "[OK] fait"

    @mcp.tool()
    def raises() -> str:
        raise RuntimeError("boom")

    return mcp


async def call(name):
    async with Client(build()) as c:
        return await c.call_tool(name, {}, raise_on_error=False)


class ErrorSemantics(unittest.TestCase):
    def test_dict_error_is_flagged_and_keeps_content(self):
        r = asyncio.run(call("dict_error"))
        self.assertTrue(r.is_error)
        self.assertIn("403", r.content[0].text)

    def test_string_error_is_flagged(self):
        self.assertTrue(asyncio.run(call("str_error")).is_error)

    def test_json_string_error_is_flagged(self):
        self.assertTrue(asyncio.run(call("json_string_error")).is_error)

    def test_exception_is_flagged(self):
        self.assertTrue(asyncio.run(call("raises")).is_error)

    def test_successes_are_untouched(self):
        for name in ("ok_dict", "ok_dict_with_partial_errors", "ok_str", "ok_json_string"):
            self.assertFalse(asyncio.run(call(name)).is_error, name)


if __name__ == "__main__":
    unittest.main()
