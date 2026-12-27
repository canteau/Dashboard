import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import mcp_catalog


class UnavailableTest(unittest.TestCase):
    def test_programme_absent_rend_le_mcp_indisponible(self):
        with mock.patch("mcp_catalog.shutil.which", return_value=None):
            self.assertIn("containers", mcp_catalog.unavailable())

    def test_programme_present(self):
        with mock.patch("mcp_catalog.shutil.which", return_value="/usr/bin/docker"):
            self.assertNotIn("containers", mcp_catalog.unavailable())

    def test_coffre_verrouille_bloque_les_mcp_a_secret(self):
        with mock.patch("mcp_catalog.vault.is_unlocked", return_value=False):
            self.assertIn("outlook", mcp_catalog.unavailable())
        with mock.patch("mcp_catalog.vault.is_unlocked", return_value=True):
            self.assertNotIn("outlook", mcp_catalog.unavailable())


if __name__ == "__main__":
    unittest.main()
