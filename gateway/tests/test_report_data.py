"""Non-régression des sources de la tuile Rapport (gateway/report_data.py) : serveur HTTP local uniquement, sans LLM ni Internet.

    cd gateway && .venv/bin/python -m unittest discover -s tests -v
"""
import asyncio
import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import report_data  # noqa: E402


class _H(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/json":
            body, ctype = json.dumps({"data": {"items": [{"a": 1}, {"a": 2}]}}).encode(), "application/json"
        elif self.path == "/csv":
            body, ctype = b"a,b\n1,2\n3,4\n", "text/csv"
        elif self.path == "/big":
            body, ctype = b"x" * (report_data.MAX_BYTES + 10), "text/plain"
        elif self.path == "/junk":
            body, ctype = b"\x00\x01 pas du json", "application/octet-stream"
        else:
            self.send_response(404); self.end_headers(); self.wfile.write(b"absent"); return
        self.send_response(200); self.send_header("Content-Type", ctype); self.end_headers(); self.wfile.write(body)

    def log_message(self, *a):
        pass


class ReportDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), _H)
        cls.base = f"http://127.0.0.1:{cls.srv.server_port}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def get(self, path, **kw):
        return report_data.fetch_http("r1", {"kind": "http", "url": self.base + path, **kw})

    def test_json(self):
        self.assertEqual(self.get("/json")["data"]["items"][1]["a"], 2)

    def test_csv_devient_des_lignes(self):
        self.assertEqual(len(self.get("/csv")), 2)

    def test_taille_plafonnee(self):
        with self.assertRaises(report_data.SourceError):
            self.get("/big")

    def test_reponse_illisible(self):
        with self.assertRaises(report_data.SourceError):
            self.get("/junk")

    def test_erreur_http(self):
        with self.assertRaises(report_data.SourceError):
            self.get("/nope")

    def test_schemas_refuses(self):
        for url in ("file:///etc/passwd", "ftp://x/y", "javascript:alert(1)", ""):
            with self.assertRaises(report_data.SourceError, msg=url):
                report_data.fetch_http("r1", {"kind": "http", "url": url})

    def test_outil_mcp_ecriture_refuse(self):
        with self.assertRaises(report_data.SourceError):
            asyncio.run(report_data.fetch("r1", {"kind": "mcp", "tool": "outlook_send_message", "args": {}}))

    def test_type_inconnu_et_args_invalides(self):
        for src in ({"kind": "zzz"}, {"kind": "mcp", "tool": "x", "args": "pas un objet"}):
            with self.assertRaises(report_data.SourceError):
                asyncio.run(report_data.fetch("r1", src))

    def test_identifiant_de_secret_invalide(self):
        with self.assertRaises(report_data.SourceError):
            report_data._secret_id("../x", "Authorization")


if __name__ == "__main__":
    unittest.main()
