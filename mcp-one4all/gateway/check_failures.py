#!/usr/bin/env python3
"""Tests d'echecs : chaque echec d'outil doit sortir en `isError: true`.

Sans toucher aux vrais services ni aux vraies configs :
  - GitLab / Jira / Confluence / Outlook : faux serveur HTTP local (200, 404, 500, 401, 403) ;
  - SSH, multi-rag, McpUI : echecs locaux (machine injoignable, index absent, fenetre absente) ;
  - configs redirigees vers des fichiers temporaires ;
  - popup d'identifiants simulee "annulee" : on verifie qu'elle est demandee sur 401/403
    (et seulement la), sans rien afficher.

Les serveurs sont charges dans ce processus (pas via le gateway) : on teste leurs outils
FastMCP en memoire. Usage (python du venv partage) :
    Add-on-Mcp-Rag/.venv/bin/python3 gateway/check_failures.py
Code retour 0 si tout est conforme, 1 sinon.
"""

import asyncio
import importlib.util
import json
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

os.environ.setdefault("FASTMCP_SHOW_SERVER_BANNER", "false")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import gateway_server as gw  # noqa: E402  (localise ADD_ON_DIR par structure)

ADD_ON = gw.ADD_ON_DIR
sys.path.insert(0, str(ADD_ON / ".shared"))
import credential_popup as cp  # noqa: E402
from fastmcp.client import Client  # noqa: E402

CALL_TIMEOUT = 60
TMP = Path(tempfile.mkdtemp(prefix="check-failures-"))

# --- faux serveur HTTP ------------------------------------------------------

MODE = {"status": 200, "body": b"{}"}


class Handler(BaseHTTPRequestHandler):
    def _any(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length:
            self.rfile.read(length)
        self.send_response(MODE["status"])
        if MODE["status"] == 401:
            self.send_header("WWW-Authenticate", 'Basic realm="test"')
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(MODE["body"])))
        self.end_headers()
        self.wfile.write(MODE["body"])

    do_GET = do_POST = do_PUT = do_DELETE = _any

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_address[1]}"
DEAD_URL = "http://127.0.0.1:1"  # port ferme : connexion refusee

# --- popup simulee ------------------------------------------------------------

popup_calls = {"n": 0}


def fake_prompt(*_a, **_k):
    popup_calls["n"] += 1
    return None  # l'utilisateur annule


cp.prompt_credentials = fake_prompt

# --- chargement des serveurs -------------------------------------------------


def load(name: str, path: Path, extra_sys_path: Path | None = None):
    if extra_sys_path:
        sys.path.insert(0, str(extra_sys_path))
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


async def call(module, tool: str, args: dict):
    async with Client(module.mcp) as client:
        return await asyncio.wait_for(client.call_tool(tool, args, raise_on_error=False), CALL_TIMEOUT)


# --- rapport -------------------------------------------------------------------

failures = 0


def check(label: str, case: str, result, expect_error: bool, popup_expected: bool | None = None,
          popups_before: int = 0) -> None:
    global failures
    ok = bool(result.is_error) == expect_error
    note = ""
    if popup_expected is not None:
        asked = popup_calls["n"] > popups_before
        ok = ok and asked == popup_expected
        note = f" popup={'oui' if asked else 'non'}"
    failures += 0 if ok else 1
    text = " ".join(getattr(b, "text", "") for b in result.content)[:70].replace("\n", " ")
    print(f"{'OK ' if ok else 'KO '} {label:11} {case:18} isError={result.is_error!s:5}{note} | {text}", flush=True)


async def http_matrix(label: str, module, tool: str, args: dict, ok_body: dict, set_url) -> None:
    for status, expect_error, popup in ((200, False, False), (404, True, False), (500, True, False),
                                        (401, True, True), (403, True, True)):
        MODE.update(status=status, body=json.dumps(ok_body if status == 200 else {"message": f"http {status}"}).encode())
        set_url(URL)
        before = popup_calls["n"]
        check(label, f"HTTP {status}", await call(module, tool, args), expect_error, popup, before)
    set_url(DEAD_URL)
    check(label, "connexion refusee", await call(module, tool, args), True)
    set_url(URL)


async def main() -> int:
    # GitLab ------------------------------------------------------------------
    gitlab = load("gitlab_srv", ADD_ON / "mcp-gitlab" / "server.py")
    cfg = TMP / "gitlab.json"

    def gitlab_url(url):
        cfg.write_text(json.dumps({"url": url, "token": "t", "username": "alice"}), encoding="utf-8")

    gitlab.CONFIG_FILE = cfg
    await http_matrix("gitlab", gitlab, "get_project", {"project": "a/b"},
                      {"id": 1, "name": "p", "path_with_namespace": "a/b"}, gitlab_url)

    # Jira --------------------------------------------------------------------
    jira_dir = ADD_ON / "mcp-serveur-jira-confluence" / "mcp"
    jira = load("jira_srv", jira_dir / "jira_mcp_server.py", jira_dir)
    jira.JIRA_CONFIG_FILE = str(TMP / "jira.json")
    jira.config.update(email="e@x", api_token="t")
    await http_matrix("jira", jira, "jira_get_issue", {"issue_key": "ABC-1"},
                      {"key": "ABC-1", "fields": {"summary": "s"}}, lambda u: jira.config.update(base_url=u))

    # Confluence --------------------------------------------------------------
    conf = load("conf_srv", jira_dir / "confluence_mcp_server.py", jira_dir)
    conf.CONFIG_FILE = str(TMP / "conf.json")
    conf.config.update(email="e@x", api_token="t")
    await http_matrix("confluence", conf, "confluence_get_page", {"page_id": "1"},
                      {"id": "1", "title": "t", "body": {"storage": {"value": "<p>x</p>"}}},
                      lambda u: conf.config.update(base_url=u))

    # Outlook (EWS) : endpoint HTTP local, auth BASIC (la logique testee reste celle du MCP) ----
    outlook = load("outlook_srv", ADD_ON / "mcp-outlook" / "server.py")
    outlook.CONFIG_FILE = str(TMP / "outlook.json")
    outlook.CONFIG_EXAMPLE = ""
    Path(outlook.CONFIG_FILE).write_text(json.dumps({
        "server": "x", "primary_smtp_address": "a@b.test", "username": "u", "password": "p"}), encoding="utf-8")
    from exchangelib import BASIC, Configuration, Credentials, DELEGATE, Account  # noqa: E402

    def build(config, user, pwd):
        conf_ews = Configuration(service_endpoint=f"{ENDPOINT[0]}/EWS/Exchange.asmx",
                                 credentials=Credentials(user, pwd), auth_type=BASIC)
        return Account(primary_smtp_address=config["primary_smtp_address"], config=conf_ews,
                       access_type=DELEGATE, autodiscover=False)

    ENDPOINT = [URL]
    outlook._build_account = build
    for status in (401, 403):
        MODE.update(status=status, body=b"{}")
        outlook._account_cache.clear()
        before = popup_calls["n"]
        check("outlook", f"HTTP {status}", await call(outlook, "check_connection", {}), True, True, before)
    ENDPOINT[0] = DEAD_URL
    outlook._account_cache.clear()
    check("outlook", "connexion refusee", await call(outlook, "check_connection", {}), True)

    # SSH : machine injoignable + machine inconnue -----------------------------
    ssh = load("ssh_srv", ADD_ON / "mcp-ssh" / "server.py")
    ssh.CONFIG_DIR = str(TMP / "ssh")
    ssh.CONFIG_FILE = str(TMP / "ssh" / "ssh-config.json")
    ssh.KNOWN_HOSTS_FILE = str(TMP / "ssh" / "known_hosts")
    os.makedirs(ssh.CONFIG_DIR, exist_ok=True)
    Path(ssh.CONFIG_FILE).write_text(json.dumps({"hosts": [
        {"id": "h1", "name": "mort", "ip": "127.0.0.1", "port": 1, "username": "u"}]}), encoding="utf-8")
    check("ssh", "machine injoignable", await call(ssh, "ssh_exec", {"command": "true", "host": "mort"}), True)
    check("ssh", "machine inconnue", await call(ssh, "ssh_exec", {"command": "true", "host": "zz-xyz"}), True)

    # multi-rag : index absent -------------------------------------------------
    for name in [m for m in sys.modules if m == "core" or m.startswith("core.")]:
        del sys.modules[name]  # le package `core` de Confluence masquerait celui de multi-rag
    rag = load("rag_srv", ADD_ON / "multi-rag_dynamique" / "mcp_server.py", ADD_ON / "multi-rag_dynamique")
    absent = str(TMP / "dossier-inexistant")
    check("multi-rag", "index absent", await call(rag, "search_index", {"root": absent, "query": "x"}), True)
    check("multi-rag", "fichier absent", await call(rag, "read_file", {"root": absent, "abs_path": absent + "/f.txt"}), True)

    # McpUI : fenetre inexistante (aucune action sur l'ecran) -------------------
    ui_dir = ADD_ON / "McpUI" / "src"
    ui = load("ui_srv", ui_dir / "mcp_desktop_control" / "server.py", ui_dir)
    check("McpUI", "fenetre absente", await call(ui, "focus_window",
          {"title_contains": "zz-fenetre-inexistante-xyz", "timeout_ms": 300}), True)

    print(f"\n{'TOUT CONFORME' if not failures else str(failures) + ' ECART(S)'}", flush=True)
    return 1 if failures else 0


if __name__ == "__main__":
    try:
        code = asyncio.run(main())
    finally:
        server.shutdown()
    sys.exit(code)
