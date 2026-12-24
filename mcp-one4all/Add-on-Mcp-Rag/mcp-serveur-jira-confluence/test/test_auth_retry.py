"""authed_request : 401/403 -> popup -> token valide enregistre -> requete rejouee une fois."""
import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[1] / "mcp"))
import requests
import auth_retry
import credential_popup as cp


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        ok = self.headers.get("Authorization") == "Bearer good"
        self.send_response(200 if ok else 401)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b"{}")

    def log_message(self, *_):
        pass


class AuthedRequestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.server.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def run_request(self, answers):
        config = {"base_url": self.url, "email": "old@x", "api_token": "bad"}
        saved = []
        sends = []

        def send():
            sends.append(1)
            return requests.get(self.url + "/f", headers={"Authorization": f"Bearer {config['api_token']}"})

        with patch.object(cp, "prompt_credentials", side_effect=answers):
            response = auth_retry.authed_request("Confluence", config, lambda: saved.append(dict(config)),
                                                 "/rest/api/space", send)
        return response, config, saved, len(sends)

    def test_good_credentials_are_saved_and_request_replayed(self):
        answers = iter([{"username": "bob@x", "secret": "good", "remember": False}])
        response, config, saved, sends = self.run_request(lambda *a, **k: next(answers))
        self.assertEqual(response.status_code, 200)
        self.assertEqual((config["email"], config["api_token"]), ("bob@x", "good"))
        self.assertEqual(len(saved), 1)
        self.assertEqual(sends, 2)

    def test_rejected_then_cancelled_saves_nothing(self):
        answers = iter([{"username": "bob@x", "secret": "still-bad", "remember": False}, None])
        response, config, saved, sends = self.run_request(lambda *a, **k: next(answers))
        self.assertEqual(response.status_code, 401)
        self.assertEqual(config["api_token"], "bad")
        self.assertEqual((saved, sends), ([], 1))


if __name__ == "__main__":
    unittest.main()
