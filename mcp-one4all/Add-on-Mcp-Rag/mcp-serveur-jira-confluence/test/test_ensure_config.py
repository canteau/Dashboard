"""Config absente : ensure_config n'ecrit la config QUE si le serveur repond HTTP 200."""
import http.server
import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mcp"))
import auth_retry
import credential_popup


def fake(status):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(status)
            self.end_headers()
            self.wfile.write(b"{}")

        def log_message(self, *a):
            pass
    srv = http.server.HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class EnsureConfigTests(unittest.TestCase):
    def go(self, status, config=None):
        srv = fake(status)
        self.addCleanup(srv.shutdown)
        config = {} if config is None else config
        saved = []
        v = {"base_url": f"http://127.0.0.1:{srv.server_port}", "email": "a@b.c", "api_token": "tok"}
        with patch.object(credential_popup, "prompt_fields", side_effect=[v, v, v, None]):
            ok = auth_retry.ensure_config("Jira", config, lambda: saved.append(dict(config)), "/rest/api/2/myself")
        return ok, config, saved

    def test_200_enregistre(self):
        ok, config, saved = self.go(200)
        self.assertTrue(ok)
        self.assertEqual(config["api_token"], "tok")
        self.assertEqual(len(saved), 1)

    def test_401_n_enregistre_rien(self):
        ok, config, saved = self.go(401)
        self.assertFalse(ok)
        self.assertEqual(saved, [])
        self.assertNotIn("api_token", config)

    def test_config_complete_pas_de_popup(self):
        with patch.object(credential_popup, "prompt_fields", side_effect=AssertionError("popup inattendue")):
            self.assertTrue(auth_retry.ensure_config("Jira", {"base_url": "https://j.test", "email": "a@b.c", "api_token": "x"}, lambda: None, "/x"))

    def test_modele_vide_declenche_la_popup(self):
        ok, _, _ = self.go(200, {"base_url": "https://jira.example.com", "email": "x@example.com", "api_token": "VOTRE_TOKEN"})
        self.assertTrue(ok)


if __name__ == "__main__":
    unittest.main()
