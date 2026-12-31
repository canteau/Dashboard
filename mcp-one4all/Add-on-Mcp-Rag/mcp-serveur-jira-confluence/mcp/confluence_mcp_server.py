#!/usr/bin/env python3
"""
Serveur MCP pour Confluence
Fournit des outils pour interagir avec l'API Confluence
Utilise fastMCP pour une syntaxe simplifiée
"""

import json
import mimetypes
import os
import re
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
import markdown

# Chemin du fichier de configuration (racine du projet = un niveau au-dessus)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Ajouter python_prg/ au PYTHONPATH pour importer les modules core
sys.path.insert(0, os.path.join(PROJECT_ROOT, 'python_prg'))
from core.utils.url_parser import ConfluenceURLParser
from auth_retry import authed_request, ensure_config, is_auth_status, reauthenticate
CONFIG_FILE = os.path.join(PROJECT_ROOT, "config", "confluence_config.json")
# Fallback vers l'ancien emplacement pour rétrocompatibilité
if not os.path.exists(CONFIG_FILE) and os.path.exists(os.path.join(PROJECT_ROOT, "confluence_config.json")):
    CONFIG_FILE = os.path.join(PROJECT_ROOT, "confluence_config.json")
# Dashboard : config propre à une tuile (identifiants distincts) fournie dans un dossier temporaire par exécution
_OV = os.environ.get("DASHBOARD_CONFIG_DIR")
if _OV and os.path.exists(os.path.join(_OV, "confluence_config.json")):
    CONFIG_FILE = os.path.join(_OV, "confluence_config.json")

# Variables globales pour la configuration
config = {
    "base_url": "",
    "email": "",
    "api_token": "",
    "default_limit": 25
}

def load_config():
    """Charge la configuration depuis le fichier JSON"""
    global config
    try:
        if os.path.exists(CONFIG_FILE):
            with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                config = json.load(f)
                print(f"Configuration chargee depuis {CONFIG_FILE}", file=sys.stderr, flush=True)
        else:
            print(f"ATTENTION: Fichier de configuration non trouve: {CONFIG_FILE}", file=sys.stderr, flush=True)
    except Exception as e:
        print(f"ERREUR lors du chargement de la configuration: {e}", file=sys.stderr, flush=True)

def save_config():
    """Sauvegarde la configuration dans le fichier JSON (dossier cree si besoin, droits 600)"""
    try:
        os.makedirs(os.path.dirname(CONFIG_FILE), exist_ok=True)
        with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
            json.dump(config, f, indent=2, ensure_ascii=False)
        try:
            os.chmod(CONFIG_FILE, 0o600)
        except OSError:
            pass  # Windows : droits POSIX sans effet
        print(f"Configuration sauvegardee dans {CONFIG_FILE}", file=sys.stderr, flush=True)
    except Exception as e:
        print(f"ERREUR lors de la sauvegarde de la configuration: {e}", file=sys.stderr, flush=True)

def get_headers():
    """Retourne les headers HTTP pour l'authentification"""
    return {
        "Authorization": f"Bearer {config['api_token']}",
        "Accept": "application/json",
        "Content-Type": "application/json",
        "X-Atlassian-Token": "no-check"
    }

def make_request(endpoint: str, method: str = "GET", params: dict = None, data: dict = None,
                 _retried: bool = False):
    """Effectue une requete a l'API Confluence"""
    if not ensure_config("Confluence", config, save_config, "/rest/api/space?limit=1"):
        return {"error": "Confluence non configure : saisir URL, email et token dans la fenetre d'authentification."}
    url = f"{config['base_url']}{endpoint}"
    headers = get_headers()

    try:
        if method == "GET":
            response = requests.get(url, headers=headers, params=params, timeout=30)
        elif method == "POST":
            # Utiliser json.dumps() + data= pour préserver le CDATA dans les blocs de code Confluence
            raw_data = json.dumps(data, ensure_ascii=False).encode('utf-8') if data is not None else None
            response = requests.post(url, headers=headers, data=raw_data, timeout=30)
        elif method == "PUT":
            # Utiliser json.dumps() + data= pour préserver le CDATA dans les blocs de code Confluence
            raw_data = json.dumps(data, ensure_ascii=False).encode('utf-8') if data is not None else None
            response = requests.put(url, headers=headers, data=raw_data, timeout=30)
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
                and reauthenticate("Confluence", config, save_config, "/rest/api/space?limit=1",
                                   e.response.status_code, {"X-Atlassian-Token": "no-check"})):
            return make_request(endpoint, method, params, data, _retried=True)
        error_msg = f"Erreur HTTP {e.response.status_code}: {e.response.text}"
        return {"error": error_msg, "status_code": e.response.status_code}
    except Exception as e:
        return {"error": str(e)}

def make_multipart_request(endpoint: str, file_path: str, comment: str = None, filename: str = None, minor_edit: bool = False):
    """Effectue une requete multipart pour uploader un fichier joint

    Args:
        endpoint: Endpoint Confluence (creation: .../child/attachment, remplacement: .../child/attachment/{id}/data)
        file_path: Chemin local du fichier
        comment: Commentaire optionnel
        filename: Nom a donner a la piece jointe (defaut: nom du fichier local)
        minor_edit: Marquer la nouvelle version comme modification mineure
    """
    url = f"{config['base_url']}{endpoint}"
    headers = {
        "Authorization": f"Bearer {config['api_token']}",
        "X-Atlassian-Token": "no-check"
    }

    try:
        mime_type, _ = mimetypes.guess_type(file_path)
        if mime_type is None:
            mime_type = "application/octet-stream"

        with open(file_path, "rb") as f:
            upload_name = filename or os.path.basename(file_path)
            files = {"file": (upload_name, f, mime_type)}
            data = {}
            if comment:
                data["comment"] = comment
            if minor_edit:
                data["minorEdit"] = "true"
            def send():  # fichier rembobine et en-tetes relus : token possiblement change par la popup
                f.seek(0)
                return requests.post(url, headers={
                    "Authorization": f"Bearer {config['api_token']}",
                    "X-Atlassian-Token": "no-check",
                }, files=files, data=data, timeout=30)

            response = authed_request("Confluence", config, save_config, "/rest/api/space?limit=1", send,
                                      {"X-Atlassian-Token": "no-check"})

        response.raise_for_status()

        if response.status_code == 204 or not response.content:
            return {"success": True, "message": "Operation reussie"}

        return response.json()
    except requests.exceptions.HTTPError as e:
        return {"error": f"Erreur HTTP {e.response.status_code}: {e.response.text}", "status_code": e.response.status_code}
    except Exception as e:
        return {"error": str(e)}

def find_attachment(page_id: str, filename: str):
    """Retourne la piece jointe de la page portant ce nom, ou None"""
    result = make_request(
        f"/rest/api/content/{page_id}/child/attachment",
        params={"filename": filename, "expand": "version,metadata,extensions"}
    )
    if not isinstance(result, dict) or "error" in result:
        return None
    results = result.get("results") or []
    return results[0] if results else None

def upload_or_replace(page_id: str, filepath: str, comment: str = None, filename: str = None):
    """Uploade un fichier sur une page : cree la piece jointe ou la remplace (nouvelle version)
    si une piece jointe du meme nom existe deja.

    Returns:
        (resultat_api, remplace) avec remplace=True si une version existante a ete mise a jour
    """
    name = filename or os.path.basename(filepath)
    existing = find_attachment(page_id, name)
    if existing:
        endpoint = f"/rest/api/content/{page_id}/child/attachment/{existing['id']}/data"
    else:
        endpoint = f"/rest/api/content/{page_id}/child/attachment"
    result = make_multipart_request(
        endpoint, file_path=filepath, comment=comment, filename=name, minor_edit=bool(existing)
    )
    return result, bool(existing)

def update_page_impl(page_id: str, title: str, content: str, version: Optional[int] = None) -> str:
    """Met a jour une page. Le numero de version est determine automatiquement
    (version courante + 1). Si 'version' est fourni, il sert de minimum.
    """
    content = _ensure_cdata(content)

    current = make_request(f"/rest/api/content/{page_id}", params={"expand": "version"})
    if "error" in current:
        return json.dumps(current, indent=2, ensure_ascii=False)
    new_version = current.get("version", {}).get("number", 0) + 1
    if version is not None:
        new_version = max(new_version, int(version))

    data = {
        "version": {"number": new_version},
        "title": title,
        "type": "page",
        "body": {
            "storage": {
                "value": content,
                "representation": "storage"
            }
        }
    }

    result = make_request(f"/rest/api/content/{page_id}", method="PUT", data=data)
    return json.dumps(result, indent=2, ensure_ascii=False)


def markdown_to_html(markdown_text: str) -> str:
    """Convertit du markdown en HTML avec la bibliothèque markdown"""
    return markdown.markdown(
        markdown_text,
        extensions=['extra', 'codehilite', 'fenced_code', 'tables']
    )

def _ensure_cdata(content: str) -> str:
    """S'assure que le contenu des blocs ac:plain-text-body est encapsulé dans CDATA.

    Confluence exige CDATA pour les macros de code (code, noformat, etc.) afin de
    préserver le contenu brut sans interprétation XML. Sans CDATA, le contenu des
    blocs est silencieusement supprimé lors de l'envoi via l'API REST.

    Cette fonction détecte automatiquement les balises <ac:plain-text-body> dont
    le contenu n'est pas encore dans un CDATA et les encapsule correctement.

    Args:
        content: Contenu HTML Confluence Storage Format

    Returns:
        Contenu avec les blocs ac:plain-text-body correctement encapsulés en CDATA
    """
    def wrap_in_cdata(match):
        inner = match.group(1)
        # Si déjà dans CDATA, ne pas double-encapsuler
        if inner.startswith('<![CDATA['):
            return f'<ac:plain-text-body>{inner}</ac:plain-text-body>'
        return f'<ac:plain-text-body><![CDATA[{inner}]]></ac:plain-text-body>'

    # Remplacer le contenu entre <ac:plain-text-body> et </ac:plain-text-body>
    # re.DOTALL pour matcher les blocs multi-lignes
    pattern = r'<ac:plain-text-body>(.*?)</ac:plain-text-body>'
    return re.sub(pattern, wrap_in_cdata, content, flags=re.DOTALL)

# Charger la configuration au démarrage du module
load_config()

# Créer le serveur fastMCP
# fastMCP génère automatiquement les schémas d'outils depuis les signatures de fonctions
mcp = FastMCP("confluence-mcp-server", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)

# Les décorateurs @mcp.tool() enregistrent automatiquement les fonctions comme outils MCP
# fastMCP génère automatiquement le schéma JSON depuis les type hints et docstrings

@mcp.tool()
def confluence_test_connection() -> str:
    """Teste la connexion a Confluence et affiche l'utilisateur connecte"""
    result = make_request("/rest/api/user/current")

    if "error" in result:
        return f"[ERREUR] Erreur de connexion: {result['error']}"

    user_name = result.get('displayName', 'Unknown')
    user_email = result.get('email', 'N/A')
    return f"[OK] Connecte en tant que: {user_name} ({user_email})"

@mcp.tool()
def file_create(filepath: str, content: str) -> str:
    """Cree un fichier local avec du contenu (texte, markdown, JSON, etc.)

    Args:
        filepath: Chemin du fichier a creer
        content: Contenu a ecrire dans le fichier
    """
    try:
        os.makedirs(os.path.dirname(filepath) or ".", exist_ok=True)

        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)

        abs_path = os.path.abspath(filepath)
        file_size = os.path.getsize(filepath)

        return f"[OK] Fichier cree: {abs_path}\nTaille: {file_size} octets"
    except Exception as e:
        return f"[ERREUR] Creation fichier: {str(e)}"

@mcp.tool()
def file_read(filepath: str) -> str:
    """Lit le contenu d'un fichier local

    Args:
        filepath: Chemin du fichier a lire
    """
    try:
        if not os.path.exists(filepath):
            return f"[ERREUR] Fichier non trouve: {filepath}"

        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()

        file_size = os.path.getsize(filepath)

        return f"Contenu de {filepath} ({file_size} octets):\n\n{content}"
    except Exception as e:
        return f"[ERREUR] Lecture fichier: {str(e)}"

@mcp.tool()
def file_list(directory: str = ".") -> str:
    """Liste les fichiers dans un repertoire

    Args:
        directory: Chemin du repertoire (defaut: repertoire courant)
    """
    try:
        if not os.path.exists(directory):
            return f"[ERREUR] Repertoire non trouve: {directory}"

        files = []
        for item in os.listdir(directory):
            full_path = os.path.join(directory, item)
            if os.path.isfile(full_path):
                size = os.path.getsize(full_path)
                files.append(f"[F] {item} ({size} octets)")
            else:
                files.append(f"[D] {item}/")

        if not files:
            return f"[INFO] Repertoire vide: {directory}"

        return f"Contenu de {directory}:\n\n" + "\n".join(files)
    except Exception as e:
        return f"[ERREUR] Listage: {str(e)}"

@mcp.tool()
def confluence_create_page_from_file(
    filepath: str,
    space_key: str,
    title: str,
    parent_id: Optional[str] = None
) -> str:
    """Cree une page Confluence a partir du contenu d'un fichier local

    Args:
        filepath: Chemin du fichier a lire
        space_key: Cle de l'espace ou creer la page
        title: Titre de la page Confluence
        parent_id: ID de la page parente (optionnel)
    """
    try:
        if not os.path.exists(filepath):
            return f"[ERREUR] Fichier non trouve: {filepath}"

        with open(filepath, 'r', encoding='utf-8') as f:
            file_content = f.read()

        # Convertir le contenu selon le format
        if filepath.endswith('.md'):
            html_content = markdown_to_html(file_content)
        elif filepath.endswith('.html'):
            html_content = file_content
        else:
            html_content = f"<pre>{file_content}</pre>"

        # S'assurer que les blocs de code sont correctement encapsulés en CDATA
        html_content = _ensure_cdata(html_content)

        # Creer la page Confluence
        data = {
            "type": "page",
            "title": title,
            "space": {"key": space_key},
            "body": {
                "storage": {
                    "value": html_content,
                    "representation": "storage"
                }
            }
        }

        if parent_id:
            data["ancestors"] = [{"id": parent_id}]

        result = make_request("/rest/api/content", method="POST", data=data)

        if "error" in result:
            return f"[ERREUR] Creation page: {result['error']}"

        page_url = f"{config['base_url']}/pages/viewpage.action?pageId={result['id']}"

        return f"[OK] Page Confluence creee!\n\nTitre: {result['title']}\nID: {result['id']}\nURL: {page_url}\nSource: {filepath}"

    except Exception as e:
        return f"[ERREUR] {str(e)}"

@mcp.tool()
def confluence_search(cql: str, limit: Optional[int] = None) -> str:
    """Recherche du contenu dans Confluence avec une requete CQL

    Args:
        cql: Requete CQL (ex: 'type=page AND space=DEV')
        limit: Nombre maximum de resultats (defaut: 25)
    """
    if limit is None:
        limit = config["default_limit"]

    params = {"cql": cql, "limit": limit}
    result = make_request("/rest/api/content/search", params=params)

    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_get_page(page_id: str, expand: str = "body.storage,version,space") -> str:
    """Recupere une page Confluence par son ID

    Args:
        page_id: ID de la page Confluence
        expand: Champs a etendre (ex: 'body.storage,version')
    """
    result = make_request(f"/rest/api/content/{page_id}?expand={expand}")
    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_list_spaces(limit: Optional[int] = None) -> str:
    """Liste tous les espaces Confluence accessibles

    Args:
        limit: Nombre maximum de resultats
    """
    if limit is None:
        limit = config["default_limit"]

    params = {"limit": limit}
    result = make_request("/rest/api/space", params=params)

    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_get_space(space_key: str) -> str:
    """Recupere les informations d'un espace Confluence

    Args:
        space_key: Cle de l'espace (ex: 'DEV', 'PROD')
    """
    result = make_request(f"/rest/api/space/{space_key}")
    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_create_page(
    space_key: str,
    title: str,
    content: str,
    parent_id: Optional[str] = None
) -> str:
    """Cree une nouvelle page dans Confluence

    Args:
        space_key: Cle de l'espace ou creer la page
        title: Titre de la page
        content: Contenu HTML de la page
        parent_id: ID de la page parente (optionnel)
    """
    # S'assurer que les blocs de code sont correctement encapsulés en CDATA
    content = _ensure_cdata(content)

    data = {
        "type": "page",
        "title": title,
        "space": {"key": space_key},
        "body": {
            "storage": {
                "value": content,
                "representation": "storage"
            }
        }
    }

    if parent_id:
        data["ancestors"] = [{"id": parent_id}]

    result = make_request("/rest/api/content", method="POST", data=data)
    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_update_page(
    page_id: str,
    title: str,
    content: str,
    version: Optional[int] = None
) -> str:
    """Met a jour une page Confluence existante

    Args:
        page_id: ID de la page a modifier
        title: Nouveau titre de la page
        content: Nouveau contenu HTML
        version: Optionnel. Le numero de version est determine automatiquement
                 (version courante + 1) ; ce parametre n'est conserve que pour compatibilite.
    """
    return update_page_impl(page_id, title, content, version)

@mcp.tool()
def confluence_move_page(page_id: str, parent_id: str) -> str:
    """Deplace une page sous une autre page du meme espace, sans recreer la page.

    Args:
        page_id: ID de la page a deplacer
        parent_id: ID de la nouvelle page parente
    """
    def result_json(result):
        return json.dumps(result, indent=2, ensure_ascii=False)

    if not all(value.isascii() and value.isdecimal() for value in (page_id, parent_id)):
        return result_json({"error": "Les identifiants doivent etre des nombres entiers."})
    if page_id == parent_id:
        return result_json({"error": "Une page ne peut pas etre son propre parent."})

    page = make_request(
        f"/rest/api/content/{page_id}",
        params={"expand": "body.storage,version,space,ancestors"}
    )
    if "error" in page:
        return result_json(page)
    parent = make_request(
        f"/rest/api/content/{parent_id}", params={"expand": "space,ancestors"}
    )
    if "error" in parent:
        return result_json(parent)

    if page.get("type") != "page" or parent.get("type") != "page":
        return result_json({"error": "La source et la destination doivent etre des pages."})
    page_space = page.get("space", {}).get("key")
    if not page_space or page_space != parent.get("space", {}).get("key"):
        return result_json({"error": "Le deplacement est limite aux pages du meme espace."})
    if any(str(ancestor.get("id")) == page_id for ancestor in parent.get("ancestors", [])):
        return result_json({"error": "La destination ne peut pas etre un descendant de la page."})
    ancestors = page.get("ancestors", [])
    if ancestors and str(ancestors[-1].get("id")) == parent_id:
        return result_json({"success": True, "message": "La page est deja sous ce parent."})

    try:
        title = page["title"]
        version = page["version"]["number"]
        storage = page["body"]["storage"]
        content = storage["value"]
        representation = storage["representation"]
    except (KeyError, TypeError):
        return result_json({"error": "La page source ne contient pas les informations necessaires au deplacement."})
    if not isinstance(version, int) or isinstance(version, bool) or version < 1:
        return result_json({"error": "Version de la page source invalide."})
    if not isinstance(title, str) or not isinstance(content, str) or representation != "storage":
        return result_json({"error": "Titre ou contenu de la page source invalide."})

    data = {
        "id": page_id,
        "type": "page",
        "title": title,
        "space": {"key": page_space},
        "version": {"number": version + 1},
        "ancestors": [{"id": parent_id}],
        "body": {"storage": {"value": content, "representation": "storage"}},
    }
    return result_json(make_request(f"/rest/api/content/{page_id}", method="PUT", data=data))

@mcp.tool()
def confluence_get_page_children(page_id: str) -> str:
    """Recupere les pages enfants d'une page donnee

    Args:
        page_id: ID de la page parente
    """
    result = make_request(f"/rest/api/content/{page_id}/child/page")
    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_list_pages_in_space(
    space_key: str,
    limit: Optional[int] = None,
    expand: str = "version,space"
) -> str:
    """Liste toutes les pages d'un espace Confluence specifique

    Args:
        space_key: Cle de l'espace (ex: 'SRX', 'DEV', 'PROD')
        limit: Nombre maximum de resultats (defaut: 25)
        expand: Champs a etendre (ex: 'body.storage,version,space')

    Exemple:
        Pour lister les pages de l'espace SRX:
        confluence_list_pages_in_space(space_key="SRX", limit=50)
    """
    if limit is None:
        limit = config["default_limit"]

    params = {
        "spaceKey": space_key,
        "limit": limit,
        "expand": expand,
        "type": "page"
    }

    result = make_request("/rest/api/content", params=params)
    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_search_space_by_name(name_query: str) -> str:
    """Recherche un espace Confluence par son nom (pas sa cle)

    Args:
        name_query: Nom ou partie du nom de l'espace (ex: 'IA Home', 'Espace IA')

    Exemple:
        Pour trouver l'espace "SRX - Espace IA Home":
        confluence_search_space_by_name(name_query="IA Home")

    Retourne la liste des espaces correspondants avec leur cle (key) et nom (name)
    """
    # Recuperer tous les espaces (ou un grand nombre)
    params = {"limit": 500}  # Limite elevee pour chercher dans tous les espaces
    result = make_request("/rest/api/space", params=params)

    if "error" in result:
        return json.dumps(result, indent=2, ensure_ascii=False)

    # Filtrer les espaces par nom avec recherche progressive par score
    matched_spaces_scored = []  # Liste avec scores
    all_spaces_sample = []  # Pour debug si aucun match

    if "results" in result:
        # Normaliser la requete: minuscules, retirer accents, etc.
        import unicodedata
        from itertools import combinations

        def normalize(text):
            # Retirer les accents
            text = unicodedata.normalize('NFD', text)
            text = ''.join(char for char in text if unicodedata.category(char) != 'Mn')
            return text.lower().strip()

        query_normalized = normalize(name_query)
        query_words = [w for w in query_normalized.split() if len(w) > 1]  # Filtrer mots > 1 caractère

        for space in result["results"]:
            space_name = space.get("name", "")
            space_name_normalized = normalize(space_name)

            # Garder un échantillon pour debug
            if len(all_spaces_sample) < 20:
                all_spaces_sample.append({
                    "key": space.get("key"),
                    "name": space.get("name")
                })

            score = 0
            match_type = None

            # Score 100: Correspondance exacte de la requête complète
            if query_normalized in space_name_normalized:
                score = 100
                match_type = "exact"

            # Recherche dégressive dynamique : N mots, puis N-1, puis N-2, etc.
            # Plus on a de mots matchés, meilleur est le score
            elif len(query_words) > 0:
                num_words = len(query_words)

                # Essayer avec tous les mots d'abord (N)
                if all(word in space_name_normalized for word in query_words):
                    score = 90
                    match_type = f"all_{num_words}_words"

                # Puis essayer avec N-1, N-2, ... jusqu'à 1 mot
                else:
                    # Parcourir de N-1 mots jusqu'à 1 mot
                    for n in range(num_words - 1, 0, -1):
                        # Calculer le score : plus on a de mots, plus le score est élevé
                        # Score = 90 - (10 * nombre_de_mots_manquants)
                        potential_score = 90 - (10 * (num_words - n))

                        # Tester toutes les combinaisons de n mots
                        for combo in combinations(query_words, n):
                            if all(word in space_name_normalized for word in combo):
                                score = potential_score
                                match_type = f"{n}_of_{num_words}_words"
                                break

                        # Si on a trouvé un match, on arrête
                        if score > 0:
                            break

            # Ajouter seulement si match trouvé
            if score > 0:
                matched_spaces_scored.append({
                    "space": {
                        "key": space.get("key"),
                        "name": space.get("name"),
                        "type": space.get("type"),
                        "_links": space.get("_links", {})
                    },
                    "score": score,
                    "match_type": match_type
                })

        # Trier par score décroissant (meilleurs résultats en premier)
        matched_spaces_scored.sort(key=lambda x: x["score"], reverse=True)

        # Convertir en format final
        matched_spaces = [
            {
                **item["space"],
                "match_type": item["match_type"],
                "score": item["score"]
            }
            for item in matched_spaces_scored
        ]

    response = {
        "query": name_query,
        "count": len(matched_spaces),
        "results": matched_spaces
    }

    # Si aucun match, inclure un échantillon d'espaces pour debug
    if len(matched_spaces) == 0:
        response["debug"] = {
            "message": "Aucun espace trouvé. Voici un échantillon des espaces disponibles:",
            "sample_spaces": all_spaces_sample,
            "total_spaces": len(result.get("results", []))
        }

    return json.dumps(response, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_get_space_content(
    space_key: str,
    limit: Optional[int] = None,
    content_type: str = "page"
) -> str:
    """Recupere tout le contenu d'un espace (pages, blogposts, etc.)

    Args:
        space_key: Cle de l'espace (ex: 'SRX')
        limit: Nombre maximum de resultats (defaut: 25)
        content_type: Type de contenu ('page', 'blogpost', 'attachment')

    Exemple:
        Pour recuperer toutes les pages de l'espace SRX avec details:
        confluence_get_space_content(space_key="SRX", limit=100)
    """
    if limit is None:
        limit = config["default_limit"]

    # D'abord recuperer les infos de l'espace
    space_info = make_request(f"/rest/api/space/{space_key}")

    if "error" in space_info:
        return json.dumps(space_info, indent=2, ensure_ascii=False)

    # Ensuite recuperer le contenu
    params = {
        "spaceKey": space_key,
        "limit": limit,
        "type": content_type,
        "expand": "body.storage,version,space,ancestors"
    }

    content_result = make_request("/rest/api/content", params=params)

    # Combiner les resultats
    combined_result = {
        "space": {
            "key": space_info.get("key"),
            "name": space_info.get("name"),
            "type": space_info.get("type"),
            "description": space_info.get("description")
        },
        "content": content_result
    }

    return json.dumps(combined_result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_search_pages_in_space(
    space_key: str,
    search_query: str,
    limit: Optional[int] = None
) -> str:
    """Recherche des pages dans un espace specifique avec un texte

    Args:
        space_key: Cle de l'espace (ex: 'SRX')
        search_query: Texte a rechercher dans les pages
        limit: Nombre maximum de resultats (defaut: 25)

    Exemple:
        Pour chercher "intelligence artificielle" dans l'espace SRX:
        confluence_search_pages_in_space(space_key="SRX", search_query="intelligence artificielle")
    """
    if limit is None:
        limit = config["default_limit"]

    # Construire la requete CQL
    cql = f'type=page AND space="{space_key}" AND text~"{search_query}"'

    params = {
        "cql": cql,
        "limit": limit,
        "expand": "body.storage,version,space"
    }

    result = make_request("/rest/api/content/search", params=params)
    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_update_config(
    base_url: Optional[str] = None,
    email: Optional[str] = None,
    api_token: Optional[str] = None,
    default_limit: Optional[int] = None
) -> str:
    """Met a jour la configuration du serveur (URL, token, etc.)

    Args:
        base_url: URL de base de Confluence
        email: Email de l'utilisateur
        api_token: Token API Confluence
        default_limit: Limite par defaut des resultats
    """
    global config

    if base_url is not None:
        config["base_url"] = base_url
    if email is not None:
        config["email"] = email
    if api_token is not None:
        config["api_token"] = api_token
    if default_limit is not None:
        config["default_limit"] = default_limit

    save_config()

    return "[OK] Configuration mise a jour et sauvegardee"

@mcp.tool()
def confluence_parse_url(
    url: str,
    action: str = "auto"
) -> str:
    """Parse une URL Confluence et execute l'action appropriee

    Args:
        url: URL Confluence complete (ex: https://confluence.example.com/spaces/SRXIA/pages/547956322/...)
        action: Action a effectuer:
            - "auto" (defaut): Detecte automatiquement (get_page si page_id present, sinon list_pages)
            - "get_page": Recupere la page specifique
            - "list_pages": Liste toutes les pages de l'espace
            - "get_space": Recupere les infos de l'espace
            - "parse_only": Retourne seulement les infos parsees sans faire de requete

    Exemples:
        URL d'une page:
        https://confluence.example.com/spaces/SRXIA/pages/547956322/SRX+-+Espace+IA+Home
        -> Extrait: space_key="SRXIA", page_id="547956322"

        URL d'un espace:
        https://confluence.example.com/spaces/SRXIA/overview
        -> Extrait: space_key="SRXIA"

        URL moderne:
        https://confluence.example.com/display/SRXIA/Page+Title
        -> Extrait: space_key="SRXIA"
    """
    # Utiliser le parser centralisé
    parse_result = ConfluenceURLParser.parse_url(url)

    # Vérifier si le parsing a échoué
    if not parse_result["success"]:
        return json.dumps({
            "error": parse_result["error"],
            "url": url,
            "formats_supportes": ConfluenceURLParser.get_supported_formats()
        }, indent=2, ensure_ascii=False)

    # Extraire les informations parsées
    space_key = parse_result["space_key"]
    page_id = parse_result["page_id"]
    url_type = parse_result["url_type"]

    # Information parsée (pour compatibilité avec l'ancienne structure)
    parsed_info = {
        "url": url,
        "url_type": url_type,
        "space_key": space_key,
        "page_id": page_id,
        "base_url": parse_result["base_url"]
    }

    # Si action = parse_only, retourner juste les infos
    if action == "parse_only":
        return json.dumps(parsed_info, indent=2, ensure_ascii=False)

    # Determiner l'action automatiquement si action = "auto"
    if action == "auto":
        if page_id:
            action = "get_page"
        else:
            action = "list_pages"

    # Executer l'action demandee
    result = {"parsed": parsed_info}

    if action == "get_page":
        if not page_id:
            result["error"] = "Aucun page_id trouve dans l'URL. Utilisez action='list_pages' pour lister les pages de l'espace."
        else:
            # Utiliser l'outil existant confluence_get_page
            page_result = confluence_get_page(page_id=page_id, expand="body.storage,version,space")
            result["action"] = "get_page"
            result["data"] = json.loads(page_result) if isinstance(page_result, str) else page_result

    elif action == "list_pages":
        # Utiliser l'outil existant confluence_list_pages_in_space
        pages_result = confluence_list_pages_in_space(space_key=space_key, limit=50)
        result["action"] = "list_pages"
        result["data"] = json.loads(pages_result) if isinstance(pages_result, str) else pages_result

    elif action == "get_space":
        # Utiliser l'outil existant confluence_get_space_content
        space_result = confluence_get_space_content(space_key=space_key, limit=50)
        result["action"] = "get_space"
        result["data"] = json.loads(space_result) if isinstance(space_result, str) else space_result

    else:
        result["error"] = f"Action inconnue: {action}. Actions valides: auto, get_page, list_pages, get_space, parse_only"

    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_get_config() -> str:
    """Recupere la configuration actuelle (masque le token)"""
    safe_config = config.copy()
    if safe_config.get("api_token"):
        safe_config["api_token"] = "***" + safe_config["api_token"][-4:]

    return json.dumps(safe_config, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_upload_image(
    page_id: str,
    filepath: str,
    comment: Optional[str] = None
) -> str:
    """Upload une image (ou tout fichier) comme piece jointe a une page Confluence.
    Si une piece jointe du meme nom existe deja, elle est remplacee (nouvelle version).

    Args:
        page_id: ID de la page Confluence cible
        filepath: Chemin local vers l'image (PNG, JPG, GIF, SVG, PDF, etc.)
        comment: Commentaire optionnel pour la piece jointe

    Retourne les details de la piece jointe ainsi que la macro XML pour l'inserer dans une page.
    """
    if not os.path.exists(filepath):
        return f"[ERREUR] Fichier non trouve: {filepath}"

    result, replaced = upload_or_replace(page_id, filepath, comment)

    if "error" in result:
        return f"[ERREUR] Upload image: {result['error']}"

    # Creation: {"results": [att]} ; remplacement (/data): l'objet attachment directement
    att = None
    if "results" in result and result["results"]:
        att = result["results"][0]
    elif "id" in result:
        att = result

    if att:
        att_id = att.get("id", "")
        att_title = att.get("title", "")
        att_media = att.get("metadata", {}).get("mediaType", "")
        att_size = att.get("extensions", {}).get("fileSize", "")
        att_version = att.get("version", {}).get("number", "")
        status = f"remplace (version {att_version})" if replaced else "uploade"
        return (
            f"[OK] Fichier {status} avec succes!\n\n"
            f"Nom: {att_title}\n"
            f"ID: {att_id}\n"
            f"Type MIME: {att_media}\n"
            f"Taille: {att_size} octets\n\n"
            f"Macro pour inserer l'image dans le contenu d'une page:\n"
            f'<ac:image><ri:attachment ri:filename="{att_title}" /></ac:image>'
        )

    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_list_attachments(page_id: str) -> str:
    """Liste toutes les pieces jointes d'une page Confluence

    Args:
        page_id: ID de la page Confluence

    Retourne la liste des pieces jointes avec leur id, nom, type MIME et taille.
    """
    result = make_request(
        f"/rest/api/content/{page_id}/child/attachment",
        params={"expand": "version,metadata,extensions"}
    )

    if "error" in result:
        return f"[ERREUR] Listage pieces jointes: {result['error']}"

    return json.dumps(result, indent=2, ensure_ascii=False)

@mcp.tool()
def confluence_delete_attachment(attachment_id: str) -> str:
    """Supprime une piece jointe d'une page Confluence

    Args:
        attachment_id: ID de la piece jointe (ex: 'att123456', visible via confluence_list_attachments)
    """
    result = make_request(f"/rest/api/content/{attachment_id}", method="DELETE")

    if "error" in result:
        return f"[ERREUR] Suppression piece jointe: {result['error']}"

    return f"[OK] Piece jointe {attachment_id} supprimee avec succes"

@mcp.tool()
def confluence_create_page_with_images(
    space_key: str,
    title: str,
    content: str,
    image_paths: list,
    parent_id: Optional[str] = None
) -> str:
    """Cree une page Confluence avec des images intégrees en une seule opération atomique.

    Workflow automatique:
    1. Crée la page avec le contenu fourni (les macros image peuvent déjà y figurer)
    2. Uploade chaque image comme pièce jointe sur la page créée
    3. Les images apparaissent automatiquement dans la page sans mise à jour supplémentaire

    Dans le contenu, référencez les images avec la macro Confluence standard:
      <ac:image><ri:attachment ri:filename="monimage.png" /></ac:image>
    ou avec un placeholder simplifié (remplacé automatiquement):
      {image:monimage.png}

    Args:
        space_key: Clé de l'espace (ex: 'SRX', 'DEV')
        title: Titre de la page
        content: Contenu HTML / Confluence Storage Format avec les macros image
        image_paths: Liste des chemins locaux vers les images à uploader (ex: ['/tmp/photo.png'])
        parent_id: ID de la page parente (optionnel)

    Exemple:
        confluence_create_page_with_images(
            space_key="DEV",
            title="Ma page avec images",
            content="<p>Voici une capture:</p><ac:image><ri:attachment ri:filename='capture.png' /></ac:image>",
            image_paths=["/home/user/capture.png"]
        )
    """
    # Remplacer les placeholders {image:nom_fichier} par la macro Confluence
    def replace_image_placeholders(text: str) -> str:
        return re.sub(
            r'\{image:([^}]+)\}',
            lambda m: f'<ac:image><ri:attachment ri:filename="{os.path.basename(m.group(1))}" /></ac:image>',
            text
        )

    processed_content = replace_image_placeholders(content)
    processed_content = _ensure_cdata(processed_content)

    # Vérifier les fichiers image avant de commencer
    missing = [p for p in image_paths if not os.path.exists(p)]
    if missing:
        return f"[ERREUR] Fichiers introuvables: {', '.join(missing)}"

    # Étape 1 : Créer la page
    data = {
        "type": "page",
        "title": title,
        "space": {"key": space_key},
        "body": {
            "storage": {
                "value": processed_content,
                "representation": "storage"
            }
        }
    }
    if parent_id:
        data["ancestors"] = [{"id": parent_id}]

    page_result = make_request("/rest/api/content", method="POST", data=data)

    if "error" in page_result:
        return f"[ERREUR] Création de la page: {page_result['error']}"

    page_id = page_result["id"]
    page_url = f"{config['base_url']}/pages/viewpage.action?pageId={page_id}"

    # Étape 2 : Uploader chaque image
    uploaded = []
    errors = []
    for path in image_paths:
        upload_result = make_multipart_request(
            f"/rest/api/content/{page_id}/child/attachment",
            file_path=path
        )
        if "error" in upload_result:
            errors.append(f"{os.path.basename(path)}: {upload_result['error']}")
        elif "results" in upload_result and upload_result["results"]:
            att = upload_result["results"][0]
            uploaded.append(f"{att.get('title', os.path.basename(path))} (id: {att.get('id', '?')})")
        else:
            uploaded.append(os.path.basename(path))

    # Résumé
    lines = [
        f"[OK] Page créée avec succès!",
        f"",
        f"Titre: {page_result['title']}",
        f"ID: {page_id}",
        f"URL: {page_url}",
        f"",
        f"Images uploadées ({len(uploaded)}/{len(image_paths)}):",
    ]
    for u in uploaded:
        lines.append(f"  ✓ {u}")
    if errors:
        lines.append(f"")
        lines.append(f"Erreurs upload ({len(errors)}):")
        for e in errors:
            lines.append(f"  ✗ {e}")

    return "\n".join(lines)


@mcp.tool()
def confluence_get_image_macro(
    filename: str,
    page_id: Optional[str] = None,
    alt_text: Optional[str] = None,
    width: Optional[int] = None,
    height: Optional[int] = None,
    border: bool = False,
    thumbnail: bool = False
) -> str:
    """Genere la macro Confluence Storage Format pour inserer une image dans une page

    A utiliser apres avoir uploade une image avec confluence_upload_image.
    Le code retourne peut etre copie dans le champ 'content' de confluence_create_page
    ou confluence_update_page.

    Args:
        filename: Nom du fichier de l'image (ex: 'screenshot.png')
        page_id: ID de la page ou se trouve l'image si differente de la page cible (optionnel)
        alt_text: Texte alternatif pour l'accessibilite (optionnel)
        width: Largeur d'affichage en pixels (optionnel)
        height: Hauteur d'affichage en pixels (optionnel)
        border: Afficher une bordure autour de l'image (defaut: False)
        thumbnail: Afficher en miniature cliquable (defaut: False)
    """
    params = []
    if alt_text:
        params.append(f'<ac:parameter ac:name="alt">{alt_text}</ac:parameter>')
    if width:
        params.append(f'<ac:parameter ac:name="width">{width}</ac:parameter>')
    if height:
        params.append(f'<ac:parameter ac:name="height">{height}</ac:parameter>')
    if border:
        params.append('<ac:parameter ac:name="border">true</ac:parameter>')
    if thumbnail:
        params.append('<ac:parameter ac:name="thumbnail">true</ac:parameter>')

    if page_id:
        ref = f'<ri:attachment ri:filename="{filename}"><ri:page ri:content-id="{page_id}" /></ri:attachment>'
    else:
        ref = f'<ri:attachment ri:filename="{filename}" />'

    if params:
        inner = "\n  ".join(params) + "\n  " + ref
        macro = f"<ac:image>\n  {inner}\n</ac:image>"
    else:
        macro = f"<ac:image>{ref}</ac:image>"

    return (
        f"Macro Confluence pour inserer '{filename}':\n\n"
        f"{macro}\n\n"
        "Copiez ce code dans le contenu HTML de votre page "
        "(parametre 'content' de confluence_create_page ou confluence_update_page)."
    )

# Outils complementaires : telechargement / remplacement d'images, mise a jour depuis fichier
# (module separe mcp/confluence_media_tools.py, enregistre sur la meme instance FastMCP)
try:
    from confluence_media_tools import register_media_tools
    register_media_tools(mcp, sys.modules[__name__])
except Exception as _e:
    print(f"ATTENTION: outils media non charges: {_e}", file=sys.stderr, flush=True)

# Point d'entrée principal
if __name__ == "__main__":
    import argparse

    load_config()

    # Parser les arguments
    parser = argparse.ArgumentParser(description="Serveur MCP Confluence")
    parser.add_argument("--transport", choices=["stdio", "sse"], default="stdio",
                        help="Type de transport (stdio ou sse/HTTP)")
    parser.add_argument("--port", type=int, default=None,
                        help="Port HTTP (si transport=sse)")
    parser.add_argument("--host", default="127.0.0.1",
                        help="Adresse d'ecoute (defaut: 127.0.0.1)")
    args = parser.parse_args()

    # Déterminer le port
    port = args.port or config.get("mcp_port", 8101)

    # Lancer le serveur
    if args.transport == "sse":
        print(f"[CONFLUENCE MCP] Demarrage en mode HTTP/SSE sur http://{args.host}:{port}", file=sys.stderr, flush=True)
        mcp.run(transport="sse", host=args.host, port=port)
    else:
        print(f"[CONFLUENCE MCP] Demarrage en mode STDIO", file=sys.stderr, flush=True)
        mcp.run()
