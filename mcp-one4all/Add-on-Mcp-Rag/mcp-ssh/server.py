#!/usr/bin/env python3
"""Serveur MCP SSH (Linux + Windows) via paramiko.

Machines declarees dans config/ssh-config.json, chacune isolee par un `id`
(auto) et un `name` (obligatoire, unique). Fichier absent ou vide : popup de
saisie. Config existante : popup listant nom + id seulement ; le formulaire
complet s'ouvre sur "Modifier". Choix garde pour la vie du process MCP.
La config est relue a chaque appel : toute modification (popup, outil ou
edition manuelle du JSON) est appliquee, les connexions obsoletes fermees.
Mots de passe : trousseau systeme (keyring), jamais dans le JSON.
"""

import base64
import json
import os
import stat
import subprocess
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Optional

import keyring
import paramiko
from cryptography.hazmat.primitives import hashes
from fastmcp import FastMCP

# Indications de cache ttlMs/cacheScope (spec MCP 2026-07-28), dossier cache .shared.
# Tolerant : si le MCP est utilise hors de ce depot, on emet simplement sans hint.
try:
    import sys as _sys
    from pathlib import Path as _Path
    _sys.path.insert(0, str(_Path(__file__).resolve().parents[1] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass

# Popup d'identifiants partagee (dossier cache .shared, frere de ce MCP).
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
from credential_popup import PopupUnavailable, request_valid_credentials  # noqa: E402

PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
CONFIG_DIR = os.path.join(PROJECT_ROOT, "config")
CONFIG_FILE = os.path.join(CONFIG_DIR, "ssh-config.json")
KNOWN_HOSTS_FILE = os.path.join(CONFIG_DIR, "known_hosts")
DIALOGS = os.path.join(PROJECT_ROOT, "dialogs.py")
KEYRING_SERVICE = "ssh-mcp"
DEFAULT_PORT = 22
DIALOG_TIMEOUT = 300
HOST_FIELDS = ("id", "name", "ip", "port", "username", "key_file", "legacy")

_lock = threading.RLock()
_selected: Optional[dict] = None
_clients: dict = {}  # id -> (empreinte, client)
_known: dict = {}  # id -> host, derniere config vue (pour detecter les changements)
_session_passwords: dict = {}


# --- config ---------------------------------------------------------------

def _new_id() -> str:
    return uuid.uuid4().hex[:8]


def normalize_hosts(hosts: list) -> tuple:
    """Complete id/nom manquants, rend les noms uniques. Retourne (hosts, modifie)."""
    changed, out, ids, names = False, [], set(), set()
    for raw in hosts:
        h = {k: raw[k] for k in HOST_FIELDS if raw.get(k) not in (None, "")}
        if "ip" not in h:
            changed = True  # entree inutilisable sans hote
            continue
        h["port"] = int(h.get("port", DEFAULT_PORT))
        if not h.get("legacy"):
            h.pop("legacy", None)
        h.setdefault("username", "")
        if not h.get("id") or h["id"] in ids:
            h["id"] = _new_id()
            changed = True
        name = str(h.get("name") or h["ip"]).strip()
        base, n = name, 2
        while name.casefold() in names:
            name, n = f"{base}-{n}", n + 1
        if name != raw.get("name"):
            changed = True
        h["name"] = name
        ids.add(h["id"])
        names.add(name.casefold())
        out.append(h)
    return out, changed or len(out) != len(hosts)


def load_config() -> dict:
    config = {}
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            config = json.load(f)
    hosts, changed = normalize_hosts(config.get("hosts", []))
    config["hosts"] = hosts
    if changed and os.path.exists(CONFIG_FILE):
        save_config(config)  # id/nom auto-completes ecrits dans le fichier
    return config


def save_config(config: dict) -> None:
    os.makedirs(CONFIG_DIR, exist_ok=True)
    tmp = CONFIG_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, ensure_ascii=False)
    os.replace(tmp, CONFIG_FILE)


def fingerprint(host: dict) -> tuple:
    return tuple(host.get(k) for k in ("ip", "port", "username", "key_file", "legacy"))


def label(host: dict) -> str:
    user = f"{host['username']}@" if host.get("username") else ""
    legacy = " [legacy]" if host.get("legacy") else ""
    return f"{host['name']} ({user}{host['ip']}:{host.get('port', DEFAULT_PORT)}){legacy}"


def public_host(host: dict, details: bool = False) -> dict:
    if not details:
        return {"id": host["id"], "name": host["name"]}
    out = {k: host[k] for k in HOST_FIELDS if host.get(k) not in (None, "")}
    out["has_password"] = get_password(host) is not None
    return out


def find_host(hosts: list, ref: str) -> Optional[dict]:
    ref = (ref or "").strip()
    for h in hosts:
        if h["id"] == ref:
            return h
    for h in hosts:
        if h["name"].casefold() == ref.casefold():
            return h
    return None


def sync_state() -> tuple:
    """Relit la config et l'applique : selection rafraichie, connexions obsoletes fermees.

    Retourne (hosts, changements).
    """
    global _selected, _known
    hosts = load_config()["hosts"]
    by_id = {h["id"]: h for h in hosts}
    changes = []
    if _known:
        for hid, old in _known.items():
            new = by_id.get(hid)
            if new is None:
                changes.append(f"supprimee: {old['name']} ({hid})")
            elif new != old:
                changes.append(f"modifiee: {new['name']} ({hid})")
        changes += [f"ajoutee: {h['name']} ({h['id']})" for h in hosts if h["id"] not in _known]
    _known = by_id
    for hid, (fp, client) in list(_clients.items()):
        h = by_id.get(hid)
        if h is None or fingerprint(h) != fp:
            client.close()
            del _clients[hid]
    if _selected:
        _selected = by_id.get(_selected["id"])
    return hosts, changes


def apply_hosts(hosts: list, passwords: Optional[dict] = None) -> None:
    """Valide et ecrit la liste complete des machines, puis applique."""
    clean, _ = normalize_hosts(hosts)
    names = [h["name"].casefold() for h in hosts if h.get("name")]
    if len(names) != len(set(names)):
        raise ValueError("noms de machines en double")
    if any(not str(h.get("name", "")).strip() for h in hosts):
        raise ValueError("le nom est obligatoire pour chaque machine")
    old = load_config()
    kept = {h["id"] for h in clean}
    for h in old["hosts"]:
        if h["id"] not in kept:
            forget_password(h)
    old["hosts"] = clean
    save_config(old)
    for hid, pwd in (passwords or {}).items():
        match = next((h for h in clean if h["id"] == hid), None)
        if match and pwd:
            store_password(match, pwd)
    sync_state()


# --- popups ---------------------------------------------------------------

def run_dialog(mode: str, payload: dict) -> Optional[dict]:
    """Retourne le resultat JSON, None si annule. RuntimeError si pas d'interface."""
    try:
        proc = subprocess.run(
            [sys.executable, DIALOGS, mode],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=DIALOG_TIMEOUT,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except subprocess.TimeoutExpired:
        raise RuntimeError("popup SSH sans reponse (timeout)")
    if proc.returncode == 1:
        return None
    if proc.returncode != 0:
        raise RuntimeError(
            "popup indisponible (" + (proc.stderr.strip() or f"code {proc.returncode}") + ") — "
            "utiliser ssh_add_host / ssh_update_host / ssh_select_host ou editer config/ssh-config.json"
        )
    return json.loads(proc.stdout)


def store_password(host: dict, password: str, remember: bool = True) -> None:
    _session_passwords[host["id"]] = password
    if remember:
        try:
            keyring.set_password(KEYRING_SERVICE, host["id"], password)
        except Exception:
            pass  # pas de trousseau : le mot de passe reste en memoire de session


def get_password(host: dict) -> Optional[str]:
    if host["id"] in _session_passwords:
        return _session_passwords[host["id"]]
    try:
        return keyring.get_password(KEYRING_SERVICE, host["id"])
    except Exception:
        return None


def forget_password(host: dict) -> None:
    _session_passwords.pop(host["id"], None)
    try:
        keyring.delete_password(KEYRING_SERVICE, host["id"])
    except Exception:
        pass


# --- selection de la machine ---------------------------------------------

def open_manager(message: str = "") -> Optional[dict]:
    """Popup de gestion (liste nom+id, modifier/supprimer/ajouter). Applique le resultat."""
    global _selected
    hosts, _ = sync_state()
    answer = run_dialog("manage", {
        "hosts": [{k: h[k] for k in HOST_FIELDS if k in h} for h in hosts],
        "selected_id": _selected["id"] if _selected else None,
        "message": message,
    })
    if not answer:
        return None
    apply_hosts(answer["hosts"], answer.get("passwords"))
    hosts, _ = sync_state()
    _selected = next((h for h in hosts if h["id"] == answer.get("selected_id")), None)
    return answer


def resolve_target(host_ref: Optional[str] = None) -> dict:
    global _selected
    with _lock:
        hosts, _ = sync_state()
        if host_ref:
            h = find_host(hosts, host_ref)
            if not h:
                raise RuntimeError(f"machine '{host_ref}' inconnue (id ou nom) — voir ssh_list_hosts")
            return h
        if _selected:
            return _selected
        if not hosts:
            answer = run_dialog("add", {"others": []})
            if not answer:
                raise RuntimeError("aucune machine SSH choisie (popup annulee)")
            candidate = {k: v for k, v in answer.items() if k != "password"}
            try:  # config absente : la machine n'est enregistree QUE si la connexion SSH reussit
                _connect(candidate, answer.get("password", "")).close()
            except Exception as e:
                raise RuntimeError(f"connexion a la machine refusee, configuration non enregistree : {e}") from e
            apply_hosts([candidate], {answer["id"]: answer.get("password", "")})
            hosts, _ = sync_state()
            _selected = find_host(hosts, answer["id"])
        else:
            try:
                open_manager()
            except RuntimeError:
                if len(hosts) != 1:
                    raise  # pas d'interface et choix ambigu : l'erreur dit quoi faire
                _selected = hosts[0]
            if not _selected:
                raise RuntimeError("aucune machine SSH choisie")
        return _selected


# --- connexion -------------------------------------------------------------

class LegacyRSAKey(paramiko.RSAKey):
    """RSA avec signature SHA-1 (`ssh-rsa`), retiree des versions recentes de paramiko."""
    HASHES = {**paramiko.RSAKey.HASHES, "ssh-rsa": hashes.SHA1}


class LegacyTransport(paramiko.Transport):
    """Transport pour vieux serveurs (RHEL 6 / OpenSSH 5.x) : ajoute `ssh-rsa` en dernier choix.

    Reserve aux machines marquees `legacy`, les autres gardent les algorithmes modernes.
    """
    _preferred_keys = paramiko.Transport._preferred_keys + ("ssh-rsa",)
    _key_info = {**paramiko.Transport._key_info, "ssh-rsa": LegacyRSAKey}


def _connect(host: dict, password: Optional[str]) -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    os.makedirs(CONFIG_DIR, exist_ok=True)
    try:
        client.load_system_host_keys()
    except Exception:
        pass
    open(KNOWN_HOSTS_FILE, "a", encoding="utf-8").close()
    client.load_host_keys(KNOWN_HOSTS_FILE)
    # Premiere connexion a une machine : cle memorisee (TOFU). Cle changee ensuite : refus.
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    kwargs = dict(
        hostname=host["ip"],
        port=int(host.get("port", DEFAULT_PORT)),
        username=host.get("username") or None,
        password=password,
        timeout=15,
        banner_timeout=15,
        auth_timeout=15,
    )
    if host.get("key_file"):
        kwargs["key_filename"] = os.path.expanduser(host["key_file"])
    if host.get("legacy"):
        kwargs["transport_factory"] = LegacyTransport
    client.connect(**kwargs)
    try:
        client.save_host_keys(KNOWN_HOSTS_FILE)
    except Exception:
        pass
    return client


def _enable_legacy(host: dict) -> dict:
    hosts, _ = sync_state()
    apply_hosts([{**h, "legacy": True} if h["id"] == host["id"] else h for h in hosts])
    return find_host(sync_state()[0], host["id"])


def _is_auth_failure(exc: Exception) -> bool:
    return isinstance(exc, paramiko.AuthenticationException) or "No authentication methods" in str(exc)


def _reauthenticate(host: dict) -> paramiko.SSHClient:
    """Popup identifiant + mot de passe apres un refus. Enregistre seulement si la machine accepte."""
    connected = {}

    def validate(user: str, pwd: str):
        try:
            connected["client"] = _connect({**host, "username": user}, pwd)
        except paramiko.SSHException as e:
            return "Authentification refusee par la machine." if _is_auth_failure(e) else f"Connexion impossible : {e}"
        except Exception as e:
            return f"Connexion impossible : {e}"
        return None

    def save(user: str, pwd: str, remember: bool) -> None:
        store_password(host, pwd, remember)
        if user != host.get("username"):
            hosts, _ = sync_state()
            apply_hosts([{**h, "username": user} if h["id"] == host["id"] else h for h in hosts])

    try:
        done = request_valid_credentials(
            title="SSH - authentification",
            message=f"{label(host)} a refuse l'authentification. Saisir l'identifiant et le mot de passe a jour.",
            username=host.get("username") or "",
            offer_remember=True,
            validate=validate,
            save=save,
        )
    except PopupUnavailable as e:
        raise RuntimeError(f"authentification refusee pour {label(host)} (popup indisponible : {e})")
    if not done:
        raise RuntimeError(f"authentification refusee pour {label(host)}")
    return connected["client"]


def get_client(host: dict) -> paramiko.SSHClient:
    with _lock:
        cached = _clients.get(host["id"])
        if cached:
            fp, client = cached
            transport = client.get_transport()
            if fp == fingerprint(host) and transport and transport.is_active():
                return client
            client.close()
            _clients.pop(host["id"], None)
        password = get_password(host)
        try:
            try:
                client = _connect(host, password)
            except paramiko.SSHException as e:
                if host.get("legacy") or "Incompatible ssh peer" not in str(e):
                    raise
                # serveur trop ancien : repli legacy, memorise dans la config (visible/modifiable)
                host = _enable_legacy(host)
                client = _connect(host, password)
        except paramiko.SSHException as e:
            if not _is_auth_failure(e):
                raise
            client = _reauthenticate(host)
            host = find_host(sync_state()[0], host["id"]) or host  # identifiant peut avoir change
        _clients[host["id"]] = (fingerprint(host), client)
        return client


# --- outils MCP : configuration -------------------------------------------

mcp = FastMCP("ssh-mcp", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)


@mcp.tool()
def ssh_list_hosts(details: bool = False) -> dict:
    """Affiche la config SSH : id + nom de chaque machine (details=True : ip, port, user...)."""
    try:
        with _lock:
            hosts, _ = sync_state()
            return {"success": True, "config_file": CONFIG_FILE,
                    "hosts": [public_host(h, details) for h in hosts],
                    "selected": public_host(_selected) if _selected else None}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_manage_config() -> dict:
    """Ouvre la popup de gestion : liste nom+id, choix, modification, suppression, ajout."""
    try:
        with _lock:
            answer = open_manager()
            if not answer:
                return {"error": "popup annulee, aucun changement"}
            hosts, _ = sync_state()
            return {"success": True, "hosts": [public_host(h) for h in hosts],
                    "selected": public_host(_selected) if _selected else None}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_add_host(name: str = "", ip: str = "", port: int = DEFAULT_PORT, username: str = "",
                 password: str = "", key_file: str = "", legacy: bool = False) -> dict:
    """Ajoute une machine. `name` obligatoire et unique. Sans name ou ip : popup de saisie.

    legacy=True : serveur ancien (RHEL 6 / OpenSSH 5.x), active ssh-rsa SHA-1.
    """
    global _selected
    try:
        with _lock:
            hosts, _ = sync_state()
            if not name.strip() or not ip.strip():
                answer = run_dialog("add", {
                    "others": [h["name"] for h in hosts],
                    "initial": {"name": name, "ip": ip, "port": port, "username": username,
                                "key_file": key_file, "legacy": legacy},
                })
                if not answer:
                    return {"error": "popup annulee"}
                name, ip, port = answer["name"], answer["ip"], answer["port"]
                username, key_file = answer["username"], answer["key_file"]
                legacy = answer.get("legacy", False)
                password = answer.get("password", "")
                new_id = answer["id"]
            else:
                new_id = _new_id()
            if find_host(hosts, name):
                return {"error": f"le nom '{name}' existe deja"}
            entry = {"id": new_id, "name": name.strip(), "ip": ip.strip(), "port": int(port),
                     "username": username, "key_file": key_file, "legacy": legacy}
            apply_hosts(hosts + [entry], {new_id: password})
            hosts, _ = sync_state()
            _selected = find_host(hosts, new_id)
            return {"success": True, "host": public_host(_selected, True), "config_file": CONFIG_FILE}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_update_host(host: str, name: str = "", ip: str = "", port: int = 0, username: str = "",
                    key_file: str = "", password: str = "", legacy: Optional[bool] = None) -> dict:
    """Modifie une machine (`host` = id ou nom). Seuls les champs renseignes changent.

    key_file="-" efface la cle. legacy=True : serveur ancien (RHEL 6 / OpenSSH 5.x).
    La config est relue et appliquee (connexion refaite).
    """
    try:
        with _lock:
            hosts, _ = sync_state()
            target = find_host(hosts, host)
            if not target:
                return {"error": f"machine '{host}' inconnue (id ou nom)"}
            updated = dict(target)
            for key, value in (("name", name.strip()), ("ip", ip.strip()), ("username", username)):
                if value:
                    updated[key] = value
            if port:
                updated["port"] = int(port)
            if key_file:
                updated["key_file"] = "" if key_file == "-" else key_file
            if legacy is not None:
                updated["legacy"] = legacy
            others = [updated if h["id"] == target["id"] else h for h in hosts]
            apply_hosts(others, {target["id"]: password})
            hosts, changes = sync_state()
            return {"success": True, "host": public_host(find_host(hosts, target["id"]), True)}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_delete_host(host: str) -> dict:
    """Supprime une machine de la config (`host` = id ou nom) et son mot de passe memorise."""
    try:
        with _lock:
            hosts, _ = sync_state()
            target = find_host(hosts, host)
            if not target:
                return {"error": f"machine '{host}' inconnue (id ou nom)"}
            apply_hosts([h for h in hosts if h["id"] != target["id"]])
            return {"success": True, "deleted": public_host(target),
                    "remaining": [public_host(h) for h in sync_state()[0]]}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_reload_config() -> dict:
    """Relit config/ssh-config.json et applique les changements (fermeture des connexions obsoletes)."""
    try:
        with _lock:
            hosts, changes = sync_state()
            return {"success": True, "changes": changes or ["aucun changement"],
                    "hosts": [public_host(h) for h in hosts],
                    "selected": public_host(_selected) if _selected else None}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_select_host(host: str = "") -> dict:
    """Choisit la machine (id ou nom) pour la suite du traitement. Sans argument : popup."""
    global _selected
    try:
        with _lock:
            hosts, _ = sync_state()
            if host:
                target = find_host(hosts, host)
                if not target:
                    return {"error": f"machine '{host}' inconnue (id ou nom)"}
                _selected = target
            else:
                _selected = None
                resolve_target()
            return {"success": True, "selected": public_host(_selected)}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_reset_selection() -> dict:
    """Oublie la machine selectionnee et ferme les connexions ouvertes."""
    global _selected
    with _lock:
        _selected = None
        for _fp, c in _clients.values():
            c.close()
        _clients.clear()
    return {"success": True}


@mcp.tool()
def ssh_set_password(host: str, password: str, remember: bool = True) -> dict:
    """Definit le mot de passe SSH sans interface graphique."""
    try:
        with _lock:
            hosts, _ = sync_state()
            target = find_host(hosts, host)
            if not target:
                return {"error": f"machine '{host}' inconnue (id ou nom)"}
            old = _clients.pop(target["id"], None)
            if old:
                old[1].close()
            store_password(target, password, remember)
            return {"success": True, "host": public_host(target), "remembered": remember}
    except Exception as e:
        return {"error": str(e)}


# --- outils MCP : actions --------------------------------------------------

@mcp.tool()
def ssh_test_connection(host: str = "") -> dict:
    """Teste la connexion SSH vers la machine selectionnee (ou `host` = id/nom)."""
    try:
        target = resolve_target(host or None)
        client = get_client(target)
        _, out, _ = client.exec_command("echo ok", timeout=10)
        return {"success": out.read().decode(errors="replace").strip() == "ok", "host": label(target)}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_exec(command: str, timeout: int = 60, host: str = "") -> dict:
    """Execute une commande shell sur la machine SSH. Retourne stdout, stderr, exit_code."""
    try:
        target = resolve_target(host or None)
        client = get_client(target)
        chan = client.get_transport().open_session(timeout=15)
        chan.exec_command(command)
        out, err = bytearray(), bytearray()
        deadline = time.monotonic() + timeout
        while True:
            got = False
            while chan.recv_ready():
                out += chan.recv(65536)
                got = True
            while chan.recv_stderr_ready():
                err += chan.recv_stderr(65536)
                got = True
            if chan.exit_status_ready() and not chan.recv_ready() and not chan.recv_stderr_ready():
                break
            if time.monotonic() > deadline:
                chan.close()
                return {"error": f"timeout apres {timeout}s", "stdout": out.decode(errors="replace"),
                        "stderr": err.decode(errors="replace")}
            if not got:
                time.sleep(0.05)
        code = chan.recv_exit_status()
        chan.close()
        return {"success": code == 0, "host": label(target), "exit_code": code,
                "stdout": out.decode(errors="replace"), "stderr": err.decode(errors="replace")}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_powershell(script: str, timeout: int = 60, host: str = "") -> dict:
    """Execute un script PowerShell distant sans problèmes d'échappement."""
    encoded = base64.b64encode(script.encode("utf-16le")).decode("ascii")
    return ssh_exec(f"powershell.exe -NoProfile -NonInteractive -EncodedCommand {encoded}",
                    timeout=timeout, host=host)


@mcp.tool()
def ssh_upload(local_path: str, remote_path: str, host: str = "") -> dict:
    """Envoie un fichier local vers la machine SSH (SFTP)."""
    try:
        target = resolve_target(host or None)
        sftp = get_client(target).open_sftp()
        try:
            sftp.put(os.path.expanduser(local_path), remote_path)
        finally:
            sftp.close()
        return {"success": True, "host": label(target), "remote_path": remote_path}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_download(remote_path: str, local_path: str, host: str = "") -> dict:
    """Telecharge un fichier de la machine SSH vers le local (SFTP)."""
    try:
        target = resolve_target(host or None)
        sftp = get_client(target).open_sftp()
        try:
            local = os.path.expanduser(local_path)
            sftp.get(remote_path, local)
        finally:
            sftp.close()
        return {"success": True, "host": label(target), "local_path": local}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
def ssh_list_dir(remote_path: str = ".", host: str = "") -> dict:
    """Liste un dossier distant (SFTP)."""
    try:
        target = resolve_target(host or None)
        sftp = get_client(target).open_sftp()
        try:
            entries = [{"name": a.filename, "size": a.st_size, "is_dir": stat.S_ISDIR(a.st_mode)}
                       for a in sftp.listdir_attr(remote_path)]
        finally:
            sftp.close()
        return {"success": True, "host": label(target), "path": remote_path, "entries": entries}
    except Exception as e:
        return {"error": str(e)}


if __name__ == "__main__":
    mcp.run()
