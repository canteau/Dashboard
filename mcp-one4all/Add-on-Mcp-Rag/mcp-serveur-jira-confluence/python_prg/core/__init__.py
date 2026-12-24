"""
Core Modules - Architecture refactorée
Modules:
- cache: CacheManager pour la gestion du cache Confluence
- config: ConfigManager pour la configuration centralisée
- mcp: MCPClient pour l'abstraction des outils MCP
"""

from .cache.cache_manager import CacheManager
from .config.settings import ConfigManager, AppConfig
from .mcp.mcp_client import (
    IMCPClient,
    HTTPMCPClient,
    DirectMCPClient,
    MCPClientFactory,
    fix_confluence_urls
)

__all__ = [
    'CacheManager',
    'ConfigManager',
    'AppConfig',
    'IMCPClient',
    'HTTPMCPClient',
    'DirectMCPClient',
    'MCPClientFactory',
    'fix_confluence_urls'
]

__version__ = '1.0.0'
