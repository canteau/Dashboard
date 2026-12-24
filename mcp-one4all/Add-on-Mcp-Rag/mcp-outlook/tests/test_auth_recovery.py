"""Refus d'authentification en cours de session : popup puis rejeu de l'outil."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class Calls:
    def __init__(self, results):
        self.results, self.n = list(results), 0

    def __call__(self):
        self.n += 1
        return self.results.pop(0)


def decorated(calls):
    return server._with_auth_recovery(lambda: calls())


class AuthRecoveryTests(unittest.TestCase):
    def setUp(self):
        for name, value in (("load_config", {}), ("get_credentials", ("u", "p", "config_file"))):
            patcher = patch.object(server, name, return_value=value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_401_midsession_prompts_then_replays_once(self):
        calls = Calls([{"error": "401 Unauthorized"}, {"success": True}])
        with patch.object(server, "_reauthenticate", return_value=object()) as reauth:
            self.assertEqual(decorated(calls)(), {"success": True})
        self.assertEqual((calls.n, reauth.call_count), (2, 1))

    def test_cancelled_popup_returns_original_error_without_replay(self):
        calls = Calls([{"error": "403 Forbidden"}])
        with patch.object(server, "_reauthenticate", return_value=None):
            self.assertEqual(decorated(calls)(), {"error": "403 Forbidden"})
        self.assertEqual(calls.n, 1)

    def test_no_second_popup_when_get_account_already_prompted(self):
        calls = Calls([{"error": "authentification Exchange refusee (401 Unauthorized)"}])
        with patch.object(server, "_reauthenticate") as reauth:
            decorated(calls)()
        reauth.assert_not_called()

    def test_other_errors_and_successes_are_untouched(self):
        for result in ({"error": "dossier introuvable"}, {"success": True}, "texte"):
            calls = Calls([result])
            with patch.object(server, "_reauthenticate") as reauth:
                self.assertEqual(decorated(calls)(), result)
            reauth.assert_not_called()


if __name__ == "__main__":
    unittest.main()
