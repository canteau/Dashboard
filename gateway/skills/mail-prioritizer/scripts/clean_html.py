import re
import sys
from html import unescape


def clean(html: str) -> str:
    text = re.sub(r"<(script|style).*?</\1>", "", html, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", unescape(text)).strip()


if __name__ == "__main__":
    print(clean(sys.stdin.read()))
