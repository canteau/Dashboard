import sys
import unittest
from email.message import EmailMessage
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import mailclient  # noqa: E402

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


def message(html, cid=None, image=PNG):
    m = EmailMessage()
    m["Subject"] = "x"
    m.set_content("version texte")
    m.add_alternative(html, subtype="html")
    if cid:
        m.get_payload()[1].add_related(image, "image", "png", cid=f"<{cid}>")
    return mailclient._parse(m.as_bytes())


class MailHtml(unittest.TestCase):
    def test_html_and_text_are_both_returned(self):
        b = mailclient._body(message("<p>Bonjour <b>toi</b></p>"))
        self.assertIn("<b>toi</b>", b["html"])
        self.assertIn("version texte", b["text"])

    def test_cid_image_is_inlined(self):
        b = mailclient._body(message('<img src="cid:logo@x">', cid="logo@x"))
        self.assertIn('src="data:image/png;base64,', b["html"])
        self.assertNotIn("cid:", b["html"])

    def test_plain_message_has_no_html(self):
        m = EmailMessage()
        m.set_content("seulement du texte")
        self.assertEqual(mailclient._body(mailclient._parse(m.as_bytes()))["html"], "")

    def test_oversized_html_is_dropped(self):
        b = mailclient._body(message("<p>" + "a" * (mailclient.MAX_HTML + 1) + "</p>"))
        self.assertEqual(b["html"], "")

    def test_oversized_image_is_not_inlined(self):
        big = b"0" * (mailclient.MAX_INLINE + 1)
        b = mailclient._body(message('<img src="cid:big@x">', cid="big@x", image=big))
        self.assertIn("cid:big@x", b["html"])


if __name__ == "__main__":
    unittest.main()
