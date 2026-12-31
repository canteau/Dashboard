import base64
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import mailclient  # noqa: E402

ACC = {"name": "Moi", "email": "moi@example.com"}
PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG fake").decode()


class Send(unittest.TestCase):
    def build(self, **d):
        return mailclient._build(ACC, ["a@example.com"], [], {"subject": "s", "body": "texte", **d})

    def test_plain_only(self):
        self.assertEqual(self.build().get_content_type(), "text/plain")

    def test_html_keeps_text_version(self):
        m = self.build(html="<p><b>gras</b></p>")
        self.assertEqual(m.get_content_type(), "multipart/alternative")
        self.assertIn("texte", m.get_body(("plain",)).get_content())
        self.assertIn("<b>gras</b>", m.get_body(("html",)).get_content())

    def test_embedded_images_become_attachments(self):
        m = self.build(html=f'<img src="{PNG}">')
        html = m.get_body(("html",)).get_content()
        self.assertNotIn("data:image", html)
        cid = html.split('src="cid:')[1].split('"')[0]
        self.assertTrue(any(str(p.get("Content-ID")) == f"<{cid}>" and p.get_content_type() == "image/png" for p in m.walk()))

    def test_oversized_html_refused(self):
        with self.assertRaises(mailclient.MailError):
            self.build(html="a" * (mailclient.MAX_SEND_HTML + 1))


if __name__ == "__main__":
    unittest.main()
