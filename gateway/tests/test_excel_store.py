import base64
import tempfile
import unittest
from pathlib import Path

import excel_store


class ExcelStoreTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        excel_store.DIR = Path(self.tmp.name) / "excel"

    def tearDown(self):
        self.tmp.cleanup()

    def test_cycle(self):
        data = base64.b64encode(b"PK-test").decode()
        self.assertEqual(excel_store.list_files(), [])
        excel_store.save("Budget 2024.xlsx", data)
        self.assertEqual([f["name"] for f in excel_store.list_files()], ["Budget 2024.xlsx"])
        self.assertEqual(base64.b64decode(excel_store.get("Budget 2024.xlsx")["data"]), b"PK-test")
        excel_store.remove("Budget 2024.xlsx")
        self.assertEqual(excel_store.list_files(), [])

    def test_refus(self):
        for bad in ("x.exe", "../x.xlsx.sh", ".xlsx"):
            with self.assertRaises(ValueError):
                excel_store.save(bad, base64.b64encode(b"a").decode())
        with self.assertRaises(ValueError):
            excel_store.save("a.xlsx", "")

    def test_chemin_neutralise(self):
        excel_store.save("../../evil.csv", base64.b64encode(b"a").decode())
        self.assertTrue((excel_store.DIR / "evil.csv").is_file())


if __name__ == "__main__":
    unittest.main()
