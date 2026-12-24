"""Config absente : la popup de configuration cree config.json UNIQUEMENT si GitLab repond 200."""
import http.server
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / ".shared"))
import credential_popup
import server


def fake_gitlab(status):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(status)
            self.end_headers()
            if status == 200:
                self.wfile.write(json.dumps({"username": "alice", "name": "Alice"}).encode())

        def log_message(self, *a):
            pass
    srv = http.server.HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class BootstrapTests(unittest.TestCase):
    def run_case(self, status, answers):
        srv = fake_gitlab(status)
        self.addCleanup(srv.shutdown)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        cfg = Path(tmp.name) / "config" / "config.json"
        values = [{"url": f"http://127.0.0.1:{srv.server_port}", "username": "alice", "token": "tok"}] * answers
        with patch.object(server, "CONFIG_FILE", cfg), patch.object(credential_popup, "prompt_fields", side_effect=values + [None]):
            try:
                result = server._load_config()
            except RuntimeError as e:
                result = e
        return cfg, result

    def test_http_200_cree_la_config(self):
        cfg, result = self.run_case(200, 1)
        self.assertTrue(cfg.exists())
        self.assertEqual(json.loads(cfg.read_text())["token"], "tok")
        self.assertEqual(result[2], "alice")
        self.assertEqual(oct(cfg.stat().st_mode & 0o777), "0o600")

    def test_http_401_ne_cree_rien(self):
        cfg, result = self.run_case(401, 3)
        self.assertFalse(cfg.exists())
        self.assertIsInstance(result, RuntimeError)


if __name__ == "__main__":
    unittest.main()
