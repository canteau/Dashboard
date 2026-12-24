"""Priorisation déterministe (heuristique) conforme à schema.json."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from clean_html import clean  # noqa: E402

HIGH = re.compile(r"urgent|asap|avant \d+h|deadline|critique", re.I)
MEDIUM = re.compile(r"réunion|rappel|validation|demande", re.I)
LOW = re.compile(r"newsletter|promo|désabonn", re.I)


def prioritize(mails: list[dict]) -> dict:
    items = []
    for m in mails:
        text = f"{m['subject']} {clean(m.get('body', ''))}"
        if LOW.search(text):
            prio = "low"
        elif HIGH.search(text):
            prio = "high"
        elif MEDIUM.search(text):
            prio = "medium"
        else:
            prio = "low"
        items.append({"id": m["id"], "subject": m["subject"], "priority": prio,
                      "summary": clean(m.get("body", ""))[:140]})
    order = {"high": 0, "medium": 1, "low": 2}
    items.sort(key=lambda i: order[i["priority"]])
    return {"items": items}
