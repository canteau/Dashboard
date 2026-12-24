#!/usr/bin/env python3
"""Test REEL du popup d'identifiants sur un vrai refus, avec restauration garantie.

Pour UN service a la fois : sauvegarde les identifiants, les remplace temporairement par
une valeur bidon, appelle un outil en LECTURE SEULE (le service repond 401/403, le vrai
popup s'ouvre), vous saisissez vos vrais identifiants, puis tout est restaure a l'etat
d'origine (sauf avec --keep). Aucun secret n'est affiche.

Usage (python du venv partage, session graphique requise) :
    Add-on-Mcp-Rag/.venv/bin/python3 gateway/test_popup_live.py gitlab
    ... jira | confluence | outlook | ssh --host <nom ou id de la machine>
Options :
    --dry-run   modifie puis restaure, sans appeler l'outil ni ouvrir de popup (test du filet)
    --keep      garde les identifiants saisis dans le popup au lieu de restaurer l'original
    --restore S restaure le service S depuis la sauvegarde laissee par un arret brutal

Ce que vous devez voir : un popup "<service> - authentification" avec l'identifiant
pre-rempli. Cas a essayer (un par execution) : (a) saisir les bons identifiants -> le
script doit afficher "enregistres" et "appel apres popup : succes" ; (b) saisir un faux
mot de passe -> le popup revient avec l'erreur ; (c) Annuler -> rien n'est enregistre.
Attention SSH : chaque essai est une vraie tentative d'authentification (verrouillage
possible apres plusieurs echecs sur certains serveurs).

La sauvegarde (droits 600) est dans ~/.cache/mcp-one4all-popup-test/ et supprimee apres
restauration.
"""

import argparse
import asyncio
import atexit
import base64
import hashlib
import importlib.util
import json
import os
import signal
import sys
import time
from pathlib import Path

os.environ.setdefault("FASTMCP_SHOW_SERVER_BANNER", "false")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import gateway_server as gw  # noqa: E402  (localise ADD_ON_DIR par structure)

ADD_ON = gw.ADD_ON_DIR
sys.path.insert(0, str(ADD_ON / ".shared"))
import credential_popup as cp  # noqa: E402
from fastmcp.client import Client  # noqa: E402

BOGUS = "FAUX-SECRET-TEST-POPUP"
BACKUP_DIR = Path.home() / ".cache" / "mcp-one4all-popup-test"
JC_MCP = ADD_ON / "mcp-serveur-jira-confluence" / "mcp"


def load(name, path, extra=None):
    if extra:
        sys.path.insert(0, str(extra))
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def keyring_get(service, key):
    try:
        import keyring
        return keyring.get_password(service, key)
    except Exception:
        return None


def keyring_set(service, key, value):
    try:
        import keyring
        if value is None:
            try:
                keyring.delete_password(service, key)
            except Exception:
                pass
        else:
            keyring.set_password(service, key, value)
    except Exception:
        pass


class Plan:
    """Un service : ce qu'il faut sauvegarder, comment le corrompre, quel outil appeler."""

    def __init__(self, module, tool, args, files=(), keyring_items=(), corrupt=None, extra_state=None, after=None):
        self.module, self.tool, self.args = module, tool, args
        self.files = [Path(f) for f in files]
        self.keyring_items = list(keyring_items)
        self.corrupt, self.extra_state, self.after = corrupt, extra_state or (lambda: ""), after or (lambda: None)

    def snapshot(self):
        return {
            "files": {str(f): {"b64": base64.b64encode(f.read_bytes()).decode(), "mode": f.stat().st_mode & 0o777}
                      for f in self.files if f.exists()},
            "keyring": {f"{s}|{k}": keyring_get(s, k) for s, k in self.keyring_items},
        }

    def fingerprint(self):
        h = hashlib.sha256()
        for f in self.files:
            h.update(f.read_bytes() if f.exists() else b"<absent>")
        for s, k in self.keyring_items:
            h.update(repr(keyring_get(s, k)).encode())
        h.update(self.extra_state().encode())
        return h.hexdigest()


def write_backup(service, snap):
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    os.chmod(BACKUP_DIR, 0o700)
    path = BACKUP_DIR / f"{service}.json"
    path.write_text(json.dumps(snap), encoding="utf-8")
    os.chmod(path, 0o600)
    return path


def restore_snapshot(snap):
    for name, info in snap["files"].items():
        target = Path(name)
        data = base64.b64decode(info["b64"])
        if target.exists() and target.read_bytes() == data:
            continue  # deja identique : ne pas reecrire (garde la date de modification)
        tmp = target.with_name(target.name + ".restore.tmp")
        tmp.write_bytes(data)
        try:
            os.chmod(tmp, info["mode"])
        except OSError:
            pass
        os.replace(tmp, target)
    for item, value in snap["keyring"].items():
        service, key = item.split("|", 1)
        keyring_set(service, key, value)


def build_plan(service, host):
    if service == "gitlab":
        m = load("gitlab_srv", ADD_ON / "mcp-gitlab" / "server.py")

        def corrupt():
            cfg = json.loads(m.CONFIG_FILE.read_text(encoding="utf-8"))
            cfg["token"] = BOGUS
            m.CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
        return Plan(m, "test_connection", {}, files=[m.CONFIG_FILE], corrupt=corrupt)

    if service in ("jira", "confluence"):
        name, attr, tool = (("jira_srv", "jira_mcp_server.py", "jira_test_connection") if service == "jira"
                            else ("conf_srv", "confluence_mcp_server.py", "confluence_test_connection"))
        m = load(name, JC_MCP / attr, JC_MCP)
        path = m.JIRA_CONFIG_FILE if service == "jira" else m.CONFIG_FILE

        original_cfg = dict(m.config)

        def corrupt():  # en memoire seulement : le fichier n'est modifie que si le popup enregistre
            m.config["api_token"] = BOGUS

        def after():  # remet la memoire du processus dans son etat d'origine
            m.config.clear()
            m.config.update(original_cfg)
        return Plan(m, tool, {}, files=[path], corrupt=corrupt, after=after,
                    extra_state=lambda: str(m.config.get("api_token")) + str(m.config.get("email")))

    if service == "outlook":
        m = load("outlook_srv", ADD_ON / "mcp-outlook" / "server.py")
        cfg = m.load_config()
        user = cfg.get("username") or ""

        def corrupt():
            c = m.load_config()
            if c.get("password"):
                c["password"] = BOGUS
                m.save_config(c)
            else:
                keyring_set(m.KEYRING_SERVICE, user, BOGUS)
            m._account_cache.clear()
        return Plan(m, "check_connection", {}, files=[m.CONFIG_FILE],
                    keyring_items=[(m.KEYRING_SERVICE, user)] if user else [], corrupt=corrupt,
                    after=lambda: m._account_cache.clear())

    if service == "ssh":
        m = load("ssh_srv", ADD_ON / "mcp-ssh" / "server.py")
        target = m.find_host(m.load_config()["hosts"], host or "")
        if not target:
            sys.exit("machine SSH inconnue : utiliser --host <nom ou id> (voir ssh_list_hosts)")

        def corrupt():
            m._session_passwords[target["id"]] = BOGUS

        def after():
            m._session_passwords.pop(target["id"], None)
            client = m._clients.pop(target["id"], None)
            if client:
                client[1].close()
        return Plan(m, "ssh_test_connection", {"host": target["id"]}, files=[m.CONFIG_FILE],
                    keyring_items=[(m.KEYRING_SERVICE, target["id"])], corrupt=corrupt, after=after,
                    extra_state=lambda: str(m._session_passwords.get(target["id"])))
    sys.exit(f"service inconnu : {service}")


async def call(plan):
    async with Client(plan.module.mcp) as client:
        return await asyncio.wait_for(client.call_tool(plan.tool, plan.args, raise_on_error=False), 330)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("service", nargs="?", choices=["gitlab", "jira", "confluence", "outlook", "ssh"])
    ap.add_argument("--host")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--keep", action="store_true")
    ap.add_argument("--restore", metavar="SERVICE")
    ap.add_argument("--hold", type=int, default=0, help=argparse.SUPPRESS)  # tests du filet de securite
    args = ap.parse_args()

    if args.restore:
        path = BACKUP_DIR / f"{args.restore}.json"
        if not path.exists():
            sys.exit(f"aucune sauvegarde pour {args.restore}")
        restore_snapshot(json.loads(path.read_text(encoding="utf-8")))
        path.unlink()
        print(f"{args.restore} : restaure depuis la sauvegarde, sauvegarde supprimee")
        return 0
    if not args.service:
        ap.error("service requis (ou --restore SERVICE)")
    if not args.dry_run and sys.platform.startswith("linux") and not (
            os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
        sys.exit("pas de session graphique (DISPLAY) : le popup ne peut pas s'ouvrir")

    plan = build_plan(args.service, args.host)
    snap = plan.snapshot()
    original = plan.fingerprint()
    backup = write_backup(args.service, snap)
    state = {"restored": False, "kept": False}

    def restore(*_):
        if state["restored"] or state["kept"]:
            return
        state["restored"] = True
        restore_snapshot(snap)
        plan.after()
        backup.unlink(missing_ok=True)

    atexit.register(restore)
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: (restore(), sys.exit(130)))

    events = []
    real_prompt = cp.prompt_credentials

    def traced(*a, **k):
        t0 = time.time()
        answer = real_prompt(*a, **k)
        events.append(("annule" if answer is None else "saisie", round(time.time() - t0, 1), bool(k.get("error"))))
        return answer
    cp.prompt_credentials = traced

    try:
        plan.corrupt()
        corrupted = plan.fingerprint()
        print(f"[{args.service}] secret remplace temporairement par une valeur bidon (sauvegarde: {backup})")
        if args.dry_run:
            print("--dry-run : pas d'appel, pas de popup", flush=True)
            time.sleep(args.hold)
        else:
            print(f"[{args.service}] appel de {plan.tool} (lecture seule) : un popup doit s'ouvrir...", flush=True)
            result = asyncio.run(call(plan))
            saved = plan.fingerprint() != corrupted
            text = " ".join(getattr(b, "text", "") for b in result.content)[:100].replace("\n", " ")
            print("\n=== Resultat ===")
            print(f"popup affiche         : {'oui (' + str(len(events)) + ' fois)' if events else 'NON'}")
            for i, (outcome, secs, with_error) in enumerate(events, 1):
                print(f"  popup {i}             : {outcome} apres {secs}s{' (avec message d erreur)' if with_error else ''}")
            print(f"identifiants enregistres: {'oui' if saved else 'non'}")
            print(f"appel apres popup     : {'echec' if result.is_error else 'succes'} | {text}")
            if not events:
                print("-> aucun popup : refus non vu comme 401/403 (reseau coupe ? authentification par cle SSH ?)")
            if args.keep:
                state["kept"] = True  # seulement apres un appel abouti
                backup.unlink(missing_ok=True)
                print("--keep : identifiants saisis conserves, original NON restaure")
        if not args.keep:
            restore()
            identical = plan.fingerprint() == original
            print(f"\nrestauration          : {'OK, etat identique a l origine' if identical else 'ATTENTION : difference'}")
            return 0 if identical else 1
        return 0
    finally:
        restore()  # sans effet si --keep et appel abouti


if __name__ == "__main__":
    sys.exit(main())
