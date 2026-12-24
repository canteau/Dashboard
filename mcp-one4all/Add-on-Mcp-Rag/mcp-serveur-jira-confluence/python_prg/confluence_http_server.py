#!/usr/bin/env python3
"""
Serveur HTTP REST API pour Confluence
Expose les fonctionnalites Confluence via une API REST
Compatible avec Claude API, Copilot, Ollama et autres LLMs
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import json
import os
import re
import sys
from typing import Any, Dict
import requests as http_requests
import markdown

# Chemin du fichier de configuration (racine du projet = un niveau au-dessus)
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Ajouter le répertoire du script (python_prg/) pour importer core.utils (dans python_prg/core/utils/)
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from core.utils.url_parser import ConfluenceURLParser
CONFIG_FILE = os.path.join(PROJECT_ROOT, "config", "confluence_config.json")
# Fallback vers l'ancien emplacement pour rétrocompatibilité
if not os.path.exists(CONFIG_FILE):
    CONFIG_FILE = os.path.join(PROJECT_ROOT, "confluence_config.json")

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
                print(f"Configuration chargee depuis {CONFIG_FILE}")
        else:
            print(f"ATTENTION: Fichier de configuration non trouve: {CONFIG_FILE}")
    except Exception as e:
        print(f"ERREUR lors du chargement de la configuration: {e}")

def get_headers():
    """Retourne les headers HTTP pour l'authentification"""
    return {
        "Authorization": f"Bearer {config['api_token']}",
        "Accept": "application/json",
        "Content-Type": "application/json"
    }

def make_confluence_request(endpoint: str, method: str = "GET", params: dict = None, data: dict = None):
    """Effectue une requete a l'API Confluence"""
    url = f"{config['base_url']}{endpoint}"
    headers = get_headers()
    
    try:
        if method == "GET":
            response = http_requests.get(url, headers=headers, params=params)
        elif method == "POST":
            response = http_requests.post(url, headers=headers, json=data)
        elif method == "PUT":
            response = http_requests.put(url, headers=headers, json=data)
        elif method == "DELETE":
            response = http_requests.delete(url, headers=headers)
        else:
            raise ValueError(f"Methode HTTP non supportee: {method}")
        
        response.raise_for_status()
        
        if response.status_code == 204 or not response.content:
            return {"success": True, "message": "Operation reussie"}
        
        return response.json()
    except http_requests.exceptions.HTTPError as e:
        error_msg = f"Erreur HTTP {e.response.status_code}: {e.response.text}"
        return {"error": error_msg, "status_code": e.response.status_code}
    except Exception as e:
        return {"error": str(e)}


# ----- Jira configuration -------------------------------------------------

# Chemin vers la config Jira
JIRA_CONFIG_FILE = os.path.join(PROJECT_ROOT, "config", "jira_config.json")
# rétrocompatibilité
if not os.path.exists(JIRA_CONFIG_FILE):
    JIRA_CONFIG_FILE = os.path.join(PROJECT_ROOT, "jira_config.json")

jira_config = {
    "base_url": "",
    "email": "",
    "api_token": "",
    "default_limit": 50
}


def load_jira_config():
    """Charge la configuration Jira depuis le fichier JSON"""
    global jira_config
    try:
        if os.path.exists(JIRA_CONFIG_FILE):
            with open(JIRA_CONFIG_FILE, 'r', encoding='utf-8') as f:
                jira_config = json.load(f)
                print(f"Configuration Jira chargee depuis {JIRA_CONFIG_FILE}")
        else:
            print(f"ATTENTION: Fichier de configuration Jira non trouve: {JIRA_CONFIG_FILE}")
    except Exception as e:
        print(f"ERREUR lors du chargement de la configuration Jira: {e}")


def _get_jira_headers():
    return {
        "Authorization": f"Basic {jira_config['api_token']}",
        "Accept": "application/json",
        "Content-Type": "application/json"
    }


def _make_jira_request(endpoint: str, method: str = "GET", params: dict = None, data: dict = None):
    url = f"{jira_config['base_url']}{endpoint}"
    headers = _get_jira_headers()
    try:
        if method == "GET":
            response = http_requests.get(url, headers=headers, params=params)
        elif method == "POST":
            response = http_requests.post(url, headers=headers, json=data)
        elif method == "PUT":
            response = http_requests.put(url, headers=headers, json=data)
        elif method == "DELETE":
            response = http_requests.delete(url, headers=headers)
        else:
            raise ValueError(f"Methode HTTP non supportee: {method}")
        response.raise_for_status()
        if response.status_code == 204 or not response.content:
            return {"success": True, "message": "Operation reussie"}
        return response.json()
    except http_requests.exceptions.HTTPError as e:
        return {"error": f"Erreur HTTP {e.response.status_code}: {e.response.text}", "status_code": e.response.status_code}
    except Exception as e:
        return {"error": str(e)}

# Charger config Jira également
load_jira_config()

def markdown_to_html(markdown_text: str) -> str:
    """Convertit du markdown en HTML avec la bibliothèque markdown"""
    return markdown.markdown(
        markdown_text,
        extensions=['extra', 'codehilite', 'fenced_code', 'tables']
    )

# Creer l'application Flask
app = Flask(__name__)
CORS(app)

# Charger la configuration au demarrage
load_config()

# Les décorateurs @app.route définissent les endpoints HTTP de l'API REST
# Flask associe automatiquement chaque URL à sa fonction correspondante
# Syntaxe: @app.route('/chemin', methods=['GET', 'POST', ...])

@app.route('/health', methods=['GET'])
def health_check():
    """Endpoint de sante"""
    return jsonify({
        "status": "healthy",
        "service": "confluence-api",
        "confluence_configured": bool(config.get("api_token")),
        "jira_configured": bool(jira_config.get("api_token"))
    })

@app.route('/api/confluence/test', methods=['GET'])
def test_connection():
    """Teste la connexion a Confluence"""
    result = make_confluence_request("/rest/api/user/current")
    
    if "error" in result:
        return jsonify({
            "success": False,
            "error": result["error"]
        }), 500
    
    return jsonify({
        "success": True,
        "user": {
            "name": result.get('displayName', 'Unknown'),
            "email": result.get('email', 'N/A'),
            "type": result.get('type', 'N/A')
        }
    })

@app.route('/api/confluence/search', methods=['POST'])
def search():
    """Recherche du contenu dans Confluence"""
    data = request.json
    cql = data.get('cql')
    limit = data.get('limit', config["default_limit"])

    if not cql:
        return jsonify({"error": "Parametre 'cql' requis"}), 400

    params = {"cql": cql, "limit": limit}
    result = make_confluence_request("/rest/api/content/search", params=params)

    return jsonify(result)

@app.route('/api/confluence/page/<page_id>', methods=['GET'])
def get_page(page_id):
    """Recupere une page Confluence"""
    expand = request.args.get('expand', 'body.storage,version,space')
    result = make_confluence_request(f"/rest/api/content/{page_id}?expand={expand}")
    return jsonify(result)

@app.route('/api/confluence/spaces', methods=['GET'])
def list_spaces():
    """Liste tous les espaces Confluence"""
    limit = request.args.get('limit', config["default_limit"])
    params = {"limit": limit}
    result = make_confluence_request("/rest/api/space", params=params)
    return jsonify(result)

@app.route('/api/confluence/space/<space_key>', methods=['GET'])
def get_space(space_key):
    """Recupere les informations d'un espace"""
    result = make_confluence_request(f"/rest/api/space/{space_key}")
    return jsonify(result)

@app.route('/api/confluence/page', methods=['POST'])
def create_page():
    """Cree une nouvelle page"""
    data = request.json
    
    space_key = data.get('space_key')
    title = data.get('title')
    content = data.get('content')
    parent_id = data.get('parent_id')
    
    if not all([space_key, title, content]):
        return jsonify({"error": "Parametres requis: space_key, title, content"}), 400
    
    page_data = {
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
        page_data["ancestors"] = [{"id": parent_id}]
    
    result = make_confluence_request("/rest/api/content", method="POST", data=page_data)
    return jsonify(result)

@app.route('/api/confluence/page/<page_id>', methods=['PUT'])
def update_page(page_id):
    """Met a jour une page existante"""
    data = request.json
    
    title = data.get('title')
    content = data.get('content')
    version = data.get('version')
    
    if not all([title, content, version]):
        return jsonify({"error": "Parametres requis: title, content, version"}), 400
    
    page_data = {
        "version": {"number": version + 1},
        "title": title,
        "type": "page",
        "body": {
            "storage": {
                "value": content,
                "representation": "storage"
            }
        }
    }
    
    result = make_confluence_request(f"/rest/api/content/{page_id}", method="PUT", data=page_data)
    return jsonify(result)

@app.route('/api/confluence/page/<page_id>/children', methods=['GET'])
def get_page_children(page_id):
    """Recupere les pages enfants"""
    result = make_confluence_request(f"/rest/api/content/{page_id}/child/page")
    return jsonify(result)

@app.route('/api/confluence/space/<space_key>/pages', methods=['GET'])
def list_pages_in_space(space_key):
    """Liste toutes les pages d'un espace specifique"""
    limit = request.args.get('limit', config.get('default_limit', 25), type=int)
    expand = request.args.get('expand', 'version,space')

    params = {
        "spaceKey": space_key,
        "limit": limit,
        "expand": expand,
        "type": "page"
    }

    result = make_confluence_request("/rest/api/content", params=params)
    return jsonify(result)

@app.route('/api/confluence/space/search', methods=['POST'])
def search_space_by_name():
    """Recherche un espace par son nom avec recherche flexible"""
    data = request.json
    name_query = data.get('name_query')

    if not name_query:
        return jsonify({"error": "Parametre requis: name_query"}), 400

    # Recuperer tous les espaces
    params = {"limit": 500}
    result = make_confluence_request("/rest/api/space", params=params)

    if "error" in result:
        return jsonify(result), 500

    # Filtrer par nom avec recherche progressive par score
    import unicodedata
    from itertools import combinations

    def normalize(text):
        # Retirer les accents
        text = unicodedata.normalize('NFD', text)
        text = ''.join(char for char in text if unicodedata.category(char) != 'Mn')
        return text.lower().strip()

    matched_spaces_scored = []
    all_spaces_sample = []

    if "results" in result:
        query_normalized = normalize(name_query)
        query_words = [w for w in query_normalized.split() if len(w) > 1]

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

            # Score 100: Correspondance exacte
            if query_normalized in space_name_normalized:
                score = 100
                match_type = "exact"

            # Recherche dégressive dynamique : N mots, puis N-1, puis N-2, etc.
            elif len(query_words) > 0:
                num_words = len(query_words)

                # Essayer avec tous les mots d'abord (N)
                if all(word in space_name_normalized for word in query_words):
                    score = 90
                    match_type = f"all_{num_words}_words"

                # Puis essayer avec N-1, N-2, ... jusqu'à 1 mot
                else:
                    for n in range(num_words - 1, 0, -1):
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

            # Ajouter si match trouvé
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

        # Trier par score décroissant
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

    # Si aucun match, inclure échantillon pour debug
    if len(matched_spaces) == 0:
        response["debug"] = {
            "message": "Aucun espace trouvé. Voici un échantillon des espaces disponibles:",
            "sample_spaces": all_spaces_sample,
            "total_spaces": len(result.get("results", []))
        }

    return jsonify(response)

@app.route('/api/confluence/space/<space_key>/content', methods=['GET'])
def get_space_content(space_key):
    """Recupere tout le contenu d'un espace"""
    limit = request.args.get('limit', config.get('default_limit', 25), type=int)
    content_type = request.args.get('type', 'page')

    # Recuperer les infos de l'espace
    space_info = make_confluence_request(f"/rest/api/space/{space_key}")

    if "error" in space_info:
        return jsonify(space_info), 500

    # Recuperer le contenu
    params = {
        "spaceKey": space_key,
        "limit": limit,
        "type": content_type,
        "expand": "body.storage,version,space,ancestors"
    }

    content_result = make_confluence_request("/rest/api/content", params=params)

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

    return jsonify(combined_result)

@app.route('/api/confluence/space/<space_key>/search', methods=['POST'])
def search_pages_in_space(space_key):
    """Recherche des pages dans un espace specifique"""
    data = request.json
    search_query = data.get('search_query')
    limit = data.get('limit', config.get('default_limit', 25))

    if not search_query:
        return jsonify({"error": "Parametre requis: search_query"}), 400

    # Construire la requete CQL
    cql = f'type=page AND space="{space_key}" AND text~"{search_query}"'

    params = {
        "cql": cql,
        "limit": limit,
        "expand": "body.storage,version,space"
    }

    result = make_confluence_request("/rest/api/content/search", params=params)
    return jsonify(result)

@app.route('/api/confluence/parse-url', methods=['POST'])
def parse_confluence_url():
    """Parse une URL Confluence et execute l'action appropriee"""
    data = request.json
    url = data.get('url')
    action = data.get('action', 'auto')

    if not url:
        return jsonify({"error": "Parametre requis: url"}), 400

    # Utiliser le parser centralisé
    parse_result = ConfluenceURLParser.parse_url(url)

    # Vérifier si le parsing a échoué
    if not parse_result["success"]:
        return jsonify({
            "error": parse_result["error"],
            "url": url,
            "formats_supportes": ConfluenceURLParser.get_supported_formats()
        }), 400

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
        return jsonify(parsed_info)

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
            # Recuperer la page
            params = {"expand": "body.storage,version,space"}
            page_result = make_confluence_request(f"/rest/api/content/{page_id}", params=params)
            result["action"] = "get_page"
            result["data"] = page_result

    elif action == "list_pages":
        # Lister les pages de l'espace
        params = {
            "spaceKey": space_key,
            "limit": 50,
            "expand": "version,space",
            "type": "page"
        }
        pages_result = make_confluence_request("/rest/api/content", params=params)
        result["action"] = "list_pages"
        result["data"] = pages_result

    elif action == "get_space":
        # Recuperer les infos de l'espace
        space_result = make_confluence_request(f"/rest/api/space/{space_key}")
        if "error" not in space_result:
            # Recuperer aussi les pages
            params = {
                "spaceKey": space_key,
                "limit": 50,
                "expand": "version,space",
                "type": "page"
            }
            content_result = make_confluence_request("/rest/api/content", params=params)
            space_result["content"] = content_result
        result["action"] = "get_space"
        result["data"] = space_result

    else:
        return jsonify({
            "error": f"Action inconnue: {action}. Actions valides: auto, get_page, list_pages, get_space, parse_only"
        }), 400

    return jsonify(result)

@app.route('/api/file/create', methods=['POST'])
def create_file():
    """Cree un fichier local"""
    data = request.json
    filepath = data.get('filepath')
    content = data.get('content')
    
    if not filepath or content is None:
        return jsonify({"error": "Parametres requis: filepath, content"}), 400
    
    try:
        os.makedirs(os.path.dirname(filepath) or ".", exist_ok=True)
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        
        return jsonify({
            "success": True,
            "filepath": os.path.abspath(filepath),
            "size": os.path.getsize(filepath)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/file/read', methods=['POST'])
def read_file():
    """Lit un fichier local"""
    data = request.json
    filepath = data.get('filepath')
    
    if not filepath:
        return jsonify({"error": "Parametre requis: filepath"}), 400
    
    try:
        if not os.path.exists(filepath):
            return jsonify({"error": "Fichier non trouve"}), 404
        
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        return jsonify({
            "success": True,
            "filepath": filepath,
            "content": content,
            "size": os.path.getsize(filepath)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/file/list', methods=['GET'])
def list_files():
    """Liste les fichiers d'un repertoire"""
    directory = request.args.get('directory', '.')
    
    try:
        if not os.path.exists(directory):
            return jsonify({"error": "Repertoire non trouve"}), 404
        
        files = []
        for item in os.listdir(directory):
            full_path = os.path.join(directory, item)
            files.append({
                "name": item,
                "type": "directory" if os.path.isdir(full_path) else "file",
                "size": os.path.getsize(full_path) if os.path.isfile(full_path) else 0
            })
        
        return jsonify({"directory": directory, "files": files})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/confluence/create_page_from_file', methods=['POST'])
def create_page_from_file():
    """Cree une page Confluence depuis un fichier"""
    data = request.json
    
    filepath = data.get('filepath')
    space_key = data.get('space_key')
    title = data.get('title')
    parent_id = data.get('parent_id')
    
    if not all([filepath, space_key, title]):
        return jsonify({"error": "Parametres requis: filepath, space_key, title"}), 400
    
    try:
        if not os.path.exists(filepath):
            return jsonify({"error": "Fichier non trouve"}), 404
        
        with open(filepath, 'r', encoding='utf-8') as f:
            file_content = f.read()
        
        # Convertir selon le format
        if filepath.endswith('.md'):
            html_content = markdown_to_html(file_content)
        elif filepath.endswith('.html'):
            html_content = file_content
        else:
            html_content = f"<pre>{file_content}</pre>"
        
        # Creer la page
        page_data = {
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
            page_data["ancestors"] = [{"id": parent_id}]
        
        result = make_confluence_request("/rest/api/content", method="POST", data=page_data)
        
        if "error" in result:
            return jsonify(result), 500
        
        result["source_file"] = filepath
        return jsonify(result)
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# -----------------------------------------------------------------
#  Jira endpoints
# -----------------------------------------------------------------

@app.route('/api/jira/test', methods=['GET'])
def jira_test():
    """Teste la connexion a Jira"""
    result = _make_jira_request('/rest/api/3/myself')
    if 'error' in result:
        return jsonify({'success': False, 'error': result['error']}), 500
    return jsonify({'success': True, 'user': result})

@app.route('/api/jira/search', methods=['POST'])
def jira_search():
    """Recherche des tickets Jira via JQL"""
    data = request.json
    jql = data.get('jql')
    maxResults = data.get('maxResults', jira_config.get('default_limit', 50))
    if not jql:
        return jsonify({'error': "Parametre 'jql' requis"}), 400
    params = {'jql': jql, 'maxResults': maxResults}
    result = _make_jira_request('/rest/api/3/search', params=params)
    return jsonify(result)

@app.route('/api/confluence/config', methods=['GET'])
def get_config():
    """Recupere la configuration (token masque)"""
    safe_config = config.copy()
    if safe_config.get("api_token"):
        safe_config["api_token"] = "***" + safe_config["api_token"][-4:]
    return jsonify(safe_config)

@app.route('/api/confluence/config', methods=['POST'])
def update_config():
    """Met a jour la configuration"""
    global config
    data = request.json
    
    if "base_url" in data:
        config["base_url"] = data["base_url"]
    if "email" in data:
        config["email"] = data["email"]
    if "api_token" in data:
        config["api_token"] = data["api_token"]
    if "default_limit" in data:
        config["default_limit"] = data["default_limit"]
    
    try:
        with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
            json.dump(config, f, indent=2, ensure_ascii=False)
        return jsonify({"success": True, "message": "Configuration mise a jour"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/tools', methods=['GET'])
def list_tools():
    """Liste tous les outils disponibles"""
    tools = [
        {
            "name": "confluence_test",
            "description": "Teste la connexion a Confluence",
            "method": "GET",
            "endpoint": "/api/confluence/test"
        },
        {
            "name": "confluence_search",
            "description": "Recherche du contenu avec CQL",
            "method": "POST",
            "endpoint": "/api/confluence/search"
        },
        {
            "name": "confluence_get_page",
            "description": "Recupere une page par ID",
            "method": "GET",
            "endpoint": "/api/confluence/page/{page_id}"
        },
        {
            "name": "confluence_list_spaces",
            "description": "Liste tous les espaces",
            "method": "GET",
            "endpoint": "/api/confluence/spaces"
        },
        {
            "name": "confluence_create_page",
            "description": "Cree une nouvelle page",
            "method": "POST",
            "endpoint": "/api/confluence/page"
        },
        {
            "name": "confluence_update_page",
            "description": "Met a jour une page",
            "method": "PUT",
            "endpoint": "/api/confluence/page/{page_id}"
        },
        {
            "name": "file_create",
            "description": "Cree un fichier local",
            "method": "POST",
            "endpoint": "/api/file/create"
        },
        {
            "name": "file_read",
            "description": "Lit un fichier local",
            "method": "POST",
            "endpoint": "/api/file/read"
        },
        {
            "name": "file_list",
            "description": "Liste les fichiers d'un repertoire",
            "method": "GET",
            "endpoint": "/api/file/list"
        },
        {
            "name": "confluence_create_page_from_file",
            "description": "Cree une page Confluence depuis un fichier",
            "method": "POST",
            "endpoint": "/api/confluence/create_page_from_file"
        },
        {
            "name": "confluence_list_pages_in_space",
            "description": "Liste toutes les pages d'un espace specifique",
            "method": "GET",
            "endpoint": "/api/confluence/space/{space_key}/pages"
        },
        {
            "name": "confluence_search_space_by_name",
            "description": "Recherche un espace par son nom",
            "method": "POST",
            "endpoint": "/api/confluence/space/search"
        },
        {
            "name": "confluence_get_space_content",
            "description": "Recupere tout le contenu d'un espace",
            "method": "GET",
            "endpoint": "/api/confluence/space/{space_key}/content"
        },
        {
            "name": "confluence_search_pages_in_space",
            "description": "Recherche des pages dans un espace specifique",
            "method": "POST",
            "endpoint": "/api/confluence/space/{space_key}/search"
        },
        {
            "name": "jira_test",
            "description": "Teste la connexion a Jira",
            "method": "GET",
            "endpoint": "/api/jira/test"
        },
        {
            "name": "jira_search",
            "description": "Recherche des tickets Jira avec JQL",
            "method": "POST",
            "endpoint": "/api/jira/search"
        }
    ]

    return jsonify({"tools": tools, "count": len(tools)})

if __name__ == '__main__':
    print("=" * 60)
    print("   Serveur HTTP REST API Confluence")
    print("=" * 60)
    print()
    print("Serveur demarre sur http://localhost:5000")
    print()
    print("Endpoints disponibles:")
    print()
    print("  Systeme:")
    print("    GET  /health                             - Sante du serveur")
    print("    GET  /api/tools                          - Liste des outils")
    print()
    print("  Confluence:")
    print("    GET  /api/confluence/test                - Test de connexion")
    print("    POST /api/confluence/search              - Recherche")
    print("    GET  /api/confluence/page/{id}           - Recuperer une page")
    print("    POST /api/confluence/page                - Creer une page")
    print("    PUT  /api/confluence/page/{id}           - Modifier une page")
    print("    GET  /api/confluence/spaces              - Lister les espaces")
    print("    POST /api/confluence/space/search        - Rechercher un espace par nom")
    print("    GET  /api/confluence/space/{key}/pages   - Lister pages d'un espace")
    print("    GET  /api/confluence/space/{key}/content - Contenu complet d'un espace")
    print("    POST /api/confluence/space/{key}/search  - Chercher dans un espace")
    print("    POST /api/confluence/create_page_from_file - Page depuis fichier")
    print()
    print("  Jira:")
    print("    GET  /api/jira/test                      - Test de connexion a Jira")
    print("    POST /api/jira/search                    - Recherche de tickets Jira (JQL)")
    print("")
    print("  Fichiers:")
    print("    POST /api/file/create                    - Creer un fichier")
    print("    POST /api/file/read                      - Lire un fichier")
    print("    GET  /api/file/list                      - Lister fichiers")
    print()
    
    app.run(host='0.0.0.0', port=5000, debug=False)
