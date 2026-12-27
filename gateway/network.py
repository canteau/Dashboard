"""Réseau : proxy HTTP(S) sortant de la Gateway, des MCP et des tuiles web.

Trois modes (`data/network.json`, seul `mode` y est écrit) :
- `system` (défaut) : on ne touche à rien (variables HTTP(S)_PROXY du lancement ; Windows : proxy du registre ; Electron :
  proxy du système) ;
- `manual` : adresse, identifiant, mot de passe, exceptions et certificat racine vivent dans le coffre (entrée technique
  `net:proxy`), donc appliqués une fois le coffre déverrouillé ; verrouillé = comme `system` ;
- `none` : connexion directe.
Dans tous les cas `127.0.0.1`, `localhost` et `::1` restent hors proxy (sinon la Gateway ne joint plus ni ses MCP ni elle-même).
Les variables sont posées dans `os.environ` : les sous-processus (MCP, pip) les héritent, `mcp_runtime.prepare()` les passe à l'agrégateur.
"""
import json
import os
from pathlib import Path
from urllib.parse import quote, urlsplit

import httpx

from vault import VaultError, vault

FILE = Path(__file__).parent / "data" / "network.json"
KEY = "net:proxy"
LOCAL = ["127.0.0.1", "localhost", "::1"]
PROXY_VARS = ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY")
CA_VARS = ("SSL_CERT_FILE", "REQUESTS_CA_BUNDLE", "CURL_CA_BUNDLE", "NODE_EXTRA_CA_CERTS")
MANAGED = PROXY_VARS + CA_VARS
_ORIGINAL = {k: os.environ.get(k) for n in MANAGED for k in (n, n.lower())}  # état du lancement, restitué en mode `system`
TEST_URL = "https://api.open-meteo.com/v1/forecast?latitude=0&longitude=0&current=temperature_2m"


def _mode() -> str:
    try:
        m = json.loads(FILE.read_text(encoding="utf-8")).get("mode", "system")
    except (OSError, ValueError):
        return "system"
    return m if m in ("system", "manual", "none") else "system"


def _stored() -> dict:
    """Réglage manuel du coffre ({url, username, password, no_proxy, ca_file}) ; vide si verrouillé ou absent."""
    if not vault.is_unlocked():
        return {}
    e = vault.secret_entry(KEY)
    if not e:
        return {}
    d = e.get("data") or {}
    return {"url": e.get("url", ""), "username": e.get("username", ""), "password": e.get("password", ""),
            "no_proxy": d.get("no_proxy", ""), "ca_file": d.get("ca_file", "")}


def _with_credentials(url: str, user: str, password: str) -> str:
    if not user:
        return url
    p = urlsplit(url)
    cred = quote(user, safe="") + (":" + quote(password, safe="") if password else "")
    return p._replace(netloc=f"{cred}@{p.hostname}" + (f":{p.port}" if p.port else "")).geturl()


def _setenv(name: str, value: str | None) -> None:
    for n in (name, name.lower()):
        if value is None:
            os.environ.pop(n, None)
        else:
            os.environ[n] = value


def _bypass(extra: str) -> str:
    items = [x.strip() for x in (extra or "").replace(";", ",").split(",") if x.strip()]
    return ",".join(dict.fromkeys(LOCAL + items))


def apply() -> str:
    """Pose les variables d'environnement selon le mode ; renvoie le mode réellement actif."""
    mode = _mode()
    cfg = _stored() if mode == "manual" else {}
    for n in MANAGED:  # point de départ propre : l'état du lancement
        for k in (n, n.lower()):
            if _ORIGINAL.get(k) is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = _ORIGINAL[k]
    if mode == "manual" and cfg.get("url"):
        url = _with_credentials(cfg["url"], cfg["username"], cfg["password"])
        for n in ("HTTP_PROXY", "HTTPS_PROXY"):
            _setenv(n, url)
        _setenv("NO_PROXY", _bypass(cfg["no_proxy"]))
        if cfg["ca_file"]:
            for n in CA_VARS:
                _setenv(n, cfg["ca_file"])
        return "manual"
    if mode == "none":
        for n in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
            _setenv(n, None)
        _setenv("NO_PROXY", "*")
        return "none"
    _setenv("NO_PROXY", _bypass(os.environ.get("NO_PROXY") or os.environ.get("no_proxy") or ""))
    return "system"


def env() -> dict:
    """Variables réseau à transmettre explicitement à un sous-processus MCP (le SDK n'hérite que d'un environnement réduit)."""
    out = {}
    for n in PROXY_VARS + CA_VARS:
        for k in (n, n.lower()):
            if os.environ.get(k):
                out[k] = os.environ[k]
    return out


def public() -> dict:
    mode, cfg = _mode(), _stored()
    return {
        "mode": mode,
        "active": apply_state(),
        "locked": mode == "manual" and not vault.is_unlocked(),
        "url": cfg.get("url", ""),
        "username": cfg.get("username", ""),
        "password_set": bool(cfg.get("password")),
        "no_proxy": cfg.get("no_proxy", ""),
        "ca_file": cfg.get("ca_file", ""),
    }


def apply_state() -> str:
    mode = _mode()
    if mode == "manual":
        return "manual" if (_stored().get("url")) else "system"
    return mode


def save(b: dict) -> dict:
    mode = b.get("mode", "system")
    if mode not in ("system", "manual", "none"):
        raise VaultError("mode inconnu", 400)
    if mode == "manual":
        if not vault.is_unlocked():
            raise VaultError("Déverrouille le coffre pour enregistrer un proxy : l'adresse et le mot de passe y sont chiffrés.")
        url = str(b.get("url", "")).strip()
        p = urlsplit(url)
        if p.scheme not in ("http", "https") or not p.hostname:
            raise VaultError("adresse du proxy invalide (attendu : http://hôte:port)", 400)
        ca = str(b.get("ca_file", "")).strip()
        if ca and not Path(ca).is_file():
            raise VaultError("certificat introuvable : " + ca, 400)
        old = _stored()
        pwd = b["password"] if "password" in b and b["password"] != "" else old.get("password", "")
        if b.get("clear_password"):
            pwd = ""
        vault.secret_put(KEY, pwd, label="Proxy réseau", url=url, username=str(b.get("username", "")).strip(),
                         data={"no_proxy": str(b.get("no_proxy", "")).strip(), "ca_file": ca})
    FILE.parent.mkdir(parents=True, exist_ok=True)
    FILE.write_text(json.dumps({"mode": mode}), encoding="utf-8")
    try:
        FILE.chmod(0o600)
    except OSError:
        pass
    apply()
    return public()


def electron_config() -> dict:
    """Réglage complet pour Electron (page, tuiles web) : réservé à la route protégée par jeton."""
    mode = _mode()
    cfg = _stored() if mode == "manual" else {}
    if mode == "manual" and not cfg.get("url"):
        mode = "system"
    return {"mode": mode, "url": cfg.get("url", ""), "username": cfg.get("username", ""), "password": cfg.get("password", ""),
            "bypass": _bypass(cfg.get("no_proxy", ""))}


def test() -> dict:
    """Requête réelle vers Internet avec le réglage en vigueur."""
    apply()
    try:
        with httpx.Client(timeout=12, trust_env=True) as c:
            r = c.get(TEST_URL)
        if r.status_code == 407:
            return {"ok": False, "error": "le proxy demande une authentification (407) : identifiant ou mot de passe refusé"}
        r.raise_for_status()
        return {"ok": True, "active": apply_state()}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "error": f"{type(e).__name__} : {e}"[:300]}


apply()
