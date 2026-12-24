"""Popup de reauthentification (HTTP 401/403) pour les serveurs Jira et Confluence.

Les deux serveurs utilisent un jeton Bearer (`api_token`) et un identifiant
(`email`) stockes dans leur fichier de config. Apres un refus, on demande les
deux dans une popup, on les teste contre le serveur, et on ne les enregistre
que si le serveur les accepte.
"""

import re
import sys
from pathlib import Path

import requests

# Popup partagee (dossier cache .shared a la racine des add-ons).
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / ".shared"))
from credential_popup import PopupUnavailable, is_auth_status, request_valid_config, request_valid_credentials  # noqa: E402,F401


_PLACEHOLDER = re.compile(r"^(VOTRE|YOUR)[_ -]|example\.com|votre\.email", re.I)


def config_ready(config: dict) -> bool:
    """URL, identifiant et token renseignes (et pas les valeurs d'un modele)."""
    return all(str(config.get(k, "")).strip() and not _PLACEHOLDER.search(str(config.get(k, "")))
               for k in ("base_url", "email", "api_token"))


def ensure_config(service: str, config: dict, save_config, probe_endpoint: str,
                  extra_headers: dict | None = None) -> bool:
    """Config ABSENTE ou incomplete : popup URL + email + token. Rien n'est ecrit tant que le serveur ne repond pas HTTP 200.

    Retourne True si la config est utilisable (deja complete, ou creee et validee). `config` est modifie en place.
    Sans interface graphique ou si l'utilisateur annule : False (l'appelant renvoie son erreur habituelle).
    """
    if config_ready(config):
        return True

    def validate(v: dict):
        base = v["base_url"].strip().rstrip("/")
        if not re.match(r"^https?://[^/\s]+", base):
            return "L'URL doit etre absolue (http:// ou https://)."
        headers = {"Authorization": f"Bearer {v['api_token']}", "Accept": "application/json", **(extra_headers or {})}
        try:
            r = requests.get(f"{base}{probe_endpoint}", headers=headers, timeout=30)
        except requests.RequestException as e:
            return f"{service} injoignable : {e}"
        if r.status_code != 200:
            return f"{service} a repondu HTTP {r.status_code} (200 attendu)."
        return None

    def save(v: dict) -> None:
        config.update(base_url=v["base_url"].strip().rstrip("/"), email=v["email"], api_token=v["api_token"])
        save_config()

    def keep(k: str) -> str:
        x = str(config.get(k, ""))
        return "" if _PLACEHOLDER.search(x) else x

    try:
        return request_valid_config(
            title=f"{service} - configuration",
            message=f"{service} n'est pas configure. Saisir l'URL, l'email et le token : la configuration n'est enregistree que si {service} les accepte.",
            fields=[{"key": "base_url", "label": f"URL {service}", "value": keep("base_url")},
                    {"key": "email", "label": "Email", "value": keep("email")},
                    {"key": "api_token", "label": "Token d'acces", "secret": True}],
            validate=validate, save=save) is not None
    except PopupUnavailable:
        return False


def reauthenticate(service: str, config: dict, save_config, probe_endpoint: str,
                   status: int, extra_headers: dict | None = None) -> bool:
    """Retourne True si de nouveaux identifiants valides ont ete saisis et enregistres.

    `config` est modifie en place (le module appelant le relit a chaque requete).
    """
    def validate(user: str, token: str):
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json",
                   **(extra_headers or {})}
        try:
            r = requests.get(f"{config['base_url']}{probe_endpoint}", headers=headers, timeout=30)
        except requests.RequestException as e:
            return f"{service} injoignable : {e}"
        if is_auth_status(r.status_code):
            return f"{service} refuse ces identifiants (HTTP {r.status_code})."
        if not r.ok:
            return f"{service} a repondu HTTP {r.status_code}."
        return None

    def save(user: str, token: str, _remember: bool) -> None:
        config["email"] = user
        config["api_token"] = token
        save_config()

    try:
        return request_valid_credentials(
            title=f"{service} - authentification",
            message=f"{service} a refuse l'acces (HTTP {status}). Saisir l'identifiant et le token a jour.",
            username=config.get("email", ""),
            secret_label="Token d'acces",
            validate=validate,
            save=save,
        ) is not None
    except PopupUnavailable:
        return False


def authed_request(service: str, config: dict, save_config, probe_endpoint: str, send,
                   extra_headers: dict | None = None):
    """Envoie une requete HTTP ; sur 401/403, popup identifiants puis un seul renvoi.

    `send()` doit construire la requete (en-tetes lus dans `config` a chaque appel) et
    retourner la reponse `requests`. Meme mecanique que _make_request pour les appels
    qui ne passent pas par lui (telechargements, uploads multipart).
    """
    ensure_config(service, config, save_config, probe_endpoint, extra_headers)
    response = send()
    if is_auth_status(response.status_code) and reauthenticate(
            service, config, save_config, probe_endpoint, response.status_code, extra_headers):
        response = send()
    return response
