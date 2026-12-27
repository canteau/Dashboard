import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import network


class FakeVault:
    def __init__(self, unlocked=True):
        self.unlocked, self.e = unlocked, None

    def is_unlocked(self):
        return self.unlocked

    def secret_entry(self, key):
        return self.e

    def secret_put(self, key, value, label="", url="", username="", note="", data=None):
        self.e = {"password": value, "url": url, "username": username, "data": data or {}}


class NetworkTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.v = FakeVault()
        self.saved = dict(os.environ)
        for k in list(os.environ):
            if k.upper() in network.MANAGED:
                del os.environ[k]
        network._ORIGINAL.clear()
        p = [mock.patch.object(network, "FILE", Path(self.tmp.name) / "network.json"), mock.patch.object(network, "vault", self.v)]
        for x in p:
            x.start()
            self.addCleanup(x.stop)

    def tearDown(self):
        os.environ.clear()
        os.environ.update(self.saved)
        self.tmp.cleanup()

    def test_manuel_pose_les_variables_et_garde_le_local_hors_proxy(self):
        network.save({"mode": "manual", "url": "http://proxy.example.com:3128", "username": "u@d", "password": "p:w", "no_proxy": "intra.example.com"})
        self.assertEqual(os.environ["HTTPS_PROXY"], "http://u%40d:p%3Aw@proxy.example.com:3128")
        for h in ("127.0.0.1", "localhost", "intra.example.com"):
            self.assertIn(h, os.environ["NO_PROXY"])
        self.assertIn("HTTP_PROXY", network.env())
        self.assertNotIn("p:w", str(network.public()))

    def test_mot_de_passe_conserve_si_champ_vide(self):
        network.save({"mode": "manual", "url": "http://proxy.example.com:3128", "username": "u", "password": "secret"})
        network.save({"mode": "manual", "url": "http://proxy.example.com:3128", "username": "u", "password": ""})
        self.assertEqual(self.v.e["password"], "secret")

    def test_coffre_verrouille_refuse_le_manuel_et_retombe_sur_le_systeme(self):
        self.v.unlocked = False
        with self.assertRaises(Exception):
            network.save({"mode": "manual", "url": "http://proxy.example.com:3128"})
        network.save({"mode": "system"})
        self.assertNotIn("HTTPS_PROXY", os.environ)
        self.assertIn("127.0.0.1", os.environ["NO_PROXY"])

    def test_aucun_retire_le_proxy(self):
        os.environ["HTTPS_PROXY"] = "http://x.example.com:1"
        network._ORIGINAL["HTTPS_PROXY"] = "http://x.example.com:1"
        network.save({"mode": "none"})
        self.assertNotIn("HTTPS_PROXY", os.environ)
        self.assertEqual(os.environ["NO_PROXY"], "*")

    def test_adresse_invalide(self):
        with self.assertRaises(Exception):
            network.save({"mode": "manual", "url": "pas une adresse"})


if __name__ == "__main__":
    unittest.main()
