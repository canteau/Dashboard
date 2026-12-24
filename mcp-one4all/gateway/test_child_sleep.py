import asyncio
import time
import unittest
from types import SimpleNamespace

import child_sleep


class FakeTransport:
    def __init__(self):
        self._connect_task = object()
        self.closed = 0

    async def close(self):
        self.closed += 1
        self._connect_task = None


def make(after=10, exclude=()):
    tr = {"jira": FakeTransport(), "ssh": FakeTransport()}
    names = ["jira", "ssh"]
    sl = child_sleep.ChildSleeper(
        lambda: tr, lambda: (after, set(exclude)),
        lambda full: next(((s, full[len(s) + 1:]) for s in names if full.startswith(s + "_")), (None, full)))
    return sl, tr


class SleepTests(unittest.TestCase):
    def run_sweep(self, sl):
        return asyncio.run(sl.sweep())

    def test_idle_child_is_stopped(self):
        sl, tr = make()
        sl._last = {"jira": time.monotonic() - 60, "ssh": time.monotonic()}
        self.assertEqual(self.run_sweep(sl), ["jira"])
        self.assertEqual(tr["jira"].closed, 1)
        self.assertEqual(tr["ssh"].closed, 0)

    def test_excluded_server_never_sleeps(self):
        sl, tr = make(exclude=["jira"])
        sl._last = {"jira": time.monotonic() - 999}
        self.assertEqual(self.run_sweep(sl), [])

    def test_disabled_when_delay_is_zero(self):
        sl, tr = make(after=0)
        sl._last = {"jira": time.monotonic() - 999}
        self.assertEqual(self.run_sweep(sl), [])

    def test_running_call_is_never_interrupted(self):
        sl, tr = make()
        sl._last = {"jira": time.monotonic() - 999}
        sl._busy["jira"] = 1
        self.assertEqual(self.run_sweep(sl), [])

    def test_call_touches_server_and_split_handles_browse_call(self):
        sl, tr = make()
        ctx = SimpleNamespace(message=SimpleNamespace(name="call_tool", arguments={"name": "jira_jira_get_issue"}))
        self.assertEqual(sl._target(ctx), "jira")
        ctx2 = SimpleNamespace(message=SimpleNamespace(name="browse_tools", arguments={"server": "jira"}))
        self.assertIsNone(sl._target(ctx2))

    def test_unknown_activity_is_not_stopped(self):
        sl, tr = make()   # aucun appel enregistre : on ne touche a rien
        self.assertEqual(self.run_sweep(sl), [])

    def test_settings_env_overrides_file(self):
        import os
        os.environ["MCP_ONE4ALL_SLEEP_AFTER"] = "7"
        try:
            self.assertEqual(child_sleep.read_settings({"sleep_after_s": 600, "sleep_exclude": ["ssh"]}), (7.0, {"ssh"}))
        finally:
            del os.environ["MCP_ONE4ALL_SLEEP_AFTER"]
        self.assertEqual(child_sleep.read_settings({"sleep_after_s": 600}), (600.0, set()))
        self.assertEqual(child_sleep.read_settings({}), (0.0, set()))



class SnapshotTests(unittest.TestCase):
    def test_fingerprint_changes_when_code_changes(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "server.py").write_text("print(1)")
            (d / "mcp.json").write_text("{}")
            a = child_sleep.fingerprint(d, "py x")
            self.assertEqual(a, child_sleep.fingerprint(d, "py x"))
            (d / "server.py").write_text("print(22)")
            self.assertNotEqual(a, child_sleep.fingerprint(d, "py x"))
            self.assertNotEqual(child_sleep.fingerprint(d, "py x"), child_sleep.fingerprint(d, "py y"))

    def test_fingerprint_ignores_venv_and_caches(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "server.py").write_text("x")
            a = child_sleep.fingerprint(d)
            (d / "__pycache__").mkdir()
            (d / "__pycache__" / "m.py").write_text("junk")
            (d / ".venv").mkdir()
            (d / ".venv" / "lib.py").write_text("junk")
            self.assertEqual(a, child_sleep.fingerprint(d))

    def test_asleep_child_is_listed_from_snapshot_without_waking(self):
        import tempfile
        from pathlib import Path
        from types import SimpleNamespace

        calls = {"live": 0}

        class Tool:
            def __init__(self, n): self.n = n
            def to_mcp_tool(self):
                return SimpleNamespace(model_dump=lambda **k: {"name": self.n, "inputSchema": {"type": "object"}})

        async def live():
            calls["live"] += 1
            return [Tool("a")]

        prov = SimpleNamespace(_list_tools=live, client_factory=None, identity="proxy")
        tr = SimpleNamespace(_connect_task=None)           # endormi
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "s.json"
            child_sleep.install_snapshot(prov, tr, f, "fp1", enabled=lambda: True)
            asyncio.run(prov._list_tools())                 # premiere fois : liste reelle + ecriture
            self.assertEqual(calls["live"], 1)
            self.assertTrue(f.is_file())
            asyncio.run(prov._list_tools())                 # endormi : servi sans reveil
            self.assertEqual(calls["live"], 1)
            tr._connect_task = object()                     # eveille : liste reelle
            asyncio.run(prov._list_tools())
            self.assertEqual(calls["live"], 2)

    def test_snapshot_ignored_when_feature_disabled(self):
        import tempfile
        from pathlib import Path
        from types import SimpleNamespace
        calls = {"n": 0}

        class Tool:
            def to_mcp_tool(self):
                return SimpleNamespace(model_dump=lambda **k: {"name": "a", "inputSchema": {}})

        async def live():
            calls["n"] += 1
            return [Tool()]

        prov = SimpleNamespace(_list_tools=live, client_factory=None, identity="proxy")
        tr = SimpleNamespace(_connect_task=None)
        with tempfile.TemporaryDirectory() as d:
            child_sleep.install_snapshot(prov, tr, Path(d) / "s.json", "fp", enabled=lambda: False)
            asyncio.run(prov._list_tools())
            asyncio.run(prov._list_tools())
            self.assertEqual(calls["n"], 2)   # desactive : toujours la vraie liste



class PortabilityTests(unittest.TestCase):
    def test_fingerprint_survives_move_copy_and_new_dates(self):
        import shutil, tempfile, os
        from pathlib import Path
        with tempfile.TemporaryDirectory() as t:
            a = Path(t) / "ici" / "srv"
            a.mkdir(parents=True)
            (a / "server.py").write_text("print(1)")
            (a / "mcp.json").write_text("{}")
            fa = child_sleep.fingerprint(a, "python3 server.py")
            b = Path(t) / "ailleurs" / "plus" / "loin" / "srv"
            b.parent.mkdir(parents=True)
            shutil.copytree(a, b)                                   # copie : nouvelles dates
            os.utime(b / "server.py", (1, 1))
            self.assertEqual(fa, child_sleep.fingerprint(b, "python3 server.py"))
            (b / "server.py").write_text("print(2)")                # vrai changement de code
            self.assertNotEqual(fa, child_sleep.fingerprint(b, "python3 server.py"))

    def test_portable_command_has_no_absolute_path(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as t:
            base = Path(t) / "srv"
            base.mkdir()
            out = child_sleep.portable_command("/opt/x/.venv/bin/python3", [str(base / "server.py"), "--flag"], base)
            self.assertEqual(out, "python3 server.py --flag")
            self.assertNotIn(t, out)


if __name__ == "__main__":
    unittest.main()
