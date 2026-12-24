#!/usr/bin/env python3
"""Serveur MCP local pour Exchange (entreprise) via EWS.

Config et identifiants dans ce projet (config/exchange_mail_config.json + keyring).
"""

import functools
import json
import os
import re
import shutil
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

from typing import Optional

import keyring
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

from exchangelib import (
    Account,
    Configuration,
    Credentials,
    DELEGATE,
    ItemId,
    NTLM,
    BASIC,
    DIGEST,
    EWSDateTime,
)
from exchangelib.folders import Folder
from exchangelib.errors import ErrorAccessDenied, ErrorFolderExists, UnauthorizedError

# Popup d'identifiants partagee (dossier cache .shared, frere de ce MCP).
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
from credential_popup import PopupUnavailable, request_valid_config, request_valid_credentials  # noqa: E402

PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
CONFIG_DIR = os.path.join(PROJECT_ROOT, "config")
CONFIG_FILE = os.path.join(CONFIG_DIR, "exchange_mail_config.json")
CONFIG_EXAMPLE = os.path.join(CONFIG_DIR, "exchange_mail_config.example.json")
# Dashboard : config propre à une tuile (identifiants distincts) fournie dans un dossier temporaire par exécution
if os.environ.get("DASHBOARD_CONFIG_DIR") and os.path.exists(os.path.join(os.environ["DASHBOARD_CONFIG_DIR"], "outlook_config.json")):
    CONFIG_FILE = os.path.join(os.environ["DASHBOARD_CONFIG_DIR"], "outlook_config.json")
KEYRING_SERVICE = "exchange-mail-mcp"

AUTH_TYPES = {"NTLM": NTLM, "BASIC": BASIC, "DIGEST": DIGEST}
URGENCY_KEYWORDS = ["urgent", "incident", "panne", "asap", "critique"]

_account_cache = {}


def load_config() -> dict:
    if not os.path.exists(CONFIG_FILE):
        return {}  # absente : get_account ouvre la popup de configuration (fichier cree apres validation par Exchange)
    with open(CONFIG_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_config(config: dict) -> None:
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, ensure_ascii=False)
    os.chmod(CONFIG_FILE, 0o600)


def get_credentials(config: dict):
    """Retourne (username, password, source). source = 'config_file' | 'keyring' | None."""
    username = config.get("username") or ""
    password = config.get("password") or ""
    if username and password:
        return username, password, "config_file"
    if username:
        pw = keyring.get_password(KEYRING_SERVICE, username)
        if pw:
            return username, pw, "keyring"
    return username or None, None, None


def _build_account(config: dict, username: str, password: str) -> Account:
    auth_type = AUTH_TYPES.get(config.get("auth_type", "NTLM"), NTLM)
    creds = Credentials(username=username, password=password)
    ews_config = Configuration(server=config["server"], credentials=creds, auth_type=auth_type)
    return Account(
        primary_smtp_address=config["primary_smtp_address"],
        config=ews_config,
        access_type=DELEGATE,
        autodiscover=False,
    )


def _probe(account: Account) -> None:
    """Premier appel EWS reel : leve si les identifiants sont refuses."""
    _ = account.inbox.name


def _is_auth_error(exc: Exception) -> bool:
    if isinstance(exc, (UnauthorizedError, ErrorAccessDenied)):
        return True
    text = str(exc)
    return any(marker in text for marker in ("401", "403", "Unauthorized", "Forbidden"))


def _reauthenticate(config: dict, source, reason: str):
    """Popup identifiant + mot de passe. Enregistre seulement si Exchange les accepte.

    Retourne le nouvel Account valide, ou None (annule / pas d'interface).
    """
    accepted = {}

    def validate(user: str, pwd: str):
        try:
            account = _build_account(config, user, pwd)
            _probe(account)
        except Exception as e:
            if _is_auth_error(e):
                return "Exchange refuse ces identifiants."
            return f"Connexion impossible : {e}"
        accepted["account"] = account
        return None

    def save(user: str, pwd: str, _remember: bool) -> None:
        fresh = load_config()
        fresh["username"] = user
        if source == "keyring":  # on garde le mode de stockage deja choisi
            fresh["password"] = ""
            keyring.set_password(KEYRING_SERVICE, user, pwd)
        else:
            fresh["password"] = pwd
        save_config(fresh)

    try:
        done = request_valid_credentials(
            title="Exchange - authentification",
            message=f"Exchange a refuse l'acces ({reason}). Saisir l'identifiant et le mot de passe a jour.",
            username=config.get("username", ""),
            validate=validate,
            save=save,
        )
    except PopupUnavailable:
        return None
    return accepted.get("account") if done else None


_PLACEHOLDER = re.compile(r"^(VOTRE|YOUR)[_ -]|example\.(com|org)|votre\.email", re.I)


def _real(value) -> str:
    v = str(value or "").strip()
    return "" if _PLACEHOLDER.search(v) else v


def _bootstrap_config(config: dict) -> bool:
    """Config absente ou incomplete : popup serveur + adresse + identifiant + mot de passe.

    La config n'est (re)creee QUE si Exchange accepte la connexion (premier appel EWS reussi).
    """
    accepted = {}

    def validate(v: dict):
        trial = {**config, "server": v["server"].strip(), "primary_smtp_address": v["primary_smtp_address"].strip()}
        try:
            account = _build_account(trial, v["username"], v["password"])
            _probe(account)
        except Exception as e:
            return "Exchange refuse ces identifiants." if _is_auth_error(e) else f"Connexion impossible : {e}"
        accepted["account"] = account
        return None

    def save(v: dict) -> None:
        fresh = {k: x for k, x in config.items() if k not in ("password",) and _real(x)}
        fresh.update(server=v["server"].strip(), primary_smtp_address=v["primary_smtp_address"].strip(),
                     username=v["username"], password=v["password"])
        save_config(fresh)

    try:
        return request_valid_config(
            title="Exchange - configuration",
            message="Exchange n'est pas configure. Saisir le serveur, l'adresse et les identifiants : la configuration n'est enregistree que si Exchange les accepte.",
            fields=[{"key": "server", "label": "Serveur Exchange", "value": _real(config.get("server"))},
                    {"key": "primary_smtp_address", "label": "Adresse mail", "value": _real(config.get("primary_smtp_address"))},
                    {"key": "username", "label": "Identifiant (domaine\\utilisateur)", "value": _real(config.get("username"))},
                    {"key": "password", "label": "Mot de passe", "secret": True}],
            validate=validate, save=save) is not None
    except PopupUnavailable:
        return False


def get_account() -> Account:
    config = load_config()
    server = _real(config.get("server"))
    smtp = _real(config.get("primary_smtp_address"))
    username, password, source = get_credentials(config)
    username = _real(username) or None
    if not server or not smtp or not username or not password:
        # config absente / incomplete : demande d'identification, enregistrement seulement si Exchange accepte
        if _bootstrap_config(config):
            _account_cache.clear()
            config = load_config()
            server, smtp = config.get("server"), config.get("primary_smtp_address")
            username, password, source = get_credentials(config)
        elif not server or not smtp:
            raise RuntimeError(
                f"Exchange non configure : saisir serveur, adresse et identifiants dans la fenetre d'authentification (ou creer {CONFIG_FILE})"
            )
        else:
            raise RuntimeError(
                "aucun identifiant disponible (ni config_file ni keyring) — "
                "saisir le mot de passe dans la fenetre d'authentification ou appeler set_credentials(username, password)"
            )

    cache_key = (server, smtp, username, password)
    if cache_key in _account_cache:
        return _account_cache[cache_key]

    account = _build_account(config, username, password)
    try:
        _probe(account)
    except Exception as e:
        if _is_auth_error(e):
            renewed = _reauthenticate(config, source, type(e).__name__)
            if renewed is None:
                raise RuntimeError(f"authentification Exchange refusee ({e})") from e
            account = renewed
            username, password, _ = get_credentials(load_config())
            cache_key = (server, smtp, username, password)
        # autre erreur (reseau...) : on laisse l'outil la rencontrer et la rapporter comme avant

    _account_cache.clear()
    _account_cache[cache_key] = account
    return account


_AUTH_MARKERS = ("401", "403", "Unauthorized", "Forbidden")
_ALREADY_PROMPTED = "authentification Exchange refusee"  # get_account a deja ouvert la popup


def _with_auth_recovery(fn):
    """Refus d'authentification en cours de session (mot de passe change apres la connexion).

    Les outils attrapent leurs exceptions et renvoient {"error": ...} : on lit ce retour.
    Sur 401/403 -> popup identifiant + mot de passe ; si Exchange les accepte ils sont
    enregistres et l'outil est rejoue une fois. Meme mecanique que get_account.
    """
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        result = fn(*args, **kwargs)
        error = result.get("error") if isinstance(result, dict) else None
        if not isinstance(error, str) or _ALREADY_PROMPTED in error \
                or not any(marker in error for marker in _AUTH_MARKERS):
            return result
        config = load_config()
        _, _, source = get_credentials(config)
        _account_cache.clear()
        if _reauthenticate(config, source, "refus en cours de session") is None:
            return result
        _account_cache.clear()  # get_account reconstruit avec les nouveaux identifiants
        return fn(*args, **kwargs)
    return wrapper


def sanitize_folder_name(name: str) -> str:
    name = re.sub(r'[\\/:*?"<>|]', "_", name).strip()
    return name[:150] if len(name) > 150 else name


def find_folder(account: Account, name: str):
    if not name:
        return None
    target = name.strip().lower()
    if account.inbox.name.strip().lower() == target:
        return account.inbox
    for folder in account.inbox.walk():
        if folder.name and folder.name.strip().lower() == target:
            return folder
    return None


def resolve_folder(account: Account, name_or_inbox: str):
    if not name_or_inbox or name_or_inbox.strip().lower() == "inbox":
        return account.inbox
    return find_folder(account, name_or_inbox)


def encode_id(item) -> str:
    return f"{item.id}::{item.changekey}"


def decode_id(message_id: str):
    item_id, changekey = message_id.split("::", 1)
    return item_id, changekey


def fetch_item(account: Account, message_id: str):
    item_id, changekey = decode_id(message_id)
    items = list(account.fetch(ids=[ItemId(id=item_id, changekey=changekey)]))
    if not items or isinstance(items[0], Exception):
        raise RuntimeError(f"message introuvable: {message_id}")
    return items[0]


def recipient_dict(recipients):
    return [
        {"name": r.name, "email": r.email_address}
        for r in (recipients or [])
        if r is not None
    ]


def message_summary(m) -> dict:
    return {
        "id": encode_id(m),
        "subject": m.subject,
        "sender": {
            "name": m.sender.name if m.sender else None,
            "email": m.sender.email_address if m.sender else None,
        },
        "to_recipients": recipient_dict(m.to_recipients),
        "cc_recipients": recipient_dict(m.cc_recipients),
        "datetime_received": str(m.datetime_received) if m.datetime_received else None,
        "importance": str(m.importance),
        "is_read": m.is_read,
    }


mcp = FastMCP("exchange-mail-mcp", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)


@mcp.tool()
def set_credentials(username: str, password: str, store: str = "file") -> dict:
    """Enregistre les identifiants Exchange. store='file' (config json) ou 'keyring'."""
    try:
        config = load_config()
        config["username"] = username
        if store == "file":
            config["password"] = password
        else:
            config["password"] = ""
            keyring.set_password(KEYRING_SERVICE, username, password)
        save_config(config)
        _account_cache.clear()
        return {"success": True, "store": store, "username": username}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def check_connection() -> dict:
    """Teste la connexion EWS et indique la source des identifiants utilisés."""
    try:
        config = load_config()
        _, _, source = get_credentials(config)
        account = get_account()
        _probe(account)  # vrai appel EWS : sans lui, un serveur injoignable passait pour "success"
        return {
            "success": True,
            "primary_smtp_address": account.primary_smtp_address,
            "credential_source": source,
        }
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def list_folders(parent: Optional[str] = None) -> dict:
    """Arbre des dossiers mail sous Inbox (ou sous `parent` si fourni)."""
    try:
        account = get_account()
        base = resolve_folder(account, parent) if parent else account.inbox
        if base is None:
            return {"error": f"dossier introuvable: {parent}"}

        def build(folder, depth=0):
            node = {
                "name": folder.name,
                "total_count": folder.total_count,
                "unread_count": getattr(folder, "unread_count", None),
                "children": [],
            }
            if depth < 6:
                for child in folder.children:
                    node["children"].append(build(child, depth + 1))
            return node

        return {"success": True, "tree": build(base)}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def find_folder_tool(name: str) -> dict:
    """Recherche récursive d'un dossier par nom exact (insensible casse) sous Inbox."""
    try:
        account = get_account()
        folder = find_folder(account, name)
        if folder is None:
            return {"success": True, "found": False}
        return {"success": True, "found": True, "name": folder.name, "total_count": folder.total_count}
    except Exception as e:
        return {"error": str(e)}


def _create_folder_impl(name: str, parent: str = "Inbox") -> dict:
    try:
        account = get_account()
        existing = find_folder(account, name)
        if existing is not None:
            return {"success": True, "created": False, "reused": True, "folder": existing.name}

        parent_folder = resolve_folder(account, parent)
        if parent_folder is None:
            return {"error": f"dossier parent introuvable: {parent}"}

        clean_name = sanitize_folder_name(name)
        new_folder = Folder(parent=parent_folder, name=clean_name, folder_class="IPF.Note")
        try:
            new_folder.save()
        except ErrorFolderExists:
            existing = find_folder(account, clean_name)
            return {"success": True, "created": False, "reused": True, "folder": existing.name if existing else clean_name}

        return {"success": True, "created": True, "reused": False, "folder": clean_name}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def create_folder(name: str, parent: str = "Inbox") -> dict:
    """Crée un dossier sous `parent` (défaut Inbox). Idempotent : réutilise s'il existe déjà."""
    return _create_folder_impl(name, parent)


@mcp.tool()
@_with_auth_recovery
def list_messages(folder: str = "Inbox", limit: int = 50, unread_only: bool = False) -> dict:
    """Liste les mails d'un dossier (les plus récents en premier)."""
    try:
        account = get_account()
        target = resolve_folder(account, folder)
        if target is None:
            return {"error": f"dossier introuvable: {folder}"}

        qs = target.all().order_by("-datetime_received")
        if unread_only:
            qs = qs.filter(is_read=False)

        results = [message_summary(m) for m in qs[:limit]]
        return {"success": True, "count": len(results), "messages": results}
    except Exception as e:
        return {"error": str(e)}


def _calendar_range(account: Account, period: str, start: Optional[str], end: Optional[str]):
    """Bornes [début, fin[ du calendrier, dans le fuseau du compte. `start`/`end` : dates ISO (AAAA-MM-JJ)."""
    tz = account.default_timezone
    day = date.fromisoformat(start) if start else date.today()
    if period == "week":  # semaine du lundi au dimanche contenant `day`
        day = day - timedelta(days=day.weekday())
        days = 7
    elif period == "day":
        days = 1
    else:
        raise ValueError("period doit valoir 'day' ou 'week'")
    if end:  # intervalle explicite : `end` est inclus
        days = (date.fromisoformat(end) - day).days + 1
        if not 1 <= days <= 62:
            raise ValueError("intervalle de 1 à 62 jours")
    first = EWSDateTime(day.year, day.month, day.day, tzinfo=tz)
    last_day = day + timedelta(days=days)
    return first, EWSDateTime(last_day.year, last_day.month, last_day.day, tzinfo=tz)


@mcp.tool()
@_with_auth_recovery
def list_calendar_events(period: str = "day", start: Optional[str] = None, end: Optional[str] = None, limit: int = 200) -> dict:
    """Liste les rendez-vous du calendrier (lecture seule), occurrences de réunions récurrentes comprises.

    period : 'day' (le jour de `start`, aujourd'hui par défaut) ou 'week' (lundi-dimanche contenant `start`).
    start / end : dates AAAA-MM-JJ ; si `end` est donné, l'intervalle start..end (inclus, 62 jours max) remplace `period`.
    """
    try:
        account = get_account()
        first, last = _calendar_range(account, period, start, end)
        view = account.calendar.view(start=first, end=last).only(
            "subject", "start", "end", "location", "organizer", "is_all_day", "is_cancelled",
            "legacy_free_busy_status", "categories", "type", "required_attendees", "optional_attendees",
        ).order_by("start")
        events = []
        for e in view[: max(1, min(limit, 500))]:
            events.append({
                "id": encode_id(e),
                "subject": e.subject or "(sans objet)",
                "start": e.start.isoformat() if e.start else None,
                "end": e.end.isoformat() if e.end else None,
                "all_day": bool(e.is_all_day),
                "location": e.location or "",
                "organizer": {"name": e.organizer.name, "email": e.organizer.email_address} if e.organizer else None,
                "cancelled": bool(e.is_cancelled),
                "status": str(e.legacy_free_busy_status or ""),
                "recurring": str(e.type) in ("Occurrence", "Exception"),
                "attendees": len(e.required_attendees or []) + len(e.optional_attendees or []),
                "categories": list(e.categories or []),
            })
        return {"success": True, "period": period, "range_start": first.isoformat(), "range_end": last.isoformat(),
                "count": len(events), "events": events}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def get_message(message_id: str) -> dict:
    """Détail complet d'un mail (corps texte inclus) par son id (renvoyé par list_messages)."""
    try:
        account = get_account()
        item = fetch_item(account, message_id)
        data = message_summary(item)
        data["body"] = item.text_body or (str(item.body) if item.body else "")
        return {"success": True, "message": data}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def move_message(message_id: str, dest_folder: str) -> dict:
    """Déplace un mail vers `dest_folder` (créé sous Inbox si absent)."""
    try:
        account = get_account()
        item = fetch_item(account, message_id)

        target = find_folder(account, dest_folder)
        if target is None:
            create_res = _create_folder_impl(dest_folder, parent="Inbox")
            if "error" in create_res:
                return create_res
            target = find_folder(account, dest_folder)
            if target is None:
                return {"error": f"impossible de créer/trouver le dossier: {dest_folder}"}

        item.move(target)
        return {"success": True, "moved_to": target.name}
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def search_messages(
    folder: str = "Inbox",
    subject_contains: Optional[str] = None,
    sender_contains: Optional[str] = None,
    limit: int = 100,
) -> dict:
    """Recherche des mails par sujet et/ou expéditeur (contient, insensible casse)."""
    try:
        account = get_account()
        target = resolve_folder(account, folder)
        if target is None:
            return {"error": f"dossier introuvable: {folder}"}

        qs = target.all().order_by("-datetime_received")
        if subject_contains:
            qs = qs.filter(subject__icontains=subject_contains)

        results = []
        for m in qs[: max(limit * 3, limit)]:
            if sender_contains:
                sender_name = (m.sender.name if m.sender else "") or ""
                sender_email = (m.sender.email_address if m.sender else "") or ""
                needle = sender_contains.lower()
                if needle not in sender_name.lower() and needle not in sender_email.lower():
                    continue
            results.append(message_summary(m))
            if len(results) >= limit:
                break

        return {"success": True, "count": len(results), "messages": results}
    except Exception as e:
        return {"error": str(e)}


def _normalized_subject(subject: str) -> str:
    s = (subject or "").strip().lower()
    s = re.sub(r"^(re|fw|tr)\s*:\s*", "", s)
    return s.strip()


@mcp.tool()
@_with_auth_recovery
def sort_folder(folder: str = "Evolutions Linux", limit: int = 200) -> dict:
    """Trie les mails d'un dossier : sous-dossier par sujet identique (>=2 mails),
    sinon sous-dossier par expéditeur (réutilise un dossier du même nom s'il existe déjà
    ailleurs dans la boîte)."""
    try:
        account = get_account()
        target = find_folder(account, folder)
        created_target = False
        if target is None:
            res = _create_folder_impl(folder, parent="Inbox")
            if "error" in res:
                return res
            target = find_folder(account, folder)
            created_target = True
            if target is None:
                return {"error": f"impossible de créer le dossier cible: {folder}"}

        messages = list(target.all().order_by("-datetime_received")[:limit])

        subject_groups = {}
        for m in messages:
            key = _normalized_subject(m.subject)
            subject_groups.setdefault(key, []).append(m)

        folders_created = []
        folders_reused = []
        moved_by_subject = {}
        moved_by_sender = {}
        handled_ids = set()

        for key, group in subject_groups.items():
            if len(group) < 2 or not key:
                continue
            dest_name = sanitize_folder_name(group[0].subject or key)
            existing = find_folder(account, dest_name)
            if existing is None:
                cf = _create_folder_impl(dest_name, parent=folder)
                if "error" in cf:
                    continue
                dest = find_folder(account, dest_name)
                if cf.get("created"):
                    folders_created.append(dest_name)
            else:
                dest = existing
                folders_reused.append(dest_name)
            moved = 0
            for m in group:
                try:
                    m.move(dest)
                    handled_ids.add(m.id)
                    moved += 1
                except Exception:
                    pass
            moved_by_subject[dest_name] = moved

        remaining = [m for m in messages if m.id not in handled_ids]
        sender_groups = {}
        for m in remaining:
            name = (m.sender.name if m.sender else None) or (m.sender.email_address if m.sender else None) or "Inconnu"
            sender_groups.setdefault(name, []).append(m)

        for sender_name, group in sender_groups.items():
            dest_name = sanitize_folder_name(sender_name)
            existing = find_folder(account, dest_name)
            if existing is None:
                cf = _create_folder_impl(dest_name, parent=folder)
                if "error" in cf:
                    continue
                dest = find_folder(account, dest_name)
                if cf.get("created"):
                    folders_created.append(dest_name)
            else:
                dest = existing
                folders_reused.append(dest_name)
            moved = 0
            for m in group:
                try:
                    m.move(dest)
                    moved += 1
                except Exception:
                    pass
            moved_by_sender[dest_name] = moved

        return {
            "success": True,
            "target_folder": folder,
            "target_folder_created": created_target,
            "total_messages_seen": len(messages),
            "folders_created": sorted(set(folders_created)),
            "folders_reused": sorted(set(folders_reused)),
            "moved_by_subject": moved_by_subject,
            "moved_by_sender": moved_by_sender,
        }
    except Exception as e:
        return {"error": str(e)}


@mcp.tool()
@_with_auth_recovery
def list_direct_recipient_messages(folder: str = "Evolutions Linux", limit: int = 100) -> dict:
    """Mails du dossier où le titulaire du compte est en To direct (pas seulement Cc).
    Ajoute un flag high_signal (Importance=High ou mot-clé d'urgence dans le sujet).
    Ne fait ni résumé texte ni mise en page — à faire par l'agent appelant."""
    try:
        config = load_config()
        own_email = (config.get("primary_smtp_address") or "").strip().lower()
        if not own_email:
            return {"error": "primary_smtp_address absent de la config"}

        account = get_account()
        target = resolve_folder(account, folder)
        if target is None:
            return {"error": f"dossier introuvable: {folder}"}

        out = []
        for m in target.all().order_by("-datetime_received")[:limit]:
            to_emails = [r.email_address.lower() for r in (m.to_recipients or []) if r.email_address]
            if own_email not in to_emails:
                continue
            subject = m.subject or ""
            importance = str(m.importance)
            high_signal = importance == "High" or any(k in subject.lower() for k in URGENCY_KEYWORDS)
            body = m.text_body or (str(m.body) if m.body else "")
            entry = message_summary(m)
            entry["high_signal"] = high_signal
            entry["body_snippet"] = body[:500]
            out.append(entry)

        return {"success": True, "count": len(out), "messages": out}
    except Exception as e:
        return {"error": str(e)}


if __name__ == "__main__":
    mcp.run()
