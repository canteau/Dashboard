import tempfile
import unittest
from pathlib import Path

import llm


class VerifyModels(unittest.TestCase):
    def setUp(self):
        self.old = llm.MODELS_DIR
        self.tmp = tempfile.TemporaryDirectory()
        llm.MODELS_DIR = Path(self.tmp.name)
        self.f = llm.MODELS_DIR / llm.MODELS["1.5b"]["file"]
        self.f.write_bytes(b"modele" * 1000)

    def tearDown(self):
        llm.MODELS_DIR = self.old
        self.tmp.cleanup()

    def test_cree_puis_ok_puis_corrompu(self):
        self.assertEqual(llm.verify_models()["1.5b"], "cree")
        self.assertEqual(llm.verify_models()["1.5b"], "ok")
        self.f.write_bytes(b"modele" * 999 + b"modelX")  # même taille, contenu altéré
        self.assertEqual(llm.verify_models()["1.5b"], "corrompu")
        self.assertFalse(self.f.exists())


if __name__ == "__main__":
    unittest.main()
