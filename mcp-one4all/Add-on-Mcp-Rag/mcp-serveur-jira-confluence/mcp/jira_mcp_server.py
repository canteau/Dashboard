#!/usr/bin/env python3
"""
Serveur MCP pour Jira (exemple)
Fournit des outils minimum pour interagir avec l'API Jira
Structure calquée sur confluence_mcp_server.py
"""

import json
import os
import sys
from typing import Optional
import requests
from fastmcp import FastMCP

# Indications de cache ttlMs/cacheScope (spec MCP 2026-07-28), dossier cache .shared.
# Tolerant : si le MCP est utilise hors de ce depot, on emet simplement sans hint.
try:
    import sys as _sys
    from pathlib import Path as _Path
    _sys.path.insert(0, str(_Path(__file__).resolve().parents[2] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass
from auth_retry import ensure_config, is_auth_status, reauthenticate

# Chemin vers la config Jira (racine du projet)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JIRA_CONFIG_FILE = os.path.join(PROJECT_ROOT, "config", "jira_config.json")
if not os.path.exists(JIRA_CONFIG_FILE) and os.path.exists(os.path.join(PROJECT_ROOT, "jira_config.json")):
    JIRA_CONFIG_FILE = os.path.join(PROJECT_ROOT, "jira_config.json")
# Dashboard : config propre à une tuile (identifiants distincts) fournie dans un dossier temporaire par exécution
_OV = os.environ.get("DASHBOARD_CONFIG_DIR")
if _OV and os.path.exists(os.path.join(_OV, "jira_config.json")):
    JIRA_CONFIG_FILE = os.path.join(_OV, "jira_config.json")

# Variables de configuration par défaut
config = {
    "base_url": "",
    "email": "",
    "api_token": "",
    "default_limit": 50
}


def load_config():
    """Charge la configuration depuis le fichier JSON"""
    global config
    try:
        if os.path.exists(JIRA_CONFIG_FILE):
            with open(JIRA_CONFIG_FILE, 'r', encoding='utf-8') as f:
                config = json.load(f)
                print(f"Configuration chargee depuis {JIRA_CONFIG_FILE}", file=sys.stderr, flush=True)
        else:
            print(f"ATTENTION: Fichier de configuration non trouve: {JIRA_CONFIG_FILE}", file=sys.stderr, flush=True)
    except Exception as e:
        print(f"ERREUR lors du chargement de la configuration: {e}", file=sys.stderr, flush=True)


def save_config():
    """Sauvegarde la configuration dans le fichier JSON (dossier cree si besoin, droits 600)"""
    try:
        os.makedirs(os.path.dirname(JIRA_CONFIG_FILE), exist_ok=True)
        with open(JIRA_CONFIG_FILE, 'w', encoding='utf-8') as f:
            json.dump(config, f, indent=2, ensure_ascii=False)
        try:
            os.chmod(JIRA_CONFIG_FILE, 0o600)
        except OSError:
            pass  # Windows : droits POSIX sans effet
        print(f"Configuration sauvegardee dans {JIRA_CONFIG_FILE}", file=sys.stderr, flush=True)
    except Exception as e:
        print(f"ERREUR lors de la sauvegarde de la configuration: {e}", file=sys.stderr, flush=True)


def _get_headers():
    return {
        "Authorization": f"Bearer {config['api_token']}",
        "Accept": "application/json",
        "Content-Type": "application/json"
    }


def _make_request(endpoint: str, method: str = "GET", params: dict = None, data: dict = None,
                  _retried: bool = False):
    if not ensure_config("Jira", config, save_config, "/rest/api/2/myself"):
        return {"error": "Jira non configure : saisir URL, email et token dans la fenetre d'authentification."}
    url = f"{config['base_url']}{endpoint}"
    headers = _get_headers()

    try:
        if method == "GET":
            response = requests.get(url, headers=headers, params=params, timeout=30)
        elif method == "POST":
            response = requests.post(url, headers=headers, json=data, timeout=30)
        elif method == "PUT":
            response = requests.put(url, headers=headers, json=data, timeout=30)
        elif method == "DELETE":
            response = requests.delete(url, headers=headers, timeout=30)
        else:
            raise ValueError(f"Methode HTTP non supportee: {method}")

        response.raise_for_status()
        if response.status_code == 204 or not response.content:
            return {"success": True, "message": "Operation reussie"}
        return response.json()
    except requests.exceptions.HTTPError as e:
        if (is_auth_status(e.response.status_code) and not _retried
                and reauthenticate("Jira", config, save_config, "/rest/api/2/myself", e.response.status_code)):
            return _make_request(endpoint, method, params, data, _retried=True)
        return {"error": f"Erreur HTTP {e.response.status_code}: {e.response.text}", "status_code": e.response.status_code}
    except Exception as e:
        return {"error": str(e)}

# Charger la configuration au démarrage du module
load_config()

# MC Server
mcp = FastMCP("jira-mcp-server", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)

@mcp.tool()
def jira_test_connection() -> str:
    """Teste la connexion à Jira et retourne l'utilisateur"""
    result = _make_request("/rest/api/2/myself")
    if "error" in result:
        return f"[ERREUR] {result['error']}"
    displayName = result.get('displayName', 'Unknown')
    email = result.get('emailAddress', 'N/A')
    return f"[OK] Connecte en tant que: {displayName} ({email})"

@mcp.tool()
def jira_search_issues(jql: str, maxResults: Optional[int] = None) -> str:
    """Recherche des tickets Jira avec une requête JQL

    Args:
        jql: Requête JQL (ex: 'assignee = currentUser() AND status = Open')
        maxResults: Nombre maximum de résultats (défaut: 50)

    Returns:
        JSON avec les détails des tickets trouvés
    """
    if maxResults is None:
        maxResults = config.get('default_limit', 50)

    # Demander tous les champs importants
    params = {
        "jql": jql,
        "maxResults": maxResults,
        "fields": "summary,status,priority,assignee,reporter,created,updated,issuetype,project,description,labels,components,fixVersions,resolution,duedate,timetracking,comment,attachment,subtasks,parent,resolutiondate"
    }

    result = _make_request("/rest/api/2/search", params=params)

    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)

    issues = result.get('issues', [])

    # Enrichir chaque ticket avec l'URL directe et formater les données
    enriched_issues = []
    for issue in issues:
        key = issue.get('key', '')
        fields = issue.get('fields', {})

        # Construire l'URL directe vers le ticket
        ticket_url = f"{config['base_url']}/browse/{key}" if key else ""

        # Extraire les labels
        labels = fields.get('labels', [])

        # Extraire les composants
        components = [comp.get('name', '') for comp in fields.get('components', [])]

        # Extraire les versions de correction
        fix_versions = [ver.get('name', '') for ver in fields.get('fixVersions', [])]

        # Extraire le temps estimé/passé
        time_tracking = fields.get('timetracking', {})
        time_estimate = time_tracking.get('originalEstimate', '')
        time_spent = time_tracking.get('timeSpent', '')

        # Extraire les commentaires et pièces jointes
        comments = fields.get('comment', {})
        comment_count = comments.get('total', 0) if isinstance(comments, dict) else 0

        attachments = fields.get('attachment', [])
        attachment_count = len(attachments) if isinstance(attachments, list) else 0

        # Extraire les sous-tâches
        subtasks = fields.get('subtasks', [])
        subtask_keys = [st.get('key', '') for st in subtasks] if isinstance(subtasks, list) else []

        # Extraire le parent (si c'est une sous-tâche)
        parent = fields.get('parent', {})
        parent_key = parent.get('key', '') if isinstance(parent, dict) else ''

        # Résolution
        resolution = fields.get('resolution', {})
        resolution_name = resolution.get('name', '') if resolution else ''
        resolution_date = fields.get('resolutiondate', '')

        enriched_issue = {
            "key": key,
            "id": issue.get('id', ''),
            "summary": fields.get('summary', ''),
            "status": fields.get('status', {}).get('name', ''),
            "priority": fields.get('priority', {}).get('name', ''),
            "assignee": fields.get('assignee', {}).get('displayName', 'Non assigné') if fields.get('assignee') else 'Non assigné',
            "reporter": fields.get('reporter', {}).get('displayName', ''),
            "created": fields.get('created', ''),
            "updated": fields.get('updated', ''),
            "type": fields.get('issuetype', {}).get('name', ''),
            "project": fields.get('project', {}).get('key', ''),
            "description": fields.get('description', '')[:200] if fields.get('description') else '',  # Limiter à 200 caractères
            "labels": labels,
            "components": components,
            "fixVersions": fix_versions,
            "resolution": resolution_name,
            "resolutionDate": resolution_date,
            "dueDate": fields.get('duedate', ''),
            "timeEstimate": time_estimate,
            "timeSpent": time_spent,
            "commentCount": comment_count,
            "attachmentCount": attachment_count,
            "subtasks": subtask_keys,
            "parent": parent_key,
            "_links": {
                "webui": ticket_url
            }
        }
        enriched_issues.append(enriched_issue)

    response = {
        "total": result.get('total', 0),
        "maxResults": maxResults,
        "startAt": result.get('startAt', 0),
        "issues": enriched_issues
    }

    return json.dumps(response, indent=2, ensure_ascii=False)

_epic_link_field_id = None


def _get_epic_link_field_id() -> Optional[str]:
    """Retourne l'id du champ personnalisé 'Epic Link' (mis en cache)"""
    global _epic_link_field_id
    if _epic_link_field_id:
        return _epic_link_field_id
    fields = _make_request("/rest/api/2/field")
    if isinstance(fields, list):
        for field in fields:
            if field.get('name') == 'Epic Link':
                _epic_link_field_id = field.get('id')
                break
    return _epic_link_field_id


@mcp.tool()
def jira_get_issue(issue_key: str) -> str:
    """Retourne tous les champs d'un ticket Jira, y compris le lien d'epic

    Args:
        issue_key: Clé du ticket (ex: SRXARCHI-459)

    Returns:
        JSON avec les champs bruts du ticket et la clé de l'epic rattachée
    """
    result = _make_request(f"/rest/api/2/issue/{issue_key}")
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)

    fields = result.get('fields', {})
    epic_field = _get_epic_link_field_id()
    response = {
        "key": result.get('key', ''),
        "epicLinkField": epic_field,
        "epicLink": fields.get(epic_field) if epic_field else None,
        "fields": fields
    }
    return json.dumps(response, indent=2, ensure_ascii=False)


@mcp.tool()
def jira_create_issue(
    project_key: str,
    summary: str,
    issue_type: str = "Story",
    description: Optional[str] = None,
    priority: Optional[str] = None,
    labels: Optional[list] = None,
    components: Optional[list] = None,
    epic_link: Optional[str] = None,
    assignee: Optional[str] = None
) -> str:
    """Crée un ticket Jira

    Args:
        project_key: Clé du projet (ex: SRXARCHI)
        summary: Résumé du ticket
        issue_type: Type du ticket (Story, Task, Bug, Epic...). Défaut: Story
        description: Description (syntaxe wiki Jira)
        priority: Nom de la priorité (ex: High, Medium)
        labels: Liste de labels
        components: Liste de noms de composants
        epic_link: Clé de l'epic de rattachement (ex: SRXARCHI-458)
        assignee: Nom d'utilisateur Jira de l'assigné

    Returns:
        JSON avec la clé et l'URL du ticket créé
    """
    fields = {
        "project": {"key": project_key},
        "summary": summary,
        "issuetype": {"name": issue_type}
    }
    if description:
        fields["description"] = description
    if priority:
        fields["priority"] = {"name": priority}
    if labels:
        fields["labels"] = labels
    if components:
        fields["components"] = [{"name": name} for name in components]
    if assignee:
        fields["assignee"] = {"name": assignee}
    if epic_link:
        epic_field = _get_epic_link_field_id()
        if not epic_field:
            return json.dumps({"error": "Champ 'Epic Link' introuvable dans cette instance Jira"}, ensure_ascii=False)
        fields[epic_field] = epic_link

    result = _make_request("/rest/api/2/issue", method="POST", data={"fields": fields})
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)

    key = result.get('key', '')
    return json.dumps({
        "key": key,
        "id": result.get('id', ''),
        "_links": {"webui": f"{config['base_url']}/browse/{key}"}
    }, indent=2, ensure_ascii=False)


@mcp.tool()
def jira_update_issue(
    issue_key: str,
    summary: Optional[str] = None,
    description: Optional[str] = None,
    priority: Optional[str] = None,
    labels: Optional[list] = None,
    epic_link: Optional[str] = None
) -> str:
    """Met à jour des champs d'un ticket Jira

    Args:
        issue_key: Clé du ticket (ex: SRXARCHI-460)
        summary: Nouveau résumé
        description: Nouvelle description (syntaxe wiki Jira)
        priority: Nouvelle priorité
        labels: Nouvelle liste de labels (remplace l'existante)
        epic_link: Clé de l'epic de rattachement
    """
    fields = {}
    if summary:
        fields["summary"] = summary
    if description:
        fields["description"] = description
    if priority:
        fields["priority"] = {"name": priority}
    if labels is not None:
        fields["labels"] = labels
    if epic_link:
        epic_field = _get_epic_link_field_id()
        if not epic_field:
            return json.dumps({"error": "Champ 'Epic Link' introuvable dans cette instance Jira"}, ensure_ascii=False)
        fields[epic_field] = epic_link
    if not fields:
        return json.dumps({"error": "Aucun champ a modifier"}, ensure_ascii=False)

    result = _make_request(f"/rest/api/2/issue/{issue_key}", method="PUT", data={"fields": fields})
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)
    return json.dumps({"key": issue_key, "updated": list(fields.keys())}, ensure_ascii=False)


@mcp.tool()
def jira_get_link_types() -> str:
    """Liste les types de liens entre tickets disponibles (Blocks, Relates...)

    Returns:
        JSON avec, pour chaque type, son nom et ses libellés sortant (outward) et entrant (inward)
    """
    result = _make_request("/rest/api/2/issueLinkType")
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)

    link_types = [
        {
            "id": lt.get('id', ''),
            "name": lt.get('name', ''),
            "inward": lt.get('inward', ''),
            "outward": lt.get('outward', '')
        }
        for lt in result.get('issueLinkTypes', [])
    ]
    return json.dumps(link_types, indent=2, ensure_ascii=False)


@mcp.tool()
def jira_link_issues(
    link_type: str,
    source_issue: str,
    target_issue: str,
    comment: Optional[str] = None
) -> str:
    """Crée un lien entre deux tickets Jira, lu « source <verbe sortant> target »

    Pour le type 'Blocks' : source "blocks" target
    (ex: source SRXARCHI-460, target SRXARCHI-461 : 460 bloque 461,
    donc 461 dépend de 460).

    Args:
        link_type: Nom du type de lien (voir jira_get_link_types, ex: Blocks)
        source_issue: Ticket qui porte le libellé sortant (ex: celui qui bloque)
        target_issue: Ticket qui porte le libellé entrant (ex: celui qui est bloqué)
        comment: Commentaire optionnel ajouté avec le lien
    """
    # Dans l'API Jira, inwardIssue est le ticket qui affiche le libellé sortant
    data = {
        "type": {"name": link_type},
        "inwardIssue": {"key": source_issue},
        "outwardIssue": {"key": target_issue}
    }
    if comment:
        data["comment"] = {"body": comment}

    result = _make_request("/rest/api/2/issueLink", method="POST", data=data)
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)
    return json.dumps({
        "linked": f"{source_issue} {link_type} {target_issue}"
    }, ensure_ascii=False)


@mcp.tool()
def jira_delete_link(link_id: str) -> str:
    """Supprime un lien entre tickets Jira

    Args:
        link_id: Id du lien (champ issuelinks[].id retourné par jira_get_issue)
    """
    result = _make_request(f"/rest/api/2/issueLink/{link_id}", method="DELETE")
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)
    return json.dumps({"deleted": link_id}, ensure_ascii=False)


@mcp.tool()
def jira_add_comment(issue_key: str, body: str) -> str:
    """Ajoute un commentaire à un ticket Jira

    Args:
        issue_key: Clé du ticket
        body: Texte du commentaire (syntaxe wiki Jira)
    """
    result = _make_request(f"/rest/api/2/issue/{issue_key}/comment", method="POST", data={"body": body})
    if "error" in result:
        return json.dumps({"error": result['error']}, ensure_ascii=False)
    return json.dumps({"key": issue_key, "commentId": result.get('id', '')}, ensure_ascii=False)


# Démarrage du serveur
if __name__ == "__main__":
    import argparse

    load_config()

    # Parser les arguments
    parser = argparse.ArgumentParser(description="Serveur MCP Jira")
    parser.add_argument("--transport", choices=["stdio", "sse"], default="stdio",
                        help="Type de transport (stdio ou sse/HTTP)")
    parser.add_argument("--port", type=int, default=None,
                        help="Port HTTP (si transport=sse)")
    parser.add_argument("--host", default="127.0.0.1",
                        help="Adresse d'ecoute (defaut: 127.0.0.1)")
    args = parser.parse_args()

    # Déterminer le port
    port = args.port or config.get("mcp_port", 8100)

    # Lancer le serveur
    if args.transport == "sse":
        print(f"[JIRA MCP] Demarrage en mode HTTP/SSE sur http://{args.host}:{port}", file=sys.stderr, flush=True)
        mcp.run(transport="sse", host=args.host, port=port)
    else:
        print(f"[JIRA MCP] Demarrage en mode STDIO", file=sys.stderr, flush=True)
        mcp.run()
