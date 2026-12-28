"""Tuile Chat (gateway/chat.py) et démarrage de la Gateway, sans LLM ni réseau : le moteur est simulé.

    cd gateway && .venv/bin/python -m unittest discover -s tests -v
"""
import asyncio
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import chat  # noqa: E402
from runner import SkillError  # noqa: E402


class ChatTests(unittest.TestCase):
    def test_historique_nettoye_et_borne(self):
        raw = [{"role": "system", "content": "x"}, {"role": "tool", "content": "y"}, {"role": "user", "content": "  "},
               {"role": "user", "content": 5}, "pas un dict"] + [{"role": "user", "content": "q" * 99999}] * 30
        out = chat.clean_history(raw)
        self.assertEqual(len(out), chat.MAX_TURNS)
        self.assertTrue(all(m["role"] == "user" and len(m["content"]) == chat.MAX_CHARS for m in out))
        self.assertEqual(chat.clean_history("n'importe quoi"), [])

    def test_politesses_sans_outil(self):
        for q in ("tu fonctionnes", "Tu fonctionnes ?", "ça marche ?", "bonjour", "merci"):
            self.assertTrue(chat.is_smalltalk(q), q)
        for q in ("liste mes conteneurs docker", "tu fonctionnes avec jira ?", "mes mails non lus"):
            self.assertFalse(chat.is_smalltalk(q), q)

    def test_question_obligatoire(self):
        for msgs in (None, [], [{"role": "assistant", "content": "a"}]):
            with self.assertRaises(SkillError):
                asyncio.run(chat.reply(msgs))

    def test_reponse_sans_outil_et_regle_anti_injection(self):
        seen = {}

        def fake(messages, tools):
            seen["m"], seen["t"] = messages, tools
            return {"role": "assistant", "content": " Bonjour "}
        with mock.patch.object(chat, "_chat", fake):
            r = asyncio.run(chat.reply([{"role": "user", "content": "salut"}]))
        self.assertEqual(r["answer"], "Bonjour")
        self.assertEqual(seen["t"], [])
        self.assertEqual(seen["m"][0]["role"], "system")
        self.assertIn(chat.injection_guard.SYSTEM_RULE, seen["m"][0]["content"])

    def test_mcp_toujours_en_lecture_seule(self):
        async def fake_run(mcp, request, allow_write=False, limit=10, **kw):
            self.assertFalse(allow_write)
            self.assertIn("Question : combien ?", request)
            return {"answer": "3", "steps": [{"tool": "jira_search", "error": None}]}
        with mock.patch.object(chat.mcp_chat, "run", fake_run):
            r = asyncio.run(chat.reply([{"role": "user", "content": "avant"}, {"role": "assistant", "content": "ok"},
                                        {"role": "user", "content": "combien ?"}], "jira"))
        self.assertEqual(r["mcp"], "jira")
        self.assertEqual(r["steps"], [{"tool": "jira_search", "error": None}])

    def test_tous_les_mcp_renvoie_donnees_et_images(self):
        async def fake_run(mcp, request, **kw):
            self.assertEqual(mcp, "*")
            return {"answer": "ok", "steps": [], "raw": [{"a": i} for i in range(80)], "images": ["data:image/png;base64,AAAAAAAAAAAAAAAA"]}
        with mock.patch.object(chat.mcp_chat, "run", fake_run):
            r = asyncio.run(chat.reply([{"role": "user", "content": "q"}], "*"))
        self.assertEqual(len(r["raw"]), chat.MAX_ROWS)
        self.assertEqual(len(r["images"]), 1)


class StartupTests(unittest.TestCase):
    def test_la_gateway_s_importe_et_declare_ses_routes(self):
        import server
        paths = {getattr(r, "path", "") for r in server.mcp._get_additional_http_routes()} \
            if hasattr(server.mcp, "_get_additional_http_routes") else None
        if paths is not None:
            for p in ("/api/chat", "/api/reports/fetch", "/api/sheets/{rid}"):
                self.assertIn(p, paths)


if __name__ == "__main__":
    unittest.main()
