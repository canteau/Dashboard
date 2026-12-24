import json
import sys
import urllib.error
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class FakeResponse:
    def __init__(self, value):
        self.value = json.dumps(value).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def read(self):
        return self.value


class GitLabServerTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.config_path = Path(self.temp_dir.name) / "config.json"
        self.config_path.write_text(json.dumps({
            "url": "https://gitlab.example.test",
            "token": "test-token",
            "username": "alice",
        }), encoding="utf-8")
        self.config_patch = patch.object(server, "CONFIG_FILE", self.config_path)
        self.config_patch.start()
        self.addCleanup(self.config_patch.stop)
        self.addCleanup(self.temp_dir.cleanup)

    def test_project_paths_are_encoded_and_token_is_sent_in_header(self):
        response = FakeResponse({"id": 5})
        with patch.object(server.urllib.request, "urlopen", return_value=response) as urlopen:
            result = server.get_project("group/sub project")

        self.assertEqual(result, {"id": 5})
        request = urlopen.call_args.args[0]
        self.assertIn("/projects/group%2Fsub%20project", request.full_url)
        self.assertEqual(request.get_header("Private-token"), "test-token")

    def test_connection_checks_configured_user(self):
        with patch.object(server, "_request", return_value={
            "username": "ALICE",
            "name": "Alice",
            "web_url": "https://gitlab.example.test/alice",
        }):
            result = server.test_connection()

        self.assertTrue(result["success"])
        self.assertEqual(result["username"], "ALICE")

    def test_connection_rejects_mismatched_username(self):
        with patch.object(server, "_request", return_value={"username": "bob"}):
            with self.assertRaisesRegex(RuntimeError, "identity mismatch"):
                server.test_connection()

    def test_rejects_invalid_pagination(self):
        with self.assertRaises(ValueError):
            server.list_projects(per_page=101)


    def _forbidden(self):
        return urllib.error.HTTPError("https://x", 403, "Forbidden", {}, None)

    def test_forbidden_opens_popup_then_saves_validated_credentials_and_retries(self):
        import credential_popup
        calls = []

        def fake_fetch(api_base, token, path, params=None):
            calls.append((token, path))
            if token == "test-token":
                raise self._forbidden()
            return {"username": "bob"} if path == "user" else {"id": 1}

        with patch.object(server, "_fetch", fake_fetch), \
                patch.object(credential_popup, "prompt_credentials",
                             return_value={"username": "bob", "secret": "new-token", "remember": False}):
            self.assertEqual(server._request("projects/1"), {"id": 1})
        saved = json.loads(self.config_path.read_text(encoding="utf-8"))
        self.assertEqual((saved["username"], saved["token"]), ("bob", "new-token"))

    def test_rejected_popup_credentials_are_not_saved(self):
        import credential_popup
        answers = iter([
            {"username": "alice", "secret": "bad", "remember": False},
            None,  # l'utilisateur annule au 2e essai
        ])

        def fake_fetch(api_base, token, path, params=None):
            raise self._forbidden()

        with patch.object(server, "_fetch", fake_fetch), \
                patch.object(credential_popup, "prompt_credentials", side_effect=lambda *a, **k: next(answers)):
            with self.assertRaises(RuntimeError):
                server._request("projects/1")
        saved = json.loads(self.config_path.read_text(encoding="utf-8"))
        self.assertEqual(saved["token"], "test-token")

    def test_no_display_means_plain_error_no_hang(self):
        import credential_popup
        with patch.object(server, "_fetch", side_effect=self._forbidden()), \
                patch.object(credential_popup, "prompt_credentials",
                             side_effect=credential_popup.PopupUnavailable("no display")):
            with self.assertRaises(RuntimeError):
                server._request("projects/1")


if __name__ == "__main__":
    unittest.main()
