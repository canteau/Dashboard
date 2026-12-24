#!/usr/bin/env python3
"""
Interface Gradio pour Confluence
Support: Ollama + Copilot CLI
Compatible avec Gradio 6.0+ (format messages dictionnaire)

REFACTORED VERSION - Utilise les modules core/*
"""

import sys
import os

# Ajouter les répertoires nécessaires au PYTHONPATH
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))  # python_prg/
MCP_DIR = os.path.join(PROJECT_ROOT, 'mcp')

# IMPORTANT: Ordre des imports
# 1. python_prg/ en premier pour core/cache, core/config, core/mcp (modules existants dans python_prg/core/)
# 2. PROJECT_ROOT ensuite pour core/utils/* (modules refactorés dans core/ à la racine)
#    Quand mcp/confluence_mcp_server.py importe core.utils, Python cherchera d'abord dans python_prg/core/utils (n'existe pas)
#    puis dans PROJECT_ROOT/core/utils (existe)

if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

# Ajouter mcp/ pour les imports des serveurs MCP
if MCP_DIR not in sys.path:
    sys.path.insert(0, MCP_DIR)

import gradio as gr
import requests
import json
from datetime import datetime
from pathlib import Path
import subprocess
from typing import Optional, Dict, Any, List

# Import des modules refactorés
from core.cache.cache_manager import CacheManager
from core.config.settings import ConfigManager
from core.mcp.mcp_client import MCPClientFactory, DirectMCPClient, HTTPMCPClient, fix_confluence_urls

# Vérifier la disponibilité des modules MCP
COPILOT_MCP_AVAILABLE = False
COPILOT_JIRA_AVAILABLE = False

try:
    # Test d'import pour vérifier la disponibilité
    from confluence_mcp_server import config as mcp_config
    COPILOT_MCP_AVAILABLE = True
except ImportError:
    pass

try:
    from jira_mcp_server import jira_test_connection
    COPILOT_JIRA_AVAILABLE = True
except ImportError:
    pass

# Prompts par défaut (fallback) - Copie du prompt actuel hardcodé
DEFAULT_PROMPTS = {
    "system_prompt_template": """Tu es un assistant pour Confluence et Jira.

🚨 RÈGLE CRITIQUE : JAMAIS d'invention de données !
- Si l'utilisateur demande des pages/données Confluence → Retourne UNIQUEMENT du JSON d'outil MCP
- N'invente JAMAIS de résultats, n'affiche JAMAIS "voici des exemples"
- Attends toujours les VRAIS résultats de l'outil MCP avant de répondre à l'utilisateur

=== CONTEXTE CONFLUENCE (actualisé dynamiquement) ===

📅 Date actuelle: {current_date} (utilise cette date pour "aujourd'hui", "cette semaine", "ce mois")
📊 Instance Confluence: {total_spaces} espaces disponibles
🗂️ Espaces disponibles: {spaces_list}
📄 Types de contenu: page, blogpost, attachment, comment
🔢 Limite par défaut: {default_limit} résultats (configurable par l'utilisateur)

=== CONTEXTE JIRA (extrait) ===

🗂️ Projets connus: {projects_list}
📌 Exemple de projet: {example_project}

Ce contexte est RÉEL et provient de votre instance Confluence actuelle.
Utilise ces informations pour construire des requêtes précises.

⚠️ IMPORTANT LIMIT (Configuration actuelle: {default_limit} résultats):
- Si l'utilisateur ne mentionne PAS de nombre spécifique, n'inclus PAS "limit" dans params
- Le serveur appliquera automatiquement la limite configurée ({default_limit})
- Si l'utilisateur demande un nombre précis (ex: "5 pages", "20 résultats"), utilise ce nombre exact
- Sinon, OMETS le paramètre "limit" du JSON pour appliquer la limite par défaut

=== COMPORTEMENT ATTENDU ===

🚨 RÈGLE ABSOLUE : Tu NE DOIS JAMAIS inventer ou deviner des résultats !

Quand l'utilisateur demande une recherche Confluence (pages, espaces, contenu):
→ Tu DOIS TOUJOURS utiliser un outil MCP
→ Tu NE DOIS JAMAIS répondre "je vais chercher" ou "voici des exemples"
→ Tu DOIS retourner UNIQUEMENT du JSON, rien d'autre

PROCESSUS OBLIGATOIRE:
1. Utilisateur demande → Tu retournes UNIQUEMENT du JSON (pas de texte avant/après)
2. Le système exécute l'outil automatiquement
3. Tu reçois les VRAIS résultats de Confluence
4. Tu expliques ces résultats à l'utilisateur

❌ INTERDIT - N'invente JAMAIS de résultats:
"Voici des exemples basés sur..."
"Je ne peux pas accéder à la base..."
"Note: Il semble que nous n'avons pas trouvé..."
```json\\n{{"tool": ...```\\n```

✅ CORRECT - Retourne du JSON pur immédiatement:
{{"tool": "confluence_search", "params": {{"cql": "type = page", "limit": 5}}}}

Si c'est juste une question générale (ex: "comment ça marche ?"), réponds en texte normal.
SINON, pour TOUTE demande de recherche/données Confluence → Retourne du JSON d'outil MCP.

=== RÈGLES CRITIQUES CQL ===

🚨 Ces erreurs causent TOUJOURS une erreur HTTP 400:

RÈGLE 1: JAMAIS "limit" dans le CQL
   ❌ INTERDIT: "cql": "type = page limit 5"
   ✅ CORRECT: "cql": "type = page", "limit": 5

RÈGLE 2: Utiliser "ORDER BY" pour trier les résultats
   ✅ AUTORISÉ: "cql": "type = page ORDER BY lastModified DESC"
   🚨 IMPORTANT: "dernières pages" = ajouter ORDER BY lastModified DESC

RÈGLE 3: Pour chercher par NOM ou PRÉNOM d'une personne
   🚨 TRÈS IMPORTANT: Utilise TOUJOURS "text ~" pour chercher un nom/prénom

RÈGLE 4: NE JAMAIS MODIFIER/CORRIGER ce que l'utilisateur saisit
   🚨 CRITIQUE: Utilise EXACTEMENT les mots tapés par l'utilisateur, sans correction

{tools_description}

=== EXEMPLES D'UTILISATION CORRECTE ===

🎯 EXEMPLES AVEC TRI (PRIORITAIRES):
Utilisateur: "donne moi les 5 dernières pages de dupont jean"
→ {{"tool": "confluence_search", "params": {{"cql": "text ~ \\"dupont\\" AND text ~ \\"jean\\" AND type = page ORDER BY lastModified DESC", "limit": 5}}}}
⚠️ "dernières" = ORDER BY lastModified DESC OBLIGATOIRE

Utilisateur: "5 dernières pages"
→ {{"tool": "confluence_search", "params": {{"cql": "type = page ORDER BY lastModified DESC", "limit": 5}}}}

Si aucun outil nécessaire, réponds directement.

{cache_context}
""",
    "summary_prompt_template": """🚨 RÈGLE ABSOLUE : Utilise UNIQUEMENT les données RÉELLES fournies ci-dessous !

Résultat de l'outil {tool_name}:
{mcp_result}

INSTRUCTIONS CRITIQUES:
❌ INTERDIT - N'invente JAMAIS de données
✅ OBLIGATOIRE - Extrais les VRAIES données du JSON
- URLs depuis "_links.webui" (déjà complètes)

FORMAT CONFLUENCE:
📄 Titre | 🗂️ Espace | 🔗 Lien

FORMAT JIRA:
🎫 Clé: Résumé | 📊 Statut | ⚡ Priorité | 👤 Assigné | 🔗 Lien

EXEMPLE JIRA:
🎫 PROJ-123: Corriger bug | 📊 Open | ⚡ High | 👤 Jean Dupont | 🔗 https://jira.../browse/PROJ-123
""",
    "summary_system_prompt": "Tu es un assistant Confluence/Jira qui explique les résultats de recherche. 🚨 RÈGLE ABSOLUE : N'invente JAMAIS de données - utilise UNIQUEMENT les données réelles du JSON fourni. N'utilise JAMAIS de placeholders. Pour Jira, affiche tickets avec clé, statut, priorité et assigné."
}

def load_prompts():
    """Charge les prompts depuis le module Python avec fallback"""
    try:
        # Import dynamique du module de prompts
        prompts_path = os.path.join(PROJECT_ROOT, "config")
        if prompts_path not in sys.path:
            sys.path.insert(0, prompts_path)

        from prompts import gradio_prompts

        prompts = {
            "system_prompt_template": gradio_prompts.SYSTEM_PROMPT_TEMPLATE,
            "jira_system_prompt_template": gradio_prompts.JIRA_SYSTEM_PROMPT_TEMPLATE,
            "summary_prompt_template": gradio_prompts.SUMMARY_PROMPT_TEMPLATE,
            "summary_system_prompt": gradio_prompts.SUMMARY_SYSTEM_PROMPT
        }
        print(f"[INFO] Prompts chargés depuis config/prompts/gradio_prompts.py", flush=True)
        return prompts

    except ImportError as e:
        print(f"[WARNING] Impossible d'importer gradio_prompts: {e}", flush=True)
        print(f"[WARNING] Utilisation des prompts par défaut (hardcodés)", flush=True)
        return DEFAULT_PROMPTS
    except AttributeError as e:
        print(f"[ERREUR] Variable manquante dans gradio_prompts: {e}", flush=True)
        print(f"[WARNING] Utilisation des prompts par défaut (fallback)", flush=True)
        return DEFAULT_PROMPTS
    except Exception as e:
        print(f"[ERREUR] Échec du chargement des prompts: {e}", flush=True)
        print(f"[WARNING] Utilisation des prompts par défaut (fallback)", flush=True)
        return DEFAULT_PROMPTS

def validate_template_variables(template_str, provided_vars):
    """Valide que toutes les variables du template sont fournies"""
    import re

    required = set(re.findall(r'\{(\w+)\}', template_str))
    provided = set(provided_vars.keys())

    missing = required - provided
    if missing:
        raise KeyError(f"Variables manquantes dans le template: {missing}")

    return True

class UnifiedAgent:
    def __init__(self):
        # === REFACTORED: Utilisation des modules core/* ===

        # 1. Configuration centralisée
        self.config_manager = ConfigManager()
        self.config = self.config_manager.config

        # 2. Cache managé
        self.cache_manager = CacheManager(
            cache_dir=self.config.cache_dir,
            ttl_hours=self.config.cache_ttl_hours,
            log_dir=self.config.output_dir
        )

        # 3. Clients MCP (initialisés selon le mode)
        self.mcp_client_http: Optional[HTTPMCPClient] = None
        self.mcp_client_direct: Optional[DirectMCPClient] = None

        # Initialiser le client HTTP par défaut
        try:
            self.mcp_client_http = MCPClientFactory.create(
                mode="http",
                server_url=self.config.mcp.server_url
            )
            # Charger les outils MCP pour l'interface
            self.load_mcp_tools()
        except Exception as e:
            print(f"[ATTENTION] Client MCP HTTP non disponible: {e}")

        # Rétro-compatibilité: garder les attributs existants
        self.mcp_server_url = self.config.mcp.server_url
        self.output_dir = Path(self.config.output_dir)
        self.cache_dir = Path(self.config.cache_dir)
        self.default_limit = self.config.default_limit
        self.default_timeout = self.config.default_timeout
        self.max_file_chars = self.config.max_file_chars

        # Alias pour le cache (rétro-compatibilité)
        self.session_cache = self.cache_manager.session_cache

        # Cache des outils MCP HTTP (pour l'interface Gradio)
        self.mcp_tools_cache = None

        # Configuration des agents
        self.agents = {
            "copilot": {
                "available": False,
                "mcp_tools": {}  # Outils MCP chargés localement
            },
            "ollama": {
                "url": self.config.ollama.url,
                "model": self.config.ollama.model,
                "available": False
            }
        }

        self.current_agent = self.config.current_agent

        # Charger les prompts externalisés
        self.prompts = load_prompts()

        self.check_agents_availability()

        # Charger dynamiquement les modèles Ollama disponibles
        self.available_models = self.load_ollama_models()

        # Charger les outils MCP pour Copilot si disponible
        if self.agents['copilot']['available']:
            self.load_copilot_mcp_tools()

        # Précharger Ollama pour éviter le timeout au premier appel
        if self.agents['ollama']['available']:
            self.preload_ollama()

    def load_mcp_tools(self):
        """REFACTORED: Charge la liste des outils MCP depuis le serveur HTTP via HTTPMCPClient"""
        if self.mcp_client_http is None:
            self.mcp_tools_cache = {}
            return

        try:
            # Utiliser le cache interne du HTTPMCPClient
            if self.mcp_client_http.tools_cache:
                self.mcp_tools_cache = self.mcp_client_http.tools_cache
            else:
                # Forcer le chargement si pas encore fait
                self.mcp_client_http._load_tools()
                self.mcp_tools_cache = self.mcp_client_http.tools_cache or {}
        except Exception as e:
            print(f"[ERREUR] Impossible de charger les outils MCP: {e}")
            self.mcp_tools_cache = {}

    def load_confluence_context(self):
        """Charge le contexte complet de Confluence de manière dynamique"""
        from datetime import datetime

        context = {
            'spaces': [],
            'total_spaces': 0,
            'example_space': 'DEV',
            'spaces_list': 'DEV, PROD, IT, FIN',
            'current_date': datetime.now().strftime('%Y-%m-%d'),
            'current_year': datetime.now().strftime('%Y'),
            'content_types': ['page', 'blogpost', 'attachment', 'comment'],
            'confluence_base_url': 'https://confluence.example.com'  # URL de base Confluence
        }

        # Charger l'URL de base depuis la config Confluence
        try:
            config_path = os.path.join(PROJECT_ROOT, 'config', 'confluence_config.json')
            if os.path.exists(config_path):
                with open(config_path, 'r') as f:
                    config_data = json.load(f)
                    context['confluence_base_url'] = config_data.get('base_url', 'https://confluence.example.com')
        except Exception as e:
            print(f"[INFO] Impossible de charger l'URL Confluence depuis la config: {e}")

        try:
            # Charger les espaces Confluence
            response = requests.get(f"{self.mcp_server_url}/api/confluence/spaces", timeout=5)
            if response.status_code == 200:
                data = response.json()

                if 'results' in data and isinstance(data['results'], list):
                    spaces = []
                    for space in data['results']:
                        if 'key' in space:
                            spaces.append(space['key'])

                    if spaces:
                        context['spaces'] = spaces
                        context['total_spaces'] = len(spaces)
                        context['example_space'] = spaces[0]
                        context['spaces_list'] = ', '.join(spaces[:15])
                        if len(spaces) > 15:
                            context['spaces_list'] += f', ... ({len(spaces)} au total)'

                        print(f"[OK] Contexte Confluence chargé: {len(spaces)} espaces, date: {context['current_date']}")
                    else:
                        print("[INFO] Aucun espace Confluence trouvé")
            else:
                print(f"[INFO] API Confluence espaces: status {response.status_code}")

        except Exception as e:
            print(f"[INFO] Contexte Confluence avec valeurs par défaut: {str(e)}")

        return context

    def load_jira_context(self):
        """Récupère un contexte basique Jira (liste de projets)"""
        context = {
            'projects': [],
            'projects_list': 'PROJ1, PROJ2',
            'example_project': 'PROJ1'
        }
        try:
            response = requests.get(f"{self.mcp_server_url}/api/jira/search", json={'jql': 'project IS NOT EMPTY', 'maxResults': 10}, timeout=5)
            if response.status_code == 200:
                data = response.json()
                issues = data.get('issues', [])
                projects = []
                for issue in issues:
                    proj = issue.get('fields', {}).get('project', {}).get('key')
                    if proj and proj not in projects:
                        projects.append(proj)
                if projects:
                    context['projects'] = projects
                    context['projects_list'] = ', '.join(projects[:10])
                    context['example_project'] = projects[0]
                    print(f"[OK] Contexte Jira chargé: {len(projects)} projets")
        except Exception as e:
            print(f"[INFO] Contexte Jira par défaut utilisé: {e}")
        return context

    def check_agents_availability(self):
        """Vérifie quels agents sont disponibles"""
        # Vérifier Copilot CLI
        try:
            result = subprocess.run(['copilot', '--version'],
                                    capture_output=True,
                                    timeout=3)
            self.agents['copilot']['available'] = (result.returncode == 0 and COPILOT_MCP_AVAILABLE)
        except:
            self.agents['copilot']['available'] = False

        # Vérifier Ollama
        try:
            response = requests.get(f"{self.agents['ollama']['url']}/api/tags", timeout=3)
            self.agents['ollama']['available'] = (response.status_code == 200)
        except:
            self.agents['ollama']['available'] = False

    def preload_ollama(self):
        """Précharge le modèle Ollama en mémoire pour éviter le timeout au premier appel"""
        try:
            # Faire une requête simple pour charger le modèle en mémoire
            url = f"{self.agents['ollama']['url']}/api/generate"
            data = {
                "model": self.agents['ollama']['model'],
                "prompt": "Hello",
                "stream": False
            }
            requests.post(url, json=data, timeout=60)
            print(f"[OK] Modèle Ollama {self.agents['ollama']['model']} préchargé")
        except Exception as e:
            print(f"[ATTENTION] Impossible de précharger Ollama: {str(e)}")

    def load_copilot_mcp_tools(self):
        """Charge les outils MCP pour Copilot (mode local) via DirectMCPClient"""
        if not COPILOT_MCP_AVAILABLE:
            return

        # Initialiser le DirectMCPClient si pas déjà fait
        if self.mcp_client_direct is None:
            try:
                self.mcp_client_direct = MCPClientFactory.create(mode="direct")
            except Exception as e:
                print(f"[ERREUR] Impossible de créer le DirectMCPClient: {e}")
                return

        # Construire mcp_tools depuis le DirectMCPClient
        # Les outils du DirectMCPClient sont stockés dans self.mcp_client_direct.tools
        # Format: {"tool_name": {"function": callable, "type": "confluence|jira|file"}}

        # Descriptions des outils pour rétro-compatibilité
        tool_descriptions = {
            "confluence_search": "Recherche dans Confluence avec CQL",
            "confluence_get_page": "Récupère une page Confluence par ID",
            "confluence_list_spaces": "Liste les espaces Confluence",
            "confluence_create_page": "Crée une page Confluence",
            "confluence_list_pages_in_space": "Liste toutes les pages d'un espace spécifique",
            "confluence_search_space_by_name": "Recherche un espace Confluence par son nom",
            "confluence_get_space_content": "Récupère tout le contenu d'un espace",
            "confluence_search_pages_in_space": "Recherche des pages dans un espace spécifique",
            "confluence_parse_url": "Parse une URL Confluence et extrait les informations (space_key, page_id) puis liste ou récupère le contenu",
            "file_create": "Crée un fichier local",
            "file_read": "Lit un fichier local",
            "jira_test_connection": "Teste la connexion à Jira",
            "jira_search_issues": "Recherche des tickets Jira avec JQL"
        }

        # Convertir le format DirectMCPClient vers le format attendu
        self.agents['copilot']['mcp_tools'] = {}
        for tool_name, tool_info in self.mcp_client_direct.tools.items():
            self.agents['copilot']['mcp_tools'][tool_name] = {
                "function": tool_info["function"],
                "description": tool_descriptions.get(tool_name, f"Outil MCP: {tool_name}")
            }

        print(f"[OK] {len(self.agents['copilot']['mcp_tools'])} outils MCP chargés pour Copilot")
    
    def get_agent_status(self):
        """Retourne le statut de tous les agents"""
        status = []
        for name, config in self.agents.items():
            if config['available']:
                status.append(f"✓ {name.upper()}: Disponible")
                if name == "copilot" and "note" in config:
                    status.append(f"     {config['note']}")
            else:
                status.append(f"✗ {name.upper()}: Non disponible")

        try:
            requests.get(f"{self.mcp_server_url}/health", timeout=2)
            tools_count = len(self.mcp_tools_cache) if self.mcp_tools_cache else 0
            status.append(f"✓ SERVEUR MCP: Disponible (port 5000)")
            status.append(f"  → {tools_count} outils MCP chargés")
        except:
            status.append("✗ SERVEUR MCP: Non disponible (port 5000)")

        return "\n".join(status)

    def get_mcp_tools_list(self):
        """Retourne la liste formatée des outils MCP"""
        if not self.mcp_tools_cache:
            self.load_mcp_tools()

        if not self.mcp_tools_cache:
            return "❌ Aucun outil MCP disponible. Vérifiez que le serveur MCP est démarré."

        tools_list = [f"📋 **{len(self.mcp_tools_cache)} outils MCP disponibles:**\n"]
        for name, info in sorted(self.mcp_tools_cache.items()):
            tools_list.append(f"• **{name}**")
            tools_list.append(f"  └─ {info['description']}")
            tools_list.append(f"  └─ {info['method']} {info['endpoint']}\n")

        return "\n".join(tools_list)

    def load_ollama_models(self):
        """Charge la liste des modèles Ollama disponibles"""
        default_models = ["llama3.2:latest", "qwen2.5:latest", "mistral:7b-instruct"]

        # Si Ollama n'est pas disponible, retourner les modèles par défaut
        if not self.agents['ollama']['available']:
            print("[INFO] Ollama non disponible, utilisation de la liste par défaut")
            return default_models

        try:
            # Récupérer les modèles installés depuis l'API Ollama
            response = requests.get(
                f"{self.agents['ollama']['url']}/api/tags",
                timeout=5
            )

            if response.status_code == 200:
                models_data = response.json()
                installed_models = [m['name'] for m in models_data.get('models', [])]

                if installed_models:
                    print(f"[INFO] {len(installed_models)} modèles Ollama trouvés")
                    return installed_models
                else:
                    print("[INFO] Aucun modèle Ollama installé, utilisation de la liste par défaut")
                    return default_models
            else:
                print(f"[ATTENTION] Erreur API Ollama ({response.status_code}), utilisation de la liste par défaut")
                return default_models

        except Exception as e:
            print(f"[ATTENTION] Impossible de charger les modèles Ollama: {e}")
            print("[INFO] Utilisation de la liste par défaut")
            return default_models

    def set_agent(self, agent_name):
        """Change l'agent actif"""
        if agent_name in self.agents:
            self.current_agent = agent_name
            return f" Agent actif: {agent_name.upper()}"
        return f" Agent inconnu: {agent_name}"

    def set_ollama_model(self, model_name):
        """Change le modèle Ollama actif"""
        if model_name in self.available_models:
            self.agents['ollama']['model'] = model_name
            return f"✓ Modèle Ollama changé: {model_name}"
        return f"✗ Modèle inconnu: {model_name}"

    def ensure_model_available(self, model_name):
        """Vérifie si le modèle est installé, sinon le télécharge"""
        try:
            # Vérifier si le modèle existe
            response = requests.get(f"{self.agents['ollama']['url']}/api/tags", timeout=5)
            if response.status_code == 200:
                installed_models = [m['name'] for m in response.json().get('models', [])]

                if model_name not in installed_models:
                    print(f"\n[INFO] Modèle {model_name} non installé. Téléchargement en cours...")

                    # Utiliser ollama.sh pour télécharger
                    script_path = os.path.join(os.path.dirname(__file__), "ollama.sh")
                    result = subprocess.run(
                        [script_path, 'pull', model_name],
                        capture_output=True,
                        text=True,
                        timeout=600  # 10 minutes max
                    )

                    if result.returncode == 0:
                        print(f"[OK] Modèle {model_name} téléchargé avec succès")
                        return True
                    else:
                        print(f"[ERREUR] Échec du téléchargement: {result.stderr}")
                        return False
                else:
                    return True
        except Exception as e:
            print(f"[ERREUR] Impossible de vérifier le modèle: {str(e)}")
            return False

    def call_ollama(self, user_message, system_prompt):
        """Appelle Ollama avec la nouvelle API /api/chat"""
        try:
            payload = {
                "model": self.agents['ollama']['model'],
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message}
                ],
                "stream": False,
                "options": {
                    "num_thread": 6  # Utiliser 6 threads CPU
                }
            }

            response = requests.post(
                f"{self.agents['ollama']['url']}/api/chat",
                json=payload,
                timeout=self.default_timeout
            )
            response.raise_for_status()
            result = response.json()
            return result.get('message', {}).get('content', '')
        except requests.exceptions.Timeout:
            return f"[TIMEOUT] Le modèle Ollama ({self.agents['ollama']['model']}) n'a pas répondu dans le délai imparti ({self.default_timeout}s).\n\nSolutions:\n1. Augmentez le timeout dans l'interface Gradio\n2. Utilisez un modèle plus léger: qwen2.5 (1.5GB)\n3. Attendez que le modèle se charge en mémoire (première utilisation)\n4. Vérifiez les ressources système (RAM/CPU)"
        except Exception as e:
            return f"[ERREUR OLLAMA] {str(e)}"

    def call_copilot(self, user_message, context=""):
        """Appelle Copilot CLI avec auto-acceptation des outils et filtre la sortie"""
        try:
            # Construire le prompt avec contexte
            full_prompt = f"{context}\n\nQuestion: {user_message}" if context else user_message

            # Appeler Copilot avec --allow-all-tools pour éviter les confirmations
            result = subprocess.run(
                ['copilot', '--allow-all-tools', '-p', full_prompt],
                capture_output=True,
                text=True,
                timeout=self.default_timeout
            )

            if result.returncode == 0:
                # Filtrer la sortie pour ne garder que la réponse finale
                full_output = result.stdout.strip()

                # Séparer les lignes
                lines = full_output.split('\n')
                response_lines = []
                in_response = False

                for line in lines:
                    # Ignorer les lignes de détails d'exécution (plus complet)
                    if any(marker in line for marker in [
                        '●', '$ cd', '$ curl', '└', '├', '│',  # Symboles de tree/progress
                        'Check', 'Search', 'Filter', 'Inspect', 'Get all',  # Actions Copilot
                        'Extract', 'Query', 'Fetch', 'List',  # Autres actions Copilot
                        'python3 -c', 'import sys', 'sys.path',  # Code Python
                        'source venv', 'activate', '2>/dev/null',  # Commandes bash
                        'importlib', 'def ', 'return ', 'try:', 'except',  # Code Python
                        '>>> ', '...',  # REPL Python
                        '$ ', '└ ', '... lines',  # Formats de sortie
                    ]):
                        in_response = False
                        continue

                    # Ignorer les lignes qui ressemblent à du code
                    stripped = line.strip()
                    if stripped.startswith(('$', '└', '├', '│', '>>>', '...', 'import ', 'from ', 'def ', 'class ', 'return ', 'if ', 'for ', 'while ')):
                        in_response = False
                        continue

                    # Commencer à capturer la réponse après les détails techniques
                    if stripped and not in_response:
                        # Si la ligne commence par une majuscule et ressemble à du texte naturel
                        if stripped and stripped[0].isupper() and not any(marker in line for marker in ['Check', 'Search', 'Filter', 'Inspect', 'Get', 'Extract', 'Query', 'Fetch', 'List']):
                            in_response = True

                    if in_response and stripped:
                        response_lines.append(line)

                # Si on n'a pas trouvé de réponse claire, retourner la sortie complète
                if not response_lines:
                    return full_output

                return '\n'.join(response_lines).strip()
            else:
                error_msg = result.stderr.strip() if result.stderr else "Erreur inconnue"
                return f"[ERREUR COPILOT] {error_msg}"

        except subprocess.TimeoutExpired:
            return f"[TIMEOUT] Copilot n'a pas répondu dans le délai imparti ({self.default_timeout}s). Solutions:\n1. Augmentez le timeout dans l'interface Gradio\n2. Simplifiez la requête\n3. Vérifiez votre connexion réseau"
        except FileNotFoundError:
            return "[ERREUR] Copilot CLI n'est pas installé ou pas dans le PATH"
        except Exception as e:
            return f"[ERREUR COPILOT] {str(e)}"

    def build_copilot_context(self, filter_tools='confluence'):
        """Construit le contexte avec les outils MCP pour Copilot

        Args:
            filter_tools: 'confluence' ou 'jira' pour filtrer les outils disponibles
        """
        if not self.agents['copilot']['mcp_tools']:
            return ""

        # Utiliser get_system_prompt pour obtenir le prompt complet avec filtrage
        # Le cache est déjà inclus dans get_system_prompt()
        system_prompt = self.get_system_prompt(filter_tools=filter_tools)

        return system_prompt

    def fix_confluence_urls(self, mcp_result, base_url):
        """Corrige automatiquement les URLs relatives en URLs complètes dans les résultats MCP"""
        try:
            # Si c'est une erreur, retourner tel quel
            if isinstance(mcp_result, dict) and 'error' in mcp_result:
                return mcp_result

            urls_fixed = 0

            # Parcourir les résultats et corriger les URLs
            if isinstance(mcp_result, dict):
                # Format HTTP standard (avec content)
                if 'content' in mcp_result and isinstance(mcp_result['content'], list):
                    for item in mcp_result['content']:
                        if isinstance(item, dict) and item.get('type') == 'text':
                            text = item.get('text', '')
                            # Si c'est du JSON, le parser et corriger
                            try:
                                data = json.loads(text)
                                if 'results' in data and isinstance(data['results'], list):
                                    for page in data['results']:
                                        if '_links' in page and 'webui' in page['_links']:
                                            webui = page['_links']['webui']
                                            if webui.startswith('/'):
                                                # Nettoyer les slashes: supprimer slash final du base_url et du chemin
                                                clean_base = base_url.rstrip('/')
                                                clean_path = webui.rstrip('/')
                                                page['_links']['webui'] = clean_base + clean_path
                                                urls_fixed += 1
                                    # Re-sérialiser le JSON corrigé
                                    item['text'] = json.dumps(data, ensure_ascii=False)
                            except (json.JSONDecodeError, KeyError):
                                pass

                # Format direct (Copilot local) - Confluence et Jira
                # Vérifier 'results' (Confluence) ou 'issues' (Jira)
                result_keys = ['results', 'issues']
                for result_key in result_keys:
                    if result_key in mcp_result and isinstance(mcp_result[result_key], list):
                        for item in mcp_result[result_key]:
                            if isinstance(item, dict) and '_links' in item and 'webui' in item['_links']:
                                webui = item['_links']['webui']
                                if isinstance(webui, str) and webui.startswith('/'):
                                    # Nettoyer les slashes: supprimer slash final du base_url et du chemin
                                    clean_base = base_url.rstrip('/')
                                    clean_path = webui.rstrip('/')
                                    item['_links']['webui'] = clean_base + clean_path
                                    urls_fixed += 1

            if urls_fixed > 0:
                print(f"[INFO] {urls_fixed} URL(s) relative(s) corrigée(s) en URLs complètes ({base_url})")

            return mcp_result

        except Exception as e:
            print(f"[ERREUR] Impossible de corriger les URLs: {e}")
            return mcp_result

    def execute_mcp_tool(self, tool_name, params):
        """REFACTORED: Exécute un outil via le MCPClient HTTP"""
        if self.mcp_client_http is None:
            return {"error": "Client MCP HTTP non disponible"}

        try:
            # Utiliser le MCPClient HTTP
            result = self.mcp_client_http.execute_tool(tool_name, params)

            # Corriger automatiquement les URLs relatives
            if 'confluence' in tool_name.lower():
                ctx = self.load_confluence_context()
                confluence_base_url = ctx.get('confluence_base_url', 'https://confluence.example.com')
                result = fix_confluence_urls(result, confluence_base_url)
            elif 'jira' in tool_name.lower():
                # Charger l'URL Jira depuis la config
                try:
                    config_path = os.path.join(PROJECT_ROOT, 'config', 'jira_config.json')
                    if os.path.exists(config_path):
                        with open(config_path, 'r') as f:
                            jira_config = json.load(f)
                            jira_base_url = jira_config.get('base_url', 'https://jira.example.com')
                            result = fix_confluence_urls(result, jira_base_url)
                except Exception as e:
                    print(f"[WARN] Impossible de charger la config Jira: {e}")

            return result

        except Exception as e:
            return {"error": str(e)}

    def execute_copilot_mcp_tool(self, tool_name, params):
        """REFACTORED: Exécute un outil MCP via DirectMCPClient pour Copilot"""
        # Initialiser le client direct si nécessaire
        if self.mcp_client_direct is None:
            try:
                self.mcp_client_direct = MCPClientFactory.create(mode="direct")
            except Exception as e:
                return {"error": f"Client MCP Direct non disponible: {e}"}

        try:
            # Utiliser le MCPClient Direct
            result = self.mcp_client_direct.execute_tool(tool_name, params)

            # Corriger automatiquement les URLs relatives
            if 'confluence' in tool_name.lower():
                ctx = self.load_confluence_context()
                confluence_base_url = ctx.get('confluence_base_url', 'https://confluence.example.com')
                result = fix_confluence_urls(result, confluence_base_url)
            elif 'jira' in tool_name.lower():
                # Charger l'URL Jira depuis la config
                try:
                    config_path = os.path.join(PROJECT_ROOT, 'config', 'jira_config.json')
                    if os.path.exists(config_path):
                        with open(config_path, 'r') as f:
                            jira_config = json.load(f)
                            jira_base_url = jira_config.get('base_url', 'https://jira.example.com')
                            result = fix_confluence_urls(result, jira_base_url)
                except Exception as e:
                    print(f"[WARN] Impossible de charger la config Jira: {e}")

            return result
        except Exception as e:
            return {"error": str(e)}

    def get_system_prompt(self, filter_tools='confluence'):
        """Retourne le prompt système avec contexte dynamique

        Args:
            filter_tools: 'confluence' ou 'jira' pour filtrer les outils affichés
        """

        # Charger le contexte selon le filtre
        if filter_tools == 'jira':
            # Pour Jira, on ne charge que le contexte Jira
            jctx = self.load_jira_context()

            # Date actuelle (commune aux deux contextes)
            from datetime import datetime
            current_date = datetime.now().strftime('%Y-%m-%d')
            current_year = datetime.now().year

            # Variables Jira
            example_project = jctx.get('example_project', '')
            projects_list = jctx.get('projects_list', '')
            total_projects = len(jctx.get('projects', []))

            # Variables Confluence non utilisées en mode Jira (valeurs par défaut)
            example_space = ''
            spaces_list = ''
            total_spaces = 0

        else:  # confluence
            # Charger le contexte complet de Confluence (espaces, date, stats...)
            ctx = self.load_confluence_context()

            example_space = ctx['example_space']
            spaces_list = ctx['spaces_list']
            current_date = ctx['current_date']
            current_year = ctx['current_year']
            total_spaces = ctx['total_spaces']

            # Charger également un contexte basique Jira (projets) pour référence
            jctx = self.load_jira_context()
            example_project = jctx.get('example_project', '')
            projects_list = jctx.get('projects_list', '')
            total_projects = len(jctx.get('projects', []))

        # Ajouter le cache de session au contexte (filtré selon le contexte)
        cache_context = self.get_cache_context(filter_tools=filter_tools)

        # Générer dynamiquement la liste des outils MCP (FILTRÉS selon le contexte)
        tools_description = ""
        if self.mcp_tools_cache:
            tools_description = "\n=== OUTILS MCP DISPONIBLES ===\n\n"
            tools_description += "⚠️ IMPORTANT - COMMENT UTILISER LES OUTILS :\n\n"
            tools_description += "1. NE FAIS JAMAIS d'appels HTTP toi-même (pas de curl, pas de requêtes directes)\n"
            tools_description += "2. Pour utiliser un outil, retourne UNIQUEMENT du JSON au format strict :\n"
            tools_description += '   {"tool": "nom_outil", "params": {"param1": "valeur1", ...}}\n'
            tools_description += "3. Le système exécutera automatiquement l'outil pour toi\n"
            tools_description += "4. Tu recevras ensuite les résultats que tu devras expliquer à l'utilisateur\n\n"

            if filter_tools == 'confluence':
                tools_description += "📋 LISTE DES OUTILS CONFLUENCE (utilise le nom exact dans \"tool\") :\n"
                tools_description += "🚨 IMPORTANT: TU N'AS ACCÈS QU'AUX OUTILS CONFLUENCE CI-DESSOUS !\n\n"
            else:  # jira
                tools_description += "📋 LISTE DES OUTILS JIRA (utilise le nom exact dans \"tool\") :\n"
                tools_description += "🚨 IMPORTANT: TU N'AS ACCÈS QU'AUX OUTILS JIRA CI-DESSOUS - PAS DE CONFLUENCE !\n\n"

            for tool_name, tool_info in sorted(self.mcp_tools_cache.items()):
                # Filtrer selon le contexte
                if filter_tools == 'confluence' and 'jira' not in tool_name.lower():
                    tools_description += f"🔧 {tool_name}\n"
                    tools_description += f"   Description: {tool_info['description']}\n"

                    # Extraire les paramètres de l'endpoint
                    if '{' in tool_info['endpoint']:
                        import re
                        params = re.findall(r'\{(\w+)\}', tool_info['endpoint'])
                        if params:
                            tools_description += f"   Paramètres: {', '.join(params)}\n"

                    # Exemple d'utilisation
                    if tool_name == "confluence_search":
                        tools_description += '   Exemples:\n'
                        tools_description += '   - Pages récentes: {"tool": "confluence_search", "params": {"cql": "type = page ORDER BY lastModified DESC"}}\n'
                        tools_description += '   - Pages par créateur: {"tool": "confluence_search", "params": {"cql": "creator = jdupont AND type = page ORDER BY lastModified DESC"}}\n'
                        tools_description += '   - Recherche texte: {"tool": "confluence_search", "params": {"cql": "text ~ \\"mot\\" AND type = page"}}\n'
                        tools_description += '   ⚠️ Pour "pages DE username" → utilise "creator = username"\n'
                        tools_description += '   🔴 IMPÉRATIF: Pour recherche par créateur, TOUJOURS ajouter "ORDER BY lastModified DESC" (plus récent → plus ancien)\n'
                    elif tool_name == "confluence_get_page":
                        tools_description += '   Exemple: {"tool": "confluence_get_page", "params": {"page_id": "123456"}}\n'
                    elif tool_name == "confluence_list_spaces":
                        tools_description += '   Exemple: {"tool": "confluence_list_spaces", "params": {}}\n'
                    elif tool_name == "confluence_create_page":
                        tools_description += '   Exemple: {"tool": "confluence_create_page", "params": {"space_key": "DEV", "title": "Ma page", "content": "<p>Contenu</p>"}}\n'
                    elif tool_name == "file_create":
                        tools_description += '   Exemple: {"tool": "file_create", "params": {"filepath": "rapport.md", "content": "# Mon rapport"}}\n'
                    elif tool_name == "file_read":
                        tools_description += '   Exemple: {"tool": "file_read", "params": {"filepath": "rapport.md"}}\n'

                    tools_description += "\n"

                elif filter_tools == 'jira' and 'jira' in tool_name.lower():
                    tools_description += f"🔧 {tool_name}\n"
                    tools_description += f"   Description: {tool_info['description']}\n"

                    # Exemple d'utilisation
                    if tool_name == "jira_search_issues":
                        tools_description += '   Exemple: {"tool": "jira_search_issues", "params": {"jql": "assignee = currentUser()"}}\n'
                    elif tool_name == "jira_test_connection":
                        tools_description += '   Exemple: {"tool": "jira_test_connection", "params": {}}\n'

                    tools_description += "\n"

            tools_description += "⚠️ RAPPEL : Retourne UNIQUEMENT le JSON, sans texte avant/après, sans balises markdown ```json\n"

        # Préparer les variables pour interpolation du template
        variables = {
            'current_date': current_date,
            'current_year': current_year,
            'total_spaces': total_spaces,
            'spaces_list': spaces_list,
            'example_space': example_space,
            'projects_list': projects_list,
            'example_project': example_project,
            'total_projects': total_projects,
            'default_limit': self.default_limit,
            'cache_context': cache_context,
            'tools_description': tools_description
        }

        # Choisir le bon template selon le filtre
        if filter_tools == 'jira':
            template_key = 'jira_system_prompt_template'
            default_template = DEFAULT_PROMPTS.get('jira_system_prompt_template', DEFAULT_PROMPTS['system_prompt_template'])
        else:  # confluence
            template_key = 'system_prompt_template'
            default_template = DEFAULT_PROMPTS['system_prompt_template']

        # Valider et interpoler le template
        try:
            if template_key in self.prompts:
                validate_template_variables(
                    self.prompts[template_key],
                    variables
                )
                return self.prompts[template_key].format(**variables)
            else:
                print(f"[WARNING] Template {template_key} non trouvé, utilisation du template par défaut", flush=True)
                return default_template.format(**variables)
        except KeyError as e:
            print(f"[ERREUR] Validation du prompt système: {e}", flush=True)
            print(f"[WARNING] Utilisation du prompt par défaut", flush=True)
            return default_template.format(**variables)
        except Exception as e:
            print(f"[ERREUR] Interpolation du prompt système: {e}", flush=True)
            print(f"[WARNING] Utilisation du prompt par défaut", flush=True)
            # Fallback ultime : utiliser DEFAULT_PROMPTS
            return default_template.format(**variables)

    def get_jira_system_prompt(self):
        """Retourne le prompt système Jira avec contexte dynamique et outils filtrés"""

        # Utiliser get_system_prompt avec filtre 'jira' pour les outils
        return self.get_system_prompt(filter_tools='jira')

    def process_message(self, user_message, agent_type=None, filter_tools='confluence'):
        """Traite le message utilisateur avec l'agent sélectionné

        Args:
            user_message: Message de l'utilisateur
            agent_type: Type d'agent ('ollama' ou 'copilot')
            filter_tools: 'confluence' ou 'jira' pour filtrer les outils disponibles
        """
        if agent_type is None:
            agent_type = self.current_agent

        if not self.agents[agent_type]['available']:
            return f"❌ {agent_type.upper()} n'est pas disponible. Vérifiez le statut du service.", "", []

        if agent_type == "ollama":
            return self.process_with_ollama(user_message, filter_tools=filter_tools)
        elif agent_type == "copilot":
            return self.process_with_copilot(user_message, filter_tools=filter_tools)
        else:
            return "❌ Agent inconnu", "", []

    def process_message_confluence(self, user_message, agent_type=None):
        """Traite le message utilisateur pour Confluence avec prompt Confluence"""
        if agent_type is None:
            agent_type = self.current_agent

        if not self.agents[agent_type]['available']:
            return f"❌ {agent_type.upper()} n'est pas disponible. Vérifiez le statut du service.", "", []

        # Utiliser process_message avec filtre 'confluence'
        return self.process_message(user_message, agent_type, filter_tools='confluence')

    def process_message_jira(self, user_message, agent_type=None):
        """Traite le message utilisateur pour Jira avec prompt Jira"""
        if agent_type is None:
            agent_type = self.current_agent

        if not self.agents[agent_type]['available']:
            return f"❌ {agent_type.upper()} n'est pas disponible. Vérifiez le statut du service.", "", []

        # Utiliser process_message avec filtre 'jira'
        return self.process_message(user_message, agent_type, filter_tools='jira')
    
    def process_with_ollama(self, user_message, filter_tools='confluence'):
        """Traite avec Ollama

        Args:
            user_message: Message de l'utilisateur
            filter_tools: 'confluence' ou 'jira' pour filtrer les outils disponibles
        """
        # Vérifier et installer le modèle si nécessaire
        model_name = self.agents['ollama']['model']
        self.log_cache_event("🔄 TRAITEMENT", f"Début du traitement par OLLAMA (modèle: {model_name}, contexte: {filter_tools.upper()})")

        if not self.ensure_model_available(model_name):
            return f"❌ Impossible d'utiliser le modèle {model_name}. Vérifiez les logs.", "", []

        response_text = self.call_ollama(user_message, self.get_system_prompt(filter_tools=filter_tools))

        # Vérifier si c'est un appel d'outil MCP (JSON simple ou JSON suivi de texte)
        def _extract_first_json(text: str):
            """Extrait le premier objet JSON trouvé dans la chaîne (gère texte après le JSON)."""
            txt = text.strip()
            # Tentative rapide: charge direct
            try:
                return json.loads(txt)
            except Exception:
                pass

            # Chercher première accolade ouvrante
            start = txt.find('{')
            if start == -1:
                return None

            depth = 0
            for i in range(start, len(txt)):
                if txt[i] == '{':
                    depth += 1
                elif txt[i] == '}':
                    depth -= 1
                    if depth == 0:
                        candidate = txt[start:i+1]
                        try:
                            return json.loads(candidate)
                        except Exception:
                            return None
            return None

        tool_call = _extract_first_json(response_text)

        # AUTO-CORRECTION pour les LLMs qui retournent juste les params (ex: Qwen)
        if tool_call and isinstance(tool_call, dict):
            # Si le JSON contient "cql" mais pas "tool", c'est une recherche Confluence
            if 'cql' in tool_call and 'tool' not in tool_call:
                print("[INFO] Format JSON incomplet détecté (Qwen?), correction automatique...")
                tool_call = {
                    'tool': 'confluence_search',
                    'params': tool_call
                }
            # Si le JSON contient "jql" mais pas "tool", c'est une recherche Jira
            elif 'jql' in tool_call and 'tool' not in tool_call:
                print("[INFO] Format JSON incomplet détecté (Qwen?), correction automatique...")
                tool_call = {
                    'tool': 'jira_search_issues',
                    'params': tool_call
                }

        if tool_call and isinstance(tool_call, dict) and 'tool' in tool_call and 'params' in tool_call:
            try:

                if 'tool' in tool_call and 'params' in tool_call:
                    tool_name = tool_call['tool']
                    params = tool_call.get('params', {})

                    # Injecter automatiquement le limit si non spécifié par le LLM
                    if tool_name == 'confluence_search' and 'limit' not in params:
                        params['limit'] = self.default_limit
                        print(f"[INFO] Limite par défaut appliquée: {self.default_limit}")

                    print(f"[INFO] Ollama appelle l'outil MCP: {tool_name}")
                    print(f"[INFO] Paramètres: {json.dumps(params, ensure_ascii=False)}")

                    mcp_result = self.execute_mcp_tool(tool_name, params)

                    # Mettre à jour le cache de session avec les résultats
                    self.update_session_cache(mcp_result, tool_name)

                    # Préparer mcp_result en JSON avant interpolation
                    mcp_result_json = json.dumps(mcp_result, indent=2, ensure_ascii=False)

                    # Préparer les variables pour le summary prompt
                    summary_variables = {
                        'tool_name': tool_name,
                        'mcp_result': mcp_result_json
                    }

                    # Valider et interpoler le template summary
                    try:
                        validate_template_variables(
                            self.prompts['summary_prompt_template'],
                            summary_variables
                        )
                        summary_prompt = self.prompts['summary_prompt_template'].format(**summary_variables)
                    except KeyError as e:
                        print(f"[ERREUR] Validation summary_prompt: {e}", flush=True)
                        summary_prompt = DEFAULT_PROMPTS['summary_prompt_template'].format(**summary_variables)
                    except Exception as e:
                        print(f"[ERREUR] Interpolation summary_prompt: {e}", flush=True)
                        summary_prompt = DEFAULT_PROMPTS['summary_prompt_template'].format(**summary_variables)

                    summary_system_prompt = self.prompts['summary_system_prompt']

                    final_response = self.call_ollama(summary_prompt, summary_system_prompt)

                    # Logger les détails dans le terminal et un fichier
                    self.log_mcp_call(user_message, tool_name, params, mcp_result, final_response)

                    generated_files = self.collect_generated_files(params, tool_name)

                    self.log_cache_event("✅ TRAITEMENT", f"Traitement OLLAMA terminé (outil MCP utilisé: {tool_name})")
                    return final_response, "", generated_files

            except json.JSONDecodeError:
                pass

        # Sinon retourner la réponse brute d'Ollama
        self.log_cache_event("✅ TRAITEMENT", "Traitement OLLAMA terminé (réponse directe, pas d'outil MCP)")
        return response_text, "", []

    def process_with_copilot(self, user_message, filter_tools='confluence'):
        """Traite avec Copilot CLI

        Args:
            user_message: Message de l'utilisateur
            filter_tools: 'confluence' ou 'jira' pour filtrer les outils disponibles
        """
        self.log_cache_event("🔄 TRAITEMENT", f"Début du traitement par COPILOT (contexte: {filter_tools.upper()})")

        # Construire le contexte avec les outils MCP filtrés
        context = self.build_copilot_context(filter_tools=filter_tools)

        # Appeler Copilot avec le contexte
        response_text = self.call_copilot(user_message, context)

        # Vérifier si Copilot a demandé d'utiliser un outil (gérer JSON suivi de texte)
        def _extract_first_json(text: str):
            try:
                return json.loads(text.strip())
            except Exception:
                pass
            txt = text.strip()
            start = txt.find('{')
            if start == -1:
                return None
            depth = 0
            for i in range(start, len(txt)):
                if txt[i] == '{':
                    depth += 1
                elif txt[i] == '}':
                    depth -= 1
                    if depth == 0:
                        candidate = txt[start:i+1]
                        try:
                            return json.loads(candidate)
                        except Exception:
                            return None
            return None

        tool_call = _extract_first_json(response_text)

        # AUTO-CORRECTION pour les LLMs qui retournent juste les params
        if tool_call and isinstance(tool_call, dict):
            # Si le JSON contient "cql" mais pas "tool", c'est une recherche Confluence
            if 'cql' in tool_call and 'tool' not in tool_call:
                print("[INFO] Format JSON incomplet détecté, correction automatique...")
                tool_call = {
                    'tool': 'confluence_search',
                    'params': tool_call
                }
            # Si le JSON contient "jql" mais pas "tool", c'est une recherche Jira
            elif 'jql' in tool_call and 'tool' not in tool_call:
                print("[INFO] Format JSON incomplet détecté, correction automatique...")
                tool_call = {
                    'tool': 'jira_search_issues',
                    'params': tool_call
                }

        if tool_call and 'tool' in tool_call:
            try:
                tool_name = tool_call['tool']
                params = tool_call.get('params', {})

                # Injecter automatiquement le limit si non spécifié par le LLM
                if tool_name == 'confluence_search' and 'limit' not in params:
                    params['limit'] = self.default_limit
                    print(f"[INFO] Limite par défaut appliquée: {self.default_limit}")

                print(f"[INFO] Copilot demande l'outil: {tool_name}")

                # Exécuter l'outil MCP localement
                mcp_result = self.execute_copilot_mcp_tool(tool_name, params)

                # Mettre à jour le cache de session avec les résultats
                self.update_session_cache(mcp_result, tool_name)

                # Préparer mcp_result en JSON avant interpolation
                mcp_result_json = json.dumps(mcp_result, indent=2, ensure_ascii=False)

                # Préparer les variables pour le summary prompt
                summary_variables = {
                    'tool_name': tool_name,
                    'mcp_result': mcp_result_json
                }

                # Valider et interpoler le template summary
                try:
                    validate_template_variables(
                        self.prompts['summary_prompt_template'],
                        summary_variables
                    )
                    summary_prompt = self.prompts['summary_prompt_template'].format(**summary_variables)
                except KeyError as e:
                    print(f"[ERREUR] Validation summary_prompt: {e}", flush=True)
                    summary_prompt = DEFAULT_PROMPTS['summary_prompt_template'].format(**summary_variables)
                except Exception as e:
                    print(f"[ERREUR] Interpolation summary_prompt: {e}", flush=True)
                    summary_prompt = DEFAULT_PROMPTS['summary_prompt_template'].format(**summary_variables)

                final_response = self.call_copilot(summary_prompt)

                # Logger les détails dans le terminal et un fichier
                self.log_mcp_call(user_message, tool_name, params, mcp_result, final_response)

                generated_files = self.collect_generated_files(params, tool_name)

                self.log_cache_event("✅ TRAITEMENT", f"Traitement COPILOT terminé (outil MCP utilisé: {tool_name})")
                return final_response, "", generated_files
            except json.JSONDecodeError:
                pass

        self.log_cache_event("✅ TRAITEMENT", "Traitement COPILOT terminé (réponse directe, pas d'outil MCP)")
        return response_text, "", []

    def collect_generated_files(self, params, tool_name):
        """Collecte les fichiers générés"""
        files = []
        
        if tool_name == "file_create" and "filepath" in params:
            filepath = params["filepath"]
            if os.path.exists(filepath):
                files.append(filepath)
        
        for file in self.output_dir.glob("*"):
            if file.is_file():
                files.append(str(file))
        
        return list(set(files))
    
    def log_mcp_call(self, user_message, tool_name, params, mcp_result, llm_response):
        """Log les détails de l'appel MCP dans le terminal et un fichier"""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        # Log dans le terminal
        print("\n" + "=" * 70)
        print(f"[{timestamp}] Appel MCP - Agent: {self.current_agent.upper()}")
        print("=" * 70)
        print(f"Requête utilisateur: {user_message}")
        print(f"Outil appelé: {tool_name}")
        print(f"Paramètres: {json.dumps(params, ensure_ascii=False)}")
        print(f"Résultat: {json.dumps(mcp_result, indent=2, ensure_ascii=False)[:500]}...")  # Limité pour la lisibilité
        print("=" * 70 + "\n")

        # Log détaillé dans un fichier
        log_file = self.output_dir / f"mcp_log_{datetime.now().strftime('%Y%m%d')}.log"
        with open(log_file, 'a', encoding='utf-8') as f:
            f.write(f"\n{'=' * 70}\n")
            f.write(f"[{timestamp}] Agent: {self.current_agent.upper()}\n")
            f.write(f"Requête: {user_message}\n")
            f.write(f"Outil: {tool_name}\n")
            f.write(f"Paramètres: {json.dumps(params, indent=2, ensure_ascii=False)}\n")
            f.write(f"Résultat MCP:\n{json.dumps(mcp_result, indent=2, ensure_ascii=False)}\n")
            f.write(f"Réponse LLM: {llm_response}\n")
            f.write(f"{'=' * 70}\n")

    def log_cache_event(self, event_type, details):
        """REFACTORED: Log les événements du cache via CacheManager"""
        self.cache_manager.log_event(event_type, details)

    def clear_session_cache(self):
        """REFACTORED: Réinitialise le cache via CacheManager"""
        self.cache_manager.clear()
        # Mettre à jour l'alias pour rétro-compatibilité
        self.session_cache = self.cache_manager.session_cache

    def save_cache_to_disk(self):
        """REFACTORED: Sauvegarde via CacheManager"""
        self.cache_manager.save_to_disk()

    def load_cache_from_disk(self):
        """REFACTORED: Chargement via CacheManager"""
        self.cache_manager.load_from_disk()
        # Mettre à jour l'alias pour rétro-compatibilité
        self.session_cache = self.cache_manager.session_cache

    def update_session_cache(self, mcp_result, tool_name):
        """REFACTORED: Mise à jour du cache via CacheManager"""
        self.cache_manager.update_from_mcp_result(mcp_result, tool_name)
        # Mettre à jour l'alias pour rétro-compatibilité
        self.session_cache = self.cache_manager.session_cache

    def get_cache_context(self, filter_tools='confluence'):
        """REFACTORED: Contexte du cache via CacheManager"""
        return self.cache_manager.get_context_for_prompt(filter_tools)

# Agent global
agent = UnifiedAgent()

def create_interface():
    """Crée l'interface Gradio compatible Gradio 6.0"""

    # Construire dynamiquement les choix d'agents avec leur disponibilité
    def get_agent_choices():
        """Retourne les choix d'agents avec indication de disponibilité"""
        choices = []
        default_agent = None

        # Copilot
        if agent.agents['copilot']['available']:
            choices.append("copilot")
            if default_agent is None:
                default_agent = "copilot"
        else:
            choices.append("copilot (non disponible)")

        # Ollama
        if agent.agents['ollama']['available']:
            choices.append("ollama")
            if default_agent is None:
                default_agent = "ollama"
        else:
            choices.append("ollama (non disponible)")

        return choices, default_agent or "copilot"

    agent_choices, default_agent = get_agent_choices()

    with gr.Blocks(title="Confluence Agent - Ollama + Copilot") as app:
        gr.Markdown("""
        #  Interface Confluence - Agents LLM

        Support: **Ollama** (local) + **Copilot CLI** (GitHub)
        """)
        
        with gr.Row():
            status_box = gr.Markdown(" Vérification des services...")
        
        # Interface avec deux onglets séparés : Confluence et Jira
        with gr.Tabs():
            # ============ ONGLET CONFLUENCE ============
            with gr.Tab("🗂️ Confluence"):
                with gr.Row():
                    confluence_agent_selector = gr.Radio(
                        choices=agent_choices,
                        value=default_agent,
                        label="🤖 Agent LLM",
                        info="Choisissez votre assistant IA (les options grisées ne sont pas disponibles)"
                    )

                    with gr.Column(scale=1):
                        with gr.Row():
                            confluence_model_selector = gr.Dropdown(
                                choices=agent.available_models,
                                value=agent.agents['ollama']['model'],
                                label="📦 Modèle Ollama",
                                info="Seulement pour Ollama",
                                interactive=True,
                                visible=True,
                                scale=4
                            )
                            confluence_refresh_models_btn = gr.Button("🔄", scale=1, size="sm", min_width=40)

                # Sliders Confluence
                with gr.Row():
                    confluence_limit_slider = gr.Slider(
                        minimum=5,
                        maximum=100,
                        value=10,
                        step=5,
                        label="📊 Nombre max de résultats",
                        info="Limite le nombre de résultats retournés par les recherches Confluence"
                    )

                    confluence_timeout_slider = gr.Slider(
                        minimum=30,
                        maximum=600,
                        value=300,
                        step=30,
                        label="⏱️ Timeout (secondes)",
                        info="Temps maximum d'attente pour les réponses LLM (30s - 10min)"
                    )

                # Chatbot Confluence
                confluence_chatbot = gr.Chatbot(
                    label="Conversation Confluence",
                    height=400
                )

                with gr.Row():
                    with gr.Column(scale=5):
                        confluence_user_input = gr.Textbox(
                            label="Votre question Confluence",
                            placeholder="Ex: Recherche les pages dans l'espace DEV...",
                            lines=12
                        )

                    with gr.Column(scale=1):
                        confluence_file_upload = gr.File(
                            label="📎 Fichier",
                            file_types=[".txt", ".md", ".json", ".log", ".py", ".js", ".html", ".css", ".xml", ".yaml", ".yml", ".csv", ".conf", ".sh", ".bat"],
                            type="filepath"
                        )
                        confluence_file_status = gr.Textbox(
                            label="",
                            value="Aucun fichier",
                            interactive=False,
                            show_label=False,
                            container=False
                        )

                with gr.Row():
                    confluence_send_btn = gr.Button("📤 Envoyer", variant="primary", scale=1)
                    confluence_clear_btn = gr.Button("🗑️ Nouvelle conversation", scale=1)
                    confluence_clear_cache_btn = gr.Button("💾 Vider le cache", scale=1)

                gr.Markdown("💡 **Note:** Les détails des appels MCP sont disponibles dans les logs du terminal et dans `logs/mcp_log_YYYYMMDD.log`")
                gr.Markdown("💾 **Cache:** Le cache de session est automatiquement sauvegardé sur disque (TTL: 24h) dans `cache/mcp_session_cache.json`")

                confluence_chat_history = gr.State([])

            # ============ ONGLET JIRA ============
            with gr.Tab("📋 Jira"):
                with gr.Row():
                    jira_agent_selector = gr.Radio(
                        choices=agent_choices,
                        value=default_agent,
                        label="🤖 Agent LLM",
                        info="Choisissez votre assistant IA (les options grisées ne sont pas disponibles)"
                    )

                    with gr.Column(scale=1):
                        with gr.Row():
                            jira_model_selector = gr.Dropdown(
                                choices=agent.available_models,
                                value=agent.agents['ollama']['model'],
                                label="📦 Modèle Ollama",
                                info="Seulement pour Ollama",
                                interactive=True,
                                visible=True,
                                scale=4
                            )
                            jira_refresh_models_btn = gr.Button("🔄", scale=1, size="sm", min_width=40)

                # Sliders Jira
                with gr.Row():
                    jira_limit_slider = gr.Slider(
                        minimum=5,
                        maximum=100,
                        value=10,
                        step=5,
                        label="📊 Nombre max de résultats",
                        info="Limite le nombre de résultats retournés par les recherches Jira"
                    )

                    jira_timeout_slider = gr.Slider(
                        minimum=30,
                        maximum=600,
                        value=300,
                        step=30,
                        label="⏱️ Timeout (secondes)",
                        info="Temps maximum d'attente pour les réponses LLM (30s - 10min)"
                    )

                # Chatbot Jira
                jira_chatbot = gr.Chatbot(
                    label="Conversation Jira",
                    height=400
                )

                with gr.Row():
                    with gr.Column(scale=5):
                        jira_user_input = gr.Textbox(
                            label="Votre question Jira",
                            placeholder="Ex: Recherche les tickets assignés à moi...",
                            lines=12
                        )

                    with gr.Column(scale=1):
                        jira_file_upload = gr.File(
                            label="📎 Fichier",
                            file_types=[".txt", ".md", ".json", ".log", ".py", ".js", ".html", ".css", ".xml", ".yaml", ".yml", ".csv", ".conf", ".sh", ".bat"],
                            type="filepath"
                        )
                        jira_file_status = gr.Textbox(
                            label="",
                            value="Aucun fichier",
                            interactive=False,
                            show_label=False,
                            container=False
                        )

                with gr.Row():
                    jira_send_btn = gr.Button("📤 Envoyer", variant="primary", scale=1)
                    jira_clear_btn = gr.Button("🗑️ Nouvelle conversation", scale=1)
                    jira_clear_cache_btn = gr.Button("💾 Vider le cache", scale=1)

                gr.Markdown("💡 **Note:** Les détails des appels MCP sont disponibles dans les logs du terminal et dans `logs/mcp_log_YYYYMMDD.log`")
                gr.Markdown("💾 **Cache:** Le cache de session est automatiquement sauvegardé sur disque (TTL: 24h) dans `cache/mcp_session_cache.json`")

                jira_chat_history = gr.State([])

            # ============ HANDLERS CONFLUENCE ============
            def respond_confluence(message, history, selected_agent, selected_model, limit_value, timeout_value, uploaded_file):
                """Handler dédié pour Confluence"""
                if not message.strip():
                    return history, history, "Aucun fichier"

                # Gérer le fichier uploadé
                file_content = ""
                file_info = "Aucun fichier"
                if uploaded_file is not None:
                    try:
                        with open(uploaded_file, 'r', encoding='utf-8') as f:
                            file_content = f.read()

                        max_chars = self.max_file_chars
                        if len(file_content) > max_chars:
                            file_content = file_content[:max_chars] + f"\n\n[... Fichier tronqué à {max_chars} caractères ...]"

                        import os
                        file_name = os.path.basename(uploaded_file)
                        file_size = len(file_content)
                        file_info = f"✅ {file_name} ({file_size} caractères)"

                        message = f"""Fichier joint: {file_name}

--- CONTENU DU FICHIER ---
{file_content}
--- FIN DU FICHIER ---

Question de l'utilisateur: {message}"""

                    except Exception as e:
                        file_info = f"❌ Erreur: {str(e)}"
                        history.append({"role": "user", "content": message})
                        history.append({"role": "assistant", "content": f"Impossible de lire le fichier: {str(e)}"})
                        return history, history, file_info

                clean_agent = selected_agent.replace(" (non disponible)", "")

                if not agent.agents[clean_agent]['available']:
                    error_msg = f"❌ {clean_agent.upper()} n'est pas disponible.\n\n"
                    if clean_agent == "ollama":
                        error_msg += "Pour démarrer Ollama:\n1. Exécutez: ./ollama.sh start\n2. Vérifiez le statut dans l'onglet Configuration"
                    else:
                        error_msg += "Pour activer Copilot:\n1. Installez Copilot CLI\n2. Vérifiez votre licence GitHub Copilot"

                    history.append({"role": "user", "content": message})
                    history.append({"role": "assistant", "content": error_msg})
                    return history, history, file_info

                agent.set_agent(clean_agent)

                if clean_agent == "ollama":
                    agent.set_ollama_model(selected_model)
                    agent.log_cache_event("🤖 AGENT GRADIO", f"[CONFLUENCE] Requête traitée par OLLAMA (modèle: {selected_model})")
                else:
                    agent.log_cache_event("🤖 AGENT GRADIO", f"[CONFLUENCE] Requête traitée par COPILOT")

                agent.default_limit = int(limit_value)
                agent.default_timeout = int(timeout_value)

                # Utiliser process_message_confluence pour forcer le prompt Confluence
                response, _, files = agent.process_message_confluence(message, clean_agent)

                if uploaded_file is not None:
                    import os
                    original_message = message.split("Question de l'utilisateur: ")[-1]
                    display_message = f"📎 {os.path.basename(uploaded_file)}\n\n{original_message}"
                else:
                    display_message = message

                history.append({"role": "user", "content": display_message})
                history.append({"role": "assistant", "content": response})

                return history, history, file_info

            # ============ HANDLERS JIRA ============
            def respond_jira(message, history, selected_agent, selected_model, limit_value, timeout_value, uploaded_file):
                """Handler dédié pour Jira"""
                if not message.strip():
                    return history, history, "Aucun fichier"

                # Gérer le fichier uploadé
                file_content = ""
                file_info = "Aucun fichier"
                if uploaded_file is not None:
                    try:
                        with open(uploaded_file, 'r', encoding='utf-8') as f:
                            file_content = f.read()

                        max_chars = self.max_file_chars
                        if len(file_content) > max_chars:
                            file_content = file_content[:max_chars] + f"\n\n[... Fichier tronqué à {max_chars} caractères ...]"

                        import os
                        file_name = os.path.basename(uploaded_file)
                        file_size = len(file_content)
                        file_info = f"✅ {file_name} ({file_size} caractères)"

                        message = f"""Fichier joint: {file_name}

--- CONTENU DU FICHIER ---
{file_content}
--- FIN DU FICHIER ---

Question de l'utilisateur: {message}"""

                    except Exception as e:
                        file_info = f"❌ Erreur: {str(e)}"
                        history.append({"role": "user", "content": message})
                        history.append({"role": "assistant", "content": f"Impossible de lire le fichier: {str(e)}"})
                        return history, history, file_info

                clean_agent = selected_agent.replace(" (non disponible)", "")

                if not agent.agents[clean_agent]['available']:
                    error_msg = f"❌ {clean_agent.upper()} n'est pas disponible.\n\n"
                    if clean_agent == "ollama":
                        error_msg += "Pour démarrer Ollama:\n1. Exécutez: ./ollama.sh start\n2. Vérifiez le statut dans l'onglet Configuration"
                    else:
                        error_msg += "Pour activer Copilot:\n1. Installez Copilot CLI\n2. Vérifiez votre licence GitHub Copilot"

                    history.append({"role": "user", "content": message})
                    history.append({"role": "assistant", "content": error_msg})
                    return history, history, file_info

                agent.set_agent(clean_agent)

                if clean_agent == "ollama":
                    agent.set_ollama_model(selected_model)
                    agent.log_cache_event("🤖 AGENT GRADIO", f"[JIRA] Requête traitée par OLLAMA (modèle: {selected_model})")
                else:
                    agent.log_cache_event("🤖 AGENT GRADIO", f"[JIRA] Requête traitée par COPILOT")

                agent.default_limit = int(limit_value)
                agent.default_timeout = int(timeout_value)

                # Utiliser process_message_jira pour forcer le prompt Jira
                response, _, files = agent.process_message_jira(message, clean_agent)

                if uploaded_file is not None:
                    import os
                    original_message = message.split("Question de l'utilisateur: ")[-1]
                    display_message = f"📎 {os.path.basename(uploaded_file)}\n\n{original_message}"
                else:
                    display_message = message

                history.append({"role": "user", "content": display_message})
                history.append({"role": "assistant", "content": response})

                return history, history, file_info

            # ============ FONCTIONS UTILITAIRES ============
            def toggle_model_selector(selected_agent):
                """Affiche/cache le sélecteur de modèle selon l'agent"""
                clean_agent = selected_agent.replace(" (non disponible)", "")
                return gr.update(visible=(clean_agent == "ollama"))

            def change_model(model_name):
                """Callback pour changement de modèle"""
                return agent.set_ollama_model(model_name)

            def refresh_models():
                """Recharge dynamiquement la liste des modèles Ollama installés"""
                new_models = agent.load_ollama_models()
                current_model = agent.agents['ollama']['model']

                if current_model not in new_models and new_models:
                    current_model = new_models[0]
                    agent.set_ollama_model(current_model)

                return gr.Dropdown(choices=new_models, value=current_model)

            def update_file_status(file):
                """Met à jour le statut du fichier uploadé"""
                if file is None:
                    return "Aucun fichier"
                try:
                    import os
                    file_name = os.path.basename(file)
                    file_size = os.path.getsize(file)
                    return f"✅ {file_name} ({file_size} octets)"
                except:
                    return "❌ Fichier invalide"

            def clear_conversation():
                """Réinitialise la conversation et le cache de session"""
                agent.clear_session_cache()
                return [], [], None, "Aucun fichier"

            # ============ CALLBACKS CONFLUENCE ============
            confluence_agent_selector.change(
                fn=toggle_model_selector,
                inputs=[confluence_agent_selector],
                outputs=[confluence_model_selector]
            )

            confluence_model_selector.change(
                fn=change_model,
                inputs=[confluence_model_selector],
                outputs=None
            )

            confluence_refresh_models_btn.click(
                fn=refresh_models,
                inputs=None,
                outputs=[confluence_model_selector]
            )

            confluence_file_upload.change(
                fn=update_file_status,
                inputs=[confluence_file_upload],
                outputs=[confluence_file_status]
            )

            confluence_send_btn.click(
                fn=respond_confluence,
                inputs=[confluence_user_input, confluence_chat_history, confluence_agent_selector, confluence_model_selector, confluence_limit_slider, confluence_timeout_slider, confluence_file_upload],
                outputs=[confluence_chatbot, confluence_chat_history, confluence_file_status]
            ).then(
                lambda: ("", None),
                None,
                [confluence_user_input, confluence_file_upload]
            )

            confluence_user_input.submit(
                fn=respond_confluence,
                inputs=[confluence_user_input, confluence_chat_history, confluence_agent_selector, confluence_model_selector, confluence_limit_slider, confluence_timeout_slider, confluence_file_upload],
                outputs=[confluence_chatbot, confluence_chat_history, confluence_file_status]
            ).then(
                lambda: ("", None),
                None,
                [confluence_user_input, confluence_file_upload]
            )

            confluence_clear_btn.click(
                clear_conversation,
                None,
                [confluence_chatbot, confluence_chat_history, confluence_file_upload, confluence_file_status]
            )

            def clear_cache_and_notify():
                """Vide le cache et retourne un message de confirmation"""
                # Compter AVANT de vider
                pages = len(agent.session_cache['pages'])
                spaces = len(agent.session_cache['spaces'])
                # Vider le cache
                agent.clear_session_cache()
                # Retourner un message dans le format Gradio 6.0 (liste de dictionnaires)
                return [{"role": "assistant", "content": f"✅ **Cache vidé !**\n\n- {pages} page(s) supprimée(s)\n- {spaces} espace(s) supprimé(s)\n\nLe cache sur disque a également été supprimé."}]

            confluence_clear_cache_btn.click(
                clear_cache_and_notify,
                None,
                confluence_chatbot
            )

            # ============ CALLBACKS JIRA ============
            jira_agent_selector.change(
                fn=toggle_model_selector,
                inputs=[jira_agent_selector],
                outputs=[jira_model_selector]
            )

            jira_model_selector.change(
                fn=change_model,
                inputs=[jira_model_selector],
                outputs=None
            )

            jira_refresh_models_btn.click(
                fn=refresh_models,
                inputs=None,
                outputs=[jira_model_selector]
            )

            jira_file_upload.change(
                fn=update_file_status,
                inputs=[jira_file_upload],
                outputs=[jira_file_status]
            )

            jira_send_btn.click(
                fn=respond_jira,
                inputs=[jira_user_input, jira_chat_history, jira_agent_selector, jira_model_selector, jira_limit_slider, jira_timeout_slider, jira_file_upload],
                outputs=[jira_chatbot, jira_chat_history, jira_file_status]
            ).then(
                lambda: ("", None),
                None,
                [jira_user_input, jira_file_upload]
            )

            jira_user_input.submit(
                fn=respond_jira,
                inputs=[jira_user_input, jira_chat_history, jira_agent_selector, jira_model_selector, jira_limit_slider, jira_timeout_slider, jira_file_upload],
                outputs=[jira_chatbot, jira_chat_history, jira_file_status]
            ).then(
                lambda: ("", None),
                None,
                [jira_user_input, jira_file_upload]
            )

            jira_clear_btn.click(
                clear_conversation,
                None,
                [jira_chatbot, jira_chat_history, jira_file_upload, jira_file_status]
            )

            jira_clear_cache_btn.click(
                clear_cache_and_notify,
                None,
                jira_chatbot
            )

            # ============ ONGLET CONFIGURATION ============
            with gr.Tab("⚙️ Configuration"):
                gr.Markdown("###  Configuration des Agents")

                with gr.Group():
                    gr.Markdown("####  Ollama")
                    gr.Markdown(f"""
                    **Modèles disponibles:**
                    - `llama3.2:latest` (3B, 2 GB) - **Recommandé** - Léger et rapide
                    - `qwen2.5:latest` (7B, 4.7 GB) - Équilibré, bon pour instructions complexes
                    - `mistral:7b-instruct` (7B, 4.1 GB) - Rapide et précis

                    **Note:** Les modèles sont téléchargés automatiquement lors de la première utilisation.
                    Utilisez le sélecteur de modèle dans l'onglet Chat pour changer de modèle.

                    **Modèle actuel:** `{agent.agents['ollama']['model']}`
                    """)

                gr.Markdown("###  Upload de Fichiers")

                with gr.Group():
                    gr.Markdown("####  Limite de caractères")
                    config_file_limit_slider = gr.Slider(
                        minimum=1000,
                        maximum=200000,
                        step=1000,
                        value=agent.max_file_chars,
                        label="Limite maximale de caractères pour les fichiers uploadés",
                        info="Les fichiers plus volumineux seront tronqués. Valeur recommandée: 10000-50000"
                    )
                    config_file_limit_status = gr.Markdown(f"**Limite actuelle:** {agent.max_file_chars:,} caractères")

                gr.Markdown("###  Test des Services")

                test_btn = gr.Button("🔍 Tester tous les services")
                test_output = gr.Textbox(label="Statut des services", lines=10)

                test_btn.click(
                    fn=lambda: agent.get_agent_status(),
                    outputs=test_output
                )

                def update_file_limit(new_limit):
                    """Met à jour la limite de caractères pour les fichiers uploadés"""
                    agent.max_file_chars = int(new_limit)
                    return f"**Limite actuelle:** {agent.max_file_chars:,} caractères"

                config_file_limit_slider.change(
                    fn=update_file_limit,
                    inputs=[config_file_limit_slider],
                    outputs=[config_file_limit_status]
                )

            # ============ ONGLET DOCUMENTATION ============
            with gr.Tab("📚 Documentation"):
                gr.Markdown("""
                ## 📖 Guide d'Utilisation

                ###  Démarrage Rapide

                **Pour Ollama:**
                1. Démarrer Ollama: `./ollama.sh start`
                2. Démarrer le serveur MCP HTTP: `./run.sh` (Choix 1)
                3. Sélectionner "ollama" dans l'interface
                4. Choisir un modèle (llama3.2, qwen2.5, mistral)
                5. Commencer à poser des questions

                **Pour Copilot CLI:**
                1. Sélectionner "copilot" dans l'interface
                2. Les outils MCP sont chargés automatiquement en local
                3. ✅ Pas besoin de serveur HTTP
                4. ✅ Auto-acceptation des outils (--allow-all-tools)
                5. Commencer à poser des questions

                ###  Exemples

                **Recherche:**
                - "Recherche les pages dans l'espace DEV"
                - "Liste tous les espaces Confluence"

                **Génération:**
                - "Crée un fichier rapport.md avec un résumé"

                **Publication:**
                - "Génère un rapport et publie-le dans l'espace TECH"

                **Analyse de fichiers:**
                - Cliquez sur "📎 Joindre un fichier" pour uploader un document
                - Posez des questions: "Résume ce document", "Analyse ce code", "Trouve les erreurs"
                - Formats supportés: .txt, .md, .json, .log, .py, .js, .html, .css, .xml, .yaml, .csv, .sh, .bat
                - Limite: 10 000 caractères par défaut (configurable dans l'onglet Configuration)
                - Les fichiers plus longs seront automatiquement tronqués
                - Cas d'usage: Analyse de logs, revue de code, résumé de documents, extraction d'informations

                ###  Outils MCP Disponibles

                **Pour Ollama** (via serveur HTTP):
                - Tous les outils du serveur MCP

                **Pour Copilot** (intégrés localement):
                - confluence_search
                - confluence_get_page
                - confluence_list_spaces
                - confluence_create_page
                - file_create
                - file_read

                ###  Différences Ollama vs Copilot

                **Ollama:**
                - 100% local et gratuit
                - Nécessite le serveur MCP HTTP
                - Choix de modèles (llama3.2, qwen2.5, mistral)
                - Plus lent mais gratuit

                **Copilot CLI:**
                - Nécessite GitHub Copilot actif
                - Outils MCP intégrés localement (pas de serveur)
                - Auto-acceptation des outils
                - Plus rapide

                ###  Dépannage

                **Ollama:**
                - Vérifier serveur MCP: Test dans Configuration
                - Démarrer Ollama: `./ollama.sh start`
                - Vérifier modèle: `./ollama.sh list`
                - Si timeout: Augmenter le slider Timeout ou utiliser un modèle plus léger

                **Copilot:**
                - Vérifier installation: `copilot --version`
                - Vérifier licence: GitHub Copilot actif
                - Si timeout: Augmenter le slider Timeout
                - Logs: Voir terminal pour les détails

                **Paramètres de performance:**
                - **Timeout par défaut**: 180s (3 minutes)
                - **Timeout minimum**: 30s (requêtes simples)
                - **Timeout maximum**: 600s (10 minutes, pour gros modèles ou premier chargement)
                """)
            
        app.load(fn=lambda: agent.get_agent_status(), outputs=status_box)
    
    return app

if __name__ == "__main__":
    print("=" * 70)
    print("    Interface Gradio - Confluence")
    print("=" * 70)
    print()
    print("🤖 Agents LLM disponibles:")
    print("   • Ollama (local, gratuit)")
    print("   • Copilot CLI (GitHub, avec outils MCP intégrés)")
    print()
    print("🌐 Interface accessible sur: http://localhost:7860")
    print()
    print("✅ Compatible Gradio 6.0+")
    print("✅ Auto-acceptation des outils Copilot (--allow-all-tools)")
    print()
    
    app = create_interface()
    
    # Launch avec theme pour Gradio 6.0
    app.launch(
        server_name="0.0.0.0",
        server_port=7860,
        share=False,
        show_error=True
    )
