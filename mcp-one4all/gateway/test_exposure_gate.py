#!/usr/bin/env python3
"""Tests de la garde d'approbation (exposure_gate.py) : popup simulee, aucun affichage requis.

Lancer : cd gateway && ../Add-on-Mcp-Rag/.venv/bin/python3 -m unittest test_exposure_gate
"""
import asyncio
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exposure_gate import ExposureGate, describe_args  # noqa: E402
from fastmcp.exceptions import ToolError  # noqa: E402

RULES = {
    "ssh": {"enabled": True, "ask": True, "ask_tools": []},
    "jira": {"enabled": True, "ask": False, "ask_tools": ["*delete*"]},
    "gitlab": {"enabled": True, "ask": False, "ask_tools": []},
    "off": {"enabled": False, "ask": True, "ask_tools": []},
}


def ctx(name, arguments=None):
    return SimpleNamespace(message=SimpleNamespace(name=name, arguments=arguments or {}))


class GateTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="gate-test-"))
        self.grants = self.tmp / "grants.json"
        self.asked = []
        self.answer = "once"

    def gate(self, **kw):
        def confirm(title, message):
            self.asked.append((title, message))
            if isinstance(self.answer, Exception):
                raise self.answer
            return self.answer
        return ExposureGate(RULES.get, lambda: list(RULES), confirm, self.grants, cooldown=kw.get("cooldown", 60))

    def call(self, gate, name, args=None):
        calls = []

        async def nxt(_c):
            calls.append(1)
            return "ok"
        try:
            r = asyncio.run(gate.on_call_tool(ctx(name, args), nxt))
        except ToolError as e:
            return "ERR:" + str(e), calls
        return r, calls

    def test_not_gated_passes_without_prompt(self):
        r, calls = self.call(self.gate(), "gitlab_list_issues")
        self.assertEqual((r, len(calls), self.asked), ("ok", 1, []))

    def test_server_ask_once_prompts_every_time(self):
        g = self.gate()
        self.call(g, "ssh_ssh_exec", {"command": "ls"})
        self.call(g, "ssh_ssh_exec", {"command": "ls"})
        self.assertEqual(len(self.asked), 2)
        self.assertIn("command: ls", self.asked[0][1])

    def test_session_grant_covers_whole_server(self):
        self.answer = "session"
        g = self.gate()
        self.call(g, "ssh_ssh_exec", {"command": "ls"})
        r, _ = self.call(g, "ssh_ssh_list_hosts")
        self.assertEqual((r, len(self.asked)), ("ok", 1))

    def test_always_persists_across_instances(self):
        self.answer = "always"
        self.call(self.gate(), "ssh_ssh_exec")
        self.assertEqual(json.loads(self.grants.read_text())["servers"], ["ssh"])
        g2 = self.gate()
        self.asked.clear()
        r, _ = self.call(g2, "ssh_ssh_exec")
        self.assertEqual((r, self.asked), ("ok", []))

    def test_tool_scope_only_covers_that_tool(self):
        self.answer = "session"
        g = self.gate()
        self.call(g, "jira_jira_delete_link")
        self.call(g, "jira_jira_delete_link")
        self.assertEqual(len(self.asked), 1)
        self.assertEqual(self.call(g, "jira_jira_get_issue")[0], "ok")

    def test_refusal_blocks_and_cooldown(self):
        self.answer = None
        g = self.gate()
        r, calls = self.call(g, "ssh_ssh_exec")
        self.assertTrue(r.startswith("ERR:") and not calls)
        self.call(g, "ssh_ssh_exec")
        self.assertEqual(len(self.asked), 1)  # pas de re-demande pendant le cooldown

    def test_no_display_denies_never_allows(self):
        self.answer = RuntimeError("session sans affichage")
        r, calls = self.call(self.gate(), "ssh_ssh_exec")
        self.assertTrue(r.startswith("ERR:") and "exposure_grants.json" in r and not calls)

    def test_search_mode_wrapper_prompts_once(self):
        self.answer = "once"
        g = self.gate()
        calls = []

        async def inner(_c):
            calls.append(1)
            return "ok"

        async def outer(c):  # simule call_tool -> gateway.call_tool(nom reel) re-passant par le middleware
            return await g.on_call_tool(ctx("ssh_ssh_exec"), inner)
        r = asyncio.run(g.on_call_tool(ctx("call_tool", {"name": "ssh_ssh_exec", "arguments": {"command": "ls"}}), outer))
        self.assertEqual((r, len(self.asked), len(calls)), ("ok", 1, 1))

    def test_masks_sensitive_args(self):
        txt = describe_args({"host": "h", "password": "hunter2", "api_token": "t"})
        self.assertIn("host: h", txt)
        self.assertNotIn("hunter2", txt)

    def test_disabled_server_not_prompted(self):
        r, calls = self.call(self.gate(), "off_anything")
        self.assertEqual((r, self.asked), ("ok", []))  # l'interdiction dure est geree par la visibilite


if __name__ == "__main__":
    unittest.main()
