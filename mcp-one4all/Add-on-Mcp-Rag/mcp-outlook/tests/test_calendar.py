"""list_calendar_events : bornes jour/semaine/intervalle et mise en forme (compte Exchange simulé)."""
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from exchangelib import EWSDateTime, EWSTimeZone

TZ = EWSTimeZone("Europe/Paris")


class FakeView(list):
    def only(self, *_a):
        return self

    def order_by(self, *_a):
        return self


def event(subject, hour, **kw):
    base = dict(subject=subject, start=EWSDateTime(2026, 12, 4, hour, tzinfo=TZ), end=EWSDateTime(2026, 12, 4, hour + 1, tzinfo=TZ),
                location="Salle 1", organizer=SimpleNamespace(name="Org", email_address="o@x.fr"), is_all_day=False,
                is_cancelled=False, legacy_free_busy_status="Busy", categories=["Bleu"], type="Occurrence",
                required_attendees=[1, 2], optional_attendees=[3], id="i", changekey="c")
    base.update(kw)
    return SimpleNamespace(**base)


class CalendarTests(unittest.TestCase):
    def account(self, events):
        calls = {}

        def view(start, end):
            calls["range"] = (start, end)
            return FakeView(events)
        return SimpleNamespace(default_timezone=TZ, calendar=SimpleNamespace(view=view)), calls

    def run_tool(self, events, **kw):
        acc, calls = self.account(events)
        with patch.object(server, "get_account", return_value=acc), patch.object(server, "encode_id", return_value="ID"):
            return server.list_calendar_events(**kw), calls

    def test_day(self):
        r, calls = self.run_tool([event("Daily", 9)], period="day", start="2026-12-04")
        self.assertTrue(r["success"])
        self.assertEqual(calls["range"][0].day, 4)
        self.assertEqual(calls["range"][1].day, 5)
        e = r["events"][0]
        self.assertEqual((e["subject"], e["attendees"], e["recurring"], e["organizer"]["email"]), ("Daily", 3, True, "o@x.fr"))

    def test_week_starts_monday(self):
        _, calls = self.run_tool([], period="week", start="2026-12-04")  # vendredi
        self.assertEqual((calls["range"][0].day, calls["range"][0].month), (30, 11))
        self.assertEqual(calls["range"][1].day, 7)

    def test_invalid_period_and_range(self):
        self.assertIn("error", self.run_tool([], period="mois")[0])
        self.assertIn("error", self.run_tool([], start="2026-01-01", end="2026-06-01")[0])


if __name__ == "__main__":
    unittest.main()
