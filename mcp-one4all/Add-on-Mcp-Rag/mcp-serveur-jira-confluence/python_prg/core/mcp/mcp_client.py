#!/usr/bin/env python3
"""
MCPClient - Abstraction pour l'accès aux outils MCP
Responsabilités:
- Interface unifiée pour les outils MCP
- Support HTTP et import direct
- Correction automatique des URLs
- Gestion des erreurs
"""

import os
import sys
import json
import requests
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List
from pathlib import Path


# Ajouter le répertoire mcp/ au PYTHONPATH pour importer les serveurs MCP
PROJECT_ROOT = Path(__file__).parent.parent.parent.parent
MCP_DIR = PROJECT_ROOT / 'mcp'
if str(MCP_DIR) not in sys.path:
    sys.path.insert(0, str(MCP_DIR))


class IMCPClient(ABC):
    """Interface abstraite pour les clients MCP"""

    @abstractmethod
    def execute_tool(self, tool_name: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """
        Exécute un outil MCP

        Args:
            tool_name: Nom de l'outil à exécuter
            params: Paramètres de l'outil

        Returns:
            Résultat de l'exécution
        """
        pass

    @abstractmethod
    def get_available_tools(self) -> List[str]:
        """
        Retourne la liste des outils disponibles

        Returns:
            Liste des noms d'outils
        """
        pass

    @abstractmethod
    def is_tool_available(self, tool_name: str) -> bool:
        """
        Vérifie si un outil est disponible

        Args:
            tool_name: Nom de l'outil

        Returns:
            True si l'outil est disponible
        """
        pass


class HTTPMCPClient(IMCPClient):
    """Client MCP via HTTP (pour Ollama, agents externes)"""

    def __init__(self, server_url: str = "http://localhost:5000"):
        """
        Initialise le client HTTP

        Args:
            server_url: URL du serveur MCP HTTP
        """
        self.server_url = server_url
        self.tools_cache: Optional[Dict[str, Any]] = None
        self._load_tools()

    def _load_tools(self):
        """Charge la liste des outils MCP depuis le serveur HTTP"""
        try:
            response = requests.get(f"{self.server_url}/api/tools", timeout=5)
            response.raise_for_status()
            data = response.json()

            # Créer un mapping: nom_outil -> {method, endpoint, description}
            self.tools_cache = {}
            for tool in data.get('tools', []):
                self.tools_cache[tool['name']] = {
                    'method': tool['method'],
                    'endpoint': tool['endpoint'],
                    'description': tool['description']
                }

            print(f"[OK] {len(self.tools_cache)} outils MCP chargés depuis le serveur HTTP")

        except Exception as e:
            print(f"[ATTENTION] Impossible de charger les outils MCP: {str(e)}")
            print("[INFO] Les outils MCP seront rechargés lors du premier appel")
            self.tools_cache = None

    def execute_tool(self, tool_name: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """
        Exécute un outil via le serveur MCP HTTP

        Args:
            tool_name: Nom de l'outil
            params: Paramètres de l'outil

        Returns:
            Résultat de l'exécution
        """
        try:
            # Recharger le cache si vide
            if self.tools_cache is None:
                self._load_tools()

            # Vérifier si l'outil existe
            if self.tools_cache is None or tool_name not in self.tools_cache:
                return {"error": f"Outil inconnu: {tool_name}. Utilisez /api/tools pour voir la liste."}

            tool_info = self.tools_cache[tool_name]
            method = tool_info['method']
            endpoint = tool_info['endpoint']

            # Remplacer les paramètres dans l'endpoint (ex: {page_id})
            for key, value in params.items():
                placeholder = f"{{{key}}}"
                if placeholder in endpoint:
                    endpoint = endpoint.replace(placeholder, str(value))

            url = f"{self.server_url}{endpoint}"

            # Exécuter la requête selon la méthode
            if method == "POST":
                response = requests.post(url, json=params, timeout=30)
            elif method == "PUT":
                response = requests.put(url, json=params, timeout=30)
            elif method == "DELETE":
                response = requests.delete(url, timeout=30)
            else:  # GET
                response = requests.get(url, params=params, timeout=30)

            response.raise_for_status()
            result = response.json()

            return result

        except Exception as e:
            return {"error": str(e)}

    def get_available_tools(self) -> List[str]:
        """Retourne la liste des outils disponibles"""
        if self.tools_cache is None:
            self._load_tools()
        return list(self.tools_cache.keys()) if self.tools_cache else []

    def is_tool_available(self, tool_name: str) -> bool:
        """Vérifie si un outil est disponible"""
        if self.tools_cache is None:
            self._load_tools()
        return tool_name in self.tools_cache if self.tools_cache else False


class DirectMCPClient(IMCPClient):
    """Client MCP via import direct (pour Copilot local)"""

    def __init__(self):
        """Initialise le client avec import direct des modules MCP"""
        self.tools: Dict[str, Dict[str, Any]] = {}
        self._load_tools()

    def _load_tools(self):
        """Découvre et charge automatiquement tous les outils MCP depuis les modules serveurs.

        Inspecte chaque module serveur et enregistre toutes les fonctions publiques
        dont le nom commence par un préfixe connu (confluence_, jira_, file_).
        Ainsi, toute nouvelle fonction ajoutée au serveur MCP est automatiquement
        disponible sans modifier ce fichier.
        """
        import inspect
        import importlib

        # (module_name, préfixes à inclure)
        module_configs = [
            ("confluence_mcp_server", ["confluence_", "file_"]),
            ("jira_mcp_server",       ["jira_"]),
        ]

        for module_name, prefixes in module_configs:
            try:
                module = importlib.import_module(module_name)
                added = 0
                for name, func in inspect.getmembers(module, inspect.isfunction):
                    if func.__module__ != module_name:
                        continue
                    if not any(name.startswith(p) for p in prefixes):
                        continue
                    # Le type est le premier segment du nom (confluence, jira, file…)
                    tool_type = name.split("_")[0]
                    self.tools[name] = {"function": func, "type": tool_type}
                    added += 1
                print(f"[OK] {added} outils chargés depuis {module_name} (import direct)")
            except ImportError as e:
                print(f"[ATTENTION] Impossible de charger {module_name}: {e}")

        print(f"[OK] Total: {len(self.tools)} outils MCP disponibles (import direct)")

    def execute_tool(self, tool_name: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """
        Exécute un outil MCP localement

        Args:
            tool_name: Nom de l'outil
            params: Paramètres de l'outil

        Returns:
            Résultat de l'exécution
        """
        if tool_name not in self.tools:
            return {"error": f"Outil inconnu: {tool_name}"}

        try:
            tool_func = self.tools[tool_name]["function"]
            result = tool_func(**params)

            # Convertir en dict si c'est une chaîne JSON
            if isinstance(result, str):
                try:
                    result = json.loads(result)
                except:
                    result = {"result": result}

            return result

        except Exception as e:
            return {"error": str(e)}

    def get_available_tools(self) -> List[str]:
        """Retourne la liste des outils disponibles"""
        return list(self.tools.keys())

    def is_tool_available(self, tool_name: str) -> bool:
        """Vérifie si un outil est disponible"""
        return tool_name in self.tools

    def get_tools_by_type(self, tool_type: str) -> List[str]:
        """
        Retourne les outils filtrés par type

        Args:
            tool_type: Type d'outil ('confluence', 'jira', 'file')

        Returns:
            Liste des noms d'outils du type demandé
        """
        return [
            name for name, info in self.tools.items()
            if info.get('type') == tool_type
        ]


class MCPClientFactory:
    """Factory pour créer le client MCP approprié"""

    @staticmethod
    def create(mode: str = "http", **kwargs) -> IMCPClient:
        """
        Crée un client MCP selon le mode

        Args:
            mode: 'http' ou 'direct'
            **kwargs: Arguments additionnels pour le client

        Returns:
            Instance de IMCPClient appropriée
        """
        if mode == "http":
            server_url = kwargs.get('server_url', 'http://localhost:5000')
            return HTTPMCPClient(server_url=server_url)
        elif mode == "direct":
            return DirectMCPClient()
        else:
            raise ValueError(f"Mode inconnu: {mode}. Utilisez 'http' ou 'direct'")


def fix_confluence_urls(result: Dict[str, Any], base_url: str) -> Dict[str, Any]:
    """
    Corrige les URLs relatives dans les résultats MCP

    Args:
        result: Résultat MCP contenant potentiellement des URLs relatives
        base_url: URL de base (Confluence ou Jira)

    Returns:
        Résultat avec URLs absolues
    """
    if not isinstance(result, dict):
        return result

    # Extraire le contenu selon le format (HTTP vs Direct)
    content_list = []
    if 'content' in result and isinstance(result['content'], list):
        content_list = result['content']
    elif 'result' in result:
        try:
            content_text = result['result']
            if isinstance(content_text, str):
                content_data = json.loads(content_text)
                if 'results' in content_data:
                    # Format direct avec results
                    for item in content_data['results']:
                        if '_links' in item and 'webui' in item['_links']:
                            webui = item['_links']['webui']
                            if webui.startswith('/'):
                                item['_links']['webui'] = base_url + webui
                    result['result'] = json.dumps(content_data)
                    return result
        except (json.JSONDecodeError, KeyError):
            pass

    # Format HTTP standard
    for content_item in content_list:
        if content_item.get('type') == 'text':
            try:
                text = content_item['text']
                data = json.loads(text)

                if 'results' in data and isinstance(data['results'], list):
                    for item in data['results']:
                        if '_links' in item and 'webui' in item['_links']:
                            webui = item['_links']['webui']
                            if webui.startswith('/'):
                                item['_links']['webui'] = base_url + webui

                content_item['text'] = json.dumps(data, ensure_ascii=False)

            except (json.JSONDecodeError, KeyError, TypeError):
                pass

    return result
