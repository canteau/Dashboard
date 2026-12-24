"""Identifiants des MCP (URL, serveur, email, utilisateur, mot de passe / jeton) saisis dans l'interface.

TOUT va dans le coffre chiffré (`mcp:<mcp>:<champ>`, ou `mcpt:<tuile>:<champ>` pour une tuile) : aucun identifiant ni
secret dans le projet. Les MCP lisent une config d'exécution (`DASHBOARD_CONFIG_DIR`, mémoire) reconstruite depuis le
coffre. Les secrets ne sont JAMAIS renvoyés à l'interface (seulement « enregistré » + 4 derniers caractères).
Identifiants PAR TUILE : une tuile peut avoir ses propres champs (seuls les champs modifiés surchargent, le reste est hérité) ;
`data/mcp_profiles.json` ne garde que le lien tuile -> MCP. À l'exécution, la Gateway écrit une config temporaire (0600,
supprimée juste après) donnée au MCP via DASHBOARD_CONFIG_DIR.
Ajouter un MCP : une entrée dans SUPPORTED (champs) et dans `mcp_runtime.CONFIGS`.
"""
import json
import os
import re
from pathlib import Path

import mcp_runtime
from vault import VaultError, vault

# nom du MCP -> outil de test, champs (clé JSON, libellé, secret ?)
SUPPORTED = {
    "outlook": {"test_tool": "outlook_check_connection",
                "fields": [("server", "Serveur Exchange", False), ("primary_smtp_address", "Adresse mail", False),
                           ("username", "Identifiant (domaine\\utilisateur)", False), ("password", "Mot de passe", True)]},
    "jira": {"test_tool": "jira_jira_test_connection", "fields": [("base_url", "URL Jira", False), ("email", "Email", False), ("api_token", "Jeton API Jira", True)]},
    "gitlab": {"test_tool": "gitlab_test_connection", "fields": [("url", "URL GitLab", False), ("username", "Identifiant GitLab", False), ("token", "Jeton d'accès personnel", True)]},
    "confluence": {"test_tool": "confluence_confluence_test_connection", "fields": [("base_url", "URL Confluence", False), ("email", "Email", False), ("api_token", "Jeton API Confluence", True)]},
    "opensearch": {"test_tool": "opensearch_get_cluster_health",
                   "fields": [("url", "URL OpenSearch (https://hôte:9200)", False), ("username", "Identifiant", False), ("password", "Mot de passe (« - » = sans authentification)", True)]},
    "prometheus": {"test_tool": "prometheus_list_targets",
                   "fields": [("url", "URL Prometheus (http://hôte:9090)", False), ("token", "Jeton Bearer (« - » = sans authentification)", True)]},
    "sql": {"test_tool": "sql_list_tables",
            "fields": [("dsn", "Chaîne de connexion (sqlite:////chemin.db, postgresql://utilisateur:mdp@hôte/base, mysql://…)", True)]},
    "slack": {"test_tool": "slack_list_channels", "fields": [("token", "Jeton Slack (xoxb-… ou xoxp-…)", True)]},
}


PROFILES = Path(__file__).parent / "data" / "mcp_profiles.json"
OVERRIDE_NAMES = {"jira": "jira_config.json", "confluence": "confluence_config.json", "gitlab": "gitlab_config.json", "outlook": "outlook_config.json",
                  "opensearch": "opensearch_config.json", "prometheus": "prometheus_config.json", "sql": "sql_config.json", "slack": "slack_config.json"}


class CredError(Exception):
    pass


def _spec(name: str) -> dict:
    if name not in SUPPORTED:
        raise CredError(f"pas de configuration d'identifiants pour {name}")
    return SUPPORTED[name]


def _write_json(f: Path, data: dict) -> None:
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as out:
        out.write(json.dumps(data, ensure_ascii=False, indent=2))
    tmp.replace(f)
    os.chmod(f, 0o600)


def _profiles() -> dict:
    try:
        return json.loads(PROFILES.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _sid(name: str, key: str, tile: str | None = None, own: bool = False) -> str:
    return f"mcpt:{tile}:{key}" if own else f"mcp:{name}:{key}"


def public(name: str, tile: str | None = None) -> dict:
    """État des champs (hérités du partagé ou propres à la tuile). Tout vit dans le coffre : coffre verrouillé = champs vides.
    Les secrets ne sont jamais renvoyés (seulement « enregistré » + 4 derniers caractères)."""
    spec = _spec(name)
    unlocked = vault.is_unlocked()
    fields = []
    for key, label, secret in spec["fields"]:
        mine = bool(tile) and mcp_runtime.has(_sid(name, key, tile, True))
        ok = mine or mcp_runtime.has(_sid(name, key))
        val = (vault.secret_get(_sid(name, key, tile, mine)) or "") if ok and unlocked else ""
        if secret:
            fields.append({"key": key, "label": label, "secret": True, "set": ok, "hint": ("…" + val[-4:]) if val else "", "own": mine})
        else:
            fields.append({"key": key, "label": label, "secret": False, "value": val, "set": ok, "own": mine})
    configured = all(f["set"] for f in fields)
    return {"name": name, "supported": True, "configured": configured, "own": any(f["own"] for f in fields), "tile": tile,
            "fields": fields, "locked": not unlocked}


def save(name: str, update: dict, tile: str | None = None, scope: str = "shared") -> dict:
    """scope « shared » : identifiants communs ; « tile » : profil propre à la tuile (champs modifiés seulement).
    Rien n'est écrit dans le projet : tout va dans le coffre."""
    spec = _spec(name)
    if not vault.is_unlocked():
        raise VaultError("coffre verrouillé : déverrouille-le pour enregistrer des identifiants", 401)
    if scope == "tile" and not tile:
        raise CredError("tuile inconnue")
    for key, label, secret in spec["fields"]:
        raw = str(update.get(key, "") or "")
        v = raw if secret else raw.strip()
        if not v.strip():  # champ vide = on garde la valeur actuelle (le jeton n'a pas à être retapé)
            continue
        if key in ("base_url", "url"):
            if not re.match(r"^https?://", v):
                raise CredError("l'URL doit commencer par http:// ou https://")
            v = v.rstrip("/")
        mcp_runtime.put(_sid(name, key, tile, scope == "tile"), v)
    if scope == "tile":  # le profil ne garde que le lien tuile -> MCP
        profiles = _profiles()
        profiles[tile] = {"mcp": name, "values": {}}
        _write_json(PROFILES, profiles)
    mcp_runtime.sync()  # les MCP lisent la config d'exécution (projet + coffre)
    return public(name, tile)


def reset(tile: str) -> None:
    """La tuile revient aux identifiants partagés (ou est fermée) : son profil est supprimé."""
    profiles = _profiles()
    if profiles.pop(tile, None) is not None:
        _write_json(PROFILES, profiles)
    mcp_runtime.delete(f"mcpt:{tile}")


def materialize(name: str, tile: str | None) -> tuple[dict, Path | None]:
    """Si la tuile a son propre profil : config temporaire (partagé + surcharges) et variable d'environnement du MCP.

    Retourne (env, dossier à supprimer après l'exécution) ; ({}, None) = identifiants partagés habituels.
    """
    has_own = bool(tile) and any(mcp_runtime.has(f"mcpt:{tile}:{k}") for k, _l, _s in SUPPORTED.get(name, {"fields": []})["fields"])
    if not has_own or name not in OVERRIDE_NAMES:
        return {}, None
    r = mcp_runtime.materialize_tile(name, tile)
    return r if r else ({}, None)


async def test_connection(name: str, tile: str | None = None) -> dict:
    """Teste les identifiants (ceux de la tuile s'ils lui sont propres) avec l'outil de test du MCP ; ne modifie rien."""
    import shutil
    from mcp import ClientSession
    from mcp.client.stdio import stdio_client
    from mcp_paths import one4all_params

    spec = _spec(name)
    env, tmp = materialize(name, tile)
    try:
        async with stdio_client(one4all_params(env or None), errlog=open(os.devnull, "w")) as (r, w):
            async with ClientSession(r, w) as session:
                await session.initialize()
                if spec["test_tool"] not in {t.name for t in (await session.list_tools()).tools}:
                    raise CredError("outil de test absent : MCP indisponible")
                res = await session.call_tool(spec["test_tool"], {})
    finally:
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)
    data = res.structuredContent or {}
    text = data.get("error") or data.get("message") or "".join(getattr(b, "text", "") for b in res.content)
    return {"ok": not res.isError and "error" not in data, "message": str(text)[:300]}
