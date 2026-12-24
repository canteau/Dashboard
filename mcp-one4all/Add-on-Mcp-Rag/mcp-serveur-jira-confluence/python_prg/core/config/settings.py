#!/usr/bin/env python3
"""
ConfigManager - Gestion centralisée de la configuration
Responsabilités:
- Chargement configuration depuis fichiers JSON et variables d'environnement
- Validation des paramètres
- Valeurs par défaut
- Configuration agents (Ollama, Copilot, MCP)
"""

import os
import json
from pathlib import Path
from typing import Dict, Any, Optional
from dataclasses import dataclass, field


@dataclass
class OllamaConfig:
    """Configuration de l'agent Ollama"""
    url: str = "http://localhost:11434"
    model: str = "llama3.2:latest"
    available: bool = False


@dataclass
class CopilotConfig:
    """Configuration de l'agent Copilot"""
    available: bool = False
    mcp_tools: Dict[str, Any] = field(default_factory=dict)


@dataclass
class MCPConfig:
    """Configuration du serveur MCP"""
    server_url: str = "http://localhost:5000"
    tools_cache: Optional[Dict[str, Any]] = None


@dataclass
class AppConfig:
    """Configuration globale de l'application"""
    # Répertoires
    output_dir: str = "logs"
    cache_dir: str = "cache"

    # Limites par défaut
    default_limit: int = 10
    default_timeout: int = 300
    max_file_chars: int = 10000
    cache_ttl_hours: int = 24

    # Agents
    ollama: OllamaConfig = field(default_factory=OllamaConfig)
    copilot: CopilotConfig = field(default_factory=CopilotConfig)
    mcp: MCPConfig = field(default_factory=MCPConfig)

    # Agent actif
    current_agent: str = "copilot"


class ConfigManager:
    """Gestionnaire de configuration centralisé"""

    def __init__(self, config_path: Optional[str] = None):
        """
        Initialise le gestionnaire de configuration

        Args:
            config_path: Chemin vers un fichier de configuration JSON personnalisé
        """
        self.config_path = config_path
        self.config = AppConfig()

        # Charger la configuration depuis différentes sources
        self._load_from_env()
        if config_path and Path(config_path).exists():
            self._load_from_file(config_path)

        # Créer les répertoires nécessaires
        self._ensure_directories()

    def _load_from_env(self):
        """Charge la configuration depuis les variables d'environnement"""
        # MCP Server
        if os.getenv('MCP_SERVER_URL'):
            self.config.mcp.server_url = os.getenv('MCP_SERVER_URL')

        # Ollama
        if os.getenv('OLLAMA_URL'):
            self.config.ollama.url = os.getenv('OLLAMA_URL')
        if os.getenv('OLLAMA_MODEL'):
            self.config.ollama.model = os.getenv('OLLAMA_MODEL')

        # Limites
        if os.getenv('DEFAULT_LIMIT'):
            try:
                self.config.default_limit = int(os.getenv('DEFAULT_LIMIT'))
            except ValueError:
                pass

        if os.getenv('DEFAULT_TIMEOUT'):
            try:
                self.config.default_timeout = int(os.getenv('DEFAULT_TIMEOUT'))
            except ValueError:
                pass

        if os.getenv('MAX_FILE_CHARS'):
            try:
                self.config.max_file_chars = int(os.getenv('MAX_FILE_CHARS'))
            except ValueError:
                pass

        if os.getenv('CACHE_TTL_HOURS'):
            try:
                self.config.cache_ttl_hours = int(os.getenv('CACHE_TTL_HOURS'))
            except ValueError:
                pass

    def _load_from_file(self, filepath: str):
        """
        Charge la configuration depuis un fichier JSON

        Args:
            filepath: Chemin vers le fichier de configuration
        """
        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                data = json.load(f)

            # MCP
            if 'mcp' in data:
                if 'server_url' in data['mcp']:
                    self.config.mcp.server_url = data['mcp']['server_url']

            # Ollama
            if 'ollama' in data:
                if 'url' in data['ollama']:
                    self.config.ollama.url = data['ollama']['url']
                if 'model' in data['ollama']:
                    self.config.ollama.model = data['ollama']['model']

            # Limites
            if 'limits' in data:
                if 'default_limit' in data['limits']:
                    self.config.default_limit = data['limits']['default_limit']
                if 'default_timeout' in data['limits']:
                    self.config.default_timeout = data['limits']['default_timeout']
                if 'max_file_chars' in data['limits']:
                    self.config.max_file_chars = data['limits']['max_file_chars']
                if 'cache_ttl_hours' in data['limits']:
                    self.config.cache_ttl_hours = data['limits']['cache_ttl_hours']

            # Répertoires
            if 'directories' in data:
                if 'output_dir' in data['directories']:
                    self.config.output_dir = data['directories']['output_dir']
                if 'cache_dir' in data['directories']:
                    self.config.cache_dir = data['directories']['cache_dir']

            print(f"[OK] Configuration chargée depuis {filepath}")

        except Exception as e:
            print(f"[ATTENTION] Impossible de charger la configuration depuis {filepath}: {e}")
            print("[INFO] Utilisation de la configuration par défaut")

    def _ensure_directories(self):
        """Crée les répertoires nécessaires s'ils n'existent pas"""
        Path(self.config.output_dir).mkdir(exist_ok=True)
        Path(self.config.cache_dir).mkdir(exist_ok=True)

    def save_to_file(self, filepath: str):
        """
        Sauvegarde la configuration actuelle dans un fichier JSON

        Args:
            filepath: Chemin vers le fichier de destination
        """
        try:
            config_dict = {
                "mcp": {
                    "server_url": self.config.mcp.server_url
                },
                "ollama": {
                    "url": self.config.ollama.url,
                    "model": self.config.ollama.model
                },
                "limits": {
                    "default_limit": self.config.default_limit,
                    "default_timeout": self.config.default_timeout,
                    "max_file_chars": self.config.max_file_chars,
                    "cache_ttl_hours": self.config.cache_ttl_hours
                },
                "directories": {
                    "output_dir": self.config.output_dir,
                    "cache_dir": self.config.cache_dir
                },
                "current_agent": self.config.current_agent
            }

            with open(filepath, 'w', encoding='utf-8') as f:
                json.dump(config_dict, f, indent=2, ensure_ascii=False)

            print(f"[OK] Configuration sauvegardée dans {filepath}")

        except Exception as e:
            print(f"[ERREUR] Impossible de sauvegarder la configuration: {e}")

    def get(self, key: str, default: Any = None) -> Any:
        """
        Récupère une valeur de configuration par clé

        Args:
            key: Clé de configuration (ex: 'ollama.url', 'default_limit')
            default: Valeur par défaut si la clé n'existe pas

        Returns:
            Valeur de configuration ou valeur par défaut
        """
        parts = key.split('.')
        value = self.config

        try:
            for part in parts:
                if hasattr(value, part):
                    value = getattr(value, part)
                else:
                    return default
            return value
        except (AttributeError, KeyError):
            return default

    def set(self, key: str, value: Any):
        """
        Définit une valeur de configuration

        Args:
            key: Clé de configuration (ex: 'ollama.model')
            value: Nouvelle valeur
        """
        parts = key.split('.')
        obj = self.config

        try:
            for part in parts[:-1]:
                if hasattr(obj, part):
                    obj = getattr(obj, part)
                else:
                    raise AttributeError(f"Configuration key '{part}' not found")

            if hasattr(obj, parts[-1]):
                setattr(obj, parts[-1], value)
            else:
                raise AttributeError(f"Configuration key '{parts[-1]}' not found")

        except (AttributeError, KeyError) as e:
            print(f"[ERREUR] Impossible de définir '{key}': {e}")

    def get_config_dict(self) -> Dict[str, Any]:
        """
        Retourne la configuration complète sous forme de dictionnaire

        Returns:
            Dictionnaire avec toute la configuration
        """
        return {
            "mcp_server_url": self.config.mcp.server_url,
            "ollama_url": self.config.ollama.url,
            "ollama_model": self.config.ollama.model,
            "ollama_available": self.config.ollama.available,
            "copilot_available": self.config.copilot.available,
            "default_limit": self.config.default_limit,
            "default_timeout": self.config.default_timeout,
            "max_file_chars": self.config.max_file_chars,
            "cache_ttl_hours": self.config.cache_ttl_hours,
            "output_dir": self.config.output_dir,
            "cache_dir": self.config.cache_dir,
            "current_agent": self.config.current_agent
        }

    def __str__(self) -> str:
        """Représentation textuelle de la configuration"""
        return json.dumps(self.get_config_dict(), indent=2, ensure_ascii=False)
