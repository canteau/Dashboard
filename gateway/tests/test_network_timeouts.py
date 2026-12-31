"""Un service muet ne doit jamais bloquer une tuile : tout appel « requests » des MCP fixe un délai maximal."""
import ast
import unittest
from pathlib import Path

ADDON = Path(__file__).resolve().parents[2] / "mcp-one4all" / "Add-on-Mcp-Rag"
VERBS = {"get", "post", "put", "delete", "patch", "head", "request"}


class Timeouts(unittest.TestCase):
    def test_every_requests_call_has_a_timeout(self):
        missing = []
        for f in ADDON.glob("*/mcp/*.py"):
            for n in ast.walk(ast.parse(f.read_text(encoding="utf-8-sig"))):
                if (isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr in VERBS
                        and isinstance(n.func.value, ast.Name) and n.func.value.id == "requests"
                        and not any(k.arg == "timeout" for k in n.keywords)):
                    missing.append(f"{f.name}:{n.lineno}")
        self.assertEqual(missing, [])


if __name__ == "__main__":
    unittest.main()
