import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "mcp"))
import confluence_mcp_server as server


def page(page_id, ancestors=()):
    return {
        "id": page_id,
        "type": "page",
        "title": "Titre",
        "space": {"key": "TA"},
        "ancestors": [{"id": item} for item in ancestors],
        "version": {"number": 7},
        "body": {"storage": {"value": "<p>Texte</p>", "representation": "storage"}},
    }


class MovePageTests(unittest.TestCase):
    @patch.object(server, "make_request")
    def test_move_preserves_content_and_increments_version(self, request):
        request.side_effect = [page("10", ["1"]), page("20", ["1"]), {"id": "10"}]
        result = json.loads(server.confluence_move_page("10", "20"))
        self.assertEqual(result["id"], "10")
        endpoint, = request.call_args.args
        data = request.call_args.kwargs["data"]
        self.assertEqual(endpoint, "/rest/api/content/10")
        self.assertEqual(request.call_args.kwargs["method"], "PUT")
        self.assertEqual(data["ancestors"], [{"id": "20"}])
        self.assertEqual(data["version"]["number"], 8)
        self.assertEqual(data["body"], page("10")["body"])
        self.assertEqual(data["title"], "Titre")

    @patch.object(server, "make_request")
    def test_rejects_self_descendant_and_cross_space(self, request):
        self.assertIn("error", json.loads(server.confluence_move_page("10", "10")))
        request.assert_not_called()
        request.side_effect = [page("10"), page("20", ["10"])]
        self.assertIn("error", json.loads(server.confluence_move_page("10", "20")))
        self.assertEqual(request.call_count, 2)
        request.reset_mock()
        target = page("20")
        target["space"]["key"] = "OTHER"
        request.side_effect = [page("10"), target]
        self.assertIn("error", json.loads(server.confluence_move_page("10", "20")))
        self.assertEqual(request.call_count, 2)

    @patch.object(server, "make_request")
    def test_noop_and_api_error(self, request):
        request.side_effect = [page("10", ["20"]), page("20")]
        self.assertTrue(json.loads(server.confluence_move_page("10", "20"))["success"])
        self.assertEqual(request.call_count, 2)
        request.reset_mock()
        request.side_effect = [page("10"), page("20"), {"error": "conflict", "status_code": 409}]
        self.assertEqual(json.loads(server.confluence_move_page("10", "20"))["status_code"], 409)

    @patch.object(server, "make_request")
    def test_missing_data_or_invalid_id_do_not_write(self, request):
        self.assertIn("error", json.loads(server.confluence_move_page("../10", "20")))
        request.assert_not_called()
        source = page("10")
        del source["body"]
        request.side_effect = [source, page("20")]
        self.assertIn("error", json.loads(server.confluence_move_page("10", "20")))
        self.assertEqual(request.call_count, 2)


if __name__ == "__main__":
    unittest.main()
